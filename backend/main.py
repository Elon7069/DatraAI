# main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes.chat import router as chat_router
from routes.upload import router as upload_router
from routes.generate import router as generate_router
from routes.job_status import router as job_status_router
from core.supabase_client import supabase
import logging

logger = logging.getLogger(__name__)

app = FastAPI(title="DatraAI API", version="1.0.0")

# Initialize app state for in-memory DataFrame storage
@app.on_event("startup")
async def startup_event():
    """Initialize app state on startup."""
    app.state.last_df = None  # Store last DataFrame for SDV generation
    app.state.supabase_client = supabase
    if not hasattr(app.state, 'uploaded_dataframes'):
        app.state.uploaded_dataframes = {}  # Store DataFrames by dataset_id

# CORS middleware
allowed_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",  # Alternative Next.js port
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Log CORS configuration on startup
logger.info(f"CORS enabled for origins: {allowed_origins}")

# Register routers
app.include_router(chat_router, prefix="/api", tags=["chat"])
app.include_router(upload_router, prefix="/api", tags=["upload"])
app.include_router(generate_router, prefix="/api", tags=["generate"])
app.include_router(job_status_router, prefix="/api", tags=["job_status"])

@app.get("/")
async def root():
    return {
        "message": "DatraAI API",
        "version": "1.0.0",
        "docs": "/docs"
    }

@app.get("/health")
async def health_check():
    """Health check endpoint for Render"""
    return {"status": "healthy", "service": "datraai-backend"}


if __name__ == "__main__":
    import uvicorn
    import os
    port = int(os.getenv("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
