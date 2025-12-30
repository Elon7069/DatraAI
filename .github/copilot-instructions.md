# DatraAI Copilot Instructions

## Project Overview

**DatraAI (SynthGen)** is a SaaS platform for generating privacy-safe synthetic data using SDV (Synthetic Data Vault) with AI-powered chat interface. The system consists of a **FastAPI backend** and **Next.js 15 (App Router) frontend** communicating via REST APIs, with Supabase for authentication, database, and storage.

## Architecture

### Backend (`backend/`)
- **FastAPI** server with route-based organization (`routes/`, `services/`, `core/`)
- **Entry point**: `main.py` - registers routers, CORS middleware, app state
- **AI Chat**: Mistral AI (`core/mistral_client.py`) for conversational synthetic data generation
- **SDV Integration**: `services/sdv_service.py` handles model selection (CTGAN for >500 rows, GaussianCopula for smaller datasets), training, and generation
- **Supabase**: Backend uses `SERVICE_ROLE_KEY` (bypasses RLS) - **never expose to frontend**
- **Storage buckets** defined in `core/supabase_client.py`: `user-datasets`, `synthetic-outputs`, `temp-files`, `datasets`, `visual-datasets`

### Frontend (`frontend/`)
- **Next.js 15** with App Router, TypeScript, TailwindCSS, shadcn/ui components
- **Auth**: Client-side Supabase auth (`lib/supabase.ts`) using `ANON_KEY`
- **API client**: `lib/api.ts` with Axios interceptors for automatic JWT token injection
- **Dashboard**: Chat-driven interface (`components/dashboard/ChatWindow.tsx`)
- **Job polling**: `hooks/useJobPolling.ts` polls `/api/job-status/{job_id}` every 1.5s until completion

### Key Data Flow
1. **Upload**: User uploads CSV/Excel → `POST /api/upload` → stores in Supabase Storage → saves metadata to `datasets` table → keeps DataFrame in `app.state.uploaded_dataframes[dataset_id]`
2. **Generate**: User sends chat message → `POST /api/chat` → Mistral parses intent → triggers `POST /api/generate` → creates job in DB → background task runs SDV → uploads synthetic CSV to storage → updates job status
3. **Polling**: Frontend polls `GET /api/job-status/{job_id}` → returns status/download_url when complete
4. **Download**: Frontend uses signed URL (1hr expiry) from job status

## Critical Conventions

### Backend
- **In-memory storage**: DataFrames stored in `app.state.uploaded_dataframes` (cleared on restart) - fallback to Supabase Storage if not in memory
- **Authentication**: Extract user_id from JWT via `supabase.auth.get_user(token)` (v2 API returns `res.user`)
- **Storage paths**: `{user_id}/original/{dataset_id}/{filename}` for uploads, `{user_id}/synthetic/{job_id}/synthetic.csv` for outputs
- **Error handling**: Use HTTPException with status codes; log errors with `logger.error()`
- **Background tasks**: Use FastAPI's `BackgroundTasks` for SDV generation (heavy compute)
- **Quotas**: `enforce_quotas(user_id)` checks daily generation limits before starting jobs

### Frontend
- **API calls**: Use `apiService` from `lib/api.ts` (handles auth, errors, FormData boundaries)
- **Auth flow**: `AuthProvider.tsx` wraps app, provides `useAuth()` hook
- **Database operations**: Use functions from `lib/database.ts` (chats, messages, datasets) - all client-side with RLS
- **File uploads**: Use `FormData`, let browser set multipart boundaries (don't manually set Content-Type)
- **Polling pattern**: `useJobPolling` hook manages intervals, cleanup, and success/error callbacks
- **Chat UI**: Messages stored in both local state and Supabase `messages` table (best-effort, continues on DB failures)

## Running the Project

### Backend
```powershell
cd backend
# Setup: Copy .env.example to .env and configure SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, MISTRAL_API_KEY
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend
```powershell
cd frontend
# Setup: Create .env.local with NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_API_URL
npm install
npm run dev  # http://localhost:3000
```

## Testing & Debugging

- **Backend tests**: `test_database.py`, `test_sdv.py`, `test_storage_upload.py` in `backend/`
- **Storage check**: `python backend/check_storage.py` validates Supabase buckets
- **API docs**: http://localhost:8000/docs (FastAPI auto-generated Swagger UI)
- **Frontend API test**: `node frontend/test-api-connection.js`

## Common Patterns

### Adding a new API endpoint
1. Create route in `backend/routes/{name}.py` with `router = APIRouter()`
2. Register in `main.py`: `app.include_router({name}_router, prefix="/api", tags=["{name}"])`
3. Add service logic in `backend/services/{name}_service.py`
4. Create frontend API function in `frontend/lib/api.ts` using `apiService.post()` etc.

### SDV Model Selection Logic
```python
# In services/sdv_service.py:
# - CTGAN: Requested explicitly OR dataset >500 rows (300 epochs)
# - GaussianCopula: Dataset <500 rows (faster, less data needed)
```

### Supabase Storage Pattern
```python
# Backend (server-side with SERVICE_ROLE_KEY):
from core.supabase_client import supabase, STORAGE_BUCKETS
supabase.storage.from_(STORAGE_BUCKETS["user_datasets"]).upload(path, bytes)

# Frontend (client-side with ANON_KEY, respects RLS):
from lib/storage.ts: uploadFile(bucket, path, file)
```

### Chat Response Parsing
Mistral responses follow custom format:
```
assistant_message: [friendly text]
intent: {"action": "generate", "num_rows": 1000}
```
Parsed by `_parse_mistral_response()` in `routes/chat.py` using regex extraction.

## Dependencies & Integrations

- **SDV**: Version 1.0.0+ required (breaking changes from v0.x)
- **Supabase**: v2 Python client (use `res.user` not `res.data`)
- **Mistral AI**: Synchronous requests client (`core/mistral_client.py`)
- **Vercel**: Frontend deployment ready (see `frontend/vercel.json`)
- **CORS**: Hardcoded origins in `main.py` + regex for `*.vercel.app`

## Security Notes

- **Never commit** `.env` files (already in `.gitignore`)
- **Backend uses SERVICE_ROLE_KEY** - bypasses Row Level Security, server-side only
- **Frontend uses ANON_KEY** - respects RLS policies, safe for client
- **Signed URLs**: 1-hour expiry (`SIGNED_URL_EXPIRES_IN = 3600`)
- **Max upload size**: 50MB (`MAX_FILE_SIZE` in `routes/upload.py`)

## When Working on...

### Chat features
- Mistral client is minimal (`core/mistral_client.py`) - no SDK dependency, just HTTP requests
- Chat history loaded from `messages` table with `chat_id` foreign key
- Intent parsing can fail gracefully - full response becomes `assistant_message`

### SDV generation
- Models imported lazily with try/except fallback
- Metadata auto-detected from DataFrame using `SingleTableMetadata().detect_from_dataframe()`
- Background task updates job status in DB: `pending` → `processing` → `success`/`failed`

### File uploads
- **Critical**: Don't create BytesIO until pandas parsing - upload raw bytes to storage first
- DataFrame kept in memory (`app.state.uploaded_dataframes`) for fast SDV access
- Fallback to storage download if server restarts (memory cleared)

### Authentication issues
- Check token format: `Bearer {jwt}` in Authorization header
- Backend: `supabase.auth.get_user(token)` returns `res.user` (v2 API)
- Frontend: `supabase.auth.getSession()` returns session with `access_token`
