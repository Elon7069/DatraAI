# routes/multi_upload.py
"""
FastAPI route for multi-table dataset upload.
Handles uploading multiple related CSV files and storing relational metadata.
"""
from fastapi import APIRouter, File, UploadFile, Depends, Header, HTTPException, Form
from typing import Optional, List
from datetime import datetime
import io
import pandas as pd
import json
import uuid
import logging
from services.files_service import upload_user_dataset_bytes
from services.supabase_service import create_dataset, create_dataset_group
from core.supabase_client import supabase

router = APIRouter()
logger = logging.getLogger(__name__)

# File size limit: 50MB per file
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB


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
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Authentication error: {e}")
        raise HTTPException(status_code=401, detail="Authentication failed")


@router.post("/multi-upload")
async def multi_upload_datasets(
    files: List[UploadFile] = File(...),
    relations_json: str = Form(...),
    group_name: Optional[str] = Form(None),
    user_id: str = Depends(get_user_from_token)
):
    """
    Upload multiple related CSV files and create a dataset group.
    
    Args:
        files: List of CSV files to upload
        relations_json: JSON string describing PK/FK relationships
        group_name: Optional name for the dataset group
        user_id: Extracted from auth token
        
    Returns:
        {
            "status": "ok",
            "table_group_id": "...",
            "tables": [
                {"table_name": "patients", "dataset_id": "..."},
                ...
            ]
        }
        
    Raises:
        HTTPException: If upload or processing fails
    """
    try:
        # Parse relations JSON
        try:
            relations = json.loads(relations_json)
        except json.JSONDecodeError as e:
            raise HTTPException(status_code=400, detail=f"Invalid relations_json: {str(e)}")
        
        if not isinstance(relations, dict) or "tables" not in relations:
            raise HTTPException(status_code=400, detail="relations_json must contain 'tables' object")
        
        # Validate files match relations
        table_names_in_relations = set(relations.get("tables", {}).keys())
        file_count = len(files)
        
        if file_count == 0:
            raise HTTPException(status_code=400, detail="At least one file is required")
        
        # Create dataset group
        table_group_id = str(uuid.uuid4())
        group_name = group_name or f"Multi-table Dataset {datetime.now().strftime('%Y-%m-%d %H:%M')}"
        
        try:
            dataset_group = create_dataset_group(
                user_id=user_id,
                name=group_name,
                relations=relations
            )
            table_group_id = dataset_group["id"]
        except Exception as e:
            logger.error(f"Failed to create dataset group: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to create dataset group: {str(e)}")
        
        # Process each file
        uploaded_tables = []
        
        for file in files:
            try:
                # Read file contents
                contents = await file.read()
                file_size = len(contents)
                
                if file_size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail=f"File {file.filename} too large ({file_size / 1024 / 1024:.2f}MB)"
                    )
                
                if file_size == 0:
                    logger.warning(f"Skipping empty file: {file.filename}")
                    continue
                
                # Extract table name from filename (remove extension)
                filename = file.filename or "unknown"
                table_name = filename.rsplit('.', 1)[0] if '.' in filename else filename
                
                # Validate table exists in relations
                if table_name not in table_names_in_relations:
                    logger.warning(f"Table {table_name} not found in relations, skipping")
                    continue
                
                # Parse CSV to extract schema
                try:
                    df = pd.read_csv(io.BytesIO(contents))
                    rows, cols = df.shape
                    schema_json = {
                        "columns": [
                            {
                                "name": col,
                                "dtype": str(df[col].dtype),
                                "null_count": int(df[col].isna().sum()),
                                "unique_count": int(df[col].nunique())
                            }
                            for col in df.columns
                        ],
                        "format": "csv"
                    }
                except Exception as e:
                    logger.error(f"Failed to parse CSV {filename}: {e}")
                    raise HTTPException(status_code=400, detail=f"Failed to parse {filename}: {str(e)}")
                
                # Upload file to storage
                storage_path = upload_user_dataset_bytes(user_id, filename, contents)
                
                # Create dataset record with table_group_id and table_name
                dataset_record = create_dataset(
                    user_id=user_id,
                    name=filename,
                    file_path=storage_path,
                    rows=rows,
                    cols=cols,
                    schema_json=schema_json,
                    size_bytes=file_size,
                    table_group_id=table_group_id,
                    table_name=table_name
                )
                
                uploaded_tables.append({
                    "table_name": table_name,
                    "dataset_id": dataset_record.get("id"),
                    "filename": filename,
                    "rows": rows,
                    "cols": cols
                })
                
                logger.info(f"Uploaded table {table_name} (dataset_id: {dataset_record.get('id')})")
                
            except HTTPException:
                raise
            except Exception as e:
                logger.error(f"Failed to process file {file.filename}: {e}")
                # Continue with other files instead of failing completely
                continue
        
        if not uploaded_tables:
            raise HTTPException(status_code=400, detail="No files were successfully uploaded")
        
        logger.info(f"Multi-table upload complete: {len(uploaded_tables)} tables, group_id: {table_group_id}")
        
        return {
            "status": "ok",
            "table_group_id": table_group_id,
            "group_name": group_name,
            "tables": uploaded_tables
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Multi-upload failed: {e}")
        raise HTTPException(status_code=500, detail=f"Multi-upload failed: {str(e)}")

