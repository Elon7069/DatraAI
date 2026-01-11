# routes/chat.py

import uuid
import json
import re
import logging
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Header
from pydantic import BaseModel

from core.mistral_client import MistralClient
from services.supabase_service import save_chat_message, get_chat_history

router = APIRouter()
logger = logging.getLogger(__name__)


class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None
    dataset_id: Optional[str] = None


def _get_user_from_token(auth: Optional[str]) -> Optional[str]:
    """Extract user_id from Authorization header if provided; chat works without auth."""
    if not auth:
        return None
    try:
        from core.supabase_client import supabase

        token = auth.replace("Bearer ", "").strip()
        user_res = supabase.auth.get_user(token)
        if user_res and getattr(user_res, "user", None):
            return user_res.user.id
        return None
    except Exception:
        return None


def _extract_num_rows_from_text(text: str) -> Optional[int]:
    """Extract row count from text - enhanced to handle various formats including small numbers."""
    text = text.lower()
    
    # Handle comma-separated numbers like "10,000" or "1,500"
    comma_match = re.search(r'([\d,]+)\s*(rows?|records?|samples?|dataset)', text)
    if comma_match:
        num_str = comma_match.group(1).replace(',', '')
        try:
            return int(num_str)
        except ValueError:
            pass
    
    # Handle "k" notation like "10k" or "5K"
    k_match = re.search(r'(\d+)k\s*(rows?|records?|samples?|dataset)', text)
    if k_match:
        return int(k_match.group(1)) * 1000
    
    # Handle word numbers like "ten thousand", "five thousand"
    word_patterns = {
        'one thousand': 1000, 'two thousand': 2000, 'three thousand': 3000,
        'four thousand': 4000, 'five thousand': 5000, 'six thousand': 6000,
        'seven thousand': 7000, 'eight thousand': 8000, 'nine thousand': 9000,
        'ten thousand': 10000, 'twenty thousand': 20000, 'fifty thousand': 50000
    }
    
    for word_num, value in word_patterns.items():
        if word_num in text and ('row' in text or 'record' in text or 'sample' in text or 'dataset' in text):
            return value
    
    # CRITICAL: Handle small numbers like "13", "50", "100" etc. that were being missed
    # Look for pattern: number + (rows/records/samples/dataset)
    small_num_match = re.search(r'(\d+)\s*(rows?|records?|samples?|dataset)', text)
    if small_num_match:
        return int(small_num_match.group(1))
    
    # Also check for pattern: "generate/create + number + dataset/rows"
    generate_match = re.search(r'(?:generate|create)\s+(\d+)\s*(?:rows?|records?|samples?|dataset)', text)
    if generate_match:
        return int(generate_match.group(1))
    
    return None


