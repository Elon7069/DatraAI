# tools/validation_tools.py
"""
Advanced validation tools for synthetic data quality assessment.
Provides KS test, TVD, correlation drift, and distribution summaries.
"""

import logging
from typing import Dict, Any
import pandas as pd
import numpy as np
from scipy import stats

logger = logging.getLogger(__name__)


def compute_ks_drift(real_df: pd.DataFrame, synthetic_df: pd.DataFrame) -> Dict[str, float]:
    """
    Compute Kolmogorov-Smirnov test statistics for numerical columns.
    
    Args:
        real_df: Real dataframe
        synthetic_df: Synthetic dataframe
        
    Returns:
        Dictionary mapping column names to KS statistics
        { col_name: ks_statistic }
    """
    ks_results = {}
    
    # Get numerical columns only
    numeric_cols = real_df.select_dtypes(include=[np.number]).columns
    
    for col in numeric_cols:
        if col not in synthetic_df.columns:
            continue
            
        try:
            real_vals = real_df[col].dropna()
            synthetic_vals = synthetic_df[col].dropna()
            
            if len(real_vals) > 0 and len(synthetic_vals) > 0:
                # KS test returns (statistic, p-value)
                ks_statistic, _ = stats.ks_2samp(real_vals, synthetic_vals)
                ks_results[col] = float(ks_statistic)
            else:
                logger.warning(f"Skipping KS test for {col}: insufficient data")
        except Exception as e:
            logger.warning(f"Failed to compute KS drift for {col}: {e}")
    
    return ks_results


def compute_tvd_drift(real_df: pd.DataFrame, synthetic_df: pd.DataFrame) -> Dict[str, float]:
    """
    Compute Total Variation Distance (TVD) for categorical columns.
    
    TVD = 0.5 * sum(|p_i - q_i|) where p_i and q_i are normalized frequencies.
    
    Args:
        real_df: Real dataframe
        synthetic_df: Synthetic dataframe
        
    Returns:
        Dictionary mapping column names to TVD values
        { col_name: tvd_value }
    """
    tvd_results = {}
    
    # Get categorical columns (object and category dtypes)
    categorical_cols = real_df.select_dtypes(include=['object', 'category']).columns
    
    for col in categorical_cols:
        if col not in synthetic_df.columns:
            continue
            
        try:
            # Compute normalized value counts
            real_counts = real_df[col].value_counts(normalize=True)
            synthetic_counts = synthetic_df[col].value_counts(normalize=True)
            
            # Get union of all categories
            all_categories = set(real_counts.index) | set(synthetic_counts.index)
            
            # Calculate TVD: 0.5 * sum(|P_real - P_synthetic|)
            tvd = 0.0
            for cat in all_categories:
                p_real = real_counts.get(cat, 0.0)
                p_synthetic = synthetic_counts.get(cat, 0.0)
                tvd += abs(p_real - p_synthetic)
            tvd = 0.5 * tvd
            
            tvd_results[col] = float(tvd)
        except Exception as e:
            logger.warning(f"Failed to compute TVD drift for {col}: {e}")
    
    return tvd_results


def compute_correlation_drift(real_df: pd.DataFrame, synthetic_df: pd.DataFrame) -> Dict[str, Any]:
    """
    Compute correlation drift between real and synthetic data.
    
    For numerical columns only, computes correlation matrices and
    calculates mean absolute difference.
    
    Args:
        real_df: Real dataframe
        synthetic_df: Synthetic dataframe
        
    Returns:
        Dictionary with:
        {
            "matrix_real": <dict>,  # Correlation matrix as dict
            "matrix_synthetic": <dict>,  # Correlation matrix as dict
            "drift_score": <float>  # Mean absolute difference
        }
    """
    # Get numerical columns only
    numeric_cols = real_df.select_dtypes(include=[np.number]).columns
    
    # Filter to columns present in both dataframes
    common_numeric_cols = [col for col in numeric_cols if col in synthetic_df.columns]
    
    if len(common_numeric_cols) < 2:
        logger.warning("Insufficient numerical columns for correlation drift")
        return {
            "matrix_real": {},
            "matrix_synthetic": {},
            "drift_score": 0.0
        }
    
    try:
        # Compute correlation matrices
        real_corr = real_df[common_numeric_cols].corr()
        synthetic_corr = synthetic_df[common_numeric_cols].corr()
        
        # Convert to dictionaries (only upper triangle to avoid duplicates)
        matrix_real = {}
        matrix_synthetic = {}
        
        for i, col1 in enumerate(common_numeric_cols):
            for j, col2 in enumerate(common_numeric_cols):
                if i <= j:  # Upper triangle including diagonal
                    key = f"{col1}__{col2}"
                    matrix_real[key] = float(real_corr.loc[col1, col2])
                    matrix_synthetic[key] = float(synthetic_corr.loc[col1, col2])
        
        # Compute mean absolute difference
        drift_score = float(np.mean(np.abs(real_corr.values - synthetic_corr.values)))
        
        return {
            "matrix_real": matrix_real,
            "matrix_synthetic": matrix_synthetic,
            "drift_score": drift_score
        }
    except Exception as e:
        logger.warning(f"Failed to compute correlation drift: {e}")
        return {
            "matrix_real": {},
            "matrix_synthetic": {},
            "drift_score": 0.0
        }


