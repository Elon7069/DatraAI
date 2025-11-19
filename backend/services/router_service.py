# services/router_service.py
"""
Step 3: Router service that decides how to handle user requests.
Routes to appropriate handlers without executing tools.
"""

from typing import Dict, Any
from services.intent_service import needs_clarification
from core.llm import llm_chat
import logging

logger = logging.getLogger(__name__)


async def route_action(intent: Dict[str, Any], original_message: str) -> Dict[str, Any]:
    """
    Route action based on classified intent.
    
    Args:
        intent: Classified intent dictionary
        original_message: Original user message
        
    Returns:
        Dict with routing information:
        {
            "route": str,  # "chat", "question", "clarify", "generate", "analyze", "visualize", "compare"
            "reply": str,  # GPT-style response (for chat/question/clarify)
            "intent": Dict,  # Intent data
            "next_step": str,  # "sdv_agent", "analysis_agent", etc. (if applicable)
        }
    """
    action = intent.get("action", "chat")
    clarification_needed = intent.get("clarification_needed", [])
    
    # CASE 1: Clarification required
    if needs_clarification(intent):
        reply = await _generate_clarification_reply(original_message, intent, clarification_needed)
        return {
            "route": "clarify",
            "reply": reply,
            "intent": intent,
            "next_step": None
        }
    
    # CASE 2: General chat
    if action == "chat":
        reply = await _generate_chat_reply(original_message)
        return {
            "route": "chat",
            "reply": reply,
            "intent": intent,
            "next_step": None
        }
    
    # CASE 3: Question / Help
    if action == "question" or action == "help":
        reply = await _generate_question_reply(original_message)
        return {
            "route": "question",
            "reply": reply,
            "intent": intent,
            "next_step": None
        }
    
    # CASE 4: Generate (route to SDV generation)
    if action == "generate":
        reply = await _generate_action_acknowledgment(original_message, intent, "generate")
        return {
            "route": "generate",
            "reply": reply,
            "intent": intent,
            "next_step": "sdv_generate"
        }
    
    # CASE 5: Analyze
    if action == "analyze":
        reply = await _generate_action_acknowledgment(original_message, intent, "analyze")
        return {
            "route": "analyze",
            "reply": reply,
            "intent": intent,
            "next_step": "analysis_agent"
        }
    
    # CASE 6: Visualize
    if action == "visualize":
        reply = await _generate_action_acknowledgment(original_message, intent, "visualize")
        return {
            "route": "visualize",
            "reply": reply,
            "intent": intent,
            "next_step": "visualizer_agent"
        }
    
    # CASE 7: Compare
    if action == "compare":
        reply = await _generate_action_acknowledgment(original_message, intent, "compare")
        return {
            "route": "compare",
            "reply": reply,
            "intent": intent,
            "next_step": "compare_agent"
        }
    
    # FALLBACK: Default to chat
    reply = await _generate_chat_reply(original_message)
    return {
        "route": "chat",
        "reply": reply,
        "intent": intent,
        "next_step": None
    }


async def _generate_clarification_reply(
    original_message: str,
    intent: Dict[str, Any],
    clarification_needed: list
) -> str:
    """Generate a natural clarifying question using GPT."""
    # Build human-readable description of what's missing
    missing_descriptions = []
    if "num_rows" in clarification_needed:
        missing_descriptions.append("how many rows you'd like")
    if "domain" in clarification_needed:
        missing_descriptions.append("what domain this is for (healthcare, finance, robotics, etc.)")
    if "scenario" in clarification_needed:
        missing_descriptions.append("what scenario you have in mind")
    if "sensors" in clarification_needed:
        missing_descriptions.append("which sensors you need")
    if "columns" in clarification_needed:
        missing_descriptions.append("what columns or fields you want")
    
    missing_text = ", ".join(missing_descriptions)
    
    # Build what we understood so far
    understood_parts = []
    if intent.get("domain"):
        understood_parts.append(f"domain: {intent['domain']}")
    if intent.get("num_rows"):
        understood_parts.append(f"{intent['num_rows']} rows")
    if intent.get("scenario"):
        understood_parts.append(f"scenario: {intent['scenario']}")
    
    understood_text = ", ".join(understood_parts) if understood_parts else "some details"
    
    messages = [
        {
            "role": "system",
            "content": """You are a helpful, friendly AI assistant like ChatGPT. 
You need to ask clarifying questions in a natural, conversational way.
- Acknowledge what you understood
- Explain why you need the missing information
- Ask in a friendly, helpful manner
- Be concise but warm
- Don't sound robotic or formal"""
        },
        {
            "role": "user",
            "content": f"""The user said: "{original_message}"

I understood: {understood_text}
I still need to know: {missing_text}

Generate a friendly, natural clarifying question. Be conversational like ChatGPT."""
        }
    ]
    
    try:
        response = await llm_chat(messages=messages, temperature=0.7)
        return response
    except Exception as e:
        logger.error(f"Failed to generate clarification: {e}")
        return f"I'd love to help! I understood {understood_text}, but I need a bit more info. {missing_text.capitalize()}?"