def _extract_original_request_context(history: List[Dict[str, str]], current_message: str) -> Dict[str, Any]:
    """
    Extract original user request parameters from chat history.
    This helps preserve the user's original intent (domain, row count, etc.)
    when they confirm with "go", "yes", etc.
    """
    context = {
        "num_rows": None,
        "domain": None,
        "domain_keywords": [],
        "schema_hints": [],  # Column names mentioned by user
        "full_request_text": None
    }
    
    # Expanded domain keywords including healthcare/medical terms
    # NOTE: menstruation/menstrual removed to prevent bias - only include if explicitly mentioned
    healthcare_keywords = ['healthcare', 'health', 'medical', 'patient', 
                          'hospital', 'clinic', 'diagnosis', 'symptom', 
                          'treatment', 'medication', 'doctor', 'physician', 'nurse',\n                          'tb', 'tuberculosis', 'covid', 'diabetes', 'cancer', 'hiv',\n                          'pneumonia', 'infection', 'disease', 'therapy', 'surgery']
    domain_keywords = {
        'healthcare': healthcare_keywords,
        'finance': ['finance', 'financial', 'bank', 'banking', 'loan', 'credit', 'investment', 'stock', 'trading', 'transaction', 'account', 'balance', 'payment', 'currency', 'revenue', 'profit', 'expense', 'budget', 'portfolio', 'mortgage', 'interest', 'debt', 'cash', 'money', 'salary', 'income', 'tax', 'audit', 'fraud'],
        'media': ['media', 'content', 'video', 'podcast', 'article', 'streaming', 'entertainment'],
        'retail': ['retail', 'ecommerce', 'shopping', 'store', 'product', 'customer', 'order'],
        'education': ['education', 'school', 'student', 'teacher', 'course', 'university'],
        'insurance': ['insurance', 'policy', 'claim', 'coverage'],
        'telecom': ['telecom', 'telecommunication', 'mobile', 'phone', 'network'],
        'gaming': ['gaming', 'game', 'player', 'score', 'level'],
    }
    
    # Look through user messages in reverse (most recent first)
    for msg in reversed(history[-15:]):  # Check last 15 messages for more context
        if msg.get("role") == "user":
            content = msg.get("content", "").lower()
            
            # Extract row count (first match found, which should be the original request)
            if not context["num_rows"]:
                rows_match = re.search(r'(\d+)\s*rows?', content)
                if rows_match:
                    context["num_rows"] = int(rows_match.group(1))
                    context["full_request_text"] = msg.get("content", "")
                    logger.info(f"🎯 Extracted original num_rows={context['num_rows']} from: '{content[:150]}'")
            
            # Extract domain (check all domain categories)
            if not context["domain"]:
                for domain, keywords in domain_keywords.items():
                    for keyword in keywords:
                        if keyword in content:
                            context["domain"] = domain
                            context["domain_keywords"] = [k for k in keywords if k in content]
                            logger.info(f"🎯 Extracted domain='{domain}' with keywords: {context['domain_keywords']}")
                            break
                    if context["domain"]:
                        break
            
            # Extract column hints from user messages (e.g., "add weight, age, gender")
            if not context["schema_hints"]:
                # Look for patterns like "add weight, age", "include weight, age", "columns: weight, age"
                column_patterns = [
                    r'(?:add|include|with|columns?)\s+(?:column[s]?\s+)?([a-z_][a-z0-9_\s,]+)',
                    r'columns?\s*[:=]\s*([a-z_][a-z0-9_\s,]+)',
                ]
                for pattern in column_patterns:
                    match = re.search(pattern, content)
                    if match:
                        columns_str = match.group(1)
                        # Split by comma and clean up
                        columns = [col.strip() for col in columns_str.split(',') if col.strip()]
                        if columns:
                            context["schema_hints"] = columns
                            logger.info(f"🎯 Extracted schema hints: {context['schema_hints']}")
                            break
            
            # If we have both num_rows and domain, we found the original request
            if context["num_rows"] and context["domain"]:
                break
    
    return context


def _validate_schema_matches_domain(schema: List[Dict[str, Any]], domain: Optional[str], domain_keywords: List[str]) -> bool:
    """
    Validate that a proposed schema matches the user's intended domain.
    Returns True if schema seems to match, False if it's clearly wrong.
    """
    if not schema or not domain:
        return True  # Can't validate, so assume it's OK
    
    schema_str = json.dumps(schema).lower()
    
    # STRICT: Reject menstruation/cycle/period schemas for ALL non-healthcare domains (FIRST CHECK)
    menstruation_indicators = ['menstrual', 'menstruation', 'cycle_length', 'period_duration', 'ovulation_day', 'ovulation', 'flow_intensity', 'birth_control', 'irregular_cycles']
    has_menstruation_terms = any(indicator in schema_str for indicator in menstruation_indicators)
    
    if has_menstruation_terms and domain != "healthcare":
        logger.warning(f"⚠️ REJECTED: Schema contains menstruation/healthcare terms for '{domain}' domain (not healthcare) - REJECTING")
        return False
    
    # Healthcare domain validation
    if domain == "healthcare":
        healthcare_indicators = ['symptom', 'diagnosis', 'patient', 
                                'medical', 'health', 'treatment', 'weight', 'exercise', 'condition', 'clinic', 'hospital']
        # If schema contains healthcare-related terms, it's likely correct
        has_healthcare_terms = any(indicator in schema_str for indicator in healthcare_indicators)
        # If schema contains media-related terms, it's likely WRONG
        media_indicators = ['content_type', 'watch_time', 'engagement_score', 'device_type', 'subscription']
        has_media_terms = any(indicator in schema_str for indicator in media_indicators)
        
        if has_media_terms and not has_healthcare_terms:
            logger.warning(f"⚠️ Schema contains media terms but domain is healthcare - likely wrong schema")
            return False
    
    # Media domain validation
    elif domain == "media":
        media_indicators = ['content_type', 'watch_time', 'engagement', 'device_type', 'subscription', 'stream']
        has_media_terms = any(indicator in schema_str for indicator in media_indicators)
        
        if not has_media_terms:
            logger.warning(f"⚠️ Schema doesn't contain media-related terms for media domain")
            return False
    
    return True


