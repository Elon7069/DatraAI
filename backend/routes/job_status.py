# routes/job_status.py
"""
FastAPI route for checking synthetic generation job status.
Returns job status, result file path, signed URL, and validation scores.
"""

from fastapi import APIRouter, Header, HTTPException, Depends
from typing import Optional
import logging
from services.supabase_service import get_synthetic_job, get_signed_url, list_user_jobs
from core.supabase_client import STORAGE_BUCKETS

router = APIRouter()
logger = logging.getLogger(__name__)


def get_user_from_token(authorization: Optional[str] = Header(None)) -> str:
    """
    Extract and validate user ID from authorization token.
    
    Args:
        authorization: Authorization header value
        
    Returns:
        User ID (UUID string)
        
    Raises:
        HTTPException: If authentication fails
    """
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization header")
    
    try:
        from core.supabase_client import supabase
        token = authorization.replace("Bearer ", "").strip()
        user_response = supabase.auth.get_user(token)
        
        if not user_response or not hasattr(user_response, 'user') or not user_response.user:
            raise HTTPException(status_code=401, detail="Invalid or expired token")
        
        return user_response.user.id
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Authentication error: {e}")
        raise HTTPException(status_code=401, detail="Authentication failed")


@router.get("/job-status/{job_id}")
async def get_job_status(
    job_id: str,
    user_id: str = Depends(get_user_from_token)
):
    """
    Get status of a synthetic generation job.
    
    Args:
        job_id: UUID of the job
        user_id: Extracted from auth token
        
    Returns:
        Job status with signed URL and validation scores
        
    Raises:
        HTTPException: If job not found or access denied
    """
    try:
        job = get_synthetic_job(job_id)
        
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        
        # Verify job belongs to user
        if job.get("user_id") != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        # Generate signed URL for result file if available
        result_url = None
        if job.get("status") == "success" and job.get("result_file_path"):
            try:
                result_url = get_signed_url(
                    bucket=STORAGE_BUCKETS["synthetic_outputs"],
                    path=job["result_file_path"],
                    expires_in=3600  # 1 hour
                )
            except Exception as e:
                logger.warning(f"Failed to generate signed URL: {e}")
        
        # Extract validation and bias reports
        validation = job.get("validation") or {}
        bias_report = job.get("bias_report") or {}
        
        # Check if this is a multi-table job
        table_outputs = validation.get("table_outputs") if isinstance(validation, dict) else None
        
        # Build response with validation and bias details
        response = {
            "job_id": job.get("id"),
            "status": job.get("status"),
            "validation": validation,
            "bias_report": bias_report,
            "model_used": job.get("model_used"),
            "rows": job.get("rows"),
            "created_at": job.get("created_at"),
            "started_at": job.get("started_at"),
            "finished_at": job.get("finished_at")
        }
        
        # Handle multi-table vs single-table responses
        if table_outputs and isinstance(table_outputs, list):
            # Multi-table: return download URLs for each table
            tables = []
            for table_output in table_outputs:
                table_name = table_output.get("table_name")
                file_path = table_output.get("file_path")
                if file_path:
                    try:
                        download_url = get_signed_url(
                            bucket=STORAGE_BUCKETS["synthetic_outputs"],
                            path=file_path,
                            expires_in=3600
                        )
                        tables.append({
                            "table_name": table_name,
                            "download_url": download_url,
                            "rows": table_output.get("rows")
                        })
                    except Exception as e:
                        logger.warning(f"Failed to generate signed URL for {table_name}: {e}")
                        tables.append({
                            "table_name": table_name,
                            "download_url": None,
                            "rows": table_output.get("rows")
                        })
            response["tables"] = tables
        else:
            # Single-table: return single download URL
            response["download_url"] = result_url
        
        # Include error if failed
        if job.get("status") == "failed":
            response["error_text"] = job.get("error_text")
        
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get job status: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get job status: {str(e)}")


@router.get("/jobs")
async def list_jobs(
    user_id: str = Depends(get_user_from_token),
    limit: int = 50
):
    """
    List all synthetic generation jobs for the authenticated user.
    
    Args:
        user_id: Extracted from auth token
        limit: Maximum number of results
        
    Returns:
        List of job records
    """
    try:
        jobs = list_user_jobs(user_id, limit=limit)
        return {
            "status": "success",
            "count": len(jobs),
            "jobs": jobs
        }
    except Exception as e:
        logger.error(f"Failed to list jobs: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to list jobs: {str(e)}")