def summarize_distributions(real_df: pd.DataFrame, synthetic_df: pd.DataFrame) -> Dict[str, Any]:
    """
    Summarize distributions for both real and synthetic data.
    
    For numerical columns: min, max, mean, std
    For categorical columns: category frequencies
    
    Args:
        real_df: Real dataframe
        synthetic_df: Synthetic dataframe
        
    Returns:
        Structured dictionary with distribution summaries
    """
    summary = {
        "numerical": {},
        "categorical": {}
    }
    
    # Numerical columns summary
    numeric_cols = real_df.select_dtypes(include=[np.number]).columns
    for col in numeric_cols:
        if col not in synthetic_df.columns:
            continue
            
        try:
            real_vals = real_df[col].dropna()
            synthetic_vals = synthetic_df[col].dropna()
            
            if len(real_vals) > 0 and len(synthetic_vals) > 0:
                summary["numerical"][col] = {
                    "real": {
                        "min": float(real_vals.min()),
                        "max": float(real_vals.max()),
                        "mean": float(real_vals.mean()),
                        "std": float(real_vals.std()) if len(real_vals) > 1 else 0.0
                    },
                    "synthetic": {
                        "min": float(synthetic_vals.min()),
                        "max": float(synthetic_vals.max()),
                        "mean": float(synthetic_vals.mean()),
                        "std": float(synthetic_vals.std()) if len(synthetic_vals) > 1 else 0.0
                    }
                }
        except Exception as e:
            logger.warning(f"Failed to summarize numerical column {col}: {e}")
    
    # Categorical columns summary
    categorical_cols = real_df.select_dtypes(include=['object', 'category']).columns
    for col in categorical_cols:
        if col not in synthetic_df.columns:
            continue
            
        try:
            real_counts = real_df[col].value_counts(normalize=True).to_dict()
            synthetic_counts = synthetic_df[col].value_counts(normalize=True).to_dict()
            
            # Convert numpy types to native Python types for JSON serialization
            real_counts_clean = {str(k): float(v) for k, v in real_counts.items()}
            synthetic_counts_clean = {str(k): float(v) for k, v in synthetic_counts.items()}
            
            summary["categorical"][col] = {
                "real": real_counts_clean,
                "synthetic": synthetic_counts_clean
            }
        except Exception as e:
            logger.warning(f"Failed to summarize categorical column {col}: {e}")
    
    return summary


def generate_validation_report(real_df: pd.DataFrame, synthetic_df: pd.DataFrame) -> Dict[str, Any]:
    """
    Generate comprehensive validation report combining all validation metrics.
    
    Args:
        real_df: Real dataframe
        synthetic_df: Synthetic dataframe
        
    Returns:
        Dictionary with validation report:
        {
            "ks_drift": {...},
            "tvd_drift": {...},
            "correlation_drift": {...},
            "distribution_summary": {...},
            "overall_quality_score": float
        }
    """
    logger.info("Generating comprehensive validation report...")
    
    # Compute all validation metrics
    ks_drift = compute_ks_drift(real_df, synthetic_df)
    tvd_drift = compute_tvd_drift(real_df, synthetic_df)
    correlation_drift = compute_correlation_drift(real_df, synthetic_df)
    distribution_summary = summarize_distributions(real_df, synthetic_df)
    
    # Calculate overall quality score
    # Normalize drift values (lower is better, so we convert to scores)
    # KS: 0-1, lower is better -> score = 1 - ks_statistic
    # TVD: 0-1, lower is better -> score = 1 - tvd
    # Correlation drift: 0-2 (theoretical max), normalize to 0-1 -> score = 1 - min(drift/2, 1)
    
    quality_scores = []
    
    # Add KS scores (1 - ks_statistic)
    for ks_stat in ks_drift.values():
        quality_scores.append(1.0 - ks_stat)
    
    # Add TVD scores (1 - tvd)
    for tvd in tvd_drift.values():
        quality_scores.append(1.0 - tvd)
    
    # Add correlation drift score (1 - normalized drift)
    corr_drift = correlation_drift.get("drift_score", 0.0)
    corr_score = 1.0 - min(corr_drift / 2.0, 1.0)  # Normalize to 0-1
    if corr_drift > 0:  # Only add if we have correlation data
        quality_scores.append(corr_score)
    
    # Calculate overall quality score as mean of all scores
    if quality_scores:
        overall_quality_score = float(np.mean(quality_scores))
    else:
        overall_quality_score = 0.0
    
    logger.info(f"Validation report complete. Overall quality score: {overall_quality_score:.3f}")
    
    return {
        "ks_drift": ks_drift,
        "tvd_drift": tvd_drift,
        "correlation_drift": correlation_drift,
        "distribution_summary": distribution_summary,
        "overall_quality_score": overall_quality_score
    }

