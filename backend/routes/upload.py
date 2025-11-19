# routes/upload.py
"""
FastAPI route for dataset upload.
CORRECT PIPELINE:
1. Frontend uploads File → Backend receives UploadFile
2. Backend reads raw bytes: raw = await file.read()
3. Backend uploads EXACT raw bytes to Supabase Storage (NOT BytesIO)
4. Backend parses SAME raw bytes with pandas (using BytesIO ONLY for pandas)
5. Backend stores DataFrame in memory for SDV
"""
from fastapi import APIRouter, File, UploadFile, Depends, Header, HTTPException, Request
from pydantic import BaseModel
from typing import Optional
import io
import uuid
import pandas as pd
import logging
import json
from services.files_service import upload_user_dataset_bytes
from services.supabase_service import create_dataset, enforce_quotas, StorageService, download_file_from_storage
from core.supabase_client import supabase, STORAGE_BUCKETS

router = APIRouter()
logger = logging.getLogger(__name__)

# File size limit: 50MB (recommend S3 for larger files)
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB


@router.get("/upload")
async def upload_info():
    """Info endpoint for upload route."""
    return {
        "message": "Upload endpoint",
        "method": "POST",
        "path": "/api/upload",
        "description": "Upload a dataset file (CSV, Excel, JSON)",
        "required_headers": ["Authorization: Bearer <token>"],
        "required_fields": ["file"]
    }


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


