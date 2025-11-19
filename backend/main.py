# main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes.chat import router as chat_router
from routes.upload import router as upload_router
from routes.multi_upload import router as multi_upload_router
from routes.generate import router as generate_router
from routes.job_status import router as job_status_router
from services.supabase_service import StorageService
from core.supabase_client import supabase

app = FastAPI(title="DatraAI API", version="1.0.0")

# Initialize app state for in-memory DataFrame storage
@app.on_event("startup")
async def startup_event():
    """Initialize app state on startup."""
    app.state.uploaded_dataframes = {}  # Store DataFrames by dataset_id
    app.state.last_df = None  # Store last DataFrame for SDV generation
    app.state.storage_service = StorageService(supabase)
    app.state.supabase_client = supabase

# CORS middleware
allowed_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(chat_router, tags=["chat"])
app.include_router(upload_router, prefix="/api", tags=["datasets"])
app.include_router(multi_upload_router, prefix="/api", tags=["datasets"])
app.include_router(generate_router, prefix="/api", tags=["generation"])
app.include_router(job_status_router, prefix="/api", tags=["jobs"])

@app.get("/")
async def root():
    return {
        "message": "DatraAI API",
        "version": "1.0.0",
        "docs": "/docs"
    }

@app.get("/health")
async def health_check():
    return {"status": "healthy"}


@app.get("/upload")
async def upload_redirect():
    """Redirect info for upload endpoint."""
    return {
        "error": "Endpoint not found at /upload",
        "correct_path": "/api/upload",
        "method": "POST",
        "description": "Use POST /api/upload to upload datasets",
        "example": "POST /api/upload with Authorization header and file"
    }


@app.get("/job-status/{job_id}")
async def job_status_redirect(job_id: str):
    """Redirect info for job-status endpoint."""
    return {
        "error": "Endpoint not found at /job-status/{job_id}",
        "correct_path": f"/api/generate/{job_id}",
        "method": "GET",
        "description": "Use GET /api/generate/{job_id} to check job status",
        "note": "Requires Authorization header with Bearer token",
        "current_job_id": job_id
    }

if __name__ == "__main__":
    import uvicorn
    import os
    port = int(os.getenv("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
