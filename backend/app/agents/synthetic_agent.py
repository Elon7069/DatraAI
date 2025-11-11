"""
Synthetic Data Agent - Simplified orchestrator (no LangChain Agent dependencies)
"""
from app.tools.sdv_tool import SyntheticDataTool
from app.chains.intent_classifier import classify_intent, needs_clarification, generate_clarification_question
from app.memory.session_memory import session_manager
from app.chains.schema_reasoning_chain import infer_schema_from_prompt
from app.core.config import AGENT_EXECUTION_TIMEOUT, INTENT_CLASSIFICATION_TIMEOUT
from app.core.param_extraction import extract_params_from_text, extract_session_id_from_text
from app.core.model_selection import select_sdv_model
from typing import Optional
import json
import logging
import re
import concurrent.futures

logger = logging.getLogger(__name__)

# Global thread pool for timeout handling
_executor = concurrent.futures.ThreadPoolExecutor(max_workers=4)

def create_synthetic_agent(session_id: str):
    """
    Create simple agent that directly calls SDV tool (no LangChain dependencies)
    
    Args:
        session_id: Session identifier for context management
        
    Returns:
        SimpleAgent instance with invoke() method
    """
    from app.tools.sdv_tool import SyntheticDataTool
    
    class SimpleAgent:
        def __init__(self, session_id):
            self.sdv_tool = SyntheticDataTool()
            self.session_id = session_id
        
        def invoke(self, inputs: dict) -> dict:
            """Process message and call SDV tool directly"""
            text = inputs.get("input", "")
            logger.info(f"SimpleAgent processing: {text[:100]}...")
            
            # Extract parameters from text
            from app.core.param_extraction import extract_params_from_text
            from app.memory.session_memory import session_manager
            
            params = extract_params_from_text(text)
            
            # Get session context
            context = session_manager.get_context(self.session_id)
            
            # Check for reference dataset in context
            reference_dataset_id = context.get("last_dataset_id")
            
            # Build SDV tool parameters
            tool_params = {
                "session_id": self.session_id,
                "num_rows": params.get("num_rows") or 100,
                "model_type": params.get("model_type") or "auto",
                "domain": params.get("domain")
            }
            
            # Add schema or reference
            if reference_dataset_id:
                tool_params["reference_dataset_id"] = str(reference_dataset_id)
                logger.info(f"Using reference dataset: {reference_dataset_id}")
            elif context.get("last_schema"):
                tool_params["schema"] = context["last_schema"]
                logger.info(f"Using cached schema: {context['last_schema'].get('description', 'N/A')}")
            elif params.get("domain"):
                # Generate default schema for domain
                tool_params["schema"] = _generate_default_schema_for_domain(params["domain"])
                logger.info(f"Generated default schema for domain: {params['domain']}")
            else:
                # Fallback to basic schema
                tool_params["schema"] = {
                    "columns": ["id", "value", "category"],
                    "types": ["int", "float", "str"],
                    "constraints": {}
                }
                logger.info("Using fallback basic schema")
            
            # Call SDV tool
            try:
                result_str = self.sdv_tool.run(json.dumps(tool_params))
                result_json = json.loads(result_str)
                
                # Format user-friendly response
                if result_json.get("status") == "success":
                    response = f"✅ Successfully generated {result_json.get('num_rows', 'N/A')} rows of synthetic data!\n\n"
                    response += f"📊 **Dataset Details:**\n"
                    response += f"- Columns: {', '.join(result_json.get('columns', []))}\n"
                    response += f"- Model used: {result_json.get('model_used', 'N/A')}\n"
                    response += f"- File saved: {result_json.get('file_path', 'N/A')}\n"
                    if result_json.get("dataset_id"):
                        response += f"- Dataset ID: {result_json.get('dataset_id')}\n"
                    response += f"\nThe data has been saved and is ready to use!"
                    
                    # Embed metadata in HTML comment for extraction
                    response += f"\n\n<!--METADATA:{json.dumps(result_json)}-->"
                    
                    return {"output": response}
                else:
                    return {"output": f"❌ Error: {result_json.get('message', 'Unknown error')}"}
                    
            except Exception as e:
                logger.error(f"SDV tool execution failed: {e}", exc_info=True)
                return {
                    "output": f"❌ Generation failed: {str(e)}\n\nPlease check that you have uploaded a dataset or provided a valid schema."
                }
    
    logger.info(f"Created SimpleAgent for session: {session_id}")
    return SimpleAgent(session_id)


