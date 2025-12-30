# backend/services/supabase_service.py
"""
Supabase service layer for database operations.
All functions use service role key (bypasses RLS) for server-side operations.
This file is Supabase Python v2 compatible (no .select() chained after insert/update).
"""
import json
import logging
import os
import tempfile
from typing import Optional, Dict, Any, List
from datetime import datetime, timedelta

from core.supabase_client import supabase, STORAGE_BUCKETS, SIGNED_URL_EXPIRES_IN

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _extract_first(res: Any) -> Optional[Dict[str, Any]]:
    """Safely extract the first item from a supabase response object."""
    try:
        if hasattr(res, "data") and res.data:
            # res.data may be list-like
            if isinstance(res.data, (list, tuple)) and len(res.data) > 0:
                return res.data[0]
            # sometimes data is already a dict
            if isinstance(res.data, dict):
                return res.data
    except Exception:
        pass
    return None

def _ensure_result_or_raise(res: Any, context: str = "DB operation"):
    """Ensure response contains data, otherwise raise with helpful message."""
    item = _extract_first(res)
    if item:
        return item
    # Try to extract error message
    err = None
    try:
        if hasattr(res, "error") and res.error:
            err = getattr(res, "error")
    except Exception:
        err = None
    msg = f"{context} returned no data"
    if err:
        msg = f"{context} failed: {err}"
    logger.error(msg)
    raise Exception(msg)

# ---------------------------------------------------------------------------
# DATASET OPERATIONS
# ---------------------------------------------------------------------------

def create_dataset(
    user_id: str,
    name: str,
    file_path: str,
    rows: Optional[int] = None,
    cols: Optional[int] = None,
    schema_json: Optional[Dict[str, Any]] = None,
    size_bytes: Optional[int] = None,
    table_group_id: Optional[str] = None,
    table_name: Optional[str] = None,
    project_id: Optional[str] = None
) -> Dict[str, Any]:
    payload = {
        "user_id": user_id,
        "name": name,
        "file_path": file_path,
        "storage_path": file_path,
        "rows": rows,
        "cols": cols,
        "schema_json": schema_json or {},
        "size_bytes": size_bytes,
        "project_id": project_id
    }
    if table_group_id:
        payload["table_group_id"] = table_group_id
    if table_name:
        payload["table_name"] = table_name

    try:
        res = supabase.table("datasets").insert(payload).execute()
        return _ensure_result_or_raise(res, "create_dataset")
    except Exception as e:
        logger.error("Failed to create dataset record: %s", e)
        raise

def get_dataset(dataset_id: str) -> Optional[Dict[str, Any]]:
    try:
        res = supabase.table("datasets").select("*").eq("id", dataset_id).limit(1).execute()
        return _extract_first(res)
    except Exception as e:
        logger.error("Failed to get dataset %s: %s", dataset_id, e)
        return None

def create_dataset_group(
    user_id: str,
    name: str,
    relations: Dict[str, Any]
) -> Dict[str, Any]:
    payload = {"user_id": user_id, "name": name, "relations": relations}
    try:
        res = supabase.table("dataset_groups").insert(payload).execute()
        return _ensure_result_or_raise(res, "create_dataset_group")
    except Exception as e:
        logger.error("Failed to create dataset group: %s", e)
        raise

def get_dataset_group(group_id: str) -> Optional[Dict[str, Any]]:
    try:
        res = supabase.table("dataset_groups").select("*").eq("id", group_id).limit(1).execute()
        return _extract_first(res)
    except Exception as e:
        logger.error("Failed to get dataset group %s: %s", group_id, e)
        return None

def get_tables_by_group_id(table_group_id: str) -> List[Dict[str, Any]]:
    try:
        res = supabase.table("datasets").select("*").eq("table_group_id", table_group_id).execute()
        return res.data if hasattr(res, "data") and res.data else []
    except Exception as e:
        logger.error("Failed to get tables for group %s: %s", table_group_id, e)
        return []

