"""
Schema Reasoning - LLM-powered dataset schema design (using direct OpenAI API)
"""
from pydantic import BaseModel, Field
from typing import List, Dict, Optional
from app.core.llm_setup import get_schema_inference, get_conversational_response
import json
import logging

logger = logging.getLogger(__name__)

class DatasetSchema(BaseModel):
    """Structured output for dataset schema"""
    domain: Optional[str] = Field(default="general", description="Inferred domain like healthcare, finance, retail, etc")
    columns: List[str] = Field(description="List of column names")
    types: List[str] = Field(description="Data types for each column (int, float, str, bool, datetime)")
    description: str = Field(description="Brief description of the dataset")
    constraints: Optional[Dict] = Field(default={}, description="Optional constraints (ranges, categories, etc)")

# Schema reasoning system prompt
SCHEMA_SYSTEM_PROMPT = """You are an expert Synthetic Data Scientist with deep knowledge of data modeling and realistic dataset design.

Analyze the user's request and design a comprehensive, realistic dataset schema.

Additional Context:
- Intended use: Generate synthetic data that mimics real-world patterns
- Consider relationships between columns
- Infer reasonable constraints (age ranges, categories, etc)

Output a JSON schema with:
1. "domain": Domain string (healthcare, finance, retail, etc)
2. "columns": Array of column names (descriptive, snake_case)
3. "types": Array of data types matching columns (int, float, str, bool, datetime)
4. "description": Brief 1-sentence dataset description
5. "constraints": Object with optional constraints like ranges, categories, patterns

Example output:
{
  "columns": ["patient_id", "age", "gender", "blood_pressure_systolic", "diagnosis", "treatment_cost"],
  "types": ["int", "int", "str", "int", "str", "float"],
  "description": "Hospital patient records with demographic and medical information",
  "constraints": {
    "age": {"min": 0, "max": 120},
    "gender": {"categories": ["M", "F", "Other"]},
    "blood_pressure_systolic": {"min": 60, "max": 200}
  }
}

Respond ONLY with valid JSON. No explanation, no markdown, just the JSON object."""

def infer_schema_from_prompt(user_request: str, domain: str = "general") -> Dict:
    """
    Use LLM to infer dataset schema from natural language request
    
    Args:
        user_request: User's natural language request
        domain: Domain hint (healthcare, finance, retail, etc)
        
    Returns:
        Dictionary with schema information
    """
    try:
        # Call OpenAI for schema inference
        try:
            result = get_schema_inference(
                user_request=user_request,
                domain=domain,
                system_prompt=SCHEMA_SYSTEM_PROMPT,
                timeout=12.0
            )
        except (TimeoutError, Exception) as e:
            logger.warning(f"LLM schema inference timed out or failed: {e}, using fallback")
            raise  # Let caller handle fallback
        
        # Parse JSON response
        schema_dict = json.loads(result.strip())
        
        # Validate with Pydantic (adds default domain if missing)
        schema = DatasetSchema(**schema_dict)
        result_dict = schema.dict()
        
        logger.info(f"Schema inferred: {schema.description}")
        return result_dict
        
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse LLM JSON output: {e}")
        # Fallback to simple schema
        return {
            "domain": domain,
            "columns": ["id", "value"],
            "types": ["int", "float"],
            "description": "Simple dataset",
            "constraints": {}
        }
    except Exception as e:
        logger.error(f"Schema inference failed: {e}")
        raise

def clarify_schema(user_request: str, missing_info: List[str]) -> str:
    """
    Generate clarifying questions for incomplete schema
    
    Args:
        user_request: Original user request
        missing_info: List of missing information
        
    Returns:
        Clarifying question string
    """
    system_prompt = "You are a helpful synthetic data assistant."
    
    user_message = f"""The user wants: {user_request}

To generate accurate synthetic data, I need more information about: {', '.join(missing_info)}

Ask a friendly, specific clarifying question to get this information. Keep it conversational and concise."""
    
    try:
        result = get_conversational_response(
            user_message=user_message,
            system_prompt=system_prompt,
            timeout=10.0
        )
        return result.strip()
    except Exception as e:
        logger.error(f"Clarification generation failed: {e}")
        return f"Could you please provide more details about: {', '.join(missing_info)}?"