def process_user_message(session_id: str, user_message: str, file_url: Optional[str] = None, dataset_id: Optional[str] = None) -> dict:
    """
    Process user message through the agent with intent classification and persistence
    
    Args:
        session_id: Session identifier
        user_message: User's input message
        file_url: Optional Supabase Storage URL for uploaded file
        dataset_id: Optional dataset ID from direct upload (alternative to file_url)
        
    Returns:
        Dictionary with response and metadata
    """
    logger.info(f"Processing user message: {user_message[:100]}...")
    try:
        # Fast path for simple greetings - no LLM needed
        user_message_lower = user_message.lower().strip()
        simple_greetings = ["hey", "hi", "hello", "hi there", "hey there"]
        simple_questions = ["what can you do", "help", "how does this work", "what are your capabilities"]
        
        if user_message_lower in simple_greetings:
            response = "Hi! 👋 I'm DatraAI, your AI synthetic data assistant.\n\n" \
                      "I can help you:\n" \
                      "• Generate synthetic data from natural language prompts\n" \
                      "• Create datasets similar to uploaded files\n" \
                      "• Design custom schemas for specific domains (healthcare, finance, retail, etc.)\n" \
                      "• Generate thousands of rows of realistic data\n\n" \
                      "What kind of synthetic data would you like to create?"
            session_manager.save_message_to_db(session_id, "assistant", response, {})
            logger.info("Fast path: simple greeting response")
            return {
                "response": response,
                "metadata": {"intent": {"action": "greeting"}},
                "session_id": session_id
            }
        
        if any(phrase in user_message_lower for phrase in simple_questions):
            response = "I'm DatraAI, an AI assistant specialized in generating synthetic data.\n\n" \
                      "**What I can do:**\n" \
                      "• Generate synthetic datasets from text descriptions\n" \
                      "• Learn from uploaded CSV/Excel files and create similar data\n" \
                      "• Design realistic schemas automatically\n" \
                      "• Generate data for domains like healthcare, finance, retail, ecommerce\n\n" \
                      "**How to use me:**\n" \
                      "1. Tell me what data you need (e.g., 'Generate 1000 healthcare patient records')\n" \
                      "2. Or upload a CSV file and ask me to generate similar data\n" \
                      "3. I'll ask clarifying questions if needed\n\n" \
                      "Try saying: 'Generate 500 finance transaction records' or upload a file!"
            session_manager.save_message_to_db(session_id, "assistant", response, {})
            logger.info("Fast path: capabilities question response")
            return {
                "response": response,
                "metadata": {"intent": {"action": "help"}},
                "session_id": session_id
            }
        
        # If dataset_id provided (from direct upload), load dataset from database
        if dataset_id:
            try:
                from app.services.file_manager import file_manager
                from uuid import UUID
                
                # Load dataset from database
                dataset = file_manager.get_dataset_by_id(UUID(dataset_id))
                
                if dataset:
                    # Store dataset info in session context
                    session_manager.update_context(session_id, {
                        "last_dataset_id": dataset_id,
                        "last_dataset_path": dataset.get("file_path"),
                        "last_schema": dataset.get("schema_json")
                    })
                    
                    logger.info(f"Loaded existing dataset from database: {dataset.get('filename')} (ID: {dataset_id})")
                else:
                    logger.warning(f"Dataset ID {dataset_id} not found in database")
            except Exception as e:
                logger.error(f"Failed to load dataset from database: {e}")
                # Continue with message processing even if dataset load fails
        
        # If file_url provided, process file upload first (Supabase Storage)
        elif file_url:
            try:
                from app.services.file_manager import file_manager
                import os
                # Extract filename from URL or use default
                filename = os.path.basename(file_url.split('?')[0]) or "uploaded_file.csv"
                
                # Download and process file from Supabase Storage
                result = file_manager.upload_dataset(
                    file_url=file_url,
                    filename=filename,
                    session_id=session_id
                )
                
                # Store dataset info in session context
                session_manager.update_context(session_id, {
                    "last_dataset_id": result["dataset_id"],
                    "last_dataset_path": result["file_path"],
                    "last_schema": result["schema"]
                })
                
                logger.info(f"Processed file upload from Supabase Storage: {filename}")
            except Exception as e:
                logger.error(f"Failed to process file from Supabase Storage: {e}")
                # Continue with message processing even if file upload fails
        
        # Save user message to database
        session_manager.save_message_to_db(session_id, "user", user_message)
        
        # Get session context for intent classification
        session_context = session_manager.get_session_context_for_intent(session_id)
        
        # Direct parameter extraction for simple requests (fast path before LLM)
        logger.info("Attempting direct parameter extraction...")
        direct_params = extract_params_from_text(user_message)
        logger.info(f"Direct extraction result: num_rows={direct_params.get('num_rows')}, domain={direct_params.get('domain')}, action={direct_params.get('action')}")
        
        # If we have enough info directly, skip LLM classification for speed
        if direct_params.get("action") == "generate" and direct_params.get("num_rows") and (direct_params.get("domain") or session_context.get("has_datasets")):
            logger.info("Using direct extraction - skipping LLM classification")
            intent = {
                "action": "generate",
                "num_rows": direct_params["num_rows"],
                "domain": direct_params.get("domain"),
                "columns": direct_params.get("columns", []),
                "dataset_reference": None,
                "model_preference": direct_params.get("model_type"),
                "confidence": 0.8,
                "clarification_needed": []
            }
        else:
            # Classify user intent with timeout protection
            try:
                intent = classify_intent(user_message, session_context)
                logger.info(f"Intent classified via LLM: {intent.get('action')}, num_rows: {intent.get('num_rows')}")
                # Merge direct extraction results to fill in any gaps
                if direct_params.get("num_rows") and not intent.get("num_rows"):
                    intent["num_rows"] = direct_params["num_rows"]
                if direct_params.get("domain") and not intent.get("domain"):
                    intent["domain"] = direct_params["domain"]
            except Exception as e:
                logger.error(f"Intent classification failed: {e}, using direct extraction + fallback")
                # Fallback to pattern-based classification, but use direct extraction first
                from app.chains.intent_classifier import _fallback_intent_classification
                intent = _fallback_intent_classification(user_message)
                # Merge direct extraction
                if direct_params.get("num_rows"):
                    intent["num_rows"] = direct_params["num_rows"]
                if direct_params.get("domain"):
                    intent["domain"] = direct_params["domain"]
        
        # Check if clarification is needed
        logger.info(f"Checking clarification for intent: action={intent.get('action')}, num_rows={intent.get('num_rows')}, domain={intent.get('domain')}, columns={intent.get('columns')}")
        if needs_clarification(intent):
            logger.info("Clarification needed, asking user")
            clarification = generate_clarification_question(intent)
            session_manager.save_message_to_db(session_id, "assistant", clarification)
            return {
                "response": clarification,
                "metadata": {"intent": intent, "clarification_needed": True},
                "session_id": session_id
            }
        logger.info("No clarification needed, proceeding with generation")
        
        # Handle different intents
        if intent["action"] == "generate":
            # Check if we need to infer schema
            context = session_manager.get_context(session_id)
            if not context.get("last_schema") and not intent.get("dataset_reference"):
                try:
                    schema = infer_schema_from_prompt(user_message, intent.get("domain", "general"))
                    context["last_schema"] = schema
                    session_manager.update_context(session_id, {
                        "last_schema": schema,
                        "domain": intent.get("domain", "general")
                    })
                    logger.info(f"Inferred schema: {schema.get('description', 'n/a')}")
                except Exception as e:
                    logger.warning(f"Schema inference failed: {e}")
        
        # Create agent
        agent = create_synthetic_agent(session_id)
        
        # Enhance message with context
        enhanced_message = user_message
        context = session_manager.get_context(session_id)
        
        # Add dataset reference if needed
        if intent.get("dataset_reference") == "last upload":
            last_dataset = session_manager.get_last_dataset(session_id)
            if last_dataset:
                enhanced_message += f"\n\n[Context: Use dataset_id '{last_dataset['id']}' as reference]"
                session_manager.update_context(session_id, {
                    "last_dataset_id": last_dataset["id"],
                    "last_dataset_path": last_dataset["file_path"]
                })
        
        # Add session context
        if context.get("last_schema"):
            enhanced_message += f"\n\n[Context: Domain={context.get('domain', 'general')}, Schema columns={context['last_schema'].get('columns')}]"
        
        # Add session_id to context so tools can access it
        enhanced_message += f"\n\n[Session ID: {session_id}]"
        
        # Guardrails for large jobs
        if intent.get("num_rows") and intent["num_rows"] >= 5000:
            enhanced_message += (
                "\n\n[Guidance: For large datasets (>=5000 rows), consider using gaussian_copula for faster generation "
                "or async mode for background processing]"
            )
        
        # Run agent with timeout protection
        def run_agent_with_timeout():
            try:
                logger.info(f"Invoking agent with message: {enhanced_message[:100]}...")
                return agent.invoke({"input": enhanced_message})
            except Exception as e:
                logger.error(f"Agent invoke failed: {e}")
                raise
        
        # Use thread pool with timeout for agent execution
        future = _executor.submit(run_agent_with_timeout)
        try:
            result = future.result(timeout=float(AGENT_EXECUTION_TIMEOUT))
            logger.info("Agent invoke completed successfully")
        except concurrent.futures.TimeoutError:
            logger.error(f"Agent invoke timed out after {AGENT_EXECUTION_TIMEOUT} seconds")
            return {
                "response": "⏱️ The request is taking longer than expected. This might be due to a large dataset or complex generation. Please try:\n\n" \
                           "1. Reducing the number of rows\n" \
                           "2. Using a simpler schema\n" \
                           "3. Trying again in a moment\n\n" \
                           "If the problem persists, the backend may be processing a complex request.",
                "metadata": {"intent": intent, "timeout": True},
                "session_id": session_id
            }
        except Exception as e:
            logger.error(f"Agent invoke error: {e}", exc_info=True)
            return {
                "response": f"❌ An error occurred while processing your request: {str(e)}\n\n" \
                           "Please try rephrasing your request or contact support if the issue persists.",
                "metadata": {"intent": intent, "error": str(e)},
                "session_id": session_id
            }
        
        # Extract response
        response_text = result.get("output", "I'm not sure how to help with that.")
        
        # Parse any file paths or data from response
        metadata = extract_metadata_from_response(response_text)
        metadata["intent"] = intent
        
        # Clean response text - remove embedded metadata comment before sending to frontend
        response_text_clean = re.sub(r'<!--METADATA:.+?-->', '', response_text, flags=re.DOTALL).strip()
        
        # Update context if generation happened
        if "file_path" in metadata:
            session_manager.update_context(session_id, {
                "last_dataset_path": metadata["file_path"],
                "last_dataset_id": metadata.get("dataset_id"),
                "last_num_rows": intent.get("num_rows"),
                "last_model": metadata.get("model_used")
            })
        
        # Save assistant response to database (with clean text)
        session_manager.save_message_to_db(session_id, "assistant", response_text_clean, metadata)
        
        return {
            "response": response_text_clean,
            "metadata": metadata,
            "session_id": session_id
        }
        
    except Exception as e:
        logger.error(f"Agent processing failed: {e}", exc_info=True)
        error_response = f"I encountered an error: {str(e)}. Could you rephrase your request?"
        session_manager.save_message_to_db(session_id, "assistant", error_response, {"error": str(e)})
        return {
            "response": error_response,
            "metadata": {"error": str(e)},
            "session_id": session_id
        }


