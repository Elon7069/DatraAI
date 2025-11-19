# routes/generate.py
"""
FastAPI route for synthetic data generation.
Creates job records and triggers background generation.
"""
from fastapi import APIRouter, BackgroundTasks, Form, Header, HTTPException, Depends
from typing import Optional
import json
import logging
from services.sdv_service import run_sdv_generation_background, run_multitable_sdv_background
from services.supabase_service import (
    save_synthetic_job,
    get_dataset,
    enforce_quotas
)
from core.supabase_client import supabase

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
        token = authorization.replace("Bearer ", "").strip()
        user_response = supabase.auth.get_user(token)
        
        if not user_response or not hasattr(user_response, 'user') or not user_response.user:
            raise HTTPException(status_code=401, detail="Invalid or expired token")
        
        return user_response.user.id
    except Exception as e:
        logger.error(f"Authentication error: {e}")
        raise HTTPException(status_code=401, detail="Authentication failed")


@router.post("/generate")
async def generate_endpoint(
    background_tasks: BackgroundTasks,
    intent_json: str = Form(...),
    dataset_id: Optional[str] = Form(None),
    user_id: str = Depends(get_user_from_token)
):
    """
    Create a synthetic data generation job and queue it for processing.
    
    Args:
        background_tasks: FastAPI background tasks
        intent_json: JSON string with generation parameters:
            - num_rows: Number of rows to generate
            - model_preference: Optional model name (ctgan, gaussian_copula, copulagan)
            - Other model-specific parameters
        dataset_id: UUID of source dataset (optional for schema-only generation)
        user_id: Extracted from auth token
        
    Returns:
        Job creation response with job_id
        
    Raises:
        HTTPException: If job creation fails
    """
    try:
        # Parse intent JSON
        try:
            intent = json.loads(intent_json)
        except json.JSONDecodeError as e:
            raise HTTPException(status_code=400, detail=f"Invalid JSON in intent_json: {str(e)}")
        
        # Validate required fields
        if "num_rows" not in intent and "rows" not in intent:
            raise HTTPException(status_code=400, detail="Missing required field: num_rows or rows")
        
        # Check quotas
        if not enforce_quotas(user_id, limit_per_day=100):
            raise HTTPException(
                status_code=429,
                detail="Daily quota exceeded. Please try again tomorrow or upgrade your plan."
            )
        
        # Validate dataset exists if provided
        if dataset_id:
            dataset = get_dataset(dataset_id)
            if not dataset:
                raise HTTPException(status_code=404, detail=f"Dataset not found: {dataset_id}")
            
            # Verify dataset belongs to user (security check)
            if dataset.get("user_id") != user_id:
                raise HTTPException(status_code=403, detail="Access denied to dataset")
        
        # Check if this is a multi-table request
        table_group_id = intent.get("table_group_id")
        multi_table = intent.get("multi_table", False) or table_group_id is not None
        
        # Extract model preference
        model_used = intent.get("model_preference") or intent.get("model") or None
        
        # Create job record (atomic operation)
        try:
            job = save_synthetic_job(
                user_id=user_id,
                dataset_id=dataset_id,
                intent_json=intent,
                model_used=model_used
            )
            job_id = job["id"]
        except Exception as e:
            logger.error(f"Failed to create job record: {e}")
            raise HTTPException(status_code=500, detail=f"Job creation failed: {str(e)}")
        
        # Queue background task for generation
        try:
            if multi_table and table_group_id:
                # Multi-table generation
                from services.supabase_service import get_dataset_group
                dataset_group = get_dataset_group(table_group_id)
                if not dataset_group:
                    raise HTTPException(status_code=404, detail=f"Dataset group not found: {table_group_id}")
                
                if dataset_group.get("user_id") != user_id:
                    raise HTTPException(status_code=403, detail="Access denied to dataset group")
                
                relations = dataset_group.get("relations", {})
                
                background_tasks.add_task(
                    run_multitable_sdv_background,
                    table_group_id=table_group_id,
                    relations=relations,
                    intent=intent,
                    job_id=job_id,
                    user_id=user_id
                )
            else:
                # Single-table generation
                background_tasks.add_task(
                    run_sdv_generation_background,
                    dataset_id=dataset_id,
                    intent=intent,
                    job_id=job_id,
                    user_id=user_id
                )
        except Exception as e:
            logger.error(f"Failed to queue background task: {e}")
            # Job was created but task failed - update status
            from services.supabase_service import update_job_status
            try:
                update_job_status(job_id, "failed", error_text=f"Failed to queue task: {str(e)}")
            except:
                pass
            raise HTTPException(status_code=500, detail=f"Failed to queue generation task: {str(e)}")
        
        logger.info(f"Generation job created and queued: {job_id}")
        
        return {
            "status": "accepted",
            "job_id": job_id,
            "message": "Generation job queued successfully",
            "estimated_time": "2-5 minutes"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Generate endpoint error: {e}")
        raise HTTPException(status_code=500, detail=f"Generation request failed: {str(e)}")


@router.get("/generate/{job_id}")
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
        Job status and metadata
        
    Raises:
        HTTPException: If job not found or access denied
    """
    from services.supabase_service import get_synthetic_job, get_signed_url
    from core.supabase_client import STORAGE_BUCKETS
    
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
        
        return {
            "status": "success",
            "job": {
                **job,
                "result_url": result_url
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get job status: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get job status: {str(e)}")
