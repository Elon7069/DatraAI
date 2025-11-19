# main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
<<<<<<< HEAD
from routes.chat import router as chat_router
from routes.upload import router as upload_router
from routes.multi_upload import router as multi_upload_router
from routes.generate import router as generate_router
from routes.job_status import router as job_status_router
from services.supabase_service import StorageService
from core.supabase_client import supabase
=======
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
import pandas as pd
import io
from sdv.single_table import GaussianCopulaSynthesizer
from sdv.metadata import SingleTableMetadata
import re
import chardet
from typing import Optional, List, Dict
import logging
from pydantic import BaseModel
import numpy as np
import json
from datetime import datetime
from app.services.file_manager import file_manager
from app.db.repositories import dataset_repo
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d

app = FastAPI(title="DatraAI API", version="1.0.0")

<<<<<<< HEAD
# Initialize app state for in-memory DataFrame storage
@app.on_event("startup")
async def startup_event():
    """Initialize app state on startup."""
    app.state.uploaded_dataframes = {}  # Store DataFrames by dataset_id
    app.state.last_df = None  # Store last DataFrame for SDV generation
    app.state.storage_service = StorageService(supabase)
    app.state.supabase_client = supabase
=======
def sanitize_for_json(obj):
    """Convert pandas/numpy types to JSON-serializable Python types"""
    if obj is None or (isinstance(obj, float) and (np.isnan(obj) or np.isinf(obj))):
        return None
    if isinstance(obj, (pd.Timestamp, datetime)):
        return obj.isoformat()
    if isinstance(obj, np.integer):
        return int(obj)
    if isinstance(obj, np.floating):
        return None if np.isnan(obj) or np.isinf(obj) else float(obj)
    if isinstance(obj, np.ndarray):
        return obj.tolist()
    if isinstance(obj, dict):
        return {k: sanitize_for_json(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [sanitize_for_json(item) for item in obj]
    return obj

app = FastAPI(title="SynthGen API", version="2.0.0", description="AI-Powered Synthetic Data Generation with LangChain + SDV", redirect_slashes=False)
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d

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

<<<<<<< HEAD
# Register routers
app.include_router(chat_router, tags=["chat"])
app.include_router(upload_router, prefix="/api", tags=["datasets"])
app.include_router(multi_upload_router, prefix="/api", tags=["datasets"])
app.include_router(generate_router, prefix="/api", tags=["generation"])
app.include_router(job_status_router, prefix="/api", tags=["jobs"])
=======
# Optional: LangChain chat routes
CHAT_ENABLED = False
try:
    from app.routes.chat_routes import router as chat_router
    app.include_router(chat_router)
    logger.info("Chat routes enabled")
    CHAT_ENABLED = True
except Exception as e:
    logger.warning(f"Chat routes disabled: {e}")

if not CHAT_ENABLED:
    @app.get("/chat/health")
    async def chat_health_fallback():
        return {"status": "disabled"}

# Serve generated synthetic data files
@app.get("/outputs/{filename}")
async def serve_generated_file(filename: str):
    """Serve generated CSV files from SDV output directory"""
    from app.core.config import SDV_OUTPUT_DIR
    import os
    
    filepath = os.path.join(SDV_OUTPUT_DIR, filename)
    if os.path.exists(filepath):
        return FileResponse(filepath, media_type="text/csv", filename=filename)
    else:
        return JSONResponse({"error": "File not found"}, status_code=404)

class Edge(BaseModel):
    source: str
    target: str

class Pipeline(BaseModel):
    nodes: List[Dict]
    edges: List[Edge]

@app.post("/pipelines/parse")
async def parse_pipeline(pipeline: Pipeline):
    num_nodes = len(pipeline.nodes)
    num_edges = len(pipeline.edges)

    # DAG check (Kahn's algorithm)
    adjacency: Dict[str, List[str]] = {}
    indegree: Dict[str, int] = {}

    # Initialize from nodes if they have ids, otherwise derive ids from edges
    node_ids = set()
    for n in pipeline.nodes:
        nid = str(n.get("id", ""))
        if nid:
            node_ids.add(nid)
    for e in pipeline.edges:
        node_ids.add(str(e.source))
        node_ids.add(str(e.target))

    for nid in node_ids:
        adjacency[nid] = []
        indegree[nid] = 0

    for e in pipeline.edges:
        s, t = str(e.source), str(e.target)
        if s not in adjacency:
            adjacency[s] = []
        if t not in indegree:
            indegree[t] = 0
        adjacency[s].append(t)
        indegree[t] += 1
        
    from collections import deque
    q = deque([n for n, d in indegree.items() if d == 0])
    visited = 0
    while q:
        u = q.popleft()
        visited += 1
        if u in adjacency:
            for v in adjacency[u]:
                indegree[v] -= 1
                if indegree[v] == 0:
                    q.append(v)

    is_dag = visited == len(node_ids)
    return {"num_nodes": num_nodes, "num_edges": num_edges, "is_dag": is_dag}


logger.info("SynthGen API initialized")

@app.post("/upload")
async def upload_dataset(
    file: UploadFile = File(...),
    session_id: str = Form(...)
):
    """
    Upload a dataset file for synthetic data generation
    
    Parameters:
    - file: CSV/Excel/JSON file to upload
    - session_id: Session identifier
    
    Returns:
    - JSON with dataset metadata and ID
    """
    try:
        if not file.filename:
            return JSONResponse(status_code=400, content={"detail": "No file provided"})
        
        # Read file content
        contents = await file.read()
        
        # Upload using file manager
        result = file_manager.upload_dataset(contents, file.filename, session_id)
        
        logger.info(f"Uploaded dataset {file.filename} for session {session_id}")
        
        return {
            "status": "success",
            "message": f"Dataset '{file.filename}' uploaded successfully",
            "dataset_id": result["dataset_id"],
            "filename": result["filename"],
            "row_count": result["row_count"],
            "column_count": result["column_count"],
            "schema": result["schema"]
        }
        
    except Exception as e:
        logger.error(f"Upload failed: {e}")
        return JSONResponse(status_code=500, content={
            "detail": f"Upload failed: {str(e)}",
            "error_type": type(e).__name__
        })
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d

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