def _generate_default_schema_for_domain(domain: str) -> dict:
    """Generate a default schema based on domain without LLM"""
    domain_schemas = {
        "healthcare": {
            "columns": ["patient_id", "age", "gender", "diagnosis", "treatment_cost", "admission_date"],
            "types": ["int", "int", "str", "str", "float", "datetime"],
            "description": "Healthcare patient records",
            "constraints": {
                "age": {"min": 0, "max": 120},
                "gender": {"categories": ["Male", "Female", "Other"]}
            }
        },
        "finance": {
            "columns": ["transaction_id", "amount", "transaction_type", "account_id", "date", "merchant"],
            "types": ["int", "float", "str", "int", "datetime", "str"],
            "description": "Financial transaction records",
            "constraints": {}
        },
        "retail": {
            "columns": ["order_id", "product_id", "quantity", "price", "customer_id", "order_date"],
            "types": ["int", "int", "int", "float", "int", "datetime"],
            "description": "Retail order records",
            "constraints": {}
        },
        "ecommerce": {
            "columns": ["order_id", "customer_id", "product_name", "quantity", "price", "order_date", "status"],
            "types": ["int", "int", "str", "int", "float", "datetime", "str"],
            "description": "E-commerce order records",
            "constraints": {
                "status": {"categories": ["pending", "completed", "cancelled", "shipped"]}
            }
        }
    }
    
    default = domain_schemas.get(domain.lower(), {
        "columns": ["id", "value", "category", "timestamp"],
        "types": ["int", "float", "str", "datetime"],
        "description": f"Generic {domain} dataset",
        "constraints": {}
    })
    logger.info(f"Generated default schema for {domain}: {default['description']}")
    return default


