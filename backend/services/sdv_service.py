# services/sdv_service.py

import pandas as pd
import numpy as np
import logging
import json
import io
from typing import Dict, Any, List
from services.supabase_service import (
    update_job_status,
    StorageService,
)
from core.supabase_client import STORAGE_BUCKETS

logger = logging.getLogger(__name__)


def build_sdv_config(intent: dict, dataset_meta: dict = None):
    """Build clean SDV configuration from intent and dataset metadata."""
    num_rows = intent["num_rows"]
    model = intent["model"]

    config = {
        "num_rows": num_rows,
        "model": model,
    }

    if dataset_meta:
        config["source"] = "uploaded_dataset"
        config["dataset_id"] = dataset_meta["id"]
    else:
        config["source"] = "schema_only"
        config["schema"] = intent["schema"]

    return config

# Import SDV models with error handling
try:
    from sdv.single_table import CTGANSynthesizer, GaussianCopulaSynthesizer
    from sdv.metadata import SingleTableMetadata
    SDV_AVAILABLE = True
except ImportError as e:
    logger.error(f"Failed to import SDV models: {e}")
    logger.error("Please install SDV: pip install sdv")
    SDV_AVAILABLE = False
    # Create dummy classes to prevent import errors
    CTGANSynthesizer = None
    GaussianCopulaSynthesizer = None
    SingleTableMetadata = None


def create_sample_dataframe_from_schema(schema: List[Dict[str, Any]], sample_rows: int = 50) -> pd.DataFrame:
    """
    Create a sample DataFrame from schema definition.
    Schema format: [{"name": "col_name", "type": "int|float|string|categorical|datetime", "categories": [...]}]
    """
    data = {}
    
    for col_def in schema:
        col_name = col_def.get("name", "column")
        col_type = col_def.get("type", "string").lower()
        
        if col_type in ["int", "integer", "numeric"]:
            # Generate random integers
            min_val = col_def.get("min", 0)
            max_val = col_def.get("max", 100)
            data[col_name] = np.random.randint(min_val, max_val, sample_rows)
            
        elif col_type in ["float", "decimal", "number"]:
            # Generate random floats
            min_val = col_def.get("min", 0.0)
            max_val = col_def.get("max", 100.0)
            data[col_name] = np.random.uniform(min_val, max_val, sample_rows)
            
        elif col_type in ["categorical", "category"]:
            # Use provided categories or generate default ones
            categories = col_def.get("categories", [f"{col_name}_{i}" for i in range(5)])
            data[col_name] = np.random.choice(categories, sample_rows)
            
        elif col_type in ["bool", "boolean"]:
            data[col_name] = np.random.choice([True, False], sample_rows)
            
        elif col_type in ["datetime", "date"]:
            # Generate random dates in past year
            start_date = pd.Timestamp.now() - pd.Timedelta(days=365)
            end_date = pd.Timestamp.now()
            data[col_name] = pd.date_range(start_date, end_date, periods=sample_rows)
            
        else:  # default to string
            # Generate random strings
            categories = col_def.get("categories", [f"{col_name}_{i}" for i in range(10)])
            data[col_name] = np.random.choice(categories, sample_rows)
    
    df = pd.DataFrame(data)
    logger.info(f"Created sample DataFrame from schema: {df.shape}")
    return df


def select_model(model_name: str, df: pd.DataFrame):
    """
    Auto-select or override SDV model.
    """
    if not SDV_AVAILABLE:
        raise ImportError("SDV library is not installed. Please install it with: pip install sdv")
    
    # Create metadata from DataFrame
    metadata = SingleTableMetadata()
    metadata.detect_from_dataframe(df)
    
    if model_name:
        model_name = model_name.lower()

    # If user explicitly requests CTGAN
    if model_name == "ctgan":
        return CTGANSynthesizer(metadata=metadata, epochs=300)

    # If dataset is small (<500 rows) use GaussianCopula
    if len(df) < 500:
        return GaussianCopulaSynthesizer(metadata=metadata)

    # Default model
    return CTGANSynthesizer(metadata=metadata, epochs=300)


