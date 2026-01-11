# routes/chat.py
import uuid
import json
import re
import logging
from typing import Optional, List, Dict, Any

from fastapi import APIRouter, Header
from pydantic import BaseModel

from core.mistral_client import MistralClient
from services.supabase_service import save_chat_message, get_chat_history, get_dataset

router = APIRouter()
logger = logging.getLogger(__name__)


# =========================
# Models
# =========================

class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None
    dataset_id: Optional[str] = None


# =========================
# Auth helper (chat works without auth)
# =========================

def _get_user_from_token(auth: Optional[str]) -> Optional[str]:
    if not auth:
        return None
    try:
        from core.supabase_client import supabase
        token = auth.replace("Bearer ", "").strip()
        res = supabase.auth.get_user(token)
        if res and getattr(res, "user", None):
            return res.user.id
    except Exception:
        pass
    return None


# =========================
# HARD RULE: extract rows from CURRENT message
# =========================

def _extract_num_rows(text: str) -> Optional[int]:
    match = re.search(r'(\d+)\s*(rows?|records?|samples?)', text.lower())
    return int(match.group(1)) if match else None


# =========================
# Domain detection (deterministic)
# =========================

DOMAIN_KEYWORDS = {
    "healthcare": [
        "health", "healthcare", "medical", "patient", "diagnosis",
        "symptom", "menstrual", "period", "cycle", "hospital"
    ],
    "finance": ["finance", "bank", "loan", "credit", "transaction"],
    "media": ["media", "content", "video", "watch", "engagement"],
    "retail": ["retail", "ecommerce", "order", "customer", "product"],
}

FORBIDDEN_MEDIA_TERMS = [
    "content_type", "watch_time", "engagement", "subscription", "device_type"
]


def _detect_domain(text: str) -> Optional[str]:
    text = text.lower()
    for domain, keywords in DOMAIN_KEYWORDS.items():
        if any(k in text for k in keywords):
            return domain
    return None


# =========================
# Confirmation detection
# =========================

CONFIRM_WORDS = {"go", "yes", "ok", "proceed", "start", "do it", "confirm"}


def _is_confirmation(text: str) -> bool:
    text = text.lower().strip()
    return text in CONFIRM_WORDS


# =========================
# Mistral response parser (STRICT)
# =========================

def _parse_llm_response(response: str) -> Dict[str, Any]:
    assistant_match = re.search(
        r'assistant_message:\s*(.+?)(?=\nintent:|$)',
        response,
        re.DOTALL
    )
    intent_match = re.search(
        r'intent:\s*(\{[\s\S]*?\})',
        response,
        re.DOTALL
    )

    assistant_message = assistant_match.group(1).strip() if assistant_match else response.strip()
    intent = {}

    if intent_match:
        try:
            intent = json.loads(intent_match.group(1))
        except Exception:
            logger.warning("❌ Failed to parse intent JSON")

    return {
        "assistant_message": assistant_message,
        "intent": intent
    }


# =========================
# Chat Endpoint
# =========================

@router.post("/chat")
async def chat(
    chat_request: ChatRequest,
    authorization: Optional[str] = Header(None),
):
    try:
        mistral = MistralClient()

        session_id = chat_request.session_id or str(uuid.uuid4())
        user_id = _get_user_from_token(authorization)

        # Load history
        history = get_chat_history(session_id, limit=20)

        # Save user message immediately (important)
        save_chat_message(
            session_id=session_id,
            user_id=user_id,
            role="user",
            message=chat_request.message
        )

        # === HARD TRUTH EXTRACTION ===
        current_rows = _extract_num_rows(chat_request.message)
        domain = _detect_domain(chat_request.message)
        confirmation = _is_confirmation(chat_request.message)

        # Dataset context (metadata only)
        dataset_context = ""
        if chat_request.dataset_id:
            dataset = get_dataset(chat_request.dataset_id)
            if dataset:
                cols = [c["name"] for c in dataset.get("schema_json", {}).get("columns", [])]
                dataset_context = (
                    f"\nDATASET CONTEXT:\n"
                    f"- dataset_id: {chat_request.dataset_id}\n"
                    f"- rows: {dataset.get('rows')}\n"
                    f"- columns: {', '.join(cols[:12])}\n"
                )

        # =========================
        # SYSTEM PROMPT (NO EXAMPLES LEAK)
        # =========================

        system_prompt = f"""
You are DatraAI — a production-grade synthetic data copilot.

ABSOLUTE RULES:
- NEVER invent row counts
- NEVER switch domain
- NEVER reuse example schemas
- NEVER generate data directly (only intent)

If user says a number → use EXACTLY that number.
If user confirms → start generation immediately.

Valid actions: chat, generate, analyze, validate, question

Respond in EXACT format:

assistant_message: ...
intent: {{ JSON }}

{dataset_context}
"""

        messages = [{"role": "system", "content": system_prompt}]
        messages.extend({"role": m["role"], "content": m["content"]} for m in history)
        messages.append({"role": "user", "content": chat_request.message})

        # Call LLM
        llm_raw = mistral.generate_response(messages, temperature=0.4)

        parsed = _parse_llm_response(llm_raw)
        assistant_message = parsed["assistant_message"]
        intent = parsed["intent"] or {}

        # =========================
        # 🚨 BACKEND ENFORCEMENT (MOST IMPORTANT PART)
        # =========================

        if confirmation:
            if not current_rows:
                return {
                    "response": "Please confirm how many rows you want to generate.",
                    "session_id": session_id
                }

            intent = {
                "action": "generate",
                "num_rows": current_rows,
                "dataset_id": chat_request.dataset_id,
                "needs_clarification": False,
                "ready_for_generation": True
            }

            assistant_message = (
                f"Perfect! I’m generating {current_rows} synthetic rows now. "
                f"This will take a minute."
            )

        elif intent.get("action") == "generate":
            # HARD OVERRIDE num_rows
            if current_rows:
                intent["num_rows"] = current_rows

            if not intent.get("num_rows"):
                intent["needs_clarification"] = True
                intent["clarifying_question"] = "How many rows should I generate?"

        # ❌ Kill media leakage if domain ≠ media
        if domain != "media" and "schema" in intent:
            schema_str = json.dumps(intent["schema"]).lower()
            if any(term in schema_str for term in FORBIDDEN_MEDIA_TERMS):
                logger.error("❌ Media schema leakage blocked")
                intent.pop("schema", None)
                intent["needs_clarification"] = True
                intent["clarifying_question"] = "Please confirm the dataset schema."

        # Save assistant response
        save_chat_message(
            session_id=session_id,
            user_id=user_id,
            role="assistant",
            message=llm_raw
        )

        return {
            "response": assistant_message,
            "intent": intent,
            "session_id": session_id
        }

    except Exception as e:
        logger.exception("Chat failure")
        return {
            "response": "Something went wrong. Please try again.",
            "session_id": chat_request.session_id or str(uuid.uuid4())
        }
