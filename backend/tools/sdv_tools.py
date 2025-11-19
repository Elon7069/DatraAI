# tools/sdv_tools.py
"""
SDV tools module for synthetic data generation.
Provides preprocessing, model selection, fitting, sampling, and validation functions.
"""

import logging
from typing import Dict, Any, Optional, Tuple
import pandas as pd
import numpy as np
from scipy import stats
from sdv.metadata.single_table import SingleTableMetadata
from sdv.single_table import (
    GaussianCopulaSynthesizer,
    CTGANSynthesizer,
    CopulaGANSynthesizer
)
from tools.validation_tools import generate_validation_report
from tools.bias_tools import analyze_bias

logger = logging.getLogger(__name__)


def preprocess_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """
    Preprocess dataframe for SDV model training.
    Handles dates, categories, nulls, and data type conversions.
    
    Args:
        df: Input dataframe
        
    Returns:
        Preprocessed dataframe
    """
    df_clean = df.copy()
    
    # Convert datetime columns to datetime type
    for col in df_clean.columns:
        if df_clean[col].dtype == 'object':
            # Try to convert to datetime
            try:
                df_clean[col] = pd.to_datetime(df_clean[col], errors='ignore')
            except:
                pass
    
    # Convert category dtype to object (SDV requirement)
    for col in df_clean.columns:
        if isinstance(df_clean[col].dtype, pd.CategoricalDtype):
            df_clean[col] = df_clean[col].astype('object')
    
    # Handle null values - fill with appropriate defaults
    for col in df_clean.columns:
        if df_clean[col].isnull().any():
            if pd.api.types.is_numeric_dtype(df_clean[col]):
                # Fill numeric nulls with median
                df_clean[col].fillna(df_clean[col].median(), inplace=True)
            elif pd.api.types.is_datetime64_any_dtype(df_clean[col]):
                # Fill datetime nulls with forward fill then mode
                df_clean[col] = df_clean[col].ffill()
                mode_val = df_clean[col].mode()
                if len(mode_val) > 0:
                    df_clean[col].fillna(mode_val[0], inplace=True)
                else:
                    df_clean[col].fillna(pd.Timestamp.now(), inplace=True)
            else:
                # Fill categorical nulls with mode or 'unknown'
                mode_val = df_clean[col].mode()
                if len(mode_val) > 0:
                    df_clean[col].fillna(mode_val[0], inplace=True)
                else:
                    df_clean[col].fillna('unknown', inplace=True)
    
    logger.info(f"Preprocessed dataframe: {df_clean.shape}, nulls: {df_clean.isnull().sum().sum()}")
    return df_clean


def choose_model(df: pd.DataFrame, user_pref: Optional[str] = None) -> str:
    """
    Choose appropriate SDV model based on dataset size and user preference.
    
    Model selection logic:
    - < 50 rows → GaussianCopula (fast, good for small datasets)
    - 50-1000 rows → CTGAN (balanced performance)
    - > 1000 rows → CopulaGAN (best quality for large datasets)
    
    Args:
        df: Dataframe to analyze
        user_pref: User preference for model (optional)
        
    Returns:
        Model name: "gaussian_copula", "ctgan", or "copulagan"
    """
    num_rows = len(df)
    
    # Respect user preference if provided and valid
    if user_pref:
        user_pref_lower = user_pref.lower()
        if user_pref_lower in ["gaussian_copula", "gaussiancopula", "copula"]:
            return "gaussian_copula"
        elif user_pref_lower in ["ctgan"]:
            return "ctgan"
        elif user_pref_lower in ["copulagan", "copula_gan"]:
            return "copulagan"
    
    # Auto-select based on size
    if num_rows < 50:
        model_name = "gaussian_copula"
    elif num_rows < 1000:
        model_name = "ctgan"
    else:
        model_name = "copulagan"
    
    logger.info(f"Selected model '{model_name}' for dataset with {num_rows} rows")
    return model_name


def fit_and_sample(
    df: pd.DataFrame,
    num_rows: int,
    model_name: str
) -> Tuple[pd.DataFrame, Any]:
    """
    Fit SDV model and generate synthetic data.
    
    Args:
        df: Training dataframe
        num_rows: Number of rows to generate
        model_name: Model to use ("gaussian_copula", "ctgan", or "copulagan")
        
    Returns:
        Tuple of (synthetic_dataframe, fitted_model)
    """
    try:
        # Create metadata from dataframe
        metadata = SingleTableMetadata()
        metadata.detect_from_dataframe(df)
        
        # Initialize model based on selection
        if model_name == "gaussian_copula":
            model = GaussianCopulaSynthesizer(metadata)
        elif model_name == "ctgan":
            model = CTGANSynthesizer(metadata)
        elif model_name == "copulagan":
            model = CopulaGANSynthesizer(metadata)
        else:
            raise ValueError(f"Unknown model: {model_name}")
        
        logger.info(f"Fitting {model_name} model on {len(df)} rows...")
        
        # Fit model
        model.fit(df)
        
        logger.info(f"Generating {num_rows} synthetic rows...")
        
        # Generate synthetic data
        sampled_df = model.sample(num_rows=num_rows)
        
        logger.info(f"Generated {len(sampled_df)} synthetic rows")
        
        return sampled_df, model
        
    except Exception as e:
        logger.error(f"Error in fit_and_sample: {e}")
        raise


# Legacy validate_synthetic function removed - now using validation_tools.generate_validation_report


def generate_synthetic_job(
    df: pd.DataFrame,
    num_rows: int,
    user_pref: Optional[str] = None,
    session_id: Optional[str] = None
) -> Dict[str, Any]:
    """
    Orchestrate complete synthetic data generation pipeline.
    
    Args:
        df: Input dataframe
        num_rows: Number of rows to generate
        user_pref: User preference for model (optional)
        session_id: Session ID for logging (optional)
        
    Returns:
        Dictionary with:
        - sampled_df: Generated synthetic dataframe
        - validation: Validation scores dictionary
        - model_used: Name of model used
    """
    try:
        # Step 1: Preprocess
        df_clean = preprocess_dataframe(df)
        
        # Step 2: Choose model
        model_name = choose_model(df_clean, user_pref)
        
        # Step 3: Fit and sample
        sampled_df, model = fit_and_sample(df_clean, num_rows, model_name)
        
        # Step 4: Validate using advanced validation tools
        validation_report = generate_validation_report(df_clean, sampled_df)
        
        # Step 5: Analyze bias and fairness
        bias_report = analyze_bias(df_clean, sampled_df)
        
        logger.info(f"Synthetic generation complete. Model: {model_name}, Rows: {len(sampled_df)}, "
                   f"Quality Score: {validation_report['overall_quality_score']:.3f}, "
                   f"Bias Risk Score: {bias_report['overall_bias_risk_score']:.3f}")
        
        return {
            "sampled_df": sampled_df,
            "validation": validation_report,
            "bias_report": bias_report,
            "model_used": model_name
        }
        
    except Exception as e:
        logger.error(f"Error in generate_synthetic_job: {e}")
        raise

