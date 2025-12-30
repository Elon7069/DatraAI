# routes/upload.py
"""
Upload pipeline for tabular & visual datasets.
Fully compatible with Supabase Python Client v2.
Fixes: SyncQueryRequestBuilder object has no attribute 'select'
"""

from fastapi import APIRouter, File, UploadFile, Depends, Header, HTTPException, Request
from pydantic import BaseModel
from typing import Optional
import io
import uuid
import pandas as pd
import logging
import json

from services.supabase_service import (
    create_dataset,
    list_user_datasets,
    StorageService,
    download_file_from_storage,
    create_visual_item
)

from core.supabase_client import supabase, STORAGE_BUCKETS

router = APIRouter()
logger = logging.getLogger(__name__)

MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB


# ------------------------------------------------------------------------------
# AUTH
# ------------------------------------------------------------------------------
def get_user_from_token(authorization: Optional[str] = Header(None)) -> str:
    """Extract user_id from JWT."""
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization header")

    try:
        token = authorization.replace("Bearer ", "").strip()
        res = supabase.auth.get_user(token)

        # v2 response -> res.user
        if not res or not getattr(res, "user", None):
            raise HTTPException(status_code=401, detail="Invalid or expired token")

        return res.user.id

    except Exception as e:
        logger.error(f"Token validation failed: {e}")
        raise HTTPException(status_code=401, detail="Authentication failed")


# ------------------------------------------------------------------------------
# UPLOAD ENDPOINT
# ------------------------------------------------------------------------------
@router.post("/upload")
async def upload_dataset(
    request: Request,
    file: UploadFile = File(...),
    user_id: str = Depends(get_user_from_token),
    project_id: Optional[str] = None
):
    """
    Correct 4-STEP pipeline:

    1. Read raw bytes
    2. Upload bytes to Supabase Storage (no BytesIO)
    3. Parse DataFrame using BytesIO ONLY for pandas
    4. Save metadata and keep df in memory
    """

    filename = file.filename or "untitled"
    raw = await file.read()

    if not raw:
        raise HTTPException(status_code=400, detail="Empty file")

    if len(raw) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File too large (max 50MB)"
        )

    ext = filename.split(".")[-1].lower()
    SUPPORTED = ["csv", "xlsx", "xls", "json", "txt"]

    if ext not in SUPPORTED:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported format: {ext}. Allowed: {SUPPORTED}"
        )

    # -----------------------------------------
    # STEP 1 — Upload bytes to Supabase Storage
    # -----------------------------------------
    dataset_id = str(uuid.uuid4())
    storage_path = f"{user_id}/original/{dataset_id}/{filename}"

    try:
        logger.info(f"Uploading file to storage: {storage_path} ({len(raw)} bytes)")
        StorageService().upload_bytes(
            bucket=STORAGE_BUCKETS["user_datasets"],
            path=storage_path,
            raw_bytes=raw,
            content_type=file.content_type or "application/octet-stream"
        )
        logger.info(f"✅ Successfully uploaded file to storage: {storage_path}")
    except Exception as e:
        logger.error(f"❌ Upload to storage failed for {filename}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to upload to storage: {str(e)}")

    # -----------------------------------------
    # STEP 2 — Parse pandas DataFrame
    # -----------------------------------------
    try:
        if ext in ["csv", "txt"]:
            df = pd.read_csv(io.BytesIO(raw))
        elif ext in ["xlsx", "xls"]:
            df = pd.read_excel(io.BytesIO(raw))
        elif ext == "json":
            data = json.loads(raw.decode("utf-8"))
            if not isinstance(data, list):
                raise ValueError("JSON must be list of objects")
            df = pd.DataFrame(data)
    except Exception as e:
        logger.error(f"Pandas parsing failed: {e}")
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {e}")

    if df.empty:
        raise HTTPException(status_code=400, detail="Dataset contains no rows")

    rows, cols = df.shape

    # Schema extraction
    schema_json = {
        "format": ext,
        "columns": [
            {
                "name": col,
                "dtype": str(df[col].dtype),
                "nulls": int(df[col].isna().sum()),
                "unique": int(df[col].nunique())
            }
            for col in df.columns
        ]
    }

    # -----------------------------------------
    # STEP 3 — Cache DF in memory for SDV
    # -----------------------------------------
    if not hasattr(request.app.state, "uploaded_dataframes"):
        request.app.state.uploaded_dataframes = {}

    request.app.state.uploaded_dataframes[dataset_id] = df

    # -----------------------------------------
    # STEP 4 — Store metadata in Supabase DB
    # -----------------------------------------
    try:
        record = create_dataset(
            user_id=user_id,
            name=filename,
            file_path=storage_path,
            rows=rows,
            cols=cols,
            schema_json=schema_json,
            size_bytes=len(raw),
            project_id=project_id
        )
    except Exception as e:
        logger.error(f"DB insert failed: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to save metadata: {e}")

    # Public URL
    try:
        # Use signed URL for private buckets
        from services.supabase_service import get_signed_url
        public_url = get_signed_url(
            STORAGE_BUCKETS["user_datasets"],
            storage_path,
            expires_in=3600
        )
    except Exception as e:
        logger.warning(f"Failed to generate signed URL: {e}")
        public_url = None

    # -----------------------------------------
    return {
        "status": "success",
        "dataset_id": record["id"],
        "columns": df.columns.tolist(),
        "rows": rows,
        "public_url": public_url,
        "message": "Dataset uploaded successfully"
    }