def _extract_schema_from_content(content: str, field_name: str = "proposed_schema") -> Optional[List[Dict[str, Any]]]:
    """
    Extract schema array from JSON content. Handles both proposed_schema and schema fields.
    Uses a more robust approach to extract nested JSON arrays.
    """
    try:
        # Find the field name and extract the array
        # Look for "field_name": [ ... ]
        pattern = rf'"{field_name}"\s*:\s*(\[)'
        match = re.search(pattern, content)
        if not match:
            return None
        
        start_pos = match.end(1) - 1  # Position of opening bracket
        bracket_count = 0
        in_string = False
        escape_next = False
        
        for i, char in enumerate(content[start_pos:], start_pos):
            if escape_next:
                escape_next = False
                continue
            if char == '\\':
                escape_next = True
                continue
            if char == '"' and not escape_next:
                in_string = not in_string
            if not in_string:
                if char == '[':
                    bracket_count += 1
                elif char == ']':
                    bracket_count -= 1
                    if bracket_count == 0:
                        # Found the closing bracket
                        schema_str = content[start_pos:i+1]
                        schema = json.loads(schema_str)
                        return schema
        
        return None
    except (json.JSONDecodeError, AttributeError, ValueError, IndexError) as e:
        logger.debug(f"Failed to extract {field_name} from content: {e}")
        return None


def _find_correct_proposed_schema(history: List[Dict[str, str]], domain: Optional[str], domain_keywords: List[str]) -> Optional[List[Dict[str, Any]]]:
    """
    Find the most recent proposed schema that matches the user's domain.
    Looks for both 'proposed_schema' and 'schema' fields.
    """
    candidate_schemas = []
    
    # Look through assistant messages for proposed schemas
    for msg in reversed(history[-10:]):
        if msg.get("role") == "assistant":
            content = msg.get("content", "")
            
            # Try to extract schema from both "proposed_schema" and "schema" fields
            for field_name in ["proposed_schema", "schema"]:
                schema = _extract_schema_from_content(content, field_name)
                if schema and isinstance(schema, list) and len(schema) > 0:
                    # Validate it matches the domain
                    if _validate_schema_matches_domain(schema, domain, domain_keywords):
                        candidate_schemas.append((schema, len(candidate_schemas)))
                        logger.info(f"✅ Found domain-validated schema with {len(schema)} columns from '{field_name}' field")
                        break  # Found valid schema, don't check other field names
                    else:
                        logger.warning(f"⚠️ Rejected schema from '{field_name}' that doesn't match domain '{domain}'")
    
    # Return the first (most recent) valid schema
    if candidate_schemas:
        schema, _ = candidate_schemas[0]
        return schema
    
    return None


