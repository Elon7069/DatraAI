# 🗄️ Supabase Setup Guide

## Current Status

Your application has Supabase credentials configured, but:
- ❌ **Database tables don't exist yet** (need to run schema.sql)
- ❌ **Storage bucket doesn't exist** (optional, see below)
- ✅ Files are currently stored **locally** on backend server in `backend/uploads/`
- ✅ Metadata can be saved to Supabase once tables are created

## Setup Options

You have two options for file storage:

### Option 1: Local Storage Only (Simpler, Recommended for Development)
- Files stored in `backend/uploads/` directory
- Only metadata saved to Supabase database tables
- **Pros**: Simple setup, no storage quotas, faster
- **Cons**: Files don't persist if backend server changes

### Option 2: Supabase Storage + Database (Production Ready)
- Files stored in Supabase Storage buckets
- Metadata saved to Supabase database tables  
- **Pros**: Files persist independently, CDN access, scalable
- **Cons**: Storage quotas, slightly slower uploads

---

## 📋 Step 1: Create Database Tables (Required)

### 1.1 Go to Supabase Dashboard
1. Open [https://supabase.com/dashboard](https://supabase.com/dashboard)
2. Select your project: `cyisbqjpolhajaecrikq`
3. Go to **SQL Editor** in the left sidebar

### 1.2 Run the Schema SQL
1. Click **"New Query"**
2. Copy the contents of `backend/supabase_schema.sql`
3. Paste into the SQL editor
4. Click **"Run"** or press `Ctrl+Enter`

You should see:
```
✅ Database schema created successfully!
✅ Tables: chat_history, dataset_uploads, generation_jobs, session_contexts
✅ Views: recent_sessions, dataset_statistics
```

### 1.3 Verify Tables Created
Go to **Table Editor** in left sidebar, you should see:
- `chat_history`
- `dataset_uploads`
- `generation_jobs`
- `session_contexts`

---

## 📦 Step 2: Create Storage Bucket (Optional)

**Note**: Only do this if you want Option 2 (Supabase Storage). Skip if using local storage.

### 2.1 Create Uploads Bucket
1. In Supabase Dashboard, go to **Storage** in left sidebar
2. Click **"New bucket"**
3. Bucket settings:
   - **Name**: `uploads`
   - **Public bucket**: ✅ Enable (for CDN access)
   - **File size limit**: `50 MB` (or as needed)
   - **Allowed MIME types**: Leave empty or add: `text/csv, application/json, application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
4. Click **"Create bucket"**

### 2.2 Set Bucket Policies
1. Click on the `uploads` bucket
2. Go to **Policies** tab
3. Click **"New policy"**
4. Add these policies:

**Policy 1: Allow Public Read**
```sql
CREATE POLICY "Public Access"
ON storage.objects FOR SELECT
USING ( bucket_id = 'uploads' );
```

**Policy 2: Allow Authenticated Upload**
```sql
CREATE POLICY "Authenticated Upload"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'uploads' AND
  (storage.foldername(name))[1] = 'chat-uploads'
);
```

**Policy 3: Allow Authenticated Delete**
```sql
CREATE POLICY "Authenticated Delete"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'uploads' AND
  (storage.foldername(name))[1] = 'chat-uploads'
);
```

---

## 🔧 Step 3: Configure Frontend (Optional)

If you set up Supabase Storage, add this to `frontend/.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://cyisbqjpolhajaecrikq.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN5aXNicWpwb2xoYWphZWNyaWtxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc5OTg0MDMsImV4cCI6MjA3MzU3NDQwM30.1a1JL7QAyESoa0oEjMBhaOsnj0d3NwxGPiOVWfRNwNo
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_UPLOADS_BUCKET=uploads
```

**If NOT using Supabase Storage**, the frontend will automatically fallback to direct backend uploads.

---

## ✅ Step 4: Verify Setup

### 4.1 Check Database Connection
Run this from the backend directory:

```bash
python -c "from app.db.supabase_client import get_supabase_client, test_connection; print('Testing...'); print('✅ Connected!' if test_connection() else '❌ Failed')"
```

### 4.2 Test Upload
1. Start backend: `uvicorn main:app --reload --port 8000`
2. Upload a test file:

```bash
curl -X POST http://localhost:8000/upload \
  -F "file=@test.csv" \
  -F "session_id=test-session-123"
