"""
SDV Tool - Wraps SDV synthetic data generation as LangChain Tool
"""
from langchain.tools import BaseTool
from typing import Optional, Dict, Any
from pydantic import BaseModel, Field
import pandas as pd
from sdv.single_table import GaussianCopulaSynthesizer, CTGANSynthesizer, CopulaGANSynthesizer
from sdv.metadata import SingleTableMetadata
import os
import json
import logging
from datetime import datetime
from app.core.config import SDV_OUTPUT_DIR, DEFAULT_SDV_MODEL
from app.services.file_manager import file_manager
from app.db.repositories import dataset_repo, job_repo
from app.db.models import DatasetUpload, GenerationJob
from uuid import UUID

logger = logging.getLogger(__name__)

class SDVInput(BaseModel):
    """Input schema for SDV tool"""
    schema: Optional[Dict[str, Any]] = Field(default=None, description="Dataset schema with columns and types")
    num_rows: int = Field(description="Number of synthetic rows to generate")
    model_type: str = Field(default=DEFAULT_SDV_MODEL, description="SDV model: 'auto' | 'ctgan' | 'gaussian_copula' | 'copulagan'")
    reference_dataset_id: Optional[str] = Field(default=None, description="Reference dataset ID from uploads")
    reference_data: Optional[str] = Field(default=None, description="Optional path to reference CSV for training")
    domain: Optional[str] = Field(default=None, description="Optional domain to aid automatic model selection")
    mode: Optional[str] = Field(default="sync", description="'sync' blocks; 'async' runs in background and returns task_id")

