# services/sdv_service.py
"""
SDV service for synthetic data generation.
Integrates with Supabase for storage and job tracking.
"""
import io
import pandas as pd
import logging
from typing import Dict, Any, Optional
from services.files_service import (
    download_user_dataset,
    upload_synthetic_output
)
from services.supabase_service import (
    get_dataset,
    update_job_status,
    create_synthetic_file,
    get_dataset_group,
    get_tables_by_group_id
)
from core.supabase_client import STORAGE_BUCKETS

logger = logging.getLogger(__name__)

# Import SDV generation functions
from tools.sdv_tools import generate_synthetic_job
from tools.multitable_sdv_tools import generate_multitable_synthetic


def load_dataset_from_supabase_path(path: str) -> pd.DataFrame:
    """
    Load a dataset from Supabase Storage.
    
    Args:
        path: Storage path (e.g., "{user_id}/original/filename.csv")
        
    Returns:
        DataFrame loaded from CSV
        
    Raises:
        Exception: If download or parsing fails
    """
    try:
        # Download file bytes from storage
        file_bytes = download_user_dataset(path)
        
        # Parse CSV
        df = pd.read_csv(io.BytesIO(file_bytes))
        logger.info(f"Loaded dataset from {path}: {df.shape}")
        return df
    except Exception as e:
        logger.error(f"Failed to load dataset from {path}: {e}")
        raise Exception(f"Dataset load failed: {str(e)}")


def save_synthetic_df_to_supabase(
    df: pd.DataFrame,
    user_id: str,
    job_id: str,
    filename: str = "synthetic_data.csv"
) -> str:
    """
    Save synthetic DataFrame to Supabase Storage.
    
    Args:
        df: Synthetic DataFrame to save
        user_id: UUID of the user
        job_id: UUID of the synthetic job
        filename: Output filename
        
    Returns:
        Storage path of saved file
        
    Raises:
        Exception: If upload fails
    """
    try:
        # Convert DataFrame to CSV bytes
        csv_bytes = df.to_csv(index=False).encode('utf-8')
        
        # Upload to storage
        storage_path = upload_synthetic_output(
            user_id=user_id,
            job_id=job_id,
            filename=filename,
            file_bytes=csv_bytes
        )
        
        logger.info(f"Saved synthetic data to {storage_path}")
        return storage_path
    except Exception as e:
        logger.error(f"Failed to save synthetic data: {e}")
        raise Exception(f"Save failed: {str(e)}")


def run_sdv_generation_background(
    dataset_id: Optional[str],
    intent: Dict[str, Any],
    job_id: str,
    user_id: str
):
    """
    Background worker function for SDV generation.
    Called via FastAPI BackgroundTasks.
    
    Args:
        dataset_id: UUID of source dataset (optional)
        intent: Generation parameters (num_rows, model_preference, etc.)
        job_id: UUID of the synthetic job
        user_id: UUID of the user
    """
    try:
        # Update job status to running
        update_job_status(job_id, "running")
        
        # Load dataset if provided
        df = None
        if dataset_id:
            dataset = get_dataset(dataset_id)
            if not dataset:
                update_job_status(job_id, "failed", error_text="Dataset not found")
                logger.error(f"Dataset not found: {dataset_id}")
                return
            
            # Verify dataset belongs to user (security check)
            if dataset.get("user_id") != user_id:
                update_job_status(job_id, "failed", error_text="Access denied to dataset")
                logger.error(f"User {user_id} attempted to access dataset {dataset_id}")
                return
            
            file_path = dataset.get("file_path")
            if not file_path:
                update_job_status(job_id, "failed", error_text="Dataset file path not found")
                return
            
            # Load dataset from storage
            df = load_dataset_from_supabase_path(file_path)
        else:
            # Schema-only generation (not implemented yet)
            update_job_status(job_id, "failed", error_text="Schema-only generation not yet supported")
            return
        
        # Determine generation parameters
        num_rows = int(intent.get("num_rows") or intent.get("rows") or 1000)
        model_preference = intent.get("model_preference") or intent.get("model")
        
        logger.info(f"Starting generation: job={job_id}, rows={num_rows}, model={model_preference}")
        
        # Run SDV generation using SDV tools
        result = generate_synthetic_job(
            df=df,
            num_rows=num_rows,
            user_pref=model_preference,
            session_id=job_id
        )
        
        # Extract synthetic DataFrame
        if isinstance(result, dict):
            sampled_df = result.get("sampled_df")
            if sampled_df is None and "file_path" in result:
                # Load from local file path (legacy support)
                sampled_df = pd.read_csv(result["file_path"])
        elif isinstance(result, pd.DataFrame):
            sampled_df = result
        else:
            raise ValueError("Unexpected result format from generate_synthetic_job")
        
        if sampled_df is None or sampled_df.empty:
            raise ValueError("Generated synthetic data is empty")
        
        # Save synthetic data to storage
        output_path = save_synthetic_df_to_supabase(
            df=sampled_df,
            user_id=user_id,
            job_id=job_id,
            filename="synthetic_data.csv"
        )
        
        # Create synthetic file record
        try:
            create_synthetic_file(
                job_id=job_id,
                file_path=output_path,
                file_type="text/csv",
                file_size=len(sampled_df.to_csv(index=False).encode('utf-8'))
            )
        except Exception as e:
            logger.warning(f"Failed to create synthetic file record: {e}")
        
        # Update job status to success
        # Extract validation, bias_report, and model_used from result
        validation = result.get("validation") if isinstance(result, dict) else None
        bias_report = result.get("bias_report") if isinstance(result, dict) else None
        model_used = result.get("model_used") if isinstance(result, dict) else model_preference
        
        update_job_status(
            job_id=job_id,
            status="success",
            result_file_path=output_path,
            validation=validation,
            bias_report=bias_report,
            rows=len(sampled_df),
            model_used=model_used
        )
        
        logger.info(f"Generation completed successfully: job={job_id}")
        
    except Exception as e:
        logger.exception(f"SDV generation failed for job {job_id}: {e}")
        update_job_status(
            job_id=job_id,
            status="failed",
            error_text=str(e)
        )