def list_user_datasets(user_id: str, limit: int = 50) -> List[Dict[str, Any]]:
    try:
        res = (
            supabase.table("datasets")
            .select("*")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return res.data if hasattr(res, "data") and res.data else []
    except Exception as e:
        logger.error("Failed to list datasets for user %s: %s", user_id, e)
        return []

# ---------------------------------------------------------------------------
# SYNTHETIC JOB OPERATIONS
# ---------------------------------------------------------------------------
def save_synthetic_job(
    user_id: str,
    dataset_id: Optional[str],
    intent_json: Dict[str, Any],
    model_used: Optional[str] = None,
    project_id: Optional[str] = None,
    action: str = "generate",
    rows_requested: Optional[int] = None,
    dataset_table_id: Optional[str] = None,
    model_params: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    payload = {
        "user_id": user_id,
        "dataset_id": dataset_id,
        "intent_json": intent_json,
        "status": "queued",
        "model_used": model_used,
        "model_name": model_used,
        "project_id": project_id,
        "action": action,
        "rows_requested": rows_requested,
        "dataset_table_id": dataset_table_id,
        "model_params": model_params
    }
    try:
        res = supabase.table("synthetic_jobs").insert(payload).execute()
        return _ensure_result_or_raise(res, "save_synthetic_job")
    except Exception as e:
        logger.error("Failed to create synthetic job: %s", e)
        raise

def update_job_status(
    job_id: str,
    status: str,
    result_file_path: Optional[str] = None,
    error_text: Optional[str] = None,
    rows: Optional[int] = None,
    model_used: Optional[str] = None
) -> Dict[str, Any]:
    payload: Dict[str, Any] = {"status": status}
    if result_file_path:
        payload["result_file_path"] = result_file_path
    if error_text:
        payload["error_text"] = error_text
    if rows is not None:
        payload["rows"] = rows
    if model_used:
        payload["model_used"] = model_used
        payload["model_name"] = model_used

    now = datetime.utcnow().isoformat()
    if status == "running":
        payload["started_at"] = now
    elif status in ("success", "failed"):
        payload["finished_at"] = now

    try:
        res = (
            supabase.table("synthetic_jobs")
            .update(payload)
            .eq("id", job_id)
            .execute()
        )
        return _ensure_result_or_raise(res, f"update_job_status {job_id}")
    except Exception as e:
        logger.error("Failed to update job %s: %s", job_id, e)
        raise

def get_synthetic_job(job_id: str) -> Optional[Dict[str, Any]]:
    try:
        res = supabase.table("synthetic_jobs").select("*").eq("id", job_id).limit(1).execute()
        return _extract_first(res)
    except Exception as e:
        logger.error("Failed to get job %s: %s", job_id, e)
        return None

def list_user_jobs(user_id: str, limit: int = 50) -> List[Dict[str, Any]]:
    try:
        res = (
            supabase.table("synthetic_jobs")
            .select("*")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return res.data if hasattr(res, "data") and res.data else []
    except Exception as e:
        logger.error("Failed to list jobs for user %s: %s", user_id, e)
        return []

# ---------------------------------------------------------------------------
# STORAGE OPERATIONS
# ---------------------------------------------------------------------------
def get_signed_url(bucket: str, path: str, expires_in: int = SIGNED_URL_EXPIRES_IN) -> str:
    try:
        res = supabase.storage.from_(bucket).create_signed_url(path, expires_in)
        # res may be dict-like: {'signed_url': '...', 'publicUrl': '...'} or similar
        if isinstance(res, dict):
            return res.get("signed_url") or res.get("signedURL") or res.get("signedUrl") or res.get("url") or ""
        if isinstance(res, str):
            return res
        raise Exception("Invalid response from create_signed_url")
    except Exception as e:
        logger.error("Failed to create signed URL for %s/%s: %s", bucket, path, e)
        raise

class StorageService:
    """
    StorageService for Supabase Storage uploads/downloads.
    This writes bytes to a temporary file and uploads via file path because the
    Supabase Python client expects a file path for `upload`.
    """
    def __init__(self, client=None):
        self.client = client or supabase

    def upload_bytes(
        self,
        bucket: str,
        path: str,
        raw_bytes: bytes,
        content_type: str = "application/octet-stream"
    ) -> Dict[str, Any]:
        try:
            logger.info(f"StorageService.upload_bytes called: bucket={bucket}, path={path}, size={len(raw_bytes) if isinstance(raw_bytes, (bytes, bytearray)) else 'unknown'}")
            
            if not isinstance(raw_bytes, (bytes, bytearray)):
                if hasattr(raw_bytes, "read"):
                    raw_bytes = raw_bytes.read()
                else:
                    raise ValueError(f"raw_bytes must be bytes, got {type(raw_bytes)}")

            # Write to temp file
            tmp_path = None
            try:
                with tempfile.NamedTemporaryFile(delete=False, mode="wb") as tmp_file:
                    tmp_file.write(raw_bytes)
                    tmp_path = tmp_file.name
                    tmp_file.flush()
                    os.fsync(tmp_file.fileno())

                if not tmp_path or not os.path.exists(tmp_path):
                    raise Exception("Temporary file creation failed")

                abs_tmp = os.path.abspath(tmp_path)
                logger.debug("Uploading temporary file %s -> %s/%s", abs_tmp, bucket, path)

                # file_options headers should be simple key-values; keep simple
                file_options = {"content-type": content_type, "x-upsert": "true"}

                res = self.client.storage.from_(bucket).upload(path, abs_tmp, file_options)
                logger.info(f"Supabase storage response: {res}")
                
                # res may be dict with data / error or similar
                if hasattr(res, "error") and res.error:
                    logger.error(f"Supabase upload error attribute: {res.error}")
                    raise Exception(f"Supabase upload error: {res.error}")
                
                # Check if response is dict with error key
                if isinstance(res, dict) and res.get("error"):
                    logger.error(f"Supabase upload error in dict: {res.get('error')}")
                    raise Exception(f"Supabase upload error: {res.get('error')}")
                    
                logger.info(f"✅ Upload successful to {bucket}/{path}")
                return res
            finally:
                # cleanup - close file handle first, then delete
                if tmp_path and os.path.exists(tmp_path):
                    try:
                        import time
                        time.sleep(0.1)  # Brief delay to ensure file handle is released
                        os.unlink(tmp_path)
                    except Exception as cleanup_error:
                        logger.debug("Failed to remove temp file %s: %s", tmp_path, cleanup_error)
        except Exception as e:
            logger.error("Failed to upload file to %s/%s: %s", bucket, path, e)
            raise

    def get_public_url(self, bucket: str, path: str) -> str:
        try:
            res = self.client.storage.from_(bucket).get_public_url(path)
            if isinstance(res, dict):
                # Keep multiple key checks for compatibility
                return res.get("publicUrl") or res.get("public_url") or res.get("url") or ""
            # some clients return object, so attempt attr access
            if hasattr(res, "data") and isinstance(res.data, dict):
                return res.data.get("publicUrl") or res.data.get("public_url") or res.data.get("url") or ""
            return ""
        except Exception as e:
            logger.error("Failed to get public URL for %s/%s: %s", bucket, path, e)
            raise

def upload_file_to_storage(
    bucket: str,
    path: str,
    file_bytes: bytes,
    content_type: str = "text/csv",
    upsert: bool = False
) -> Dict[str, Any]:
    service = StorageService()
    return service.upload_bytes(bucket, path, file_bytes, content_type)

def download_file_from_storage(bucket: str, path: str) -> bytes:
    try:
        res = supabase.storage.from_(bucket).download(path)
        # response may be bytes or dict; try to handle both
        if isinstance(res, (bytes, bytearray)):
            return bytes(res)
        if isinstance(res, dict):
            # older client might return { "data": b"..." } or { "content": b"..." }
            if "data" in res and isinstance(res["data"], (bytes, bytearray)):
                return bytes(res["data"])
            if "content" in res and isinstance(res["content"], (bytes, bytearray)):
                return bytes(res["content"])
        raise Exception("Unexpected download response format")
    except Exception as e:
        logger.error("Failed to download file from %s/%s: %s", bucket, path, e)
        raise

# ---------------------------------------------------------------------------
# CHAT HISTORY OPERATIONS
# ---------------------------------------------------------------------------
def save_chat_message(
    session_id: str,
    user_id: Optional[str],
    role: str,
    message: str,
    metadata: Optional[Dict[str, Any]] = None
) -> Optional[Dict[str, Any]]:
    """Persist a chat message to the messages table."""
    payload: Dict[str, Any] = {
        "session_id": session_id,
        "user_id": user_id,
        "role": role,
        "content": message,
    }
    if metadata:
        payload["metadata"] = metadata
    try:
        res = supabase.table("messages").insert(payload).execute()
        return _extract_first(res)
    except Exception as e:
        logger.error("Failed to save chat message: %s", e)
        return None

def get_chat_history(session_id: str, limit: int = 100) -> List[Dict[str, Any]]:
    """Return recent messages for a session from the messages table."""
    try:
        res = (
            supabase.table("messages")
            .select("role, content")
            .eq("session_id", session_id)
            .order("created_at", desc=False)
            .limit(limit)
            .execute()
        )
        return res.data if hasattr(res, "data") and res.data else []
    except Exception as e:
        logger.error("Failed to get chat history for session %s: %s", session_id, e)
        return []

# ---------------------------------------------------------------------------
# QUOTA ENFORCEMENT
# ---------------------------------------------------------------------------
def enforce_quotas(user_id: str, limit_per_day: int = 100) -> bool:
    try:
        cutoff_time = (datetime.utcnow() - timedelta(days=1)).isoformat()
        res = (
            supabase.table("synthetic_jobs")
            .select("id")
            .eq("user_id", user_id)
            .gte("created_at", cutoff_time)
            .execute()
        )
        count = len(res.data) if hasattr(res, "data") and res.data else 0
        if count >= limit_per_day:
            logger.warning("User %s exceeded quota: %d/%d", user_id, count, limit_per_day)
            return False
        return True
    except Exception as e:
        logger.error("Quota check failed for user %s: %s", user_id, e)
        return True

# ---------------------------------------------------------------------------
# SYNTHETIC FILES OPERATIONS
# ---------------------------------------------------------------------------
def create_synthetic_file(
    job_id: str,
    file_path: str,
    file_type: Optional[str] = None,
    file_size: Optional[int] = None,
    bucket_name: str = "synthetic-outputs",
    filename: Optional[str] = None,
    rows: Optional[int] = None,
    columns: Optional[List[Dict[str, Any]]] = None,
    user_id: Optional[str] = None
) -> Dict[str, Any]:
    payload = {
        "job_id": job_id,
        "file_path": file_path,
        "storage_path": file_path,
        "file_type": file_type,
        "file_size": file_size,
        "bucket_name": bucket_name,
        "filename": filename,
        "rows": rows,
        "columns": columns,
        "user_id": user_id
    }
    try:
        res = supabase.table("synthetic_files").insert(payload).execute()
        return _ensure_result_or_raise(res, "create_synthetic_file")
    except Exception as e:
        logger.error("Failed to create synthetic file record: %s", e)
        raise

def get_synthetic_files(job_id: str) -> List[Dict[str, Any]]:
    try:
        res = (
            supabase.table("synthetic_files")
            .select("*")
            .eq("job_id", job_id)
            .order("created_at", desc=True)
            .execute()
        )
        return res.data if hasattr(res, "data") and res.data else []
    except Exception as e:
        logger.error("Failed to get synthetic files for job %s: %s", job_id, e)
        return []

# ---------------------------------------------------------------------------
# PROJECT OPERATIONS
# ---------------------------------------------------------------------------
def create_project(user_id: str, name: str, description: Optional[str] = None) -> Dict[str, Any]:
    payload = {"user_id": user_id, "name": name, "description": description}
    try:
        res = supabase.table("projects").insert(payload).execute()
        return _ensure_result_or_raise(res, "create_project")
    except Exception as e:
        logger.error("Failed to create project: %s", e)
        raise

def list_user_projects(user_id: str, limit: int = 50) -> List[Dict[str, Any]]:
    try:
        res = (
            supabase.table("projects")
            .select("*")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return res.data if hasattr(res, "data") and res.data else []
    except Exception as e:
        logger.error("Failed to list projects for user %s: %s", user_id, e)
        return []

# ---------------------------------------------------------------------------
# VISUAL ITEMS OPERATIONS
# ---------------------------------------------------------------------------
def create_visual_item(
    dataset_id: str,
    storage_path: str,
    filename: Optional[str] = None,
    mime: Optional[str] = None,
    labels: Optional[List[Dict[str, Any]]] = None,
    width: Optional[int] = None,
    height: Optional[int] = None
) -> Dict[str, Any]:
    payload = {
        "dataset_id": dataset_id,
        "storage_path": storage_path,
        "filename": filename,
        "mime": mime,
        "labels": labels or [],
        "width": width,
        "height": height
    }
    try:
        res = supabase.table("visual_items").insert(payload).execute()
        return _ensure_result_or_raise(res, "create_visual_item")
    except Exception as e:
        logger.error("Failed to create visual item: %s", e)
        raise

def list_visual_items(dataset_id: str, limit: int = 1000) -> List[Dict[str, Any]]:
    try:
        res = (
            supabase.table("visual_items")
            .select("*")
            .eq("dataset_id", dataset_id)
            .order("created_at", desc=False)
            .limit(limit)
            .execute()
        )
        return res.data if hasattr(res, "data") and res.data else []
    except Exception as e:
        logger.error("Failed to list visual items: %s", e)
        return []

# ---------------------------------------------------------------------------
# VALIDATION & BIAS REPORTS
# ---------------------------------------------------------------------------
def create_validation_report(job_id: str, report: Dict[str, Any], overall_score: Optional[float] = None) -> Dict[str, Any]:
    payload = {"job_id": job_id, "report": report, "overall_score": overall_score}
    try:
        res = supabase.table("validation_reports").insert(payload).execute()
        return _ensure_result_or_raise(res, "create_validation_report")
    except Exception as e:
        logger.error("Failed to create validation report: %s", e)
        raise

def create_bias_report(job_id: str, report: Dict[str, Any], overall_bias_score: Optional[float] = None) -> Dict[str, Any]:
    payload = {"job_id": job_id, "report": report, "overall_bias_score": overall_bias_score}
    try:
        res = supabase.table("bias_reports").insert(payload).execute()
        return _ensure_result_or_raise(res, "create_bias_report")
    except Exception as e:
        logger.error("Failed to create bias report: %s", e)
        raise

def get_validation_report(job_id: str) -> Optional[Dict[str, Any]]:
    try:
        res = supabase.table("validation_reports").select("*").eq("job_id", job_id).limit(1).execute()
        return _extract_first(res)
    except Exception as e:
        logger.error("Failed to get validation report: %s", e)
        return None

def get_bias_report(job_id: str) -> Optional[Dict[str, Any]]:
    try:
        res = supabase.table("bias_reports").select("*").eq("job_id", job_id).limit(1).execute()
        return _extract_first(res)
    except Exception as e:
        logger.error("Failed to get bias report: %s", e)
        return None

# ---------------------------------------------------------------------------
# PROMPTS OPERATIONS
# ---------------------------------------------------------------------------
def create_prompt(
    created_by: str,
    name: str,
    prompt_text: str,
    project_id: Optional[str] = None,
    description: Optional[str] = None,
    variables: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    payload = {
        "created_by": created_by,
        "name": name,
        "prompt_text": prompt_text,
        "project_id": project_id,
        "description": description,
        "variables": variables or {}
    }
    try:
        res = supabase.table("prompts").insert(payload).execute()
        return _ensure_result_or_raise(res, "create_prompt")
    except Exception as e:
        logger.error("Failed to create prompt: %s", e)
        raise

def list_prompts(user_id: str, project_id: Optional[str] = None, limit: int = 100) -> List[Dict[str, Any]]:
    try:
        query = supabase.table("prompts").select("*").eq("created_by", user_id)
        if project_id:
            query = query.eq("project_id", project_id)
        res = query.order("created_at", desc=True).limit(limit).execute()
        return res.data if hasattr(res, "data") and res.data else []
    except Exception as e:
        logger.error("Failed to list prompts: %s", e)
        return []
