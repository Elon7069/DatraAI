"""
Visualization Tool - Generate charts comparing real vs synthetic data
"""
from langchain.tools import BaseTool
from typing import Optional
from pydantic import BaseModel, Field
import pandas as pd
import matplotlib
matplotlib.use('Agg')  # Non-interactive backend
import matplotlib.pyplot as plt
import seaborn as sns
import os
import json
import logging
from datetime import datetime
from app.core.config import VISUALS_DIR

logger = logging.getLogger(__name__)

class VisualizationInput(BaseModel):
    """Input schema for visualization tool"""
    synthetic_data_path: str = Field(description="Path to synthetic data CSV")
    real_data_path: Optional[str] = Field(default=None, description="Optional path to real data CSV for comparison")
    columns: Optional[list] = Field(default=None, description="Specific columns to visualize")

class VisualizationTool(BaseTool):
    """LangChain tool for generating data visualizations"""
    
    name: str = "visualize_data"
    description: str = """Generates visualizations comparing real and synthetic data distributions.
    Input JSON fields:
    - synthetic_data_path: path to synthetic CSV
    - real_data_path: optional path to real data CSV
    - columns: optional list of columns to visualize
    
    Examples:
    1) Compare distributions for columns:
    {"synthetic_data_path": "./generated_data/synthetic_gaussian_copula_20240101_120000.csv", "real_data_path": "./data/real.csv", "columns": ["age","income"]}
    2) Synthetic only auto-select numeric columns:
    {"synthetic_data_path": "./generated_data/synthetic_ctgan_20240101_120000.csv"}
    
    Returns: JSON with paths to generated visualization images"""
    
    def _run(self, query: str) -> str:
        """Generate visualizations"""
        try:
            # Parse input
            input_data = json.loads(query)
            synthetic_path = input_data.get("synthetic_data_path")
            real_path = input_data.get("real_data_path")
            columns = input_data.get("columns")
            
            # Load synthetic data
            synthetic_df = pd.read_csv(synthetic_path)
            logger.info(f"Loaded synthetic data: {synthetic_df.shape}")
            
            # Load real data if provided
            real_df = None
            if real_path and os.path.exists(real_path):
                real_df = pd.read_csv(real_path)
                logger.info(f"Loaded real data: {real_df.shape}")
            
            # Select columns to visualize
            if columns is None:
                # Auto-select numeric columns
                columns = synthetic_df.select_dtypes(include=['int64', 'float64']).columns.tolist()[:4]
            
            # Generate visualizations
            vis_paths = []
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            
            # Distribution plots
            for col in columns:
                if col in synthetic_df.columns:
                    fig, axes = plt.subplots(1, 2 if real_df is not None else 1, figsize=(12, 4))
                    
                    if real_df is not None and col in real_df.columns:
                        # Side-by-side comparison
                        axes[0].hist(real_df[col].dropna(), bins=30, alpha=0.7, color='blue', edgecolor='black')
                        axes[0].set_title(f'{col} - Real Data')
                        axes[0].set_xlabel(col)
                        axes[0].set_ylabel('Frequency')
                        
                        axes[1].hist(synthetic_df[col].dropna(), bins=30, alpha=0.7, color='green', edgecolor='black')
                        axes[1].set_title(f'{col} - Synthetic Data')
                        axes[1].set_xlabel(col)
                        axes[1].set_ylabel('Frequency')
                    else:
                        # Synthetic only
                        if isinstance(axes, list):
                            ax = axes[0]
                        else:
                            ax = axes
                        ax.hist(synthetic_df[col].dropna(), bins=30, alpha=0.7, color='green', edgecolor='black')
                        ax.set_title(f'{col} - Synthetic Data Distribution')
                        ax.set_xlabel(col)
                        ax.set_ylabel('Frequency')
                    
                    plt.tight_layout()
                    
                    # Save figure
                    vis_filename = f"dist_{col}_{timestamp}.png"
                    vis_path = os.path.join(VISUALS_DIR, vis_filename)
                    plt.savefig(vis_path, dpi=100, bbox_inches='tight')
                    plt.close()
                    
                    vis_paths.append(vis_path)
                    logger.info(f"Generated visualization: {vis_path}")
            
            # Correlation heatmap for synthetic data
            numeric_cols = synthetic_df.select_dtypes(include=['int64', 'float64']).columns
            if len(numeric_cols) > 1:
                plt.figure(figsize=(10, 8))
                corr_matrix = synthetic_df[numeric_cols].corr()
                sns.heatmap(corr_matrix, annot=True, cmap='coolwarm', center=0, fmt='.2f')
                plt.title('Synthetic Data Correlation Matrix')
                plt.tight_layout()
                
                corr_filename = f"correlation_{timestamp}.png"
                corr_path = os.path.join(VISUALS_DIR, corr_filename)
                plt.savefig(corr_path, dpi=100, bbox_inches='tight')
                plt.close()
                
                vis_paths.append(corr_path)
                logger.info(f"Generated correlation heatmap: {corr_path}")
            
            result = {
                "status": "success",
                "visualizations": vis_paths,
                "columns_visualized": columns
            }
            
            return json.dumps(result)
            
        except Exception as e:
            logger.error(f"Visualization failed: {e}")
            return json.dumps({"status": "error", "message": str(e)})
    
    async def _arun(self, query: str) -> str:
        """Async version (not implemented, falls back to sync)"""
        return self._run(query)

