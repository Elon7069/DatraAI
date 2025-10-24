"""
Schema Reasoning Chain - LLM-powered dataset schema design
"""
from langchain.chains import LLMChain
from langchain.prompts import PromptTemplate
from langchain.output_parsers import PydanticOutputParser
from pydantic import BaseModel, Field
from typing import List, Dict, Optional
from app.core.llm_setup import get_schema_llm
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

# Schema reasoning prompt template
SCHEMA_PROMPT_TEMPLATE = """You are an expert Synthetic Data Scientist with deep knowledge of data modeling and realistic dataset design.

Analyze the user's request and design a comprehensive, realistic dataset schema.

User Request: {user_request}

Additional Context:
- Domain: {domain}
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
{{
  "columns": ["patient_id", "age", "gender", "blood_pressure_systolic", "diagnosis", "treatment_cost"],
  "types": ["int", "int", "str", "int", "str", "float"],
  "description": "Hospital patient records with demographic and medical information",
  "constraints": {{
    "age": {{"min": 0, "max": 120}},
    "gender": {{"categories": ["M", "F", "Other"]}},
    "blood_pressure_systolic": {{"min": 60, "max": 200}}
  }}
}}

Respond ONLY with valid JSON. No explanation, no markdown, just the JSON object.
"""

def create_schema_chain():
    """Create the schema reasoning chain"""
    llm = get_schema_llm()
    
    prompt = PromptTemplate(
        input_variables=["user_request", "domain"],
        template=SCHEMA_PROMPT_TEMPLATE
    )
    
    chain = LLMChain(llm=llm, prompt=prompt)
    return chain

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
        chain = create_schema_chain()
        
        result = chain.run(user_request=user_request, domain=domain)
        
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
    llm = get_conversational_llm()
    
    prompt = f"""You are a helpful synthetic data assistant.

The user wants: {user_request}

To generate accurate synthetic data, I need more information about: {', '.join(missing_info)}

Ask a friendly, specific clarifying question to get this information. Keep it conversational and concise.
"""
    
    try:
        from app.core.llm_setup import get_conversational_llm
        llm = get_conversational_llm()
        response = llm.predict(prompt)
        return response.strip()
    except Exception as e:
        logger.error(f"Clarification generation failed: {e}")
        return f"Could you please provide more details about: {', '.join(missing_info)}?"

