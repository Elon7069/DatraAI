"""
Schema analyzer tool for dataset analysis and SDV model recommendation
"""
from langchain.tools import BaseTool
from typing import Optional, Dict, Any
from pydantic import BaseModel, Field
import pandas as pd
import numpy as np
import json
import logging
from uuid import UUID
from app.services.file_manager import file_manager
from app.db.repositories import dataset_repo

logger = logging.getLogger(__name__)

class SchemaAnalysisInput(BaseModel):
    """Input schema for schema analyzer tool"""
    dataset_id: Optional[str] = Field(default=None, description="Dataset ID to analyze")
    file_path: Optional[str] = Field(default=None, description="Direct file path to analyze")
    domain: Optional[str] = Field(default=None, description="Domain hint for analysis")

class SchemaAnalyzerTool(BaseTool):
    """LangChain tool for analyzing dataset schemas and recommending SDV models"""
    
    name: str = "analyze_dataset_schema"
    description: str = """Analyzes dataset schema and recommends optimal SDV model.
    Input JSON fields:
    - dataset_id: UUID of uploaded dataset (preferred)
    - file_path: direct path to CSV file (alternative)
    - domain: optional domain hint (healthcare, finance, retail, etc)
    
    Examples:
    1) Analyze uploaded dataset: {"dataset_id": "123e4567-e89b-12d3-a456-426614174000"}
    2) Analyze file directly: {"file_path": "./data/sample.csv", "domain": "healthcare"}
    
    Returns: JSON with schema analysis, statistics, and model recommendation"""
    
    def _run(self, query: str) -> str:
        """Analyze dataset schema"""
        try:
            # Parse input
            input_data = json.loads(query)
            dataset_id = input_data.get("dataset_id")
            file_path = input_data.get("file_path")
            domain = input_data.get("domain")
            
            # Load dataset
            df = None
            dataset_info = None
            
            if dataset_id:
                # Load from database
                dataset_info = dataset_repo.get_dataset_by_id(UUID(dataset_id))
                if dataset_info:
                    df = file_manager.load_dataset_data(UUID(dataset_id))
                    if df is None:
                        return json.dumps({"status": "error", "message": "Could not load dataset data"})
                else:
                    return json.dumps({"status": "error", "message": "Dataset not found"})
            
            elif file_path:
                # Load directly from file
                try:
                    df = pd.read_csv(file_path)
                except Exception as e:
                    return json.dumps({"status": "error", "message": f"Could not load file: {e}"})
            
            else:
                return json.dumps({"status": "error", "message": "Either dataset_id or file_path required"})
            
            if df is None or df.empty:
                return json.dumps({"status": "error", "message": "Dataset is empty"})
            
            # Perform analysis
            analysis = self._analyze_dataframe(df, domain)
            
            # Add dataset info if available
            if dataset_info:
                analysis["dataset_info"] = {
                    "id": str(dataset_info["id"]),
                    "filename": dataset_info["filename"],
                    "row_count": dataset_info["row_count"],
                    "column_count": dataset_info["column_count"]
                }
            
            logger.info(f"Schema analysis completed for {len(df)} rows, {len(df.columns)} columns")
            return json.dumps(analysis)
            
        except Exception as e:
            logger.error(f"Schema analysis failed: {e}")
            return json.dumps({"status": "error", "message": str(e)})
    
    async def _arun(self, query: str) -> str:
        """Async version (not implemented, falls back to sync)"""
        return self._run(query)
    
    def _analyze_dataframe(self, df: pd.DataFrame, domain: str = None) -> Dict[str, Any]:
        """Perform comprehensive schema analysis"""
        analysis = {
            "status": "success",
            "schema": {},
            "statistics": {},
            "model_recommendation": {},
            "data_quality": {},
            "insights": []
        }
        
        # Basic schema info
        analysis["schema"] = {
            "columns": df.columns.tolist(),
            "row_count": len(df),
            "column_count": len(df.columns),
            "data_types": {}
        }
        
        # Column analysis
        column_stats = {}
        categorical_cols = []
        numerical_cols = []
        datetime_cols = []
        
        for col in df.columns:
            col_info = {
                "dtype": str(df[col].dtype),
                "null_count": int(df[col].isnull().sum()),
                "null_percentage": float(df[col].isnull().sum() / len(df) * 100),
                "unique_count": int(df[col].nunique()),
                "unique_percentage": float(df[col].nunique() / len(df) * 100)
            }
            
            # Determine column type
            if df[col].dtype in ['int64', 'float64']:
                numerical_cols.append(col)
                col_info.update({
                    "min": float(df[col].min()) if not df[col].isnull().all() else None,
                    "max": float(df[col].max()) if not df[col].isnull().all() else None,
                    "mean": float(df[col].mean()) if not df[col].isnull().all() else None,
                    "std": float(df[col].std()) if not df[col].isnull().all() else None
                })
            elif df[col].dtype == 'object':
                # Check if it's categorical or text
                unique_ratio = df[col].nunique() / len(df)
                if unique_ratio < 0.1:  # Less than 10% unique values
                    categorical_cols.append(col)
                    col_info["categories"] = df[col].value_counts().head(10).to_dict()
                else:
                    col_info["is_text"] = True
            elif 'datetime' in str(df[col].dtype):
                datetime_cols.append(col)
            
            analysis["schema"]["data_types"][col] = col_info
            column_stats[col] = col_info
        
        # Data quality assessment
        analysis["data_quality"] = {
            "completeness": float((1 - df.isnull().sum().sum() / (len(df) * len(df.columns))) * 100),
            "duplicate_rows": int(df.duplicated().sum()),
            "high_cardinality_cols": [col for col, stats in column_stats.items() 
                                     if stats["unique_percentage"] > 80],
            "low_cardinality_cols": [col for col, stats in column_stats.items() 
                                   if stats["unique_percentage"] < 5]
        }
        
        # Model recommendation
        model_rec = self._recommend_model(df, categorical_cols, numerical_cols, datetime_cols, domain)
        analysis["model_recommendation"] = model_rec
        
        # Generate insights
        insights = []
        
        if analysis["data_quality"]["completeness"] < 90:
            insights.append(f"Data completeness is {analysis['data_quality']['completeness']:.1f}% - consider handling missing values")
        
        if len(categorical_cols) > len(numerical_cols):
            insights.append("Dataset is categorical-heavy - CTGAN or CopulaGAN recommended")
        
        if len(df) > 10000:
            insights.append("Large dataset - consider GaussianCopula for faster generation")
        
        if analysis["data_quality"]["duplicate_rows"] > len(df) * 0.1:
            insights.append(f"High duplicate rate ({analysis['data_quality']['duplicate_rows']} rows) - consider deduplication")
        
        analysis["insights"] = insights
        
        return analysis
    
    def _recommend_model(self, df: pd.DataFrame, categorical_cols: list, 
                        numerical_cols: list, datetime_cols: list, domain: str = None) -> Dict[str, Any]:
        """Recommend optimal SDV model based on data characteristics"""
        
        recommendation = {
            "recommended_model": "gaussian_copula",
            "confidence": 0.7,
            "reasoning": [],
            "alternatives": []
        }
        
        # Domain-based recommendations
        if domain:
            if domain.lower() in ["healthcare", "finance", "insurance"]:
                recommendation["recommended_model"] = "ctgan"
                recommendation["reasoning"].append(f"Domain '{domain}' requires high fidelity - CTGAN recommended")
                recommendation["confidence"] = 0.9
        
        # Size-based recommendations
        if len(df) > 5000:
            recommendation["reasoning"].append("Large dataset - GaussianCopula preferred for speed")
            if recommendation["recommended_model"] != "ctgan":
                recommendation["recommended_model"] = "gaussian_copula"
                recommendation["confidence"] = 0.8
        
        # Complexity-based recommendations
        mixed_types = len(categorical_cols) > 0 and len(numerical_cols) > 0
        high_cardinality = any(df[col].nunique() > len(df) * 0.1 for col in categorical_cols)
        
        if mixed_types and high_cardinality:
            recommendation["recommended_model"] = "copulagan"
            recommendation["reasoning"].append("Mixed data types with high cardinality - CopulaGAN handles complexity well")
            recommendation["confidence"] = 0.85
        
        elif len(categorical_cols) > len(numerical_cols):
            recommendation["recommended_model"] = "ctgan"
            recommendation["reasoning"].append("Categorical-heavy dataset - CTGAN excels at discrete data")
            recommendation["confidence"] = 0.8
        
        # Set alternatives
        if recommendation["recommended_model"] == "ctgan":
            recommendation["alternatives"] = ["copulagan", "gaussian_copula"]
        elif recommendation["recommended_model"] == "copulagan":
            recommendation["alternatives"] = ["ctgan", "gaussian_copula"]
        else:
            recommendation["alternatives"] = ["copulagan", "ctgan"]
        
        return recommendation

# Global schema analyzer instance
schema_analyzer = SchemaAnalyzerTool()
