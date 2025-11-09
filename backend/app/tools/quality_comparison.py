"""
Data quality comparison tool for evaluating synthetic vs real data
"""
from langchain.tools import BaseTool
from typing import Optional, Dict, Any
from pydantic import BaseModel, Field
import pandas as pd
import numpy as np
import json
import logging
from scipy import stats
from uuid import UUID
from app.services.file_manager import file_manager
from app.db.repositories import dataset_repo

logger = logging.getLogger(__name__)

class QualityComparisonInput(BaseModel):
    """Input schema for quality comparison tool"""
    synthetic_dataset_id: str = Field(description="Synthetic dataset ID")
    real_dataset_id: Optional[str] = Field(default=None, description="Real dataset ID for comparison")
    real_file_path: Optional[str] = Field(default=None, description="Direct path to real data file")
    columns: Optional[list] = Field(default=None, description="Specific columns to compare")

class QualityComparisonTool(BaseTool):
    """LangChain tool for comparing synthetic and real data quality"""
    
    name: str = "compare_data_quality"
    description: str = """Compares synthetic data quality against real data using statistical metrics.
    Input JSON fields:
    - synthetic_dataset_id: UUID of synthetic dataset (required)
    - real_dataset_id: UUID of real dataset for comparison (optional)
    - real_file_path: direct path to real data file (alternative)
    - columns: specific columns to compare (optional, defaults to numeric columns)
    
    Examples:
    1) Compare with uploaded real data: {"synthetic_dataset_id": "123e4567-e89b-12d3-a456-426614174000", "real_dataset_id": "987fcdeb-51a2-43d1-b789-123456789abc"}
    2) Compare with file: {"synthetic_dataset_id": "123e4567-e89b-12d3-a456-426614174000", "real_file_path": "./data/real.csv"}
    
    Returns: JSON with quality metrics, scores, and recommendations"""
    
    def _run(self, query: str) -> str:
        """Compare data quality"""
        try:
            # Parse input
            input_data = json.loads(query)
            synthetic_id = input_data.get("synthetic_dataset_id")
            real_id = input_data.get("real_dataset_id")
            real_path = input_data.get("real_file_path")
            columns = input_data.get("columns")
            
            if not synthetic_id:
                return json.dumps({"status": "error", "message": "synthetic_dataset_id required"})
            
            # Load synthetic data
            synthetic_df = file_manager.load_dataset_data(UUID(synthetic_id))
            if synthetic_df is None:
                return json.dumps({"status": "error", "message": "Could not load synthetic dataset"})
            
            # Load real data
            real_df = None
            if real_id:
                real_df = file_manager.load_dataset_data(UUID(real_id))
            elif real_path:
                try:
                    real_df = pd.read_csv(real_path)
                except Exception as e:
                    return json.dumps({"status": "error", "message": f"Could not load real data: {e}"})
            
            if real_df is None:
                return json.dumps({"status": "error", "message": "Real data not provided"})
            
            # Perform comparison
            comparison = self._compare_datasets(synthetic_df, real_df, columns)
            
            # Add dataset info
            synthetic_info = dataset_repo.get_dataset_by_id(UUID(synthetic_id))
            if synthetic_info:
                comparison["synthetic_dataset"] = {
                    "id": str(synthetic_info["id"]),
                    "filename": synthetic_info["filename"],
                    "row_count": synthetic_info["row_count"]
                }
            
            if real_id:
                real_info = dataset_repo.get_dataset_by_id(UUID(real_id))
                if real_info:
                    comparison["real_dataset"] = {
                        "id": str(real_info["id"]),
                        "filename": real_info["filename"],
                        "row_count": real_info["row_count"]
                    }
            
            logger.info(f"Quality comparison completed for {len(synthetic_df)} synthetic vs {len(real_df)} real rows")
            return json.dumps(comparison)
            
        except Exception as e:
            logger.error(f"Quality comparison failed: {e}")
            return json.dumps({"status": "error", "message": str(e)})
    
    async def _arun(self, query: str) -> str:
        """Async version (not implemented, falls back to sync)"""
        return self._run(query)
    
    def _compare_datasets(self, synthetic_df: pd.DataFrame, real_df: pd.DataFrame, 
                         columns: list = None) -> Dict[str, Any]:
        """Compare synthetic and real datasets"""
        comparison = {
            "status": "success",
            "overall_score": 0.0,
            "column_comparisons": {},
            "statistical_tests": {},
            "recommendations": [],
            "summary": {}
        }
        
        # Select columns to compare
        if columns is None:
            # Auto-select numeric columns that exist in both datasets
            numeric_cols = set(synthetic_df.select_dtypes(include=[np.number]).columns)
            numeric_cols = numeric_cols.intersection(set(real_df.select_dtypes(include=[np.number]).columns))
            columns = list(numeric_cols)
        
        if not columns:
            comparison["status"] = "warning"
            comparison["message"] = "No numeric columns found for comparison"
            return comparison
        
        # Compare each column
        column_scores = []
        for col in columns:
            if col in synthetic_df.columns and col in real_df.columns:
                col_comparison = self._compare_column(synthetic_df[col], real_df[col], col)
                comparison["column_comparisons"][col] = col_comparison
                column_scores.append(col_comparison["score"])
        
        # Calculate overall score
        if column_scores:
            comparison["overall_score"] = np.mean(column_scores)
        
        # Statistical tests
        comparison["statistical_tests"] = self._perform_statistical_tests(synthetic_df, real_df, columns)
        
        # Generate recommendations
        comparison["recommendations"] = self._generate_recommendations(comparison)
        
        # Summary
        comparison["summary"] = {
            "columns_compared": len(columns),
            "average_score": comparison["overall_score"],
            "best_column": max(comparison["column_comparisons"].items(), 
                             key=lambda x: x[1]["score"])[0] if comparison["column_comparisons"] else None,
            "worst_column": min(comparison["column_comparisons"].items(), 
                              key=lambda x: x[1]["score"])[0] if comparison["column_comparisons"] else None
        }
        
        return comparison
    
    def _compare_column(self, synthetic_col: pd.Series, real_col: pd.Series, col_name: str) -> Dict[str, Any]:
        """Compare a single column between synthetic and real data"""
        comparison = {
            "column": col_name,
            "score": 0.0,
            "metrics": {},
            "issues": []
        }
        
        # Remove nulls for comparison
        synthetic_clean = synthetic_col.dropna()
        real_clean = real_col.dropna()
        
        if len(synthetic_clean) == 0 or len(real_clean) == 0:
            comparison["issues"].append("No valid data for comparison")
            return comparison
        
        # Distribution similarity (Kolmogorov-Smirnov test)
        try:
            ks_stat, ks_pvalue = stats.ks_2samp(real_clean, synthetic_clean)
            comparison["metrics"]["ks_statistic"] = float(ks_stat)
            comparison["metrics"]["ks_pvalue"] = float(ks_pvalue)
            
            # Score based on p-value (higher p-value = more similar distributions)
            ks_score = min(ks_pvalue * 10, 1.0)  # Scale p-value to 0-1
            comparison["score"] += ks_score * 0.4  # 40% weight
        except Exception as e:
            comparison["issues"].append(f"KS test failed: {e}")
        
        # Statistical moments comparison
        try:
            real_mean = real_clean.mean()
            real_std = real_clean.std()
            synthetic_mean = synthetic_clean.mean()
            synthetic_std = synthetic_clean.std()
            
            # Mean similarity
            mean_diff = abs(real_mean - synthetic_mean) / (abs(real_mean) + 1e-8)
            mean_score = max(0, 1 - mean_diff)
            comparison["score"] += mean_score * 0.3  # 30% weight
            
            # Std similarity
            std_diff = abs(real_std - synthetic_std) / (real_std + 1e-8)
            std_score = max(0, 1 - std_diff)
            comparison["score"] += std_score * 0.3  # 30% weight
            
            comparison["metrics"]["mean_similarity"] = float(mean_score)
            comparison["metrics"]["std_similarity"] = float(std_score)
            comparison["metrics"]["real_mean"] = float(real_mean)
            comparison["metrics"]["synthetic_mean"] = float(synthetic_mean)
            comparison["metrics"]["real_std"] = float(real_std)
            comparison["metrics"]["synthetic_std"] = float(synthetic_std)
            
        except Exception as e:
            comparison["issues"].append(f"Statistical comparison failed: {e}")
        
        # Range coverage
        try:
            real_min, real_max = real_clean.min(), real_clean.max()
            synthetic_min, synthetic_max = synthetic_clean.min(), synthetic_clean.max()
            
            # Check if synthetic data covers the real data range
            range_coverage = 0
            if synthetic_min <= real_min and synthetic_max >= real_max:
                range_coverage = 1.0
            else:
                overlap_min = max(real_min, synthetic_min)
                overlap_max = min(real_max, synthetic_max)
                if overlap_min < overlap_max:
                    overlap_range = overlap_max - overlap_min
                    real_range = real_max - real_min
                    range_coverage = overlap_range / real_range if real_range > 0 else 0
            
            comparison["score"] += range_coverage * 0.2  # 20% weight
            comparison["metrics"]["range_coverage"] = float(range_coverage)
            
        except Exception as e:
            comparison["issues"].append(f"Range analysis failed: {e}")
        
        # Cap score at 1.0
        comparison["score"] = min(comparison["score"], 1.0)
        
        return comparison
    
    def _perform_statistical_tests(self, synthetic_df: pd.DataFrame, real_df: pd.DataFrame, 
                                  columns: list) -> Dict[str, Any]:
        """Perform statistical tests on the datasets"""
        tests = {}
        
        # Correlation preservation
        try:
            numeric_cols = [col for col in columns if col in synthetic_df.columns and col in real_df.columns]
            if len(numeric_cols) > 1:
                real_corr = real_df[numeric_cols].corr()
                synthetic_corr = synthetic_df[numeric_cols].corr()
                
                # Calculate correlation similarity
                corr_diff = np.abs(real_corr - synthetic_corr).mean().mean()
                corr_similarity = max(0, 1 - corr_diff)
                
                tests["correlation_preservation"] = {
                    "similarity_score": float(corr_similarity),
                    "average_difference": float(corr_diff)
                }
        except Exception as e:
            tests["correlation_preservation"] = {"error": str(e)}
        
        # Overall distribution test (if we have enough data)
        try:
            if len(synthetic_df) > 100 and len(real_df) > 100:
                # Sample for large datasets
                synthetic_sample = synthetic_df.sample(min(1000, len(synthetic_df)))
                real_sample = real_df.sample(min(1000, len(real_df)))
                
                # Multi-dimensional KS test approximation
                ks_scores = []
                for col in numeric_cols[:5]:  # Limit to first 5 numeric columns
                    try:
                        _, p_val = stats.ks_2samp(real_sample[col].dropna(), 
                                                 synthetic_sample[col].dropna())
                        ks_scores.append(p_val)
                    except:
                        continue
                
                if ks_scores:
                    tests["multivariate_distribution"] = {
                        "average_ks_pvalue": float(np.mean(ks_scores)),
                        "columns_tested": len(ks_scores)
                    }
        except Exception as e:
            tests["multivariate_distribution"] = {"error": str(e)}
        
        return tests
    
    def _generate_recommendations(self, comparison: Dict[str, Any]) -> list:
        """Generate recommendations based on comparison results"""
        recommendations = []
        
        overall_score = comparison["overall_score"]
        
        if overall_score > 0.8:
            recommendations.append("Excellent synthetic data quality! The generated data closely matches the real data.")
        elif overall_score > 0.6:
            recommendations.append("Good synthetic data quality. Minor improvements possible.")
        elif overall_score > 0.4:
            recommendations.append("Moderate synthetic data quality. Consider adjusting model parameters or trying a different SDV model.")
        else:
            recommendations.append("Poor synthetic data quality. Consider using a different SDV model or checking data preprocessing.")
        
        # Specific recommendations based on issues
        for col, comp in comparison["column_comparisons"].items():
            if comp["score"] < 0.3:
                recommendations.append(f"Column '{col}' has low similarity score ({comp['score']:.2f}). Consider reviewing this column's distribution.")
            
            if comp["metrics"].get("ks_pvalue", 1) < 0.05:
                recommendations.append(f"Column '{col}' distributions are significantly different (p < 0.05).")
        
        # Correlation recommendations
        if "correlation_preservation" in comparison["statistical_tests"]:
            corr_score = comparison["statistical_tests"]["correlation_preservation"].get("similarity_score", 0)
            if corr_score < 0.5:
                recommendations.append("Correlation structure is not well preserved. Consider using CTGAN or CopulaGAN for better relationship modeling.")
        
        return recommendations

# Global quality comparison instance
quality_comparison = QualityComparisonTool()
