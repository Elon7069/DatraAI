"""
Intent classification chain for understanding user requests
"""
from langchain_core.prompts import PromptTemplate
from langchain_core.output_parsers import PydanticOutputParser
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from app.core.llm_setup import get_llm
import json
import logging
import re

logger = logging.getLogger(__name__)

class UserIntent(BaseModel):
    """Structured output for user intent classification"""
    action: str = Field(description="Primary action: generate, analyze, visualize, compare, upload, question, help")
    domain: Optional[str] = Field(default=None, description="Inferred domain like healthcare, finance, retail, etc")
    num_rows: Optional[int] = Field(default=None, description="Number of rows requested")
    model_preference: Optional[str] = Field(default=None, description="Preferred SDV model: ctgan, gaussian_copula, copulagan")
    dataset_reference: Optional[str] = Field(default=None, description="Reference to previous dataset (last upload, specific name, etc)")
    columns: Optional[List[str]] = Field(default=None, description="Specific columns mentioned")
    confidence: float = Field(description="Confidence score 0-1")
    clarification_needed: List[str] = Field(default=[], description="Missing information that needs clarification")

# Intent classification prompt template
INTENT_PROMPT_TEMPLATE = """You are an expert at understanding user intent for synthetic data generation tasks.

Analyze the user's message and classify their intent with high accuracy.

User Message: {user_message}

Context (if available):
- Session has uploaded datasets: {has_datasets}
- Last dataset filename: {last_dataset}
- Domain context: {domain_context}

Classify the intent and extract key parameters:

1. **action**: Primary action the user wants to perform
   - "generate": Create new synthetic data
   - "analyze": Examine existing data or schema
   - "visualize": Create charts/plots
   - "compare": Compare real vs synthetic data
   - "upload": Upload a new dataset
   - "question": Ask for help or information
   - "help": Request assistance

2. **domain**: Inferred domain (healthcare, finance, retail, ecommerce, etc.)

3. **num_rows**: Number of rows to generate (extract from text like "5k", "1000", "ten thousand")

4. **model_preference**: Preferred SDV model if mentioned (ctgan, gaussian_copula, copulagan)

5. **dataset_reference**: Reference to existing data
   - "last upload" if they mention "my last upload", "previous file", etc.
   - Specific filename if mentioned
   - "similar to X" patterns

6. **columns**: Specific columns mentioned

7. **confidence**: How confident you are in this classification (0-1)

8. **clarification_needed**: What information is missing for successful execution

Examples:
- "Generate 5k healthcare records" → action: generate, domain: healthcare, num_rows: 5000
- "Create data similar to my last upload" → action: generate, dataset_reference: last upload
- "Show me charts of the synthetic data" → action: visualize
- "How does this compare to real data?" → action: compare
- "What's the best model for this?" → action: question

Respond with valid JSON only. No explanation, no markdown, just the JSON object.
"""

def classify_intent(user_message: str, session_context: Dict[str, Any] = None) -> Dict[str, Any]:
    """
    Classify user intent from message
    
    Args:
        user_message: User's input message
        session_context: Optional session context with dataset info
        
    Returns:
        Dictionary with classified intent and extracted parameters
    """
    try:
        # Get LLM with low temperature for consistent classification
        llm = get_llm(temperature=0.1)
        
        # Create prompt template
        prompt = PromptTemplate(
            input_variables=["user_message", "has_datasets", "last_dataset", "domain_context"],
            template=INTENT_PROMPT_TEMPLATE
        )
        
        # Prepare context
        has_datasets = "yes" if session_context and session_context.get("has_datasets") else "no"
        last_dataset = session_context.get("last_dataset", "none") if session_context else "none"
        domain_context = session_context.get("domain", "unknown") if session_context else "unknown"
        
        # Format prompt and invoke LLM directly with timeout
        formatted_prompt = prompt.format(
            user_message=user_message,
            has_datasets=has_datasets,
            last_dataset=last_dataset,
            domain_context=domain_context
        )
        
        # Invoke LLM with timeout protection (8 seconds for intent classification)
        from app.core.llm_setup import safe_llm_invoke
        try:
            result = safe_llm_invoke(llm, formatted_prompt, timeout=8.0)
        except (TimeoutError, Exception) as e:
            logger.warning(f"LLM intent classification timed out or failed: {e}, using fallback")
            raise  # Let caller handle fallback
        
        # Parse JSON response
        intent_dict = json.loads(result.strip())
        
        # Validate with Pydantic
        intent = UserIntent(**intent_dict)
        result_dict = intent.dict()
        
        logger.info(f"Intent classified: {intent.action} (confidence: {intent.confidence})")
        return result_dict
        
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse intent JSON: {e}")
        # Fallback to simple pattern matching
        return _fallback_intent_classification(user_message)
    except Exception as e:
        logger.error(f"Intent classification failed: {e}")
        return _fallback_intent_classification(user_message)