def extract_metadata_from_response(response: str) -> dict:
    """Extract metadata (file paths, dataset IDs, stats) from agent response"""
    metadata = {}
    
    # Try to extract embedded JSON metadata from HTML comment format
    metadata_match = re.search(r'<!--METADATA:(.+?)-->', response, re.DOTALL)
    if metadata_match:
        try:
            result_json = json.loads(metadata_match.group(1))
            if isinstance(result_json, dict):
                metadata.update({
                    "file_path": result_json.get("file_path"),
                    "dataset_id": result_json.get("dataset_id"),
                    "model_used": result_json.get("model_used"),
                    "num_rows": result_json.get("num_rows"),
                    "columns": result_json.get("columns"),
                    "summary": result_json.get("summary")
                })
                return metadata
        except (json.JSONDecodeError, TypeError):
            pass
    
    # Try to parse as JSON first (if response is JSON)
    try:
        result_json = json.loads(response)
        if isinstance(result_json, dict):
            metadata.update({
                "file_path": result_json.get("file_path"),
                "dataset_id": result_json.get("dataset_id"),
                "model_used": result_json.get("model_used"),
                "num_rows": result_json.get("num_rows"),
                "columns": result_json.get("columns"),
                "summary": result_json.get("summary")
            })
            return metadata
    except (json.JSONDecodeError, TypeError):
        pass
    
    # Fallback: Extract from text patterns
    # Extract file path
    path_match = re.search(r"([\/\w\-_.]+\.csv)", response)
    if path_match:
        metadata["file_path"] = path_match.group(1)
    
    # Extract dataset ID (UUID format)
    dataset_id_match = re.search(r'"dataset_id":\s*"([a-f0-9\-]{36})"', response)
    if dataset_id_match:
        metadata["dataset_id"] = dataset_id_match.group(1)
    # Also try looking for dataset ID in text
    uuid_match = re.search(r"Dataset ID:\s*([a-f0-9\-]{36})", response)
    if uuid_match:
        metadata["dataset_id"] = uuid_match.group(1)
    
    # Extract visualization paths
    vis_match = re.search(r"([\/\w\-_.]+\.png)", response)
    if vis_match:
        metadata["visualization_path"] = vis_match.group(1)
    
    # Extract model used
    model_match = re.search(r'"model_used":\s*"([^"]+)"', response)
    if model_match:
        metadata["model_used"] = model_match.group(1)
    # Also try looking for "Model used:" pattern
    model_text_match = re.search(r"Model used:\s*(\w+)", response)
    if model_text_match:
        metadata["model_used"] = model_text_match.group(1)
    
    # Extract num_rows
    rows_match = re.search(r"generated (\d+) rows", response, re.IGNORECASE)
    if rows_match:
        metadata["num_rows"] = int(rows_match.group(1))
    
    return metadata

