# routes/generate.py

from fastapi import APIRouter, BackgroundTasks, Form, Header, Depends, HTTPException
import logging
import json
from typing import Optional
from core.supabase_client import supabase
from services.supabase_service import (
    save_synthetic_job,
    get_dataset,
    enforce_quotas,
)
from services.sdv_service import run_sdv_generation_background

router = APIRouter()
logger = logging.getLogger(__name__)


def get_user_from_token(authorization: Optional[str] = Header(None)):
    if not authorization:
        raise HTTPException(401, "Missing Authorization")

    try:
        token = authorization.replace("Bearer ", "").strip()
        user_res = supabase.auth.get_user(token)
        if user_res and user_res.user:
            return user_res.user.id
        raise Exception("Invalid token")
    except Exception:
        raise HTTPException(401, "Invalid or expired token")


@router.post("/generate")
async def generate(
    background_tasks: BackgroundTasks,
    num_rows: int = Form(...),
    dataset_id: Optional[str] = Form(None),
    schema_json: Optional[str] = Form(None),
    user_id: str = Depends(get_user_from_token),
):
    """
    Generate endpoint supporting two modes:
    1. Dataset-based: Requires dataset_id (learns from existing data)
    2. Schema-based: Requires schema_json (creates data from scratch)
    """
    try:
        if num_rows <= 0:
            raise HTTPException(400, "num_rows must be greater than 0")

        if not enforce_quotas(user_id):
            raise HTTPException(429, "Daily quota reached.")

        # Check if we have either dataset_id OR schema_json
        if not dataset_id and not schema_json:
            raise HTTPException(400, "Either dataset_id or schema_json is required. Please upload a dataset or provide a schema.")

        # If dataset_id provided, validate it
        if dataset_id:
            dataset = get_dataset(dataset_id)
            if not dataset:
                raise HTTPException(404, "Dataset not found.")
            if dataset.get("user_id") != user_id:
                raise HTTPException(403, "Access denied.")

        # Parse schema if provided
        schema = None
        if schema_json:
            try:
                schema = json.loads(schema_json)
                if not isinstance(schema, list):
                    raise ValueError("Schema must be a list of column definitions")
            except Exception as e:
                raise HTTPException(400, f"Invalid schema_json: {str(e)}")

        intent = {"num_rows": num_rows, "schema": schema}

        job = save_synthetic_job(
            user_id=user_id,
            dataset_id=dataset_id,
            intent_json=intent,
            rows_requested=num_rows,
        )

        background_tasks.add_task(
            run_sdv_generation_background,
            dataset_id=dataset_id,
            intent=intent,
            job_id=job["id"],
            user_id=user_id,
        )

        return {"status": "accepted", "job_id": job["id"]}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Generate error: {e}")
        raise HTTPException(500, str(e))
        raise HTTPException(500, str(e))