class SyntheticDataTool(BaseTool):
    """LangChain tool for generating synthetic data using SDV"""
    
    name: str = "generate_synthetic_data"
    description: str = """Generates synthetic tabular data using SDV models (CTGAN, GaussianCopula, CopulaGAN).
    Input JSON fields:
    - schema: {columns: [...], types: [...], constraints: {...}} (optional if reference_dataset_id provided)
    - num_rows: integer number of rows
    - model_type: 'auto' | 'ctgan' | 'gaussian_copula' | 'copulagan'
    - reference_dataset_id: UUID of uploaded dataset to use as reference (preferred)
    - domain: optional domain hint (e.g., 'healthcare', 'finance', 'ecommerce')
    - reference_data: optional path to training CSV (fallback)
    - mode: 'sync' (default) or 'async' to queue a background job and return {task_id}
    
    Model Selection Guide:
    - auto: Decide based on domain, schema complexity, and dataset size
    - ctgan: Complex/mixed data; privacy-sensitive (healthcare/finance); slower but higher fidelity
    - copulagan: Mixed types; balanced performance and quality
    - gaussian_copula: Mostly numeric/simple data; very fast; good for large samples
    
    Examples:
    1) Generate from uploaded dataset: {"reference_dataset_id": "123e4567-e89b-12d3-a456-426614174000", "num_rows": 5000, "model_type": "auto"}
    2) Generate with schema: {"schema": {"columns": ["patient_id","age","gender","diagnosis"], "types": ["int","int","str","str"]}, "num_rows": 1000, "domain": "healthcare"}
    3) Fast generation: {"reference_dataset_id": "123e4567-e89b-12d3-a456-426614174000", "num_rows": 10000, "model_type": "gaussian_copula"}
    
    Returns: JSON with file_path, dataset_id, model_used, and summary statistics"""
    
    def _run(self, query: str) -> str:
        """Execute synthetic data generation with robust error handling"""
        logger.info(f"SDV Tool received input: {query[:200]}...")
        
        try:
            # Parse input with better error handling
            try:
                input_data = json.loads(query)
                logger.info(f"Successfully parsed JSON input: {list(input_data.keys())}")
            except json.JSONDecodeError as e:
                logger.error(f"JSON parsing failed: {e}")
                # Fallback: try to extract from string
                input_data = self._extract_params_from_text(query)
                logger.info(f"Extracted params from text: {list(input_data.keys())}")
            
            # Extract parameters with defaults
            schema = input_data.get("schema") or {}
            num_rows = input_data.get("num_rows", 100)
            model_type = input_data.get("model_type", DEFAULT_SDV_MODEL).lower()
            domain = input_data.get("domain")
            reference_dataset_id = input_data.get("reference_dataset_id")
            reference_data_path = input_data.get("reference_data")
            mode = (input_data.get("mode") or "sync").lower()
            session_id = input_data.get("session_id", "default-session")
            
            logger.info(f"Parameters: num_rows={num_rows}, model_type={model_type}, domain={domain}, session_id={session_id}")
            
            # Load reference data
            df = None
            reference_dataset_info = None
            
            if reference_dataset_id:
                logger.info(f"Loading reference dataset: {reference_dataset_id}")
                try:
                    reference_dataset_info = dataset_repo.get_dataset_by_id(UUID(reference_dataset_id))
                    if reference_dataset_info:
                        df = file_manager.load_dataset_data(UUID(reference_dataset_id))
                        if df is None:
                            logger.error("Could not load reference dataset data")
                            return json.dumps({"status": "error", "message": "Could not load reference dataset"})
                        logger.info(f"Loaded reference dataset: {df.shape}")
                    else:
                        logger.error("Reference dataset not found")
                        return json.dumps({"status": "error", "message": "Reference dataset not found"})
                except Exception as e:
                    logger.error(f"Error loading reference dataset: {e}")
                    return json.dumps({"status": "error", "message": f"Error loading reference dataset: {e}"})
            
            elif reference_data_path and os.path.exists(reference_data_path):
                logger.info(f"Loading reference data from file: {reference_data_path}")
                try:
                    df = pd.read_csv(reference_data_path)
                    logger.info(f"Loaded reference data from file: {df.shape}")
                except Exception as e:
                    logger.error(f"Error loading file: {e}")
                    return json.dumps({"status": "error", "message": f"Could not load file: {e}"})
            
            elif schema and schema.get("columns"):
                logger.info("Creating sample data from schema")
                try:
                    df = self._create_sample_data(schema, sample_size=min(100, num_rows))
                    logger.info(f"Created sample data: {df.shape}")
                except Exception as e:
                    logger.error(f"Error creating sample data: {e}")
                    return json.dumps({"status": "error", "message": f"Error creating sample data: {e}"})
            
            else:
                logger.error("No valid input data provided")
                return json.dumps({"status": "error", "message": "Either reference_dataset_id, reference_data, or schema with columns required"})
            
            if df is None or df.empty:
                logger.error("DataFrame is empty")
                return json.dumps({"status": "error", "message": "Dataset is empty"})
            
            # Create SDV metadata
            logger.info("Creating SDV metadata")
            try:
                metadata = SingleTableMetadata()
                metadata.detect_from_dataframe(df)
                
                # Fix primary key configuration for SDV
                if 'id' in df.columns:
                    metadata.update_column('id', sdtype='id')
                    # Only set primary key if it's not already detected
                    if not metadata.primary_key:
                        metadata.set_primary_key('id')
                elif df.index.name == 'id':
                    if not metadata.primary_key:
                        metadata.set_primary_key('id')
                else:
                    # If no id column, create one or use first column
                    if len(df.columns) > 0 and not metadata.primary_key:
                        first_col = df.columns[0]
                        metadata.update_column(first_col, sdtype='id')
                        metadata.set_primary_key(first_col)
                
                logger.info("SDV metadata created successfully")
            except Exception as e:
                logger.error(f"Error creating SDV metadata: {e}")
                return json.dumps({"status": "error", "message": f"Error creating SDV metadata: {e}"})
            
            # Apply constraints from schema if provided
            if schema and "constraints" in schema:
                logger.info("Applying schema constraints")
                try:
                    constraints = schema["constraints"]
                    for col, constraint in constraints.items():
                        if col in df.columns:
                            if "min" in constraint or "max" in constraint:
                                metadata.update_column(col, sdtype='numerical')
                            elif "categories" in constraint:
                                metadata.update_column(col, sdtype='categorical')
                except Exception as e:
                    logger.warning(f"Error applying constraints: {e}")
            
            # Auto-select model when requested
            if model_type == "auto":
                logger.info("Auto-selecting model")
                model_type = self._select_model(schema, num_rows, domain)
                logger.info(f"Selected model: {model_type}")
            
            # Create generation job record (with graceful Supabase fallback)
            logger.info("Creating generation job record")
            job = GenerationJob(
                session_id=session_id,
                reference_dataset_id=UUID(reference_dataset_id) if reference_dataset_id else None,
                model_used=model_type,
                num_rows=num_rows,
                status="running" if mode == "sync" else "queued"
            )
            
            # Try to save job to database, but continue if it fails
            try:
                job_repo.save_job(job)
                logger.info(f"Job saved to database: {job.id}")
            except Exception as e:
                logger.warning(f"Could not save job to DB: {e}")
                # Continue anyway
            
            if mode == "async":
                logger.info("Starting async generation")
                try:
                    from app.services.tasks import submit_task
                except Exception:
                    logger.warning("Async tasks not available, falling back to sync")
                    mode = "sync"
            
            if mode == "async":
                def job_function():
                    try:
                        logger.info("Async job started")
                        # Update job status to running
                        try:
                            job_repo.update_job_status(job.id, "running")
                        except Exception as e:
                            logger.warning(f"Could not update job status: {e}")
                        
                        # Initialize SDV model
                        synthesizer = self._create_synthesizer(model_type, metadata)
                        
                        # Train and generate
                        logger.info("Training SDV model...")
                        synthesizer.fit(df)
                        logger.info(f"Sampling {num_rows} rows...")
                        synthetic_df = synthesizer.sample(num_rows=num_rows)
                        
                        # Save synthetic data
                        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                        filename = f"synthetic_{model_type}_{timestamp}.csv"
                        filepath = os.path.join(SDV_OUTPUT_DIR, filename)
                        synthetic_df.to_csv(filepath, index=False)
                        logger.info(f"Synthetic data saved: {filepath}")
                        
                        # Create dataset record for generated data
                        generated_dataset = DatasetUpload(
                            session_id=job.session_id,
                            filename=filename,
                            file_path=filepath,
                            schema_json=self._detect_schema_from_df(synthetic_df),
                            row_count=len(synthetic_df),
                            column_count=len(synthetic_df.columns),
                            file_size_bytes=os.path.getsize(filepath)
                        )
                        
                        try:
                            dataset_repo.save_dataset(generated_dataset)
                            logger.info(f"Generated dataset saved to DB: {generated_dataset.id}")
                        except Exception as e:
                            logger.warning(f"Could not save generated dataset to DB: {e}")
                        
                        # Update job with results
                        try:
                            job_repo.update_job_status(
                                job.id, 
                                "completed", 
                                filepath, 
                                generated_dataset.id
                            )
                        except Exception as e:
                            logger.warning(f"Could not update job completion status: {e}")
                        
                        return {
                            "status": "success",
                            "file_path": filepath,
                            "dataset_id": str(generated_dataset.id),
                            "num_rows": len(synthetic_df),
                            "num_columns": len(synthetic_df.columns),
                            "columns": list(synthetic_df.columns),
                            "model_used": model_type,
                            "summary": self._calculate_summary(synthetic_df),
                        }
                        
                    except Exception as e:
                        logger.error(f"Async job failed: {e}")
                        try:
                            job_repo.update_job_status(job.id, "failed", error_message=str(e))
                        except Exception:
                            pass
                        raise e
                
                # Submit async task
                task_id = submit_task(job_function)
                logger.info(f"Async task submitted: {task_id}")
                return json.dumps({
                    "status": "queued", 
                    "task_id": task_id, 
                    "job_id": str(job.id),
                    "model_used": model_type
                })
            
            else:
                # Synchronous execution
                logger.info("Starting synchronous generation")
                try:
                    synthesizer = self._create_synthesizer(model_type, metadata)
                    
                    logger.info("Training SDV model...")
                    synthesizer.fit(df)
                    logger.info(f"Sampling {num_rows} rows...")
                    synthetic_df = synthesizer.sample(num_rows=num_rows)
                    
                    # Save synthetic data
                    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                    filename = f"synthetic_{model_type}_{timestamp}.csv"
                    filepath = os.path.join(SDV_OUTPUT_DIR, filename)
                    synthetic_df.to_csv(filepath, index=False)
                    logger.info(f"Synthetic data saved: {filepath}")
                    
                    # Create dataset record for generated data
                    generated_dataset = DatasetUpload(
                        session_id=session_id,
                        filename=filename,
                        file_path=filepath,
                        schema_json=self._detect_schema_from_df(synthetic_df),
                        row_count=len(synthetic_df),
                        column_count=len(synthetic_df.columns),
                        file_size_bytes=os.path.getsize(filepath)
                    )
                    
                    try:
                        dataset_repo.save_dataset(generated_dataset)
                        logger.info(f"Generated dataset saved to DB: {generated_dataset.id}")
                    except Exception as e:
                        logger.warning(f"Could not save generated dataset to DB: {e}")
                    
                    # Update job status
                    try:
                        job_repo.update_job_status(
                            job.id, 
                            "completed", 
                            filepath, 
                            generated_dataset.id
                        )
                    except Exception as e:
                        logger.warning(f"Could not update job completion status: {e}")
                    
                    summary = self._calculate_summary(synthetic_df)
                    result = {
                        "status": "success",
                        "file_path": filepath,
                        "dataset_id": str(generated_dataset.id),
                        "num_rows": len(synthetic_df),
                        "num_columns": len(synthetic_df.columns),
                        "columns": list(synthetic_df.columns),
                        "model_used": model_type,
                        "summary": summary,
                    }
                    logger.info(f"Generation complete: {filepath}")
                    return json.dumps(result)
                    
                except Exception as e:
                    logger.error(f"SDV generation failed: {e}")
                    try:
                        job_repo.update_job_status(job.id, "failed", error_message=str(e))
                    except Exception:
                        pass
                    return json.dumps({"status": "error", "message": f"SDV generation failed: {e}"})
            
        except Exception as e:
            logger.error(f"SDV tool failed: {e}", exc_info=True)
            return json.dumps({"status": "error", "message": f"Tool failed: {e}"})
    
    async def _arun(self, query: str) -> str:
        """Async version (not implemented, falls back to sync)"""
        return self._run(query)
    
    def _create_synthesizer(self, model_type: str, metadata: SingleTableMetadata):
        """Create SDV synthesizer based on model type"""
        if model_type == "ctgan":
            return CTGANSynthesizer(metadata, epochs=20, verbose=False)
        elif model_type == "copulagan":
            return CopulaGANSynthesizer(metadata, epochs=20, verbose=False)
        else:  # gaussian_copula (default)
            return GaussianCopulaSynthesizer(metadata)
    
    def _detect_schema_from_df(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Detect schema from DataFrame"""
        schema = {
            "columns": df.columns.tolist(),
            "types": [],
            "constraints": {},
            "statistics": {}
        }
        
        for col in df.columns:
            col_type = str(df[col].dtype)
            
            # Map pandas types to our schema types
            if 'int' in col_type:
                schema["types"].append("int")
                schema["constraints"][col] = {
                    "min": float(df[col].min()),
                    "max": float(df[col].max())
                }
            elif 'float' in col_type:
                schema["types"].append("float")
                schema["constraints"][col] = {
                    "min": float(df[col].min()),
                    "max": float(df[col].max())
                }
            elif 'datetime' in col_type or 'date' in col_type:
                schema["types"].append("datetime")
            elif 'bool' in col_type:
                schema["types"].append("bool")
            else:
                schema["types"].append("str")
                # For categorical columns, detect categories
                unique_count = df[col].nunique()
                if unique_count <= 20:  # Likely categorical
                    categories = df[col].value_counts().head(10).index.tolist()
                    schema["constraints"][col] = {
                        "categories": categories,
                        "unique_count": unique_count
                    }
            
            # Basic statistics
            schema["statistics"][col] = {
                "null_count": int(df[col].isnull().sum()),
                "unique_count": int(df[col].nunique())
            }
        
        return schema
    
    def _select_model(self, schema: Dict, num_rows: int, domain: str = None) -> str:
        try:
            types = schema.get("types", []) if isinstance(schema, dict) else []
            unique_types = len(set(types))
            has_categorical = "str" in types
            has_datetime = "datetime" in types

            # Domain-based selection
            if domain and domain.lower() in ["healthcare", "finance", "insurance"]:
                return "ctgan"

            # Complexity-based selection
            if unique_types >= 3 and (has_categorical or has_datetime):
                return "copulagan"

            # Size-based selection
            if isinstance(num_rows, int) and num_rows >= 5000:
                return "gaussian_copula"

            # Default
            return DEFAULT_SDV_MODEL
        except Exception:
            return DEFAULT_SDV_MODEL

    def _create_sample_data(self, schema: Dict, sample_size: int = 100) -> pd.DataFrame:
        """Create sample DataFrame from schema for training"""
        import random
        from datetime import datetime, timedelta
        
        columns = schema.get("columns", ["id", "value"])
        types = schema.get("types", ["int", "float"])
        constraints = schema.get("constraints", {})
        
        data = {}
        for col, dtype in zip(columns, types):
            constraint = constraints.get(col, {})
            
            if dtype == "int":
                min_val = constraint.get("min", 0)
                max_val = constraint.get("max", 1000)
                data[col] = [random.randint(min_val, max_val) for _ in range(sample_size)]
            elif dtype == "float":
                min_val = constraint.get("min", 0.0)
                max_val = constraint.get("max", 1000.0)
                data[col] = [random.uniform(min_val, max_val) for _ in range(sample_size)]
            elif dtype == "str":
                categories = constraint.get("categories")
                if categories:
                    data[col] = [random.choice(categories) for _ in range(sample_size)]
                else:
                    data[col] = [f"value_{i}" for i in range(sample_size)]
            elif dtype == "bool":
                data[col] = [random.choice([True, False]) for _ in range(sample_size)]
            elif dtype == "datetime":
                base = datetime(2020, 1, 1)
                data[col] = [base + timedelta(days=random.randint(0, 1800)) for _ in range(sample_size)]
            else:
                data[col] = [f"item_{i}" for i in range(sample_size)]
        
        return pd.DataFrame(data)
    
    def _extract_params_from_text(self, text: str) -> dict:
        """Extract parameters from natural language text as fallback"""
        params = {}
        
        # Extract numbers that could be num_rows
        import re
        numbers = re.findall(r'\d+', text)
        if numbers:
            params["num_rows"] = int(numbers[0])
        
        # Extract model types
        if "ctgan" in text.lower():
            params["model_type"] = "ctgan"
        elif "gaussian" in text.lower():
            params["model_type"] = "gaussian_copula"
        elif "copula" in text.lower():
            params["model_type"] = "gaussian_copula"
        
        # Extract domain
        if "healthcare" in text.lower() or "medical" in text.lower():
            params["domain"] = "healthcare"
        elif "finance" in text.lower() or "financial" in text.lower():
            params["domain"] = "finance"
        elif "retail" in text.lower() or "ecommerce" in text.lower():
            params["domain"] = "retail"
        
        # Extract session_id from context
        session_match = re.search(r'\[Session ID: ([^\]]+)\]', text)
        if session_match:
            params["session_id"] = session_match.group(1)
        
        logger.info(f"Extracted params from text: {params}")
        return params
    
    def _calculate_summary(self, df: pd.DataFrame) -> Dict:
        """Calculate summary statistics for generated data"""
        summary = {}
        
        for col in df.columns:
            col_summary = {}
            if df[col].dtype in ['int64', 'float64']:
                col_summary['mean'] = float(df[col].mean())
                col_summary['std'] = float(df[col].std())
                col_summary['min'] = float(df[col].min())
                col_summary['max'] = float(df[col].max())
            elif df[col].dtype == 'object':
                col_summary['unique_values'] = int(df[col].nunique())
                col_summary['most_common'] = df[col].value_counts().head(3).to_dict()
            
            summary[col] = col_summary
        
        return summary