def run_multitable_sdv_background(
    table_group_id: str,
    relations: Dict[str, Any],
    intent: Dict[str, Any],
    job_id: str,
    user_id: str
):
    """
    Background worker function for multi-table SDV generation.
    
    Args:
        table_group_id: UUID of the table group
        relations: Relations JSON with PK/FK structure
        intent: Generation parameters (num_rows, etc.)
        job_id: UUID of the synthetic job
        user_id: UUID of the user
    """
    try:
        # Update job status to running
        update_job_status(job_id, "running")
        
        # Verify dataset group exists and belongs to user
        dataset_group = get_dataset_group(table_group_id)
        if not dataset_group:
            update_job_status(job_id, "failed", error_text="Dataset group not found")
            logger.error(f"Dataset group not found: {table_group_id}")
            return
        
        if dataset_group.get("user_id") != user_id:
            update_job_status(job_id, "failed", error_text="Access denied to dataset group")
            logger.error(f"User {user_id} attempted to access group {table_group_id}")
            return
        
        # Get all tables in the group
        tables = get_tables_by_group_id(table_group_id)
        if not tables:
            update_job_status(job_id, "failed", error_text="No tables found in group")
            return
        
        # Load all dataframes
        dataframes = {}
        for table_record in tables:
            table_name = table_record.get("table_name") or table_record.get("name", "").rsplit('.', 1)[0]
            file_path = table_record.get("file_path")
            if not file_path:
                logger.warning(f"No file_path for table {table_name}, skipping")
                continue
            
            try:
                df = load_dataset_from_supabase_path(file_path)
                dataframes[table_name] = df
                logger.info(f"Loaded table {table_name}: {df.shape}")
            except Exception as e:
                logger.error(f"Failed to load table {table_name}: {e}")
                continue
        
        if not dataframes:
            update_job_status(job_id, "failed", error_text="Failed to load any tables")
            return
        
        # Determine num_rows for each table
        base_num_rows = int(intent.get("num_rows") or intent.get("rows") or 1000)
        num_rows = {}
        for table_name in dataframes.keys():
            # Use base_num_rows for parent tables, scale down for child tables
            num_rows[table_name] = base_num_rows
        
        logger.info(f"Starting multi-table generation: job={job_id}, tables={list(dataframes.keys())}")
        
        # Run multi-table SDV generation
        result = generate_multitable_synthetic(
            dataframes=dataframes,
            relations=relations,
            num_rows=num_rows
        )
        
        synthetic_tables = result.get("synthetic_tables", {})
        if not synthetic_tables:
            raise ValueError("No synthetic tables generated")
        
        # Save each synthetic table
        table_outputs = []
        for table_name, synthetic_df in synthetic_tables.items():
            try:
                output_path = save_synthetic_df_to_supabase(
                    df=synthetic_df,
                    user_id=user_id,
                    job_id=job_id,
                    filename=f"{table_name}.csv"
                )
                
                # Create synthetic file record
                try:
                    create_synthetic_file(
                        job_id=job_id,
                        file_path=output_path,
                        file_type="text/csv",
                        file_size=len(synthetic_df.to_csv(index=False).encode('utf-8'))
                    )
                except Exception as e:
                    logger.warning(f"Failed to create synthetic file record for {table_name}: {e}")
                
                table_outputs.append({
                    "table_name": table_name,
                    "file_path": output_path,
                    "rows": len(synthetic_df)
                })
                
            except Exception as e:
                logger.error(f"Failed to save synthetic table {table_name}: {e}")
                continue
        
        if not table_outputs:
            raise ValueError("Failed to save any synthetic tables")
        
        # Extract validation and bias reports
        validation = result.get("validation")
        bias_report = result.get("bias_report")
        model_used = result.get("model_used", "hma")
        
        # Store table outputs in a special field (we'll use result_file_path for first table for compatibility)
        first_table_path = table_outputs[0]["file_path"] if table_outputs else None
        
        update_job_status(
            job_id=job_id,
            status="success",
            result_file_path=first_table_path,
            validation=validation,
            bias_report=bias_report,
            rows=sum(t["rows"] for t in table_outputs),
            model_used=model_used
        )
        
        # Store table outputs in job metadata (we'll need to extend update_job_status or use a separate call)
        # For now, we'll store it in validation as metadata
        if validation and isinstance(validation, dict):
            validation["table_outputs"] = table_outputs
        
        logger.info(f"Multi-table generation completed successfully: job={job_id}, {len(table_outputs)} tables")
        
    except Exception as e:
        logger.exception(f"Multi-table SDV generation failed for job {job_id}: {e}")
        update_job_status(
            job_id=job_id,
            status="failed",
            error_text=str(e)
        )