```

Expected response:
```json
{
  "status": "success",
  "message": "Dataset 'test.csv' uploaded successfully",
  "dataset_id": "uuid-here",
  "filename": "test.csv",
  "row_count": 100,
  "column_count": 5,
  "schema": {...}
}
```

### 4.3 Verify in Supabase
1. Go to **Table Editor** → `dataset_uploads`
2. You should see your uploaded file metadata
3. Check `file_path` column:
   - Local storage: `/path/to/backend/uploads/...`
   - Supabase storage: `https://cyisbqjpolhajaecrikq.supabase.co/storage/v1/object/public/uploads/...`

---

## 🔍 How It Currently Works

### Upload Flow

```
┌─────────────┐
│   Frontend  │
└──────┬──────┘
       │
       │ 1. Try Supabase Storage upload
       ├──────────────────────────────────┐
       │                                  │
       ▼                                  ▼
┌──────────────┐                  ┌──────────────┐
│   Supabase   │   ❌ Failed     │   Backend    │
│   Storage    │──────────────►  │   /upload    │
│   (optional) │                  │   endpoint   │
└──────────────┘                  └──────┬───────┘
                                         │
                                         │ 2. Save file locally
                                         │    to backend/uploads/
                                         │
                                         │ 3. Extract metadata
                                         │    (rows, columns, schema)
                                         │
                                         ▼
                                  ┌──────────────┐
                                  │   Supabase   │
                                  │   Database   │
                                  │   Tables     │
                                  └──────────────┘
```

### Dataset Persistence

**Metadata saved to Supabase `dataset_uploads` table**:
- ✅ `id` (UUID)
- ✅ `session_id` 
- ✅ `filename`
- ✅ `file_path` (local or Supabase Storage URL)
- ✅ `schema_json` (column types, constraints)
- ✅ `row_count`, `column_count`, `file_size_bytes`
- ✅ `created_at`

**Actual file stored**:
- Option 1: `backend/uploads/{session_id}/{timestamp}_{filename}`
- Option 2: Supabase Storage `uploads/chat-uploads/{user_id}/{chat_id}/{timestamp}-{filename}`

---

## 🚨 Troubleshooting

### "Failed to save dataset metadata"
- ❌ Database tables don't exist → Run `supabase_schema.sql`
- ❌ Wrong credentials → Check `backend/.env`

### "Supabase upload failed, will use direct upload fallback"
- ⚠️ This is **NORMAL** if you haven't set up Supabase Storage
- Files will be saved locally instead (works fine!)
- To fix: Follow Step 2 to create storage bucket

### "Dataset not found" after upload
- ❌ Dataset metadata not saved to database
- Check backend logs for errors
- Verify database tables exist
- Check Supabase connection

### Files not persisting across sessions
- If using local storage, files are in `backend/uploads/` directory
- If backend server restarts on different machine, local files are lost
- Solution: Use Supabase Storage (Step 2) for persistence

---

## 📊 Database Schema Summary

### chat_history
- Stores all chat messages
- Links messages to sessions
- Supports conversation history

### dataset_uploads  
- **Primary table for file metadata**
- Tracks uploaded datasets per session
- Stores schema and statistics
- References actual file location

### generation_jobs
- Tracks synthetic data generation tasks
- Links to source datasets
- Stores generation parameters
- Monitors job status

### session_contexts
- Persists session state
- Stores last accessed dataset
- Maintains conversation context

---

## 🎯 Recommended Next Steps

1. **✅ Run `supabase_schema.sql`** in Supabase SQL Editor (Required)
2. **✅ Test upload** with curl command above
3. **✅ Verify dataset appears** in `dataset_uploads` table
4. **⚠️ Decide** if you need Supabase Storage (optional)
5. **🚀 Start using** the chat interface!

---

## 📝 Notes

- **Graceful Degradation**: If Supabase database is unavailable, system falls back to in-memory storage
- **Local Development**: Local file storage works great for development
- **Production**: Consider Supabase Storage for multi-server deployments
- **Cleanup**: Old files in `backend/uploads/` can be cleaned up manually or with a cron job

---

## ✅ Current Setup Status

Based on your configuration:

```
✅ Supabase URL configured
✅ Supabase Keys configured  
✅ OpenAI API Key configured
❌ Database tables need to be created (run supabase_schema.sql)
❌ Storage bucket optional (not required for basic functionality)
```

**Action Required**: Run the SQL schema in Supabase Dashboard to enable dataset persistence!