def _parse_mistral_response(response: str) -> Dict[str, Any]:
    """
    Parse Mistral's structured response into assistant_message and intent.
    
    Expected format:
    assistant_message: [text]
    intent: {json}
    
    Returns:
        Dict with 'assistant_message' and 'intent' keys
    """
    try:
        # Try to extract assistant_message and intent sections
        assistant_match = re.search(r'assistant_message:\s*(.+?)(?=\nintent:|$)', response, re.DOTALL)
        
        # For intent, match until the end or until text after the closing brace
        intent_match = re.search(r'intent:\s*(\{[\s\S]*?\}(?:\s*\n|$))', response, re.DOTALL)
        
        assistant_message = assistant_match.group(1).strip() if assistant_match else response
        intent_str = intent_match.group(1).strip() if intent_match else None
        
        # Parse intent JSON
        intent = {}
        if intent_str:
            try:
                # Remove markdown code blocks if present
                intent_str = re.sub(r'```json\s*|\s*```', '', intent_str)
                intent_str = re.sub(r'```\s*|\s*```', '', intent_str)
                # Try to find matching braces
                brace_count = 0
                start_idx = intent_str.find('{')
                end_idx = -1
                if start_idx >= 0:
                    for i, char in enumerate(intent_str[start_idx:], start=start_idx):
                        if char == '{':
                            brace_count += 1
                        elif char == '}':
                            brace_count -= 1
                            if brace_count == 0:
                                end_idx = i + 1
                                break
                    if end_idx > 0:
                        intent_str = intent_str[start_idx:end_idx]
                
                intent = json.loads(intent_str)
                logger.info(f"✅ Parsed intent: action={intent.get('action')}, num_rows={intent.get('num_rows')}, schema_cols={len(intent.get('schema', intent.get('proposed_schema', [])))}")
            except json.JSONDecodeError as e:
                logger.warning(f"❌ Failed to parse intent JSON: {str(e)[:200]}")
                logger.debug(f"Intent string (first 500 chars): {intent_str[:500]}")
        
        return {
            "assistant_message": assistant_message,
            "intent": intent
        }
    except Exception as e:
        logger.error(f"Error parsing Mistral response: {e}")
        # Fallback: return the full response as assistant_message
        return {
            "assistant_message": response,
            "intent": {}
        }