async def _generate_chat_reply(original_message: str) -> str:
    """Generate a GPT-style chat reply."""
    messages = [
        {
            "role": "system",
            "content": """You are a helpful, friendly AI assistant for a synthetic data generation system.
You help users with:
- Understanding how to generate synthetic data
- Explaining concepts about data generation
- Having natural conversations
- Answering questions about the system

Respond exactly like ChatGPT:
- Be conversational, friendly, and natural
- Use natural language (not robotic)
- Be helpful and informative
- If you don't know something, say so honestly
- Keep responses concise but complete
- Show personality and warmth"""
        },
        {
            "role": "user",
            "content": original_message
        }
    ]
    
    try:
        response = await llm_chat(messages=messages, temperature=0.7)
        return response
    except Exception as e:
        logger.error(f"Failed to generate chat reply: {e}")
        return "I'm here to help! What would you like to know about generating synthetic data?"


async def _generate_question_reply(original_message: str) -> str:
    """Generate a GPT-style question/help reply."""
    messages = [
        {
            "role": "system",
            "content": """You are an expert AI assistant specializing in synthetic data generation.
You help users understand:
- How to generate synthetic data for different domains (healthcare, finance, robotics, self-driving cars, etc.)
- What the system can do
- How to use the system effectively
- Best practices for synthetic data

Respond like ChatGPT:
- Be knowledgeable but friendly
- Explain concepts clearly
- Provide examples when helpful
- Use natural, conversational language
- Break down complex topics simply"""
        },
        {
            "role": "user",
            "content": original_message
        }
    ]
    
    try:
        response = await llm_chat(messages=messages, temperature=0.7)
        return response
    except Exception as e:
        logger.error(f"Failed to generate question reply: {e}")
        return "I'd be happy to help! Could you tell me more about what you'd like to know?"


async def _generate_action_acknowledgment(
    original_message: str,
    intent: Dict[str, Any],
    action: str
) -> str:
    """Generate acknowledgment for action requests (generate/analyze/etc.)."""
    domain = intent.get("domain")
    num_rows = intent.get("num_rows")
    scenario = intent.get("scenario")
    sensors = intent.get("sensors", [])
    columns = intent.get("columns", [])
    multi_table = intent.get("multi_table", False)
    
    # Build natural language description
    understood_details = []
    if domain:
        understood_details.append(f"domain: **{domain}**")
    if num_rows:
        understood_details.append(f"**{num_rows:,} rows**")
    if scenario:
        understood_details.append(f"scenario: **{scenario}**")
    if sensors:
        understood_details.append(f"sensors: **{', '.join(sensors)}**")
    if columns:
        understood_details.append(f"columns: **{', '.join(columns[:5])}**" + ("..." if len(columns) > 5 else ""))
    
    understood_summary = ", ".join(understood_details) if understood_details else "your request"
    
    action_descriptions = {
        "generate": "generate synthetic data",
        "analyze": "analyze data",
        "compare": "compare datasets",
        "visualize": "create visualizations"
    }
    action_description = action_descriptions.get(action, "process your request")
    
    # Add multi-table context if applicable
    multi_table_context = ""
    if multi_table:
        multi_table_context = "\n\nIMPORTANT: This is a MULTI-TABLE request. The user wants to generate synthetic data for multiple related tables (like EHR data with patients, visits, diagnoses, etc.). Mention that you'll generate data for all related tables while maintaining referential integrity."
    
    messages = [
        {
            "role": "system",
            "content": """You are a helpful AI assistant. The user has made a request to work with synthetic data.
Your job is to:
1. Acknowledge what you understood from their request
2. Summarize the key parameters (domain, rows, scenario, etc.)
3. Explain that you're preparing to handle their request
4. Be conversational, friendly, and natural like ChatGPT
5. Show enthusiasm and helpfulness

Do NOT:
- Generate actual data yet
- Execute any tools
- Return JSON or structured data
- Sound robotic or formal

Just have a natural conversation explaining what you understood and what's next."""
        },
        {
            "role": "user",
            "content": f"""The user wants to {action_description}.

Original message: "{original_message}"

What I understood:
- Action: {action}
- {understood_summary}{multi_table_context}

Generate a natural, conversational response that:
1. Acknowledges their request warmly
2. Summarizes what you understood
3. Explains that you're preparing to {action_description}
4. Mentions the key details naturally
5. Sounds like ChatGPT - friendly, helpful, conversational"""
        }
    ]
    
    try:
        response = await llm_chat(messages=messages, temperature=0.7)
        return response
    except Exception as e:
        logger.error(f"Failed to generate action acknowledgment: {e}")
        # Fallback
        domain_str = f" for {domain}" if domain else ""
        rows_str = f" {num_rows:,} rows" if num_rows else ""
        return f"Got it! I understand you want to {action_description}{domain_str}{rows_str}. Let me prepare that for you..."