def run_sdv_generation_background(dataset_id, intent, job_id, user_id):
    """
    Background task invoked by /generate endpoint.
    Supports two modes:
    1. Dataset-based: Load existing dataset and generate from it
    2. Schema-based: Create sample data from schema and generate
    
    Steps:
        1. Load dataframe (from storage OR create from schema)
        2. Select SDV model
        3. Fit model
        4. Sample synthetic data
        5. Upload to storage
        6. Update job_status
    """
    if not SDV_AVAILABLE:
        error_msg = "SDV library is not installed. Please install it with: pip install sdv"
        logger.error(error_msg)
        update_job_status(job_id, "failed", error_text=error_msg)
        return
    
    from main import app

    try:
        # Check if schema-based generation
        schema = intent.get("schema")
        
        if schema and not dataset_id:
            # SCHEMA-BASED GENERATION: Create sample DataFrame from schema
            logger.info(f"Schema-based generation requested with schema: {schema}")
            df = create_sample_dataframe_from_schema(schema, sample_rows=50)
            logger.info(f"Created sample DataFrame: {df.shape}, columns: {list(df.columns)}")
            
        else:
            # DATASET-BASED GENERATION: Load existing dataset
            # 1: Try to get from memory first, otherwise load from storage
            df = app.state.uploaded_dataframes.get(dataset_id)
            
            if df is None:
                # Load from database and storage
                logger.info(f"Dataset not in memory, loading from storage...")
                from services.supabase_service import get_dataset, download_file_from_storage
                dataset = get_dataset(dataset_id)
                
                if not dataset:
                    raise Exception(f"Dataset {dataset_id} not found in database")
                
                file_path = dataset.get("file_path") or dataset.get("storage_path")
                if not file_path:
                    raise Exception("Dataset has no file_path or storage_path")
                
                # Download file from storage
                logger.info(f"Downloading dataset from storage: {file_path}")
                file_bytes = download_file_from_storage(
                    bucket=STORAGE_BUCKETS["user_datasets"],
                    path=file_path
                )
                
                # Parse based on file extension
                ext = file_path.split(".")[-1].lower()
                if ext in ["csv", "txt"]:
                    df = pd.read_csv(io.BytesIO(file_bytes))
                elif ext in ["xlsx", "xls"]:
                    df = pd.read_excel(io.BytesIO(file_bytes))
                elif ext == "json":
                    data = json.loads(file_bytes.decode("utf-8"))
                df = pd.DataFrame(data if isinstance(data, list) else [data])
            else:
                raise Exception(f"Unsupported file format: {ext}")
            
            logger.info(f"Successfully loaded dataset from storage: {df.shape}")

        # Extract parameters
        num_rows = intent.get("num_rows") or intent.get("rows")        # DO NOT use fallback defaults that override user intent\n        num_rows = intent.get(\"num_rows\") or intent.get(\"rows\")\n        if not num_rows:\n            raise Exception(f\"No num_rows specified in intent: {intent}. User request must specify row count.\")
        model_name = intent.get("model") or intent.get("model_preference")

        # 2: Select model
        model = select_model(model_name, df)

        # 3: Train SDV model
        logger.info(f"Training SDV model ({model.__class__.__name__}) on {len(df)} rows...")
        model.fit(df)

        # 4: Generate synthetic data
        logger.info(f"Generating {num_rows} synthetic rows...")
        synthetic_df = model.sample(num_rows)

        # 5: Convert to CSV bytes for upload
        csv_bytes = synthetic_df.to_csv(index=False).encode("utf-8")

        path = f"{user_id}/synthetic/{job_id}.csv"
        storage = StorageService()

        storage.upload_bytes(
            bucket=STORAGE_BUCKETS["synthetic_outputs"],
            path=path,
            raw_bytes=csv_bytes,
            content_type="text/csv"
        )

        # 6: Update job status as success
        update_job_status(
            job_id,
            status="success",
            result_file_path=path,
            rows=len(synthetic_df),
            model_used=model.__class__.__name__,
        )

        logger.info(f"SDV job completed successfully: {job_id}")

    except Exception as e:
        logger.error(f"SDV generation failed: {e}")
        update_job_status(job_id, "failed", error_text=str(e))
