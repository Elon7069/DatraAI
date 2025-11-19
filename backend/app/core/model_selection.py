"""
Shared model selection logic for SDV models
"""
import logging
from typing import Dict, Any, Optional
from app.core.config import DEFAULT_SDV_MODEL

logger = logging.getLogger(__name__)

def select_sdv_model(schema: Dict[str, Any], num_rows: int, domain: Optional[str] = None) -> str:
    """
    Select the appropriate SDV model based on schema, size, and domain
    
    Args:
        schema: Dataset schema with columns and types
        num_rows: Number of rows to generate
        domain: Optional domain hint (healthcare, finance, etc.)
        
    Returns:
        Model type: 'ctgan', 'gaussian_copula', or 'copulagan'
    """
    try:
        types = schema.get("types", []) if isinstance(schema, dict) else []
        unique_types = len(set(types))
        has_categorical = "str" in types
        has_datetime = "datetime" in types

        # Domain-based selection (privacy-sensitive domains prefer CTGAN)
        if domain and domain.lower() in ["healthcare", "finance", "insurance"]:
            logger.info(f"Selected CTGAN for privacy-sensitive domain: {domain}")
            return "ctgan"

        # Complexity-based selection (mixed types prefer CopulaGAN)
        if unique_types >= 3 and (has_categorical or has_datetime):
            logger.info(f"Selected CopulaGAN for complex schema with {unique_types} unique types")
            return "copulagan"

        # Size-based selection (large datasets prefer GaussianCopula for speed)
        if isinstance(num_rows, int) and num_rows >= 5000:
            logger.info(f"Selected GaussianCopula for large dataset: {num_rows} rows")
            return "gaussian_copula"

        # Default
        logger.info(f"Using default model: {DEFAULT_SDV_MODEL}")
        return DEFAULT_SDV_MODEL
    except Exception as e:
        logger.warning(f"Model selection failed, using default: {e}")
        return DEFAULT_SDV_MODEL

