# services/intent_service.py
"""
Intent classification service using OpenAI LLM.
Extracts user intent, domain, parameters, and identifies when clarification is needed.
"""

import json
import logging
from typing import Dict, Any, Optional
from core.llm import llm_chat

logger = logging.getLogger(__name__)


INTENT_EXTRACTION_PROMPT = """You are an expert assistant that classifies user intent for a synthetic data generation system.
You must understand both **structured data** and **visual/sensor simulation** requests.

You MUST ALWAYS output valid JSON ONLY. No Markdown, no explanation, no code blocks.

-----------------------------
USER MESSAGE:
{user_message}
-----------------------------

Your tasks:
1. Extract **action** (one of: generate, analyze, visualize, compare, upload, question, help, chat)
   - "chat" = general conversation, questions, explanations
   - "question" = asking about how to use the system
   - "generate" = wants to create synthetic data
   - "analyze" = wants to analyze existing data
   - "visualize" = wants charts/graphs
   - "compare" = wants to compare datasets
   - "upload" = wants to upload a file
   - "help" = asking for help

2. Extract **domain** (if applicable):
   - healthcare → patient data, medical records, symptoms, vitals, hospital, diagnostics
   - robotics → robot navigation, warehouse robots, manipulation, industrial arms
   - self_driving → lanes, traffic, weather, lidar, radar, obstacles, autonomous vehicles
   - finance → transactions, credit, customer finance, banking
   - retail / ecommerce → sales, inventory, orders
   - generic → if unclear
   - unknown → if cannot infer

3. Extract **num_rows** (if generating):
   - Understand expressions like "5k", "1000", "ten thousand", "20k rows", etc.
   - Return as integer or null

4. Extract **scenario** (for robotics / self-driving):
   Examples:
   - "rainy night highway"
   - "daytime city with pedestrians"
   - "warehouse shelf picking"
   - "robot path planning in cluttered environment"

5. Extract **sensors** (if mentioned):
   - lidar, radar, camera, imu, depth, gps

6. Extract **model_preference**:
   - ctgan, gaussian_copula, copulagan

7. Extract **columns** (if explicitly mentioned):
   - List of column names

8. Extract **dataset_reference**:
   - "last upload", filename, "similar to previous"

9. Detect **multi_table** (boolean):
   - true if user mentions: "multi-table", "EHR", "all tables", "related tables", "generate for all tables"
   - false otherwise

10. Extract **table_group_id** (if multi_table is true):
   - UUID of the dataset group if user references an existing group

9. Identify **clarification_needed** (array of strings):
   - "num_rows" if generating but no row count specified
   - "domain" if domain is unclear
   - "scenario" if robotics/self-driving but no scenario
   - "columns" if generating but no schema info

10. Provide **confidence** score (0 to 1)

Return ONLY valid JSON in this exact format:
{{
  "action": "generate",
  "domain": "healthcare",
  "num_rows": 1000,
  "scenario": null,
  "sensors": [],
  "model_preference": null,
  "columns": ["patient_id", "age", "diagnosis"],
  "dataset_reference": null,
  "multi_table": false,
  "table_group_id": null,
  "clarification_needed": [],
  "confidence": 0.95
}}
"""