@router.post("/upload")
async def upload_dataset(
    request: Request,
    file: UploadFile = File(...),
    user_id: str = Depends(get_user_from_token)
):
    """
    Upload a dataset file using CORRECT pipeline:
    1. Read raw bytes from UploadFile
    2. Upload raw bytes to Supabase Storage (NOT BytesIO)
    3. Parse same raw bytes with pandas (BytesIO ONLY for pandas)
    4. Store DataFrame in memory for SDV
    
    Args:
        request: FastAPI request (for app state)
        file: Uploaded file
        user_id: Extracted from auth token (via dependency)
        
    Returns:
        Dataset record with metadata and public URL
        
    Raises:
        HTTPException: If upload or processing fails
    """
    try:
        # STEP 1: Read uploaded file into raw bytes
        raw_bytes = await file.read()
        file_size = len(raw_bytes)
        
        # Check file size
        if file_size > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail=f"File too large ({file_size / 1024 / 1024:.2f}MB). Maximum size: {MAX_FILE_SIZE / 1024 / 1024}MB."
            )
        
        if file_size == 0:
            raise HTTPException(status_code=400, detail="File is empty")
        
        # Validate file format
        filename = file.filename or "unknown"
        file_ext = filename.split('.')[-1].lower() if '.' in filename else ''
        
        SUPPORTED_FORMATS = ['csv', 'xlsx', 'xls', 'json', 'txt']
        if not file_ext or file_ext not in SUPPORTED_FORMATS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file format: {file_ext or 'unknown'}. Supported: csv, xlsx, xls, json"
            )
        
        # Determine content type
        content_type_map = {
            'csv': 'text/csv',
            'txt': 'text/plain',
            'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'xls': 'application/vnd.ms-excel',
            'json': 'application/json'
        }
        content_type = content_type_map.get(file_ext, 'application/octet-stream')
        
        # STEP 2: Upload raw bytes to Supabase Storage (NOT BytesIO)
        dataset_id = str(uuid.uuid4())
        storage_path = f"{user_id}/original/{dataset_id}/{filename}"
        
        try:
            storage_service = StorageService()
            storage_service.upload_bytes(
                bucket=STORAGE_BUCKETS["user_datasets"],  # Use bucket name from STORAGE_BUCKETS
                path=storage_path,
                raw_bytes=raw_bytes,  # Raw bytes, NOT BytesIO
                content_type=content_type
            )
            logger.info(f"Uploaded to storage: {storage_path}")
        except Exception as e:
            logger.error(f"Storage upload failed: {e}")
            raise HTTPException(status_code=500, detail=f"Storage upload failed: {str(e)}")
        
        # STEP 3: Parse same raw bytes with pandas (BytesIO ONLY for pandas)
        try:
            if file_ext in ['csv', 'txt']:
                df = pd.read_csv(io.BytesIO(raw_bytes))  # BytesIO ONLY for pandas
            elif file_ext in ['xlsx', 'xls']:
                df = pd.read_excel(io.BytesIO(raw_bytes))  # BytesIO ONLY for pandas
            elif file_ext == 'json':
                import json as json_lib
                data = json_lib.loads(raw_bytes.decode('utf-8'))
                if not isinstance(data, list) or len(data) == 0:
                    raise ValueError("JSON must be a non-empty array of objects")
                df = pd.DataFrame(data)
            else:
                raise ValueError(f"Unsupported format: {file_ext}")
            
            # Validate DataFrame
            if df.empty or len(df.columns) == 0:
                raise ValueError("File contains no data or columns")
            
            rows, cols = df.shape
            
            # Extract schema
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
                "format": file_ext
            }
            
        except ValueError as e:
            logger.error(f"File parsing failed: {e}")
            raise HTTPException(status_code=400, detail=f"Failed to parse file: {str(e)}")
        except Exception as e:
            logger.error(f"File parsing failed: {e}")
            raise HTTPException(status_code=400, detail=f"Failed to parse file: {str(e)}")
        
        # STEP 4: Store DataFrame in memory for SDV
        # Store in request.app.state for access by other routes (like generate)
        if not hasattr(request.app.state, 'uploaded_dataframes'):
            request.app.state.uploaded_dataframes = {}
        request.app.state.uploaded_dataframes[dataset_id] = df
        logger.info(f"Stored DataFrame in memory for dataset {dataset_id} ({rows} rows, {cols} cols)")
        
        # STEP 5: Save dataset metadata in Supabase DB
        try:
            dataset_record = create_dataset(
                user_id=user_id,
                name=filename,
                file_path=storage_path,
                rows=rows,
                cols=cols,
                schema_json=schema_json,
                size_bytes=file_size
            )
        except Exception as e:
            logger.warning(f"Dataset DB save failed (continuing anyway): {e}")
            # Create minimal record if DB save fails
            dataset_record = {
                "id": dataset_id,
                "name": filename,
                "file_path": storage_path,
                "rows": rows,
                "cols": cols
            }
        
        # Get public URL
        try:
            storage_service = StorageService()
            public_url = storage_service.get_public_url(STORAGE_BUCKETS["user_datasets"], storage_path)
        except Exception as e:
            logger.warning(f"Failed to get public URL: {e}")
            public_url = None
        
        logger.info(f"Dataset uploaded successfully: {dataset_id}")
        
        return {
            "status": "success",
            "message": "File uploaded successfully!",
            "dataset_id": dataset_id,
            "dataset": dataset_record,
            "public_url": public_url,
            "columns": df.columns.tolist(),
            "rows": rows,
            "cols": cols
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Upload failed: {e}")
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")


@router.get("/datasets")
async def list_datasets(
    user_id: str = Depends(get_user_from_token),
    limit: int = 50
):
    """
    List all datasets for the authenticated user.
    
    Args:
        user_id: Extracted from auth token
        limit: Maximum number of results
        
    Returns:
        List of dataset records
    """
    from services.supabase_service import list_user_datasets
    
    try:
        datasets = list_user_datasets(user_id, limit=limit)
        return {
            "status": "success",
            "count": len(datasets),
            "datasets": datasets
        }
    except Exception as e:
        logger.error(f"Failed to list datasets: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to list datasets: {str(e)}")


class RegisterDatasetRequest(BaseModel):
    """Request model for register-dataset endpoint."""
    filename: str
    storage_path: str


@router.post("/register-dataset")
async def register_dataset(
    request: Request,
    payload: RegisterDatasetRequest,
    user_id: str = Depends(get_user_from_token)
):
    """
    Register a dataset that was uploaded directly to Supabase Storage.
    
    Flow:
    1. Frontend uploads file to Supabase Storage bucket "datasets"
    2. Frontend calls this endpoint with filename and storage_path
    3. Backend downloads file from storage
    4. Backend parses file into DataFrame
    5. Backend stores DataFrame in memory for SDV
    6. Backend saves metadata to database
    
    Args:
        request: FastAPI request (for app state)
        payload: Request body with filename and storage_path
        user_id: Extracted from auth token
        
    Returns:
        Dataset metadata (columns, rows, etc.)
    """
    try:
        filename = payload.filename
        storage_path = payload.storage_path
        
        # Validate storage_path belongs to user
        if not storage_path.startswith(f"{user_id}/"):
            raise HTTPException(
                status_code=403,
                detail="Storage path does not belong to authenticated user"
            )
        
        # Download file from Supabase Storage
        try:
            raw = download_file_from_storage(STORAGE_BUCKETS["datasets"], storage_path)
            if not raw or len(raw) == 0:
                raise HTTPException(status_code=404, detail="File not found in storage")
        except Exception as e:
            logger.error(f"Failed to download file from storage: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to download file: {str(e)}")
        
        # Parse file extension
        ext = filename.split(".")[-1].lower() if "." in filename else ""
        
        # Parse file into DataFrame
        try:
            if ext == "csv" or ext == "txt":
                df = pd.read_csv(io.BytesIO(raw))
            elif ext in ["xlsx", "xls"]:
                df = pd.read_excel(io.BytesIO(raw))
            elif ext == "json":
                data = json.loads(raw.decode('utf-8'))
                if not isinstance(data, list) or len(data) == 0:
                    raise ValueError("JSON must be a non-empty array of objects")
                df = pd.DataFrame(data)
            else:
                raise HTTPException(
                    status_code=400,
                    detail=f"Unsupported file format: {ext}. Supported: csv, xlsx, xls, json"
                )
            
            # Validate DataFrame
            if df.empty or len(df.columns) == 0:
                raise HTTPException(status_code=400, detail="File contains no data or columns")
            
            rows = len(df)
            columns_list = df.columns.tolist()
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"File parsing failed: {e}")
            raise HTTPException(status_code=400, detail=f"Failed to parse file: {str(e)}")
        
        # Store DataFrame in memory for SDV access
        request.app.state.last_df = df
        logger.info(f"Stored DataFrame in memory ({rows} rows, {len(columns_list)} cols)")
        
        # Insert metadata into database
        try:
            dataset_id = str(uuid.uuid4())
            payload_db = {
                "id": dataset_id,
                "user_id": user_id,
                "filename": filename,
                "storage_path": storage_path,
                "columns": columns_list,  # Store as JSON array
                "rows": rows,
                "name": filename,  # Keep for backward compatibility
                "file_path": storage_path,  # Keep for backward compatibility
                "cols": len(columns_list),  # Keep for backward compatibility
                "schema_json": {
                    "columns": [
                        {
                            "name": col,
                            "dtype": str(df[col].dtype),
                            "null_count": int(df[col].isna().sum()),
                            "unique_count": int(df[col].nunique())
                        }
                        for col in df.columns
                    ],
                    "format": ext
                }
            }
            
            res = supabase.table("datasets").insert(payload_db).select("*").execute()
            if hasattr(res, 'data') and res.data:
                dataset_record = res.data[0]
            else:
                raise Exception("No data returned from insert")
                
        except Exception as e:
            logger.error(f"Failed to save dataset metadata: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to save dataset metadata: {str(e)}")
        
        logger.info(f"Dataset registered successfully: {dataset_id}")
        
        return {
            "message": "Dataset registered",
            "dataset_id": dataset_id,
            "columns": columns_list,
            "rows": rows,
            "filename": filename,
            "storage_path": storage_path
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Register dataset failed: {e}")
        raise HTTPException(status_code=500, detail=f"Register dataset failed: {str(e)}")
