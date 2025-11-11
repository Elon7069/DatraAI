# Debug Guide: Synthetic Data Rendering in Chat

## ✅ Changes Applied

### Frontend (`frontend/components/dashboard/ChatWindow.tsx`)

**Added comprehensive console logging to track:**
1. ✅ Metadata received from backend
2. ✅ File path extraction
3. ✅ CSV fetch request and response
4. ✅ Data parsing and row count
5. ✅ DataPackage creation
6. ✅ Message state update
7. ✅ Render condition evaluation

### Backend
- ✅ File path storage fixed (stores filesystem paths)
- ✅ Legacy path conversion added (handles `/outputs/` paths)

---

## 🧪 Testing Instructions

### Step 1: Restart Backend Server

**CRITICAL:** You must restart the backend to apply the file path fixes!

```bash
# Navigate to backend directory
cd backend

# Stop any running server (Ctrl+C)

# Restart the server
python main.py
```

Wait for the server to show:
```
INFO:     Uvicorn running on http://localhost:8000
```

### Step 2: Open Browser DevTools

1. Open your app in the browser: `http://localhost:3000`
2. Press **F12** to open DevTools
3. Click on the **Console** tab
4. Clear any existing logs (trash icon)

### Step 3: Generate Synthetic Data

1. **Upload a CSV file** (e.g., healthcare_sample.csv)
2. **Type in chat:** "generate 100 rows" or "100"
3. **Press Enter**

### Step 4: Watch Console Output

You should see a detailed log sequence. Here's what to look for:

---

## 📊 Expected Console Output (Success Case)

```javascript
// 1. Request initiated
🤔 Analyzing your request...

// 2. Backend responds with metadata
🎉 Data generated! Metadata: { file_path: "/outputs/synthetic_...", dataset_id: "..." }
🔍 File path from metadata: /outputs/synthetic_gaussian_copula_20251111_203015.csv
🔍 Dataset ID from metadata: abc123-def456-...

// 3. Fetching CSV file
📂 File URL: /outputs/synthetic_gaussian_copula_20251111_203015.csv
🌐 Fetching generated data from: http://localhost:8000/outputs/synthetic_gaussian_copula_20251111_203015.csv

// 4. CSV downloaded and parsed
📥 CSV Response length: 15234 characters
✅ Loaded 100 generated rows with 5 columns
📊 First row sample: { id: 1, name: "John", age: 45, ... }
📊 Column names: ["id", "name", "age", "gender", "diagnosis"]

// 5. DataPackage created
📦 dataPackage created: { hasData: true, rowCount: 100, columnCount: 5 }
📦 Full dataPackage structure: { dataLength: 100, metadataKeys: [...] }

// 6. Message updated
🎯 About to set message with dataPackage: { hasDataPackage: true, hasDataArray: true, dataLength: 100, ... }
✅ Message updated. Checking messages state...
🔍 Updated message check: { found: true, hasData: true, hasDataData: true, dataLength: 100 }

// 7. Render check
🔍 Checking assistant message for data display: { msgId: "...", hasData: true, dataKeys: ["data", "metadata"], hasDataData: true, dataDataLength: 100, firstCheck: true }
✅ RENDERING DATA TABLE with rows: 100
```

**Result:** You should see a table with your generated data and a download button! ✅

---

## 🚨 Error Scenarios & Solutions

### Error 1: "❌ Failed to fetch generated data"

**Console shows:**
```
❌ Failed to fetch generated data: Error: Request failed with status code 404
❌ Error details: { status: 404, statusText: "Not Found", ... }
```

**Cause:** Backend server wasn't restarted or file doesn't exist

**Solution:**
1. **Restart backend server** (see Step 1 above)
2. Check if file exists:
   ```bash
   cd backend
   ls generated_data/
   ```
3. If no files exist, generation failed - check backend logs

---

### Error 2: "❌ No file_path in metadata!"

