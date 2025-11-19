# services/files_service.py
"""
File storage service for Supabase Storage.
Handles uploads, downloads, and signed URL generation.
"""
import io
import logging
from typing import Optional
from core.supabase_client import supabase, STORAGE_BUCKETS
from services.supabase_service import (
    upload_file_to_storage,
    get_signed_url,
    download_file_from_storage
)

logger = logging.getLogger(__name__)

# Bucket names
BUCKET_DATASETS = STORAGE_BUCKETS["user_datasets"]
BUCKET_SYNTHETIC = STORAGE_BUCKETS["synthetic_outputs"]
BUCKET_TEMP = STORAGE_BUCKETS["temp_files"]


def upload_user_dataset_bytes(user_id: str, filename: str, raw_bytes: bytes) -> str:
    """
    Upload a user dataset file to Supabase Storage using raw bytes.
    
    Args:
        user_id: UUID of the user
        filename: Original filename
        raw_bytes: File content as raw bytes (NOT BytesIO, NOT file object)
        
    Returns:
        Storage path (e.g., "{user_id}/original/{filename}")
        
    Raises:
        Exception: If upload fails
    """
    from services.supabase_service import StorageService
    
    # Construct storage path: {user_id}/original/{filename}
    path = f"{user_id}/original/{filename}"
    
    try:
        # Ensure raw_bytes is actually bytes
        if not isinstance(raw_bytes, bytes):
            if hasattr(raw_bytes, 'read'):  # It's a file-like object (BytesIO)
                raw_bytes = raw_bytes.read()
            else:
                raise ValueError(f"raw_bytes must be bytes, got {type(raw_bytes)}")
        
        # Determine content type from filename
        content_type = "text/csv"
        if filename.endswith(('.xlsx', '.xls')):
            content_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        elif filename.endswith('.json'):
            content_type = "application/json"
        elif filename.endswith('.txt'):
            content_type = "text/plain"
        
        # Use StorageService to upload raw bytes
        storage_service = StorageService()
        storage_service.upload_bytes(
            bucket=BUCKET_DATASETS,
            path=path,
            raw_bytes=raw_bytes,
            content_type=content_type
        )
        
        logger.info(f"Uploaded dataset: {path} ({len(raw_bytes)} bytes)")
        return path
        
    except Exception as e:
        logger.error(f"Upload failed for {path}: {e}")
        raise Exception(f"Storage upload failed: {str(e)}")


def upload_synthetic_output(user_id: str, job_id: str, filename: str, file_bytes: bytes) -> str:
    """
    Upload a synthetic data output file to Supabase Storage.
    
    Args:
        user_id: UUID of the user
        job_id: UUID of the synthetic job
        filename: Output filename
        file_bytes: File content as bytes
        
    Returns:
        Storage path (e.g., "{user_id}/synthetic/{job_id}/{filename}")
        
    Raises:
        Exception: If upload fails
    """
    # Construct storage path: {user_id}/synthetic/{job_id}/{filename}
    path = f"{user_id}/synthetic/{job_id}/{filename}"
    
    try:
        upload_file_to_storage(
            bucket=BUCKET_SYNTHETIC,
            path=path,
            file_bytes=file_bytes,
            content_type="text/csv",
            upsert=True
        )
        
        logger.info(f"Uploaded synthetic output: {path}")
        return path
        
    except Exception as e:
        logger.error(f"Upload failed for {path}: {e}")
        raise Exception(f"Storage upload failed: {str(e)}")


def get_signed_download_url(
    user_id: str,
    path: str,
    expires_in: int = 3600,
    bucket: Optional[str] = None
) -> str:
    """
    Generate a signed URL for downloading a file.
    
    Args:
        user_id: UUID of the user (for path validation)
        path: Storage path (full path including user_id)
        expires_in: Expiration time in seconds (default: 1 hour)
        bucket: Bucket name (defaults to datasets bucket)
        
    Returns:
        Signed URL string
        
    Raises:
        Exception: If URL generation fails
    """
    if bucket is None:
        bucket = BUCKET_DATASETS
    
    try:
        signed_url = get_signed_url(
            bucket=bucket,
            path=path,
            expires_in=expires_in
        )
        return signed_url
    except Exception as e:
        logger.error(f"Failed to generate signed URL for {path}: {e}")
        raise Exception(f"Signed URL generation failed: {str(e)}")


def download_user_dataset(path: str) -> bytes:
    """
    Download a dataset file from storage.
    
    Args:
        path: Storage path (full path)
        
    Returns:
        File content as bytes
        
    Raises:
        Exception: If download fails
    """
    try:
        return download_file_from_storage(BUCKET_DATASETS, path)
    except Exception as e:
        logger.error(f"Failed to download dataset {path}: {e}")
        raise Exception(f"Download failed: {str(e)}")


def download_synthetic_output(path: str) -> bytes:
    """
    Download a synthetic output file from storage.
    
    Args:
        path: Storage path (full path)
        
    Returns:
        File content as bytes
        
    Raises:
        Exception: If download fails
    """
    try:
        return download_file_from_storage(BUCKET_SYNTHETIC, path)
    except Exception as e:
        logger.error(f"Failed to download synthetic output {path}: {e}")
        raise Exception(f"Download failed: {str(e)}")


# Alias functions for consistency with plan requirements
def load_dataset_from_supabase(path: str) -> bytes:
    """
    Alias for download_user_dataset.
    Load dataset from Supabase storage.
    
    Args:
        path: Storage path
        
    Returns:
        File content as bytes
    """
    return download_user_dataset(path)


def save_synthetic_to_supabase(
    df: 'pd.DataFrame',
    user_id: str,
    job_id: str
) -> str:
    """
    Alias for saving synthetic DataFrame to Supabase.
    Note: This function requires pandas DataFrame, so import pandas if needed.
    
    Args:
        df: Synthetic DataFrame
        user_id: UUID of the user
        job_id: UUID of the job
        
    Returns:
        Storage path
    """
    import pandas as pd
    csv_bytes = df.to_csv(index=False).encode('utf-8')
    return upload_synthetic_output(
        user_id=user_id,
        job_id=job_id,
        filename="synthetic_data.csv",
        file_bytes=csv_bytes
    )