# services/supabase_service.py
"""
Supabase service layer for database operations.
All functions use service role key (bypasses RLS) for server-side operations.
"""
import json
import logging
from typing import Optional, Dict, Any, List
from datetime import datetime, timedelta
from core.supabase_client import supabase, STORAGE_BUCKETS, SIGNED_URL_EXPIRES_IN

logger = logging.getLogger(__name__)

# ============================================================================
# DATASET OPERATIONS
# ============================================================================

def create_dataset(
    user_id: str,
    name: str,
    file_path: str,
    rows: Optional[int] = None,
    cols: Optional[int] = None,
    schema_json: Optional[Dict[str, Any]] = None,
    size_bytes: Optional[int] = None,
    table_group_id: Optional[str] = None,
    table_name: Optional[str] = None
) -> Dict[str, Any]:
    """
    Create a dataset record in the database.
    
    Args:
        user_id: UUID of the user
        name: Dataset name/filename
        file_path: Storage path (e.g., "{user_id}/original/{filename}")
        rows: Number of rows
        cols: Number of columns
        schema_json: Schema information as JSON
        size_bytes: File size in bytes
        table_group_id: UUID of table group (for multi-table datasets)
        table_name: Name of table within group (for multi-table datasets)
        
    Returns:
        Created dataset record
        
    Raises:
        Exception: If database operation fails
    """
    payload = {
        "user_id": user_id,
        "name": name,
        "file_path": file_path,
        "rows": rows,
        "cols": cols,
        "schema_json": schema_json or {},
        "size_bytes": size_bytes
    }
    
    if table_group_id:
        payload["table_group_id"] = table_group_id
    if table_name:
        payload["table_name"] = table_name
    
    try:
        res = supabase.table("datasets").insert(payload).select("*").execute()
        if hasattr(res, 'data') and res.data:
            logger.info(f"Created dataset record: {res.data[0].get('id')}")
            return res.data[0]
        else:
            raise Exception("No data returned from insert")
    except Exception as e:
        logger.error(f"Failed to create dataset record: {e}")
        raise Exception(f"Database error: {str(e)}")


def get_dataset(dataset_id: str) -> Optional[Dict[str, Any]]:
    """
    Get a dataset by ID.
    
    Args:
        dataset_id: UUID of the dataset
        
    Returns:
        Dataset record or None if not found
    """
    try:
        res = supabase.table("datasets").select("*").eq("id", dataset_id).limit(1).execute()
        if hasattr(res, 'data') and res.data:
            return res.data[0]
        return None
    except Exception as e:
        logger.error(f"Failed to get dataset {dataset_id}: {e}")
        return None


