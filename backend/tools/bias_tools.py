# tools/bias_tools.py
"""
Bias detection tools for synthetic data fairness analysis.
Detects demographic bias, representation drift, and fairness metrics.
"""

import logging
from typing import Dict, Any, List
import pandas as pd
import numpy as np

logger = logging.getLogger(__name__)

# Sensitive column name patterns for automatic detection
SENSITIVE_COLUMN_PATTERNS = [
    "gender", "sex", "male", "female",
    "age", "age_group", "age_range",
    "race", "ethnicity", "ethnic",
    "region", "country", "location",
    "income", "income_group", "income_range", "salary", "wage",
    "education", "education_level",
    "religion", "religious",
    "disability", "disabled",
    "marital", "marriage", "married"
]


def detect_sensitive_columns(df: pd.DataFrame) -> List[str]:
    """
    Automatically detect columns that are likely "sensitive" based on column name patterns.
    
    Args:
        df: Input dataframe
        
    Returns:
        List of detected sensitive column names
    """
    sensitive_cols = []
    df_columns_lower = [col.lower() for col in df.columns]
    
    for pattern in SENSITIVE_COLUMN_PATTERNS:
        for idx, col_lower in enumerate(df_columns_lower):
            if pattern in col_lower and df.columns[idx] not in sensitive_cols:
                sensitive_cols.append(df.columns[idx])
    
    logger.info(f"Detected {len(sensitive_cols)} sensitive columns: {sensitive_cols}")
    return sensitive_cols


def compute_representation(
    real_df: pd.DataFrame,
    synthetic_df: pd.DataFrame,
    column: str
) -> Dict[str, Any]:
    """
    Compute representation drift for a specific sensitive column.
    
    For each category in the column:
    - Compute real and synthetic normalized frequencies
    - Compute drift = abs(real_freq - synthetic_freq)
    
    Args:
        real_df: Real dataframe
        synthetic_df: Synthetic dataframe
        column: Column name to analyze
        
    Returns:
        Dictionary with:
        {
            "column": column,
            "real_distribution": {...},
            "synthetic_distribution": {...},
            "drift": {...},
            "max_drift": float
        }
    """
    if column not in real_df.columns or column not in synthetic_df.columns:
        logger.warning(f"Column {column} not found in both dataframes")
        return {
            "column": column,
            "real_distribution": {},
            "synthetic_distribution": {},
            "drift": {},
            "max_drift": 0.0
        }
    
    try:
        # Compute normalized frequencies
        real_counts = real_df[column].value_counts(normalize=True)
        synthetic_counts = synthetic_df[column].value_counts(normalize=True)
        
        # Get union of all categories
        all_categories = set(real_counts.index) | set(synthetic_counts.index)
        
        # Build distributions and compute drift
        real_dist = {}
        synthetic_dist = {}
        drift = {}
        max_drift = 0.0
        
        for cat in all_categories:
            real_freq = float(real_counts.get(cat, 0.0))
            synthetic_freq = float(synthetic_counts.get(cat, 0.0))
            drift_value = abs(real_freq - synthetic_freq)
            
            # Convert category to string for JSON serialization
            cat_str = str(cat)
            real_dist[cat_str] = real_freq
            synthetic_dist[cat_str] = synthetic_freq
            drift[cat_str] = drift_value
            
            if drift_value > max_drift:
                max_drift = drift_value
        
        return {
            "column": column,
            "real_distribution": real_dist,
            "synthetic_distribution": synthetic_dist,
            "drift": drift,
            "max_drift": float(max_drift)
        }
        
    except Exception as e:
        logger.warning(f"Failed to compute representation for {column}: {e}")
        return {
            "column": column,
            "real_distribution": {},
            "synthetic_distribution": {},
            "drift": {},
            "max_drift": 0.0
        }


def analyze_bias(
    real_df: pd.DataFrame,
    synthetic_df: pd.DataFrame
) -> Dict[str, Any]:
    """
    High-level bias analysis function.
    
    Detects sensitive columns and computes representation drift for each.
    Produces comprehensive bias report.
    
    Args:
        real_df: Real dataframe
        synthetic_df: Synthetic dataframe
        
    Returns:
        Dictionary with bias report:
        {
            "sensitive_columns_found": [...],
            "bias_details": [
                {
                    "column": "gender",
                    "real_distribution": {...},
                    "synthetic_distribution": {...},
                    "drift": {...},
                    "max_drift": 0.21
                },
                ...
            ],
            "overall_bias_risk_score": float
        }
    """
    logger.info("Starting bias analysis...")
    
    # Detect sensitive columns
    sensitive_columns = detect_sensitive_columns(real_df)
    
    if not sensitive_columns:
        logger.info("No sensitive columns detected")
        return {
            "sensitive_columns_found": [],
            "bias_details": [],
            "overall_bias_risk_score": 0.0
        }
    
    # Compute representation drift for each sensitive column
    bias_details = []
    max_drifts = []
    
    for col in sensitive_columns:
        representation_result = compute_representation(real_df, synthetic_df, col)
        bias_details.append(representation_result)
        
        max_drift = representation_result.get("max_drift", 0.0)
        if max_drift > 0:
            max_drifts.append(max_drift)
    
    # Calculate overall bias risk score (mean of all max drifts)
    overall_bias_risk_score = float(np.mean(max_drifts)) if max_drifts else 0.0
    
    logger.info(f"Bias analysis complete. Found {len(sensitive_columns)} sensitive columns. "
                f"Overall bias risk score: {overall_bias_risk_score:.3f}")
    
    return {
        "sensitive_columns_found": sensitive_columns,
        "bias_details": bias_details,
        "overall_bias_risk_score": overall_bias_risk_score
    }