def _fallback_intent_classification(user_message: str) -> Dict[str, Any]:
    """Fallback intent classification using pattern matching"""
    message_lower = user_message.lower()
    
    # Determine action
    if any(word in message_lower for word in ["generate", "create", "make", "produce", "synthesize"]):
        action = "generate"
    elif any(word in message_lower for word in ["analyze", "examine", "look at", "check"]):
        action = "analyze"
    elif any(word in message_lower for word in ["visualize", "plot", "chart", "show", "graph"]):
        action = "visualize"
    elif any(word in message_lower for word in ["compare", "comparison", "vs", "versus"]):
        action = "compare"
    elif any(word in message_lower for word in ["upload", "file", "csv"]):
        action = "upload"
    elif any(word in message_lower for word in ["help", "how", "what", "?"]):
        action = "question"
    else:
        action = "question"
    
    # Extract number of rows - improved pattern matching
    num_rows = None
    # Try various patterns: "100 rows", "5k", "1000", "ten thousand", etc.
    row_patterns = [
        (r"(\d+)\s*(k|thousand)\s*(rows?|records?|entries?)?", lambda m: int(m.group(1)) * 1000),
        (r"(\d+)\s*(rows?|records?|entries?)", lambda m: int(m.group(1))),
        (r"generate\s+(\d+)", lambda m: int(m.group(1))),  # "generate 100"
        (r"(\d+)\s+(synthetic|data)", lambda m: int(m.group(1))),  # "100 synthetic data"
    ]
    for pattern, converter in row_patterns:
        row_match = re.search(pattern, message_lower)
        if row_match:
            try:
                num_rows = converter(row_match)
                break
            except (ValueError, IndexError):
                continue
    
    # Extract domain
    domain = None
    domain_keywords = {
        "healthcare": ["health", "medical", "patient", "hospital", "doctor"],
        "finance": ["financial", "bank", "loan", "credit", "transaction"],
        "retail": ["retail", "store", "product", "customer", "sales"],
        "ecommerce": ["ecommerce", "online", "shop", "order", "purchase"]
    }
    
    for dom, keywords in domain_keywords.items():
        if any(keyword in message_lower for keyword in keywords):
            domain = dom
            break
    
    # Extract model preference
    model_preference = None
    if "ctgan" in message_lower:
        model_preference = "ctgan"
    elif "copulagan" in message_lower:
        model_preference = "copulagan"
    elif "gaussian" in message_lower or "copula" in message_lower:
        model_preference = "gaussian_copula"
    
    # Check for dataset reference
    dataset_reference = None
    if any(phrase in message_lower for phrase in ["last upload", "previous file", "my upload", "last file"]):
        dataset_reference = "last upload"
    
    # Determine what clarification is needed based on needs_clarification logic
    clarification_needed = []
    columns = []  # Initialize columns variable
    if action == "generate":
        if not num_rows:
            clarification_needed.append("num_rows")
        if not dataset_reference and not columns:
            clarification_needed.append("schema")
    
    return {
        "action": action,
        "domain": domain,
        "num_rows": num_rows,
        "model_preference": model_preference,
        "dataset_reference": dataset_reference,
        "columns": [],
        "confidence": 0.7,  # Lower confidence for fallback
        "clarification_needed": clarification_needed
    }

def needs_clarification(intent: Dict[str, Any]) -> bool:
    """Check if intent needs clarification"""
    if intent["action"] == "generate":
        # Need num_rows for generation
        if not intent.get("num_rows"):
            return True
        # Need schema, reference dataset, OR a known domain (domains have default schemas)
        has_data_source = (
            intent.get("dataset_reference") or
            intent.get("columns") or
            intent.get("domain") in ["healthcare", "finance", "retail", "ecommerce"]
        )
        if not has_data_source:
            return True
    return False

def generate_clarification_question(intent: Dict[str, Any]) -> str:
    """Generate clarifying question based on missing information"""
    # First check if needs_clarification logic indicates missing info
    if needs_clarification(intent):
        # Build clarification_needed list from actual missing fields
        missing = []
        if intent["action"] == "generate":
            if not intent.get("num_rows"):
                missing.append("num_rows")
            if not intent.get("dataset_reference") and not intent.get("columns"):
                missing.append("schema")
    else:
        # Use the provided clarification_needed if already set
        missing = intent.get("clarification_needed", [])
    
    if not missing:
        return ""
    
    # Generate comprehensive question covering all missing fields
    questions = []
    if "num_rows" in missing:
        questions.append("How many rows would you like me to generate?")
    
    if "schema" in missing:
        questions.append("What columns should the data have? (e.g., id, name, age, category)")
    
    if "domain" in missing:
        questions.append("What domain is this for? (e.g., healthcare, finance, retail, ecommerce)")
    
    if questions:
        return "I need a bit more information: " + " ".join(questions)
    
    return "Could you provide more details about what you'd like me to do?"