# ------------------------------------------------------------------------------
# LIST DATASETS
# ------------------------------------------------------------------------------
@router.get("/datasets")
async def list_all(user_id: str = Depends(get_user_from_token), limit: int = 50):
    try:
        items = list_user_datasets(user_id, limit)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    return {"datasets": items, "count": len(items)}


# ------------------------------------------------------------------------------
# REGISTER DATASET (already in storage)
# ------------------------------------------------------------------------------
class RegisterDatasetRequest(BaseModel):
    filename: str
    storage_path: str
    project_id: Optional[str] = None


@router.post("/register-dataset")
async def register_dataset(
    request: Request,
    payload: RegisterDatasetRequest,
    user_id: str = Depends(get_user_from_token)
):
    """Used when frontend uploads directly to Supabase Storage."""

    if not payload.storage_path.startswith(f"{user_id}/"):
        raise HTTPException(403, "File does not belong to this user")

    try:
        raw = download_file_from_storage(
            STORAGE_BUCKETS["user_datasets"],
            payload.storage_path
        )
    except Exception as e:
        raise HTTPException(500, f"Unable to download: {e}")

    ext = payload.filename.split(".")[-1].lower()

    # Parse DataFrame
    try:
        if ext in ["csv", "txt"]:
            df = pd.read_csv(io.BytesIO(raw))
        elif ext in ["xlsx", "xls"]:
            df = pd.read_excel(io.BytesIO(raw))
        elif ext == "json":
            df = pd.DataFrame(json.loads(raw.decode("utf-8")))
    except Exception as e:
        raise HTTPException(400, f"File parsing failed: {e}")

    rows, cols = df.shape

    # Cache DF
    request.app.state.uploaded_dataframes = getattr(request.app.state, "uploaded_dataframes", {})
    request.app.state.uploaded_dataframes[payload.storage_path] = df

    # Save metadata
    try:
        rec = create_dataset(
            user_id=user_id,
            name=payload.filename,
            file_path=payload.storage_path,
            rows=rows,
            cols=cols,
            schema_json={"format": ext},
            size_bytes=len(raw),
            project_id=payload.project_id
        )
    except Exception as e:
        raise HTTPException(500, f"Failed to save dataset: {e}")

    return {"message": "Registered", "dataset_id": rec["id"]}


# ------------------------------------------------------------------------------
# VISUAL UPLOADS (Images & Videos)
# ------------------------------------------------------------------------------
@router.post("/upload-visual")
async def upload_visual(
    file: UploadFile = File(...),
    dataset_id: Optional[str] = None,
    labels: Optional[str] = None,
    user_id: str = Depends(get_user_from_token)
):
    raw = await file.read()

    if not raw:
        raise HTTPException(400, "Empty file")

    filename = file.filename
    mime = file.content_type or "application/octet-stream"

    is_image = mime.startswith("image/")
    is_video = mime.startswith("video/")

    if not (is_image or is_video):
        raise HTTPException(400, f"Unsupported visual type: {mime}")

    # Parse labels JSON
    labels_json = None
    if labels:
        try:
            labels_json = json.loads(labels)
            if not isinstance(labels_json, list):
                labels_json = [labels_json]
        except:
            raise HTTPException(400, "Invalid label JSON")

    # Create dataset if not provided
    if not dataset_id:
        rec = create_dataset(
            user_id=user_id,
            name=f"Visual Dataset",
            file_path="",
            rows=0,
            cols=0
        )
        dataset_id = rec["id"]

    # Upload visual file
    storage_path = f"{user_id}/visual/{dataset_id}/{filename}"
    try:
        logger.info(f"Uploading visual file to storage: {storage_path}")
        StorageService().upload_bytes(
            bucket=STORAGE_BUCKETS["visual_datasets"],
            path=storage_path,
            raw_bytes=raw,
            content_type=mime
        )
        logger.info(f"✅ Visual file uploaded successfully: {storage_path}")
    except Exception as e:
        logger.error(f"❌ Failed to upload visual file: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to upload visual file: {str(e)}")

    # Extract dimensions for images
    width = height = None
    if is_image:
        from PIL import Image
        img = Image.open(io.BytesIO(raw))
        width, height = img.size

    visual_item = create_visual_item(
        dataset_id=dataset_id,
        storage_path=storage_path,
        filename=filename,
        mime=mime,
        labels=labels_json,
        width=width,
        height=height
    )

    # Generate public/signed URL for the uploaded file
    try:
        from services.supabase_service import get_signed_url
        public_url = get_signed_url(
            STORAGE_BUCKETS["visual_datasets"],
            storage_path,
            expires_in=3600
        )
    except Exception as e:
        logger.warning(f"Failed to get signed URL: {e}")
        public_url = None

    return {
        "message": "Uploaded",
        "visual_item": visual_item,
        "dataset_id": dataset_id,
        "public_url": public_url,
        "storage_path": storage_path
    }