async def classify_intent(user_message: str, session_context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """
    Classify user intent using OpenAI LLM.
    
    Args:
        user_message: The user's message
        session_context: Optional session context (has_datasets, last_dataset, domain)
        
    Returns:
        Dict with intent classification including:
        - action: str
        - domain: Optional[str]
        - num_rows: Optional[int]
        - scenario: Optional[str]
        - sensors: List[str]
        - model_preference: Optional[str]
        - columns: List[str]
        - dataset_reference: Optional[str]
        - clarification_needed: List[str]
        - confidence: float
    """
    try:
        # Build context string
        context_info = ""
        if session_context:
            has_datasets = "yes" if session_context.get("has_datasets") else "no"
            last_dataset = session_context.get("last_dataset", "none")
            domain_context = session_context.get("domain", "unknown")
            context_info = f"\nSESSION CONTEXT:\n- Has datasets: {has_datasets}\n- Last dataset: {last_dataset}\n- Domain context: {domain_context}\n"
        
        prompt = INTENT_EXTRACTION_PROMPT.format(user_message=user_message)
        if context_info:
            prompt = prompt.replace("-----------------------------", context_info + "-----------------------------", 1)
        
        messages = [
            {
                "role": "system",
                "content": "You are a precise intent classification assistant. Always return valid JSON only."
            },
            {
                "role": "user",
                "content": prompt
            }
        ]
        
        # Call OpenAI API
        response_text = await llm_chat(
            messages=messages,
            model="gpt-4o-mini",
            temperature=0.15  # Low temperature for consistent classification
        )
        
        # Parse JSON response
        # Remove markdown code blocks if present
        response_text = response_text.strip()
        if response_text.startswith("```json"):
            response_text = response_text[7:]
        if response_text.startswith("```"):
            response_text = response_text[3:]
        if response_text.endswith("```"):
            response_text = response_text[:-3]
        response_text = response_text.strip()
        
        intent_data = json.loads(response_text)
        
        # Validate and set defaults
        intent_data.setdefault("action", "chat")
        intent_data.setdefault("domain", None)
        intent_data.setdefault("num_rows", None)
        intent_data.setdefault("scenario", None)
        intent_data.setdefault("sensors", [])
        intent_data.setdefault("model_preference", None)
        intent_data.setdefault("columns", [])
        intent_data.setdefault("dataset_reference", None)
        intent_data.setdefault("multi_table", False)
        intent_data.setdefault("table_group_id", None)
        intent_data.setdefault("clarification_needed", [])
        intent_data.setdefault("confidence", 0.5)
        
        # Detect multi-table from message if not set
        if not intent_data.get("multi_table"):
            message_lower = user_message.lower()
            multi_table_keywords = [
                "multi-table", "multitable", "ehr", "all tables", "related tables",
                "generate for all", "all datasets", "multiple tables", "relational"
            ]
            intent_data["multi_table"] = any(kw in message_lower for kw in multi_table_keywords)
        
        logger.info(f"Intent classified: {intent_data['action']} (confidence: {intent_data['confidence']})")
        
        return intent_data
        
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse JSON from LLM response: {e}")
        return _fallback_intent(user_message)
    except Exception as e:
        logger.error(f"Intent classification failed: {e}")
        return _fallback_intent(user_message)


# Alias for backward compatibility
parse_intent = classify_intent


def needs_clarification(intent: Dict[str, Any]) -> bool:
    """
    Check if clarification is needed based on intent.
    
    Args:
        intent: Intent dictionary
        
    Returns:
        bool: True if clarification is needed
    """
    clarification_needed = intent.get("clarification_needed", [])
    
    if not clarification_needed:
        return False
    
    # Additional logic: check if critical fields are missing for generation
    action = intent.get("action", "")
    
    if action == "generate":
        # Need num_rows for generation
        if "num_rows" in clarification_needed:
            return True
        # Need domain for generation
        if "domain" in clarification_needed:
            return True
        # Need scenario for robotics/self-driving
        domain = intent.get("domain")
        if domain in ["robotics", "self_driving"] and "scenario" in clarification_needed:
            return True
    
    return len(clarification_needed) > 0


def _fallback_intent(user_message: str) -> Dict[str, Any]:
    """Fallback intent classification using simple pattern matching."""
    message_lower = user_message.lower()
    
    # Action detection
    if any(x in message_lower for x in ["generate", "create", "synthesize", "make data"]):
        action = "generate"
    elif any(x in message_lower for x in ["analyze", "examine", "stats", "schema"]):
        action = "analyze"
    elif any(x in message_lower for x in ["visualize", "chart", "plot"]):
        action = "visualize"
    elif any(x in message_lower for x in ["compare", "difference"]):
        action = "compare"
    elif any(x in message_lower for x in ["upload", "file", "csv"]):
        action = "upload"
    elif any(x in message_lower for x in ["help", "how", "what", "explain"]):
        action = "question"
    else:
        action = "chat"
    
    # Domain detection
    domain = None
    domain_keywords = {
        "healthcare": ["patient", "hospital", "health", "medical", "doctor", "diagnosis"],
        "self_driving": ["car", "lane", "road", "traffic", "lidar", "radar", "autonomous", "vehicle"],
        "robotics": ["robot", "navigation", "warehouse", "arm", "robotic", "manipulation"],
        "finance": ["loan", "transaction", "credit", "bank", "financial"],
        "retail": ["retail", "store", "inventory", "sales"],
        "ecommerce": ["order", "cart", "customer", "purchase", "ecommerce"]
    }
    
    for dom, keywords in domain_keywords.items():
        if any(k in message_lower for k in keywords):
            domain = dom
            break
    
    # Extract num_rows
    import re
    num_rows = None
    match = re.search(r"(\d+)\s*(k|thousand)?", message_lower)
    if match:
        num = int(match.group(1))
        if match.group(2):
            num *= 1000
        num_rows = num
    
    # Extract sensors
    sensors = []
    sensor_list = ["lidar", "radar", "camera", "depth", "gps", "imu"]
    for s in sensor_list:
        if s in message_lower:
            sensors.append(s)
    
    clarification_needed = []
    if action == "generate" and not num_rows:
        clarification_needed.append("num_rows")
    if action == "generate" and not domain:
        clarification_needed.append("domain")
    
    return {
        "action": action,
        "domain": domain,
        "num_rows": num_rows,
        "scenario": None,
        "sensors": sensors,
        "model_preference": None,
        "columns": [],
        "dataset_reference": None,
        "clarification_needed": clarification_needed,
        "confidence": 0.5
    }