@router.post("/chat")
async def chat(
    chat_request: ChatRequest,
    authorization: Optional[str] = Header(None),
):
    """
    Simple chat pipeline:
    1) Load recent history
    2) Save user message
    3) Get dataset metadata if dataset_id provided
    4) Call Mistral with dataset context
    5) Save assistant message
    6) Return response + session_id
    """
    try:
        mistral = MistralClient()
        session_id = chat_request.session_id or str(uuid.uuid4())
        user_id = _get_user_from_token(authorization)

        # FIX #1: Extract rows from CURRENT MESSAGE FIRST (MANDATORY)
        current_num_rows = _extract_num_rows_from_text(chat_request.message)
        logger.info(f"🎯 EXTRACTED from current message '{chat_request.message}': {current_num_rows} rows")

        # 1) Load history
        history: List[Dict[str, str]] = get_chat_history(session_id, limit=20)  # Increased limit for better context
        
        # Extract original request context (domain, num_rows, etc.) from user's messages
        original_context = _extract_original_request_context(history, chat_request.message)
        
        # FIX #1: Force priority order - current message FIRST, then history
        original_num_rows = current_num_rows or original_context.get("num_rows")
        original_domain = original_context.get("domain")
        original_domain_keywords = original_context.get("domain_keywords", [])
        
        logger.info(f"🎯 Final num_rows (current={current_num_rows}, history={original_context.get('num_rows')}, final={original_num_rows})")
        
        # Extract last proposed schema from history if user is confirming
        last_proposed_schema = None
        confirmation_keywords = ["go", "yes", "proceed", "ok", "do it", "confirm", "start", "generate it"]
        user_message_lower = chat_request.message.lower().strip()
        is_confirmation = any(keyword == user_message_lower or user_message_lower.startswith(keyword + " ") for keyword in confirmation_keywords)
        
        if is_confirmation:
            # Use improved schema extraction that validates against domain
            last_proposed_schema = _find_correct_proposed_schema(history, original_domain, original_domain_keywords)
            
            if last_proposed_schema:
                logger.info(f"✅ Found validated proposed schema: {len(last_proposed_schema)} columns for domain '{original_domain}'")
            else:
                logger.warning(f"⚠️ User confirmed but no valid schema found matching domain '{original_domain}'")

        # 2) Save user message
        save_chat_message(session_id=session_id, user_id=user_id, role="user", message=chat_request.message)

        # 3) Get dataset metadata if provided
        dataset_context = ""
        if chat_request.dataset_id:
            try:
                from services.supabase_service import get_dataset
                dataset = get_dataset(chat_request.dataset_id)
                if dataset:
                    # Extract columns from schema_json
                    schema_json = dataset.get('schema_json', {})
                    columns = schema_json.get('columns', [])
                    column_names = [col.get('name') if isinstance(col, dict) else col for col in columns]
                    
                    dataset_context = f"\n\n📊 ACTIVE DATASET CONTEXT:\n- Dataset ID: {chat_request.dataset_id}\n- Columns: {len(column_names)} columns: {', '.join(column_names[:10])}\n- Rows: {dataset.get('rows', dataset.get('row_count', 'unknown'))}\n- User has already uploaded this dataset and it's ready for generation."
            except Exception as e:
                logger.warning(f"Failed to get dataset metadata: {e}")

        # Build messages for LLM with optimized system prompt
        system_prompt = """You are **DatraAI**, an AI-native synthetic data copilot for engineers, analysts, healthcare teams, and enterprise AI builders.

🎯 YOUR PRIMARY ROLE:
- Understand user intent (generate, analyze, validate, question, chat)
- Guide users through synthetic data workflows
- Provide expert answers about SDV models (CTGAN, GaussianCopula, CopulaGAN)
- Help with validation, drift detection, bias analysis
- Support healthcare and enterprise data workflows

⛔ NEVER:
- Output raw code unless explicitly asked
- Generate real patient records or sensitive real-world data
- Hallucinate exact data from datasets
- Assume you can see raw file contents (you only get metadata)

📦 CONTEXT YOU RECEIVE:
- dataset_id, metadata (columns, row count, types)
- inferred schema (categorical, numeric, datetime)
- chat history, job results (validation, drift, bias metrics)
- You DO NOT see raw files, only metadata

🧠 OUTPUT FORMAT (CRITICAL - FOLLOW EXACTLY):
You MUST respond in this exact two-line format. NO EXCEPTIONS:

Line 1: assistant_message: [Your response text]
Line 2: intent: {valid JSON object}

MANDATORY FORMAT RULES:
- assistant_message FIRST, then intent on the NEXT line
- Intent JSON must be valid JSON on ONE line
- NO markdown code blocks around JSON (no ```json```)
- NO additional text after the intent JSON
- If you don't follow this format, the system will break

BAD FORMAT (DON'T DO THIS):
assistant_message: I'll help you!
Here's more text...
intent: {action: "generate"}
More text here...

GOOD FORMAT (DO THIS):
assistant_message: I'll help you generate the data!
intent: {"action": "generate", "num_rows": 50, "schema": [...]}

🧩 INTENT DETECTION:
- "generate": user wants to create synthetic data (generate X rows, create synthetic, augment dataset)
- "analyze": user wants dataset insights (show stats, schema, distribution, understand dataset)
- "validate": user wants quality checks (compare real vs synthetic, drift, bias, privacy)
- "question": general questions (What is SDV?, How does CTGAN work?)
- "chat": greetings, casual talk (Hi, Hello, Thanks)

🔧 CLARIFICATION:
If generation requested but missing info:
- No dataset → needs_clarification=true, clarifying_question="Please upload a dataset first"
- No row count → needs_clarification=true, clarifying_question="How many rows should I generate?"

🧪 MODEL SELECTION:
- < 500 rows → recommend GaussianCopula
- ≥ 500 rows → recommend CTGAN
- Healthcare data → recommend CTGAN, emphasize privacy

💬 EXAMPLE RESPONSES:

User: "Hi"
assistant_message: Hi! I'm DatraAI, your synthetic data copilot. I can help you generate, analyze, and validate synthetic datasets. How can I assist you today?
intent: {"action": "chat", "num_rows": null, "dataset_id": null, "dataset_required": false, "needs_clarification": false, "clarifying_question": null, "model": null, "response_text": "Greeting"}

User: "Generate 5000 rows"
assistant_message: I'd be happy to generate 5000 synthetic rows for you! First, please upload a dataset that I can use as a reference. Once uploaded, I'll train a model and generate the synthetic data.
intent: {"action": "generate", "num_rows": 5000, "dataset_id": null, "dataset_required": true, "needs_clarification": true, "clarifying_question": "Please upload a dataset first", "model": null, "response_text": "Requested generation, needs dataset"}

**CRITICAL RULE: EXACT ROW COUNT PRESERVATION**
When a user specifies ANY number of rows (1, 13, 50, 1000, 10000, etc.), you MUST use that EXACT number in your intent JSON.
NEVER change, round, or approximate the user's requested row count.

Examples:
- User: "13 rows dataset for tb" → intent: {"num_rows": 13}
- User: "generate 50 healthcare records" → intent: {"num_rows": 50} 
- User: "1 row sample" → intent: {"num_rows": 1}
- User: "10000 finance transactions" → intent: {"num_rows": 10000}

🎯 DOMAIN-SPECIFIC SCHEMA GENERATION RULES:
When user requests generation without an uploaded dataset, you MUST create a domain-appropriate schema:

**Finance Domain** → Include columns like: account_id, transaction_id, amount, balance, transaction_type, currency, date, merchant, category, payment_method, account_type, interest_rate, etc.

**Healthcare Domain** → Include columns like: patient_id, diagnosis, treatment, medication, symptoms, visit_date, doctor_id, hospital, vital_signs, etc.

**Retail/E-commerce Domain** → Include columns like: order_id, customer_id, product_name, quantity, price, order_date, payment_method, shipping_status, etc.

**Media Domain** → Include columns like: content_id, title, duration, views, engagement_score, publish_date, content_type, device_type, etc.

CRITICAL REQUIREMENTS:
1. **MATCH THE USER'S REQUESTED DOMAIN EXACTLY** - Never use schemas from other domains
2. **PRESERVE THE USER'S REQUESTED ROW COUNT EXACTLY** - Never change the number they specified
3. **CREATE REALISTIC COLUMN NAMES** for the specific industry/domain
4. **USE APPROPRIATE DATA TYPES** (int, float, categorical, datetime)
5. **INCLUDE REASONABLE CATEGORIES** for categorical columns

When user confirms with "go", "yes", "proceed" - immediately start generation with the exact schema you proposed.

CRITICAL RULES FOR CONFIRMATION:
1. When user says "go", "yes", "proceed", "ok", "do it" etc. after you proposed a schema → IMMEDIATELY trigger generation
2. Set needs_clarification=false and action="generate"
3. Include the FULL schema array in the intent
4. Keep assistant_message SHORT (one sentence like "Perfect! Generating now...")
5. DO NOT ask more questions, DO NOT provide long explanations
6. The user confirmed - JUST START THE GENERATION
7. **PRESERVE THE EXACT NUM_ROWS from the user's original request** - do NOT change it!
8. **PRESERVE THE EXACT DOMAIN/INDUSTRY from the user's original request** - do NOT change it!

CRITICAL RULES FOR SCHEMA-BASED GENERATION:
1. When user requests generation WITHOUT dataset, propose a specific schema
2. ALWAYS include "proposed_schema" array in the intent
3. Store the proposed schema in conversation context
4. When user confirms ("go", "yes", "proceed"), include full "schema" array in generation intent
5. Schema format: [{"name": "col_name", "type": "int|float|categorical|datetime", "min": val, "max": val, "categories": []}]

Remember: Always respond with assistant_message first, then intent JSON on the next line. Be helpful, professional, and guide users toward their goals."""
        
        # Add dataset context to system prompt if available
        if dataset_context:
            system_prompt += dataset_context
        
        # Add schema context if user is confirming a previous proposal
        if last_proposed_schema and is_confirmation:
            domain_info = f" for {original_domain}" if original_domain else ""
            num_rows_info = f" with {original_num_rows} rows" if original_num_rows else ""
            
            schema_context = f"\n\n💾 LAST PROPOSED SCHEMA (User is confirming this){domain_info}{num_rows_info}:\n{json.dumps(last_proposed_schema, indent=2)}\n\nCRITICAL INSTRUCTIONS FOR CONFIRMATION:\n- User said '{chat_request.message}' - this is a CONFIRMATION\n- Include this EXACT schema in your intent JSON\n- Set action='generate' and needs_clarification=false\n- Use num_rows={original_num_rows if original_num_rows else 'the originally requested number'}\n- DO NOT change the schema columns or structure\n- DO NOT switch to a different domain (keep {original_domain if original_domain else 'the original domain'})"
            system_prompt += schema_context
            
            # Also add reminder about preserving original context
            if original_domain:
                system_prompt += f"\n\n⚠️ REMINDER: The user originally requested {original_domain} domain data. DO NOT use examples from other domains (like 'media company'). Generate schema appropriate for {original_domain}."
        
        messages = [{"role": "system", "content": system_prompt}]
        messages.extend({"role": m["role"], "content": m["content"]} for m in history)
        messages.append({"role": "user", "content": chat_request.message})

        # 3) Call Mistral with adaptive temperature
        # Lower temperature for structured outputs, higher for creative responses
        temperature = 0.5  # Lower for more consistent structured JSON output
        
        reply = mistral.generate_response(messages, temperature=temperature)

        # 4) Parse structured response
        parsed_response = _parse_mistral_response(reply)
        assistant_message = parsed_response.get("assistant_message", reply)
        intent = parsed_response.get("intent", {})
        
        # AGGRESSIVE FIX: When user confirms, ALWAYS use the validated schema from history
        # Don't trust Mistral to regenerate it correctly - it might use wrong examples
        if is_confirmation and last_proposed_schema:
            # FIX #2: Use priority order - current message first, then original context
            # CRITICAL: Use EXACT num_rows from user request, never default to 1000
            num_rows = original_num_rows or intent.get("num_rows")
            if not num_rows:
                logger.error(f"❌ CRITICAL: No num_rows found in confirmation - user request lost in pipeline!")
                raise Exception(f"Row count from user request was lost. Original context: {original_context}")
            logger.info(f"🔧 User confirmed - forcing use of validated schema from history (domain: {original_domain}, rows: {num_rows})")
            
            # STRICT VALIDATION: Reject healthcare/menstruation schemas if user didn't request healthcare
            schema_str = json.dumps(last_proposed_schema).lower()
            has_menstruation_terms = any(term in schema_str for term in ['menstrual', 'menstruation', 'cycle', 'period', 'ovulation'])
            if has_menstruation_terms and original_domain and original_domain != "healthcare":
                logger.error(f"❌ REJECTED: Found menstruation schema for non-healthcare request (domain: {original_domain}). Not using this schema.")
                last_proposed_schema = None  # Force schema to be regenerated
            
            if last_proposed_schema:
                # Always use the validated schema from history when user confirms
                intent = {
                    "action": "generate",
                    "num_rows": num_rows,
                    "dataset_id": None,
                    "dataset_required": False,
                    "needs_clarification": False,
                    "schema": last_proposed_schema,  # Use validated schema from history
                    "model": "CTGAN" if num_rows >= 500 else "GaussianCopula",
                    "response_text": "Confirmed generation",
                    "ready_for_generation": True  # FIX #5: Mark as ready
                }
                
                # Update assistant message to reflect correct parameters
                domain_display = original_domain.replace("_", " ").title() if original_domain else "your"
                assistant_message = f"Perfect! I'll start generating your {num_rows}-row {domain_display} dataset now. This will take 1-2 minutes."
                
                logger.info(f"✅ Forced confirmed generation with validated schema: {num_rows} rows, {len(last_proposed_schema)} columns, domain '{original_domain}'")
            else:
                logger.warning(f"⚠️ Schema rejected due to domain mismatch - will let Mistral regenerate")
        
        # FIX #2: NEVER trust Mistral for num_rows - HARD ENFORCEMENT
        # CRITICAL: Use EXACT num_rows from user request - never default to 1000
        if intent.get("action") == "generate":
            if original_num_rows:
                intent["num_rows"] = original_num_rows
                logger.info(f"✅ Enforced num_rows={original_num_rows} (from current message or history)")
            elif intent.get("num_rows"):
                # Use Mistral's suggestion only if no user specification
                logger.info(f"✅ Using Mistral's num_rows={intent.get('num_rows')} (no user specification found)")
            else:
                # This should rarely happen - user should have specified rows
                logger.error(f"❌ ERROR: No num_rows found anywhere - user must specify number of rows")
                intent["needs_clarification"] = True
                intent["clarifying_question"] = "How many rows would you like me to generate?"
        
        # FIX #3: Kill media-company leakage PERMANENTLY
        FORBIDDEN_DOMAINS = ["media", "content", "subscription", "engagement", "watch_time", "device_type", "content_type"]
        if intent.get("action") == "generate" and intent.get("schema"):
            schema_str = json.dumps(intent["schema"]).lower()
            has_forbidden_terms = any(word in schema_str for word in FORBIDDEN_DOMAINS)
            
            if has_forbidden_terms and original_domain and original_domain != "media":
                logger.error(f"❌ MEDIA SCHEMA DETECTED for non-media request (domain: {original_domain}). PURGING SCHEMA.")
                intent.pop("schema", None)
                intent["needs_clarification"] = True
                intent["clarifying_question"] = f"Please confirm the schema for your {original_domain} dataset. The previous schema contained media-related fields which don't match your request."
        
        # VALIDATION: If user confirmed but we didn't have schema, OR Mistral returned wrong schema - fix it!
        # (Skip if we already forced the schema above in confirmation block)
        if intent.get("action") == "generate" and intent.get("schema") and original_domain and not (is_confirmation and last_proposed_schema):
            schema = intent.get("schema")
            if not _validate_schema_matches_domain(schema, original_domain, original_domain_keywords):
                logger.error(f"❌ Mistral returned schema that doesn't match domain '{original_domain}'. Attempting to replace with correct schema from history.")
                
                # Try to find the correct schema from history
                correct_schema = _find_correct_proposed_schema(history, original_domain, original_domain_keywords)
                if correct_schema:
                    logger.info(f"✅ Replacing wrong schema with validated schema from history ({len(correct_schema)} columns)")
                    intent["schema"] = correct_schema
                    # Also update the assistant message
                    domain_display = original_domain.replace("_", " ").title() if original_domain else "your"
                    rows_display = original_num_rows or intent.get("num_rows", "requested")
                    assistant_message = f"Perfect! I'll start generating your {rows_display}-row {domain_display} dataset now. This will take 1-2 minutes."
                else:
                    logger.warning(f"⚠️ Could not find correct schema in history. Proceeding with Mistral's schema (may be incorrect).")
        
        # VALIDATION: Fix assistant message to reflect correct parameters (for non-confirmation cases where we didn't override)
        if intent.get("action") == "generate" and original_num_rows and not (is_confirmation and last_proposed_schema):
            domain_display = original_domain.replace("_", " ").title() if original_domain else "your"
            if original_num_rows != intent.get("num_rows"):
                assistant_message = f"Perfect! I'll start generating your {original_num_rows}-row {domain_display} dataset now. This will take 1-2 minutes."
        
        # FIX #5: Chat should ONLY produce intent, not generate data
        if intent.get("action") == "generate":
            intent["ready_for_generation"] = True
            logger.info(f"✅ Intent marked as ready_for_generation - actual generation will happen via /generate endpoint")

        # 5) Save assistant message (save the full reply for history)
        save_chat_message(session_id=session_id, user_id=user_id, role="assistant", message=reply)

        # 6) Return payload with parsed structure
