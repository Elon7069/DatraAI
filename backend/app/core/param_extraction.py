"""
Shared parameter extraction logic for parsing user messages
"""
import re
import logging
from typing import Dict, Any, List, Optional

logger = logging.getLogger(__name__)

def extract_params_from_text(text: str) -> Dict[str, Any]:
    """
    Extract parameters from natural language text using pattern matching.
    Fast extraction without LLM for simple requests.
    
    Args:
        text: User's message text
        
    Returns:
        Dictionary with extracted parameters:
        - action: "generate", "analyze", "visualize", "question"
        - num_rows: Number of rows requested (if detected)
        - domain: Domain hint (healthcare, finance, retail, ecommerce)
        - columns: List of column names mentioned
        - model_type: Preferred model (ctgan, copulagan, gaussian_copula)
    """
    text_lower = text.lower()
    params: Dict[str, Any] = {
        "action": None,
        "num_rows": None,
        "domain": None,
        "columns": [],
        "model_type": None
    }
    
    # Detect action
    if any(word in text_lower for word in ["generate", "create", "make", "produce", "synthesize"]):
        params["action"] = "generate"
    elif any(word in text_lower for word in ["analyze", "examine", "look at", "check"]):
        params["action"] = "analyze"
    elif any(word in text_lower for word in ["visualize", "plot", "chart", "show", "graph"]):
        params["action"] = "visualize"
    elif any(word in text_lower for word in ["compare", "comparison", "vs", "versus"]):
        params["action"] = "compare"
    else:
        params["action"] = "question"
    
    # Extract num_rows - multiple patterns with priority
    row_patterns = [
        (r"(\d+)\s*(k|thousand)\s*(rows?|records?|entries?)?", lambda m: int(m.group(1)) * 1000),
        (r"(\d+)\s*(rows?|records?|entries?)", lambda m: int(m.group(1))),
        (r"generate\s+(\d+)", lambda m: int(m.group(1))),
        (r"(\d+)\s*(synthetic|data)", lambda m: int(m.group(1))),
        (r"(\d+)", lambda m: int(m.group(1))),  # Last resort: any number
    ]
    for pattern, converter in row_patterns:
        match = re.search(pattern, text_lower)
        if match:
            try:
                params["num_rows"] = converter(match)
                break
            except (ValueError, IndexError):
                continue
    
    # Extract domain
    domain_keywords = {
        "healthcare": ["health", "medical", "patient", "hospital", "doctor", "healthcare"],
        "finance": ["finance", "financial", "bank", "loan", "credit", "transaction", "banking"],
        "retail": ["retail", "store", "product", "customer", "sales"],
        "ecommerce": ["ecommerce", "e-commerce", "online", "shop", "order", "purchase"]
    }
    for domain, keywords in domain_keywords.items():
        if any(keyword in text_lower for keyword in keywords):
            params["domain"] = domain
            break
    
    # Extract model type preference
    if "ctgan" in text_lower:
        params["model_type"] = "ctgan"
    elif "copulagan" in text_lower:
        params["model_type"] = "copulagan"
    elif "gaussian" in text_lower or "copula" in text_lower:
        params["model_type"] = "gaussian_copula"
    
    # Extract basic columns mentioned
    column_keywords = ["id", "name", "age", "email", "phone", "address", "date", "price", "amount", "category"]
    for keyword in column_keywords:
        if keyword in text_lower:
            params["columns"].append(keyword)
    
    logger.debug(f"Extracted params from text: {params}")
    return params

def extract_session_id_from_text(text: str) -> Optional[str]:
    """
    Extract session_id from text if present in context format
    
    Args:
        text: Text that may contain session ID in format [Session ID: ...]
        
    Returns:
        Session ID string or None
    """
    session_match = re.search(r'\[Session ID: ([^\]]+)\]', text)
    if session_match:
        return session_match.group(1)
    return None