def create_dataset_group(
    user_id: str,
    name: str,
    relations: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Create a dataset group record for multi-table datasets.
    
    Args:
        user_id: UUID of the user
        name: Name of the dataset group
        relations: Relations JSON with PK/FK structure
        
    Returns:
        Created dataset group record
        
    Raises:
        Exception: If database operation fails
    """
    payload = {
        "user_id": user_id,
        "name": name,
        "relations": relations
    }
    
    try:
        res = supabase.table("dataset_groups").insert(payload).select("*").execute()
        if hasattr(res, 'data') and res.data:
            logger.info(f"Created dataset group: {res.data[0].get('id')}")
            return res.data[0]
        else:
            raise Exception("No data returned from insert")
    except Exception as e:
        logger.error(f"Failed to create dataset group: {e}")
        raise Exception(f"Database error: {str(e)}")


def get_dataset_group(group_id: str) -> Optional[Dict[str, Any]]:
    """
    Get a dataset group by ID.
    
    Args:
        group_id: UUID of the dataset group
        
    Returns:
        Dataset group record or None if not found
    """
    try:
        res = supabase.table("dataset_groups").select("*").eq("id", group_id).limit(1).execute()
        if hasattr(res, 'data') and res.data:
            return res.data[0]
        return None
    except Exception as e:
        logger.error(f"Failed to get dataset group {group_id}: {e}")
        return None


def get_tables_by_group_id(table_group_id: str) -> List[Dict[str, Any]]:
    """
    Get all datasets (tables) belonging to a table group.
    
    Args:
        table_group_id: UUID of the table group
        
    Returns:
        List of dataset records
    """
    try:
        res = supabase.table("datasets")\
            .select("*")\
            .eq("table_group_id", table_group_id)\
            .execute()
        if hasattr(res, 'data') and res.data:
            return res.data
        return []
    except Exception as e:
        logger.error(f"Failed to get tables for group {table_group_id}: {e}")
        return []


def list_user_datasets(user_id: str, limit: int = 50) -> List[Dict[str, Any]]:
    """
    List all datasets for a user.
    
    Args:
        user_id: UUID of the user
        limit: Maximum number of results
        
    Returns:
        List of dataset records
    """
    try:
        res = supabase.table("datasets")\
            .select("*")\
            .eq("user_id", user_id)\
            .order("created_at", desc=True)\
            .limit(limit)\
            .execute()
        return res.data if hasattr(res, 'data') and res.data else []
    except Exception as e:
        logger.error(f"Failed to list datasets for user {user_id}: {e}")
        return []


# ============================================================================
# SYNTHETIC JOB OPERATIONS
# ============================================================================

def save_synthetic_job(
    user_id: str,
    dataset_id: Optional[str],
    intent_json: Dict[str, Any],
    model_used: Optional[str] = None
) -> Dict[str, Any]:
    """
    Create a synthetic generation job record.
    
    Args:
        user_id: UUID of the user
        dataset_id: UUID of the source dataset (optional)
        intent_json: Intent/parameters for generation
        model_used: Model name (optional)
        
    Returns:
        Created job record
        
    Raises:
        Exception: If database operation fails
    """
    payload = {
        "user_id": user_id,
        "dataset_id": dataset_id,
        "intent_json": intent_json,
        "status": "queued",
        "model_used": model_used
    }
    
    try:
        res = supabase.table("synthetic_jobs").insert(payload).select("*").execute()
        if hasattr(res, 'data') and res.data:
            logger.info(f"Created synthetic job: {res.data[0].get('id')}")
            return res.data[0]
        else:
            raise Exception("No data returned from insert")
    except Exception as e:
        logger.error(f"Failed to create synthetic job: {e}")
        raise Exception(f"Database error: {str(e)}")


def update_job_status(
    job_id: str,
    status: str,
    result_file_path: Optional[str] = None,
    validation: Optional[Dict[str, Any]] = None,
    bias_report: Optional[Dict[str, Any]] = None,
    error_text: Optional[str] = None,
    rows: Optional[int] = None,
    model_used: Optional[str] = None
) -> Dict[str, Any]:
    """
    Update synthetic job status and related fields.
    
    Args:
        job_id: UUID of the job
        status: New status (queued/running/success/failed)
        result_file_path: Path to result file (optional)
        validation: Validation results (optional)
        bias_report: Bias analysis results (optional)
        error_text: Error message if failed (optional)
        rows: Number of generated rows (optional)
        model_used: Model name (optional)
        
    Returns:
        Updated job record
        
    Raises:
        Exception: If database operation fails
    """
    payload: Dict[str, Any] = {"status": status}
    
    if result_file_path:
        payload["result_file_path"] = result_file_path
    if validation is not None:
        payload["validation"] = validation
    if bias_report is not None:
        payload["bias_report"] = bias_report
    if error_text:
        payload["error_text"] = error_text
    if rows is not None:
        payload["rows"] = rows
    if model_used:
        payload["model_used"] = model_used
    
    # Set timestamps based on status
    now = datetime.utcnow().isoformat()
    if status == "running":
        payload["started_at"] = now
    elif status in ("success", "failed"):
        payload["finished_at"] = now
    
    try:
        res = supabase.table("synthetic_jobs")\
            .update(payload)\
            .eq("id", job_id)\
            .select("*")\
            .execute()
        if hasattr(res, 'data') and res.data:
            logger.info(f"Updated job {job_id} to status {status}")
            return res.data[0]
        else:
            raise Exception("No data returned from update")
    except Exception as e:
        logger.error(f"Failed to update job {job_id}: {e}")
        raise Exception(f"Database error: {str(e)}")


def get_synthetic_job(job_id: str) -> Optional[Dict[str, Any]]:
    """
    Get a synthetic job by ID.
    
    Args:
        job_id: UUID of the job
        
    Returns:
        Job record or None if not found
    """
    try:
        res = supabase.table("synthetic_jobs").select("*").eq("id", job_id).limit(1).execute()
        if hasattr(res, 'data') and res.data:
            return res.data[0]
        return None
    except Exception as e:
        logger.error(f"Failed to get job {job_id}: {e}")
        return None


def list_user_jobs(user_id: str, limit: int = 50) -> List[Dict[str, Any]]:
    """
    List all synthetic jobs for a user.
    
    Args:
        user_id: UUID of the user
        limit: Maximum number of results
        
    Returns:
        List of job records
    """
    try:
        res = supabase.table("synthetic_jobs")\
            .select("*")\
            .eq("user_id", user_id)\
            .order("created_at", desc=True)\
            .limit(limit)\
            .execute()
        return res.data if hasattr(res, 'data') and res.data else []
    except Exception as e:
        logger.error(f"Failed to list jobs for user {user_id}: {e}")
        return []


# ============================================================================
# STORAGE OPERATIONS
# ============================================================================

def get_signed_url(
    bucket: str,
    path: str,
    expires_in: int = SIGNED_URL_EXPIRES_IN
) -> str:
    """
    Generate a signed URL for file access.
    
    Args:
        bucket: Storage bucket name
        path: File path within bucket
        expires_in: Expiration time in seconds (default: 1 hour)
        
    Returns:
        Signed URL string
        
    Raises:
        Exception: If URL generation fails
    """
    try:
        res = supabase.storage.from_(bucket).create_signed_url(path, expires_in)
        if isinstance(res, dict):
            # Handle different response formats
            signed_url = res.get("signedURL") or res.get("signedUrl") or res.get("url")
            if signed_url:
                return signed_url
        elif isinstance(res, str):
            return res
        
        raise Exception("Invalid response format from signed URL creation")
    except Exception as e:
        logger.error(f"Failed to create signed URL for {bucket}/{path}: {e}")
        raise Exception(f"Storage error: {str(e)}")


class StorageService:
    """
    Clean storage service for Supabase Storage.
    Uses raw bytes ONLY - never wraps in BytesIO.
    """
    
    def __init__(self, client=None):
        """Initialize with Supabase client."""
        self.client = client or supabase
    
    def upload_bytes(
        self,
        bucket: str,
        path: str,
        raw_bytes: bytes,
        content_type: str = "application/octet-stream"
    ) -> Dict[str, Any]:
        """
        Upload raw bytes to Supabase Storage.
        
        Args:
            bucket: Storage bucket name
            path: File path within bucket
            raw_bytes: Raw file bytes (NOT BytesIO, NOT file object)
            content_type: MIME type
            
        Returns:
            Upload result
            
        Raises:
            Exception: If upload fails
        """
        import tempfile
        import os
        
        try:
            # Ensure we have raw bytes, not BytesIO or file object
            if not isinstance(raw_bytes, bytes):
                if hasattr(raw_bytes, 'read'):
                    # It's a file-like object - read it
                    raw_bytes = raw_bytes.read()
                else:
                    raise ValueError(f"raw_bytes must be bytes, got {type(raw_bytes)}")
            
            # file_options should only contain metadata headers (strings/bytes, not booleans)
            # upsert must be passed as a string header "x-upsert": "true", not as a boolean
            file_options = {
                "content-type": content_type,
                "x-upsert": "true"  # Upsert as string header, not boolean
            }
            
            # Supabase Python client's upload() method calls open(file, "rb")
            # which means it expects a file path (str), not bytes or BytesIO
            # Solution: Write bytes to temporary file, upload file path, then delete temp file
            tmp_path = None
            try:
                # Create temporary file and write bytes
                # Use delete=False so we can control when it's deleted
                with tempfile.NamedTemporaryFile(delete=False, mode='wb') as tmp_file:
                    tmp_file.write(raw_bytes)
                    tmp_path = tmp_file.name
                    # Ensure file is flushed and closed
                    tmp_file.flush()
                    os.fsync(tmp_file.fileno())
                
                # Verify temp file exists and has content
                if not os.path.exists(tmp_path):
                    raise Exception("Temporary file was not created")
                
                file_size = os.path.getsize(tmp_path)
                if file_size != len(raw_bytes):
                    raise Exception(f"Temporary file size mismatch: {file_size} != {len(raw_bytes)}")
                
                # Convert to absolute path (important for Windows)
                tmp_path = os.path.abspath(tmp_path)
                
                logger.debug(f"Uploading from temp file: {tmp_path} (size: {file_size} bytes)")
                
                # Upload from temporary file path (Supabase will open and read it)
                # Pass the path as a string - Supabase will call open(tmp_path, "rb")
                # All options in file_options must be strings/bytes (headers)
                res = self.client.storage.from_(bucket).upload(path, tmp_path, file_options)
                logger.info(f"Uploaded file to {bucket}/{path} ({len(raw_bytes)} bytes)")
                return res
            finally:
                # Always clean up temporary file
                if tmp_path and os.path.exists(tmp_path):
                    try:
                        os.unlink(tmp_path)
                        logger.debug(f"Cleaned up temp file: {tmp_path}")
                    except Exception as cleanup_error:
                        logger.warning(f"Failed to cleanup temp file {tmp_path}: {cleanup_error}")
        except Exception as e:
            logger.error(f"Failed to upload file to {bucket}/{path}: {e}")
            raise Exception(f"Storage error: {str(e)}")
    
    def get_public_url(self, bucket: str, path: str) -> str:
        """
        Get public URL for a file in storage.
        
        Args:
            bucket: Storage bucket name
            path: File path within bucket
            
        Returns:
            Public URL string
        """
        try:
            return self.client.storage.from_(bucket).get_public_url(path)
        except Exception as e:
            logger.error(f"Failed to get public URL for {bucket}/{path}: {e}")
            raise Exception(f"Storage error: {str(e)}")


# Legacy function for backward compatibility
def upload_file_to_storage(
    bucket: str,
    path: str,
    file_bytes: bytes,
    content_type: str = "text/csv",
    upsert: bool = False
) -> Dict[str, Any]:
    """
    Legacy function - use StorageService.upload_bytes() instead.
    Upload file bytes to Supabase storage.
    """
    service = StorageService()
    return service.upload_bytes(bucket, path, file_bytes, content_type)


def download_file_from_storage(bucket: str, path: str) -> bytes:
    """
    Download file from Supabase storage.
    
    Args:
        bucket: Storage bucket name
        path: File path within bucket
        
    Returns:
        File content as bytes
        
    Raises:
        Exception: If download fails
    """
    try:
        res = supabase.storage.from_(bucket).download(path)
        if isinstance(res, bytes):
            return res
        elif isinstance(res, dict):
            return res.get("content", b"")
        else:
            raise Exception("Unexpected response format")
    except Exception as e:
        logger.error(f"Failed to download file from {bucket}/{path}: {e}")
        raise Exception(f"Storage error: {str(e)}")


# ============================================================================
# CHAT HISTORY OPERATIONS
# ============================================================================

def save_chat_message(
    session_id: str,
    user_id: Optional[str],  # Now nullable
    role: str,
    message: str,
    metadata: Optional[Dict[str, Any]] = None
) -> Optional[Dict[str, Any]]:
    """
    Save a chat message to messages table.
    
    Args:
        session_id: Session identifier (optional, not used in new schema)
        user_id: UUID of the user (can be None for unauthenticated users)
        role: Message role (user/assistant/system)
        message: Message content
        metadata: Additional metadata (optional)
        
    Returns:
        Created chat message record or None if insert fails
        
    Note:
        This function does not raise exceptions - failures are logged but don't crash the app
    """
    payload = {
        "user_id": user_id,  # Can be None
        "role": role,
        "content": message,  # Changed from "message" to "content" to match schema
    }
    
    # Note: metadata field not included as it's not in the messages table schema
    # If you need metadata, add it to the table schema first
    
    try:
        # Try the standard pattern first (with select)
        try:
            res = supabase.table("messages").insert(payload).select("*").execute()
        except AttributeError:
            # If select() is not available, try without it (newer API versions)
            res = supabase.table("messages").insert(payload).execute()
        
        if hasattr(res, 'data') and res.data and len(res.data) > 0:
            return res.data[0]
        else:
            logger.warning("No data returned from insert")
            return None
    except Exception as e:
        logger.error(f"Failed to save chat message: {e}")
        # Don't raise - return None to allow chat to continue
        return None


def get_chat_history(session_id: str, limit: int = 100) -> List[Dict[str, Any]]:
    """
    Get chat history for a session.
    
    Args:
        session_id: Session identifier
        limit: Maximum number of messages
        
    Returns:
        List of chat messages
    """
    try:
        res = supabase.table("chat_history")\
            .select("*")\
            .eq("session_id", session_id)\
            .order("created_at", desc=False)\
            .limit(limit)\
            .execute()
        return res.data if hasattr(res, 'data') and res.data else []
    except Exception as e:
        logger.error(f"Failed to get chat history for session {session_id}: {e}")
        return []


# ============================================================================
# QUOTA ENFORCEMENT
# ============================================================================

def enforce_quotas(user_id: str, limit_per_day: int = 100) -> bool:
    """
    Check if user has quota remaining for synthetic generation.
    
    Args:
        user_id: UUID of the user
        limit_per_day: Maximum jobs per day
        
    Returns:
        True if quota available, False if limit exceeded
        
    Raises:
        Exception: If check fails
    """
    try:
        # Calculate 24 hours ago
        cutoff_time = (datetime.utcnow() - timedelta(days=1)).isoformat()
        
        res = supabase.table("synthetic_jobs")\
            .select("id", count="exact")\
            .eq("user_id", user_id)\
            .gte("created_at", cutoff_time)\
            .execute()
        
        count = len(res.data) if hasattr(res, 'data') and res.data else 0
        
        if count >= limit_per_day:
            logger.warning(f"User {user_id} exceeded quota: {count}/{limit_per_day}")
            return False
        
        return True
    except Exception as e:
        logger.error(f"Quota check failed for user {user_id}: {e}")
        # Fail open - allow operation if check fails
        return True


# ============================================================================
# SYNTHETIC FILES OPERATIONS
# ============================================================================

def create_synthetic_file(
    job_id: str,
    file_path: str,
    file_type: Optional[str] = None,
    file_size: Optional[int] = None
) -> Dict[str, Any]:
    """
    Create a synthetic file record.
    
    Args:
        job_id: UUID of the synthetic job
        file_path: Storage path
        file_type: File type/MIME type (optional)
        file_size: File size in bytes (optional)
        
    Returns:
        Created file record
    """
    payload = {
        "job_id": job_id,
        "file_path": file_path,
        "file_type": file_type,
        "file_size": file_size
    }
    
    try:
        res = supabase.table("synthetic_files").insert(payload).select("*").execute()
        if hasattr(res, 'data') and res.data:
            return res.data[0]
        else:
            raise Exception("No data returned from insert")
    except Exception as e:
        logger.error(f"Failed to create synthetic file record: {e}")
        raise Exception(f"Database error: {str(e)}")


def get_synthetic_files(job_id: str) -> List[Dict[str, Any]]:
    """
    Get all files for a synthetic job.
    
    Args:
        job_id: UUID of the job
        
    Returns:
        List of file records
    """
    try:
        res = supabase.table("synthetic_files")\
            .select("*")\
            .eq("job_id", job_id)\
            .order("created_at", desc=True)\
            .execute()
        return res.data if hasattr(res, 'data') and res.data else []
    except Exception as e:
        logger.error(f"Failed to get synthetic files for job {job_id}: {e}")
        return []
