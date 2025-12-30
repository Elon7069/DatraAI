"""
File storage helpers for datasets and synthetic outputs.
"""
import logging
from typing import Optional

from core.supabase_client import supabase, STORAGE_BUCKETS
from services.supabase_service import StorageService

logger = logging.getLogger(__name__)


def _ensure_bytes(res) -> bytes:
    """Normalize supabase download response to bytes."""
    if isinstance(res, (bytes, bytearray)):
        return bytes(res)
    if isinstance(res, dict):
        # supabase client sometimes returns {"data": b"..."} or {"content": b"..."}
        for key in ("data", "content"):
            if key in res and isinstance(res[key], (bytes, bytearray)):
                return bytes(res[key])
    raise Exception("Unexpected download response format")


def download_user_dataset(path: str) -> bytes:
    """
    Download a dataset from the user_datasets bucket and return raw bytes.
    """
    try:
        res = supabase.storage.from_(STORAGE_BUCKETS["user_datasets"]).download(path)
        return _ensure_bytes(res)
    except Exception as e:
        logger.error("Failed to download dataset %s: %s", path, e)
        raise


def upload_synthetic_output(
    user_id: str,
    job_id: str,
    filename: str,
    file_bytes: bytes,
    content_type: str = "text/csv",
    bucket: Optional[str] = None,
) -> str:
    """
    Upload synthetic generation output to storage and return the storage path.
    """
    if not file_bytes:
        raise ValueError("file_bytes is empty")

    storage_bucket = bucket or STORAGE_BUCKETS.get("synthetic_outputs", "synthetic-outputs")
    storage_path = f"{user_id}/jobs/{job_id}/{filename}"

    try:
        StorageService().upload_bytes(
            bucket=storage_bucket,
            path=storage_path,
            raw_bytes=file_bytes,
            content_type=content_type,
        )
        return storage_path
    except Exception as e:
        logger.error("Failed to upload synthetic output for job %s: %s", job_id, e)
        raise