**Console shows:**
```
🎉 Data generated! Metadata: { intent: {...}, ... }
❌ No file_path in metadata!
```

**Cause:** Backend didn't successfully generate data

**Solution:**
1. Check backend terminal for errors
2. Look for lines like:
   ```
   ERROR - Could not load reference dataset data
   ERROR - SDV generation failed
   ```
3. Check if the uploaded file was processed correctly

---

### Error 3: Data downloads but doesn't display

**Console shows:**
```
✅ Loaded 100 generated rows with 5 columns
📦 dataPackage created: { hasData: true, rowCount: 100, ... }
🎯 About to set message with dataPackage: { hasDataPackage: true, ... }
✅ Message updated...

// BUT THEN:
🔍 Checking assistant message for data display: { hasData: false, hasDataData: false }
```

**Cause:** State update issue - dataPackage didn't persist to message

**Solution:** This is a React state timing issue. Check:
1. Is `setMessages` being called correctly?
2. Look at the "Updated message check" log after 100ms
3. If `hasDataData: false`, the dataPackage wasn't stored

**Debug:** Add this line before `setMessages`:
```typescript
console.log('Pre-update dataPackage:', dataPackage)
```

---

### Error 4: CORS Error

**Console shows:**
```
Access to XMLHttpRequest at 'http://localhost:8000/outputs/...' has been blocked by CORS policy
```

**Cause:** Backend CORS not configured

**Solution:** Check `backend/main.py` has:
```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---

## 🔧 Additional Debugging

### Check Backend Logs

In the backend terminal, look for:
```
INFO - SDV Tool received input: ...
INFO - Parameters: num_rows=100, model_type=auto, ...
INFO - Loading reference dataset: ...
INFO - Synthetic data saved: ./generated_data/synthetic_...
INFO - Generated dataset saved to DB: ...
```

**If you see errors like:**
```
ERROR - Dataset file not found: /outputs/...
ERROR - Could not load reference dataset data
```

→ The file path issue persists. Ensure you restarted the backend!

### Check Network Tab

1. In DevTools, click **Network** tab
2. Generate data again
3. Look for request to `/outputs/synthetic_...`
4. Check:
   - Status: Should be `200 OK` (not 404)
   - Response: Should contain CSV data
   - Preview: Should show the file content

### Manual File Check

```bash
# Check if generated files exist
cd backend
ls -la generated_data/

# You should see files like:
# synthetic_gaussian_copula_20251111_195955.csv
```

### Test Backend Endpoint Directly

```bash
# In a new terminal, test the endpoint
curl http://localhost:8000/outputs/synthetic_gaussian_copula_20251111_195955.csv

# Should return CSV data
```

---

## 📝 What to Share if Still Broken

If the issue persists, please share:

1. **Full console output** (copy all logs from console)
2. **Backend terminal logs** (last 50 lines)
3. **Screenshot** of the chat interface
4. **Network tab** screenshot showing the `/outputs/` request
5. **File listing:**
   ```bash
   ls -la backend/generated_data/
   ```

---

## ✅ Success Indicators

You'll know it's working when you see:

1. ✅ Console shows complete log sequence (no errors)
2. ✅ "✅ RENDERING DATA TABLE with rows: X" appears in console
3. ✅ Table appears in chat with all rows visible
4. ✅ Download CSV button appears and works
5. ✅ No error toasts appear

---

## 🎯 Next Steps After Success

Once data is displaying correctly:

1. **Remove debug logs** (optional - they help diagnose future issues)
2. **Test with different row counts** (10, 100, 1000)
3. **Test with different file types** (CSV, TSV)
4. **Test download functionality**
5. **Test multiple generations** in same session

---

## 📞 Still Need Help?

Share the console output with these specific log lines:

1. `🔍 File path from metadata:`
2. `🌐 Fetching generated data from:`
3. `✅ Loaded X generated rows`
4. `🔍 Checking assistant message for data display:`
5. Any `❌` error lines

This will pinpoint exactly where the issue occurs!

