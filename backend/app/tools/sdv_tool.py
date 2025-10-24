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

logger = logging.getLogger(__name__)

class SDVInput(BaseModel):
    """Input schema for SDV tool"""
    schema: Dict = Field(description="Dataset schema with columns and types")
    num_rows: int = Field(description="Number of synthetic rows to generate")
    model_type: str = Field(default=DEFAULT_SDV_MODEL, description="SDV model: 'auto' | 'ctgan' | 'gaussian_copula' | 'copulagan'")
    reference_data: Optional[str] = Field(default=None, description="Optional path to reference CSV for training")
    domain: Optional[str] = Field(default=None, description="Optional domain to aid automatic model selection")
    mode: Optional[str] = Field(default="sync", description="'sync' blocks; 'async' runs in background and returns task_id")

class SyntheticDataTool(BaseTool):
    """LangChain tool for generating synthetic data using SDV"""
    
    name = "generate_synthetic_data"
    description = """Generates synthetic tabular data using SDV models (CTGAN, GaussianCopula, CopulaGAN).
    Input JSON fields:
    - schema: {columns: [...], types: [...], constraints: {...}}
    - num_rows: integer number of rows
    - model_type: 'auto' | 'ctgan' | 'gaussian_copula' | 'copulagan'
    - domain: optional domain hint (e.g., 'healthcare', 'finance', 'ecommerce')
    - reference_data: optional path to training CSV
    - mode: 'sync' (default) or 'async' to queue a background job and return {task_id}
    
    Model Selection Guide:
    - auto: Decide based on domain, schema complexity, and dataset size
    - ctgan: Complex/mixed data; privacy-sensitive (healthcare/finance); slower but higher fidelity
    - copulagan: Mixed types; balanced performance and quality
    - gaussian_copula: Mostly numeric/simple data; very fast; good for large samples
    
    Examples:
    1) Healthcare (auto):
    {"schema": {"columns": ["patient_id","age","gender","diagnosis"], "types": ["int","int","str","str"], "constraints": {"age": {"min":0,"max":120}, "gender": {"categories":["M","F","Other"]}}}, "num_rows": 5000, "model_type": "auto", "domain": "healthcare"}
    2) Finance (explicit ctgan):
    {"schema": {"columns": ["transaction_id","income","credit_score","loan_amount"], "types": ["int","float","int","float"]}, "num_rows": 3000, "model_type": "ctgan"}
    3) Ecommerce (fast):
    {"schema": {"columns": ["order_id","price","product_name","category"], "types": ["int","float","str","str"]}, "num_rows": 1000, "model_type": "gaussian_copula"}
    
    Returns: JSON with file_path, model_used, and summary statistics"""
    
    def _run(self, query: str) -> str:
        """Execute synthetic data generation"""
        try:
            # Parse input
            input_data = json.loads(query)
            schema = input_data.get("schema")
            num_rows = input_data.get("num_rows", 100)
            model_type = input_data.get("model_type", DEFAULT_SDV_MODEL).lower()
            domain = input_data.get("domain")
            reference_data_path = input_data.get("reference_data")
            mode = (input_data.get("mode") or "sync").lower()
            
            logger.info(f"Generating {num_rows} rows with {model_type} (domain={domain})")
            
            # Create or load reference data
            if reference_data_path and os.path.exists(reference_data_path):
                df = pd.read_csv(reference_data_path)
                logger.info(f"Loaded reference data: {df.shape}")
            else:
                # Create sample data from schema
                df = self._create_sample_data(schema, sample_size=min(100, num_rows))
            
            # Create SDV metadata
            metadata = SingleTableMetadata()
            metadata.detect_from_dataframe(df)
            
            # Apply constraints from schema if provided
            if "constraints" in schema:
                constraints = schema["constraints"]
                for col, constraint in constraints.items():
                    if col in df.columns:
                        if "min" in constraint or "max" in constraint:
                            metadata.update_column(col, sdtype='numerical')
                        elif "categories" in constraint:
                            metadata.update_column(col, sdtype='categorical')
            
            # Auto-select model when requested
            if model_type == "auto":
                model_type = self._select_model(schema, num_rows, domain)

            # Initialize SDV model
            if model_type == "ctgan":
                synthesizer = CTGANSynthesizer(metadata, epochs=20, verbose=False)
            elif model_type == "copulagan":
                synthesizer = CopulaGANSynthesizer(metadata, epochs=20, verbose=False)
            else:  # gaussian_copula (default)
                synthesizer = GaussianCopulaSynthesizer(metadata)
            
            if mode == "async":
                try:
                    from app.services.tasks import submit_task
                except Exception:
                    mode = "sync"

            if mode == "async":
                def job():
                    synthesizer.fit(df)
                    synthetic_df = synthesizer.sample(num_rows=num_rows)
                    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                    filename = f"synthetic_{model_type}_{timestamp}.csv"
                    filepath = os.path.join(SDV_OUTPUT_DIR, filename)
                    synthetic_df.to_csv(filepath, index=False)
                    return {
                        "status": "success",
                        "file_path": filepath,
                        "num_rows": len(synthetic_df),
                        "num_columns": len(synthetic_df.columns),
                        "columns": list(synthetic_df.columns),
                        "model_used": model_type,
                        "summary": self._calculate_summary(synthetic_df),
                    }

                task_id = submit_task(job)
                return json.dumps({"status": "queued", "task_id": task_id, "model_used": model_type})
            else:
                # Synchronous
                logger.info("Training SDV model...")
                synthesizer.fit(df)
                logger.info(f"Sampling {num_rows} rows...")
                synthetic_df = synthesizer.sample(num_rows=num_rows)
                timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                filename = f"synthetic_{model_type}_{timestamp}.csv"
                filepath = os.path.join(SDV_OUTPUT_DIR, filename)
                synthetic_df.to_csv(filepath, index=False)
                summary = self._calculate_summary(synthetic_df)
                result = {
                    "status": "success",
                    "file_path": filepath,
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
            return json.dumps({"status": "error", "message": str(e)})
    
    async def _arun(self, query: str) -> str:
        """Async version (not implemented, falls back to sync)"""
        return self._run(query)
    
    def _select_model(self, schema: Dict, num_rows: int, domain: str = None) -> str:
        """Intelligently select SDV model based on data characteristics"""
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

