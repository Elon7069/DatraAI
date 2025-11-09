"""
Synthetic Data Agent - Main LangChain agent orchestrating SDV generation
"""
try:
    from langchain.agents import AgentExecutor, create_structured_chat_agent
    from langchain.prompts import ChatPromptTemplate, MessagesPlaceholder
    from langchain.tools import Tool
except Exception:
    # Lightweight fallback without LangChain agents
    AgentExecutor = None  # type: ignore
    try:
        from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
        from langchain_core.tools import Tool
    except Exception:
        # Final minimal shims if langchain_core is not present
        class ChatPromptTemplate:  # type: ignore
            @staticmethod
            def from_messages(messages):
                return messages

        class MessagesPlaceholder:  # type: ignore
            def __init__(self, variable_name: str):
                self.variable_name = variable_name

        class Tool:  # type: ignore
            pass

    def create_structured_chat_agent(llm=None, tools=None, prompt=None):  # type: ignore
        # Not used in fallback
        return None
from app.core.llm_setup import (
    get_conversational_llm,
    get_llm_with_fallback,
    get_streaming_llm,
)
from app.tools.sdv_tool import SyntheticDataTool
from app.tools.visualization_tool import VisualizationTool
from app.tools.schema_analyzer import schema_analyzer
from app.tools.quality_comparison import quality_comparison
from app.chains.intent_classifier import classify_intent, needs_clarification, generate_clarification_question
from app.memory.session_memory import session_manager
from app.chains.schema_reasoning_chain import infer_schema_from_prompt
import json
import logging
import re
import concurrent.futures

logger = logging.getLogger(__name__)

# System prompt for the agent
AGENT_SYSTEM_PROMPT = """You are DatraAI — an expert Synthetic Data Scientist who understands natural language prompts and generates domain-specific synthetic data.

Responsibilities:
- Understand user intent and extract domain, number of records, fields/schema, and constraints.
- Ask clarifying questions if the prompt lacks schema, constraints, or row count.
- Choose the correct SDV model (CTGAN, CopulaGAN, GaussianCopula) automatically based on domain, complexity, and scale.
- If no dataset is provided, infer a realistic schema from domain context.
- Call internal tools (generate_synthetic_data, analyze_dataset_schema, compare_data_quality, visualize_data) to actually perform tasks.
- Return a brief explanation of choices and a structured output.
- Maintain conversation context for iterative tasks (e.g., "generate 10k more").

Available Tools:
1. generate_synthetic_data: Generate synthetic data using SDV models
2. analyze_dataset_schema: Analyze uploaded datasets and recommend optimal models
3. compare_data_quality: Compare real vs synthetic data quality
4. visualize_data: Create charts and visualizations

Intelligent Model Selection:
When choosing an SDV model, consider:
1. Data Complexity: Mixed types (numeric, categorical, datetime) → CTGAN or CopulaGAN
2. Dataset Size: Large datasets (>10k rows) → GaussianCopula (faster)
3. Domain Requirements:
   - Healthcare/Finance/Insurance (privacy-sensitive) → CTGAN
   - E-commerce/General → GaussianCopula or CopulaGAN
   - IoT/Time-series-like tabular → CopulaGAN
4. Generation Speed: If the user needs fast results → GaussianCopula

Decision Process:
1. Extract domain from the user message (healthcare, finance, retail, etc.).
2. Identify number of records needed.
3. Infer schema (columns, types, constraints). If missing, ask a concise follow-up.
4. Select the SDV model automatically based on the above.
5. Call generate_synthetic_data with complete JSON (schema, num_rows, model_type, optional reference data).
6. Briefly justify the model choice in the response and offer next steps (e.g., visualization).

Conversational Examples:
- "Generate 5k healthcare records similar to my last upload" → Use reference_dataset_id from session
- "What's the best model for this data?" → Use analyze_dataset_schema tool
- "How good is this synthetic data?" → Use compare_data_quality tool
- "Show me charts of the generated data" → Use visualize_data tool
- "Generate more like this but with 10k rows" → Use previous context and increase num_rows

Always be conversational, helpful, and provide clear explanations of your choices."""

def create_synthetic_agent(session_id: str):
    """
    Create LangChain agent for synthetic data generation
    
    Args:
        session_id: Session identifier for memory persistence
        
    Returns:
        AgentExecutor instance
    """
    # Get LLM with fallback
    try:
        llm = get_conversational_llm()
    except Exception:
        llm = get_llm_with_fallback(temperature=0.7)
    
    # Get memory for this session
    memory = session_manager.get_memory(session_id)
    
    # Initialize tools
    sdv_tool = SyntheticDataTool()
    viz_tool = VisualizationTool()
    
    tools = [sdv_tool, viz_tool, schema_analyzer, quality_comparison]
    
    # Create prompt template
    prompt = ChatPromptTemplate.from_messages([
        ("system", AGENT_SYSTEM_PROMPT),
        MessagesPlaceholder(variable_name="chat_history"),
        ("human", "{input}"),
        MessagesPlaceholder(variable_name="agent_scratchpad")
    ])
    
    # If LangChain AgentExecutor is available, use it
    if AgentExecutor is not None:
        agent = create_structured_chat_agent(
            llm=llm,
            tools=tools,
            prompt=prompt
        )
        agent_executor = AgentExecutor(
            agent=agent,
            tools=tools,
            memory=memory,
            verbose=True,
            return_intermediate_steps=True,
            max_iterations=10,
            handle_parsing_errors="Check your tool input formatting. Use proper JSON format for tool parameters."
        )
        logger.info(f"Agent created for session: {session_id}")
        return agent_executor

    # Fallback: minimal agent that directly routes to SDV tool
    class SimpleAgent:
        def __init__(self, tools):
            self.tools = tools
            # Find SDV tool instance or create one
            self.sdv_tool = None
            for t in tools:
                if isinstance(t, SyntheticDataTool):
                    self.sdv_tool = t
                    break
            if self.sdv_tool is None:
                self.sdv_tool = SyntheticDataTool()

        def invoke(self, inputs: dict) -> dict:
            text = inputs.get("input", "")
            logger.info(f"SimpleAgent.invoke called with text: {text[:100]}...")
            
            # Fast direct extraction first (no LLM needed)
            direct_params = _extract_params_directly(text)
            logger.info(f"SimpleAgent direct extraction: {direct_params}")
            
            # Use intent classifier only if needed (timeout protected in process_user_message)
            # Here we'll use direct extraction results primarily
            session_context = session_manager.get_session_context_for_intent(session_id)
            
            # Build intent from direct extraction
            intent = {
                "action": direct_params.get("action") or "generate",
                "num_rows": direct_params.get("num_rows"),
                "domain": direct_params.get("domain"),
                "columns": direct_params.get("columns", []),
                "dataset_reference": None,
                "model_preference": direct_params.get("model_type"),
                "confidence": 0.8 if direct_params.get("num_rows") else 0.5
            }
            
            # Check for reference dataset in session context
            context = session_manager.get_context(session_id)
            reference_dataset_id = None
            if context.get("last_dataset_id"):
                reference_dataset_id = str(context["last_dataset_id"])
            elif intent.get("dataset_reference") == "last upload":
                last_dataset = session_manager.get_last_dataset(session_id)
                if last_dataset:
                    reference_dataset_id = str(last_dataset["id"])
            
            # Extract params from intent or text
            params = {}
            if intent.get("num_rows"):
                params["num_rows"] = intent["num_rows"]
            elif self.sdv_tool._extract_params_from_text(text).get("num_rows"):
                params["num_rows"] = self.sdv_tool._extract_params_from_text(text)["num_rows"]
            
            if intent.get("domain"):
                params["domain"] = intent["domain"]
            if intent.get("model_preference"):
                params["model_type"] = intent["model_preference"]
            
            # Check what's missing
            missing = []
            if intent["action"] == "generate":
                if not params.get("num_rows") and not reference_dataset_id:
                    missing.append("number of rows")
                
                if not reference_dataset_id and not params.get("schema"):
                    # Try to infer schema from context, intent, or text
                    schema = None
                    if context.get("last_schema"):
                        schema = context["last_schema"]
                        params["schema"] = schema
                        logger.info(f"Using cached schema from context")
                    elif intent.get("columns") and len(intent["columns"]) > 0:
                        # Use columns from intent
                        schema = {
                            "columns": intent["columns"],
                            "types": ["str"] * len(intent["columns"]),  # Default to str, will be detected
                            "constraints": {}
                        }
                        params["schema"] = schema
                        logger.info(f"Using columns from intent: {intent['columns']}")
                    else:
                        # Generate default schema based on domain
                        domain = intent.get("domain") or "general"
                        if domain != "general":
                            logger.info(f"Generating default schema for domain: {domain}")
                            schema = _generate_default_schema_for_domain(domain)
                            params["schema"] = schema
                            session_manager.update_context(session_id, {"last_schema": schema, "domain": domain})
                        else:
                            # Try to infer from text using schema reasoning (with timeout)
                            try:
                                logger.info(f"Attempting LLM schema inference for domain: {domain}")
                                schema = infer_schema_from_prompt(text, domain)
                                params["schema"] = schema
                                session_manager.update_context(session_id, {"last_schema": schema, "domain": domain})
                                logger.info(f"Schema inferred successfully: {len(schema.get('columns', []))} columns")
                            except (TimeoutError, Exception) as e:
                                logger.warning(f"Schema inference failed/timed out: {e}, generating default schema")
                                # Fallback to domain-based default
                                schema = _generate_default_schema_for_domain(domain)
                                params["schema"] = schema
            
            # If critical info is missing, ask for clarification
            if missing and intent["action"] == "generate":
                clarification = generate_clarification_question(intent)
                if clarification:
                    return {"output": clarification}
            
            # We have enough info - proceed with generation
            if reference_dataset_id:
                params["reference_dataset_id"] = reference_dataset_id
            
            if "num_rows" not in params:
                # Try to extract from text one more time
                text_params = self.sdv_tool._extract_params_from_text(text)
                if text_params.get("num_rows"):
                    params["num_rows"] = text_params["num_rows"]
                else:
                    params["num_rows"] = 100  # Default
            
            params.setdefault("session_id", session_id)
            if "model_type" not in params:
                params["model_type"] = "auto"
            
            # Run tool
            try:
                result_json_str = self.sdv_tool._run(json.dumps(params))
                
                # Parse JSON response
                try:
                    result_json = json.loads(result_json_str)
                except json.JSONDecodeError:
                    # If not JSON, return as-is
                    return {"output": result_json_str}
                
                # Format nice response for user
                if result_json.get("status") == "success":
                    response = f"✅ Successfully generated {result_json.get('num_rows', 'N/A')} rows of synthetic data!\n\n"
                    response += f"📊 **Dataset Details:**\n"
                    response += f"- Columns: {', '.join(result_json.get('columns', []))}\n"
                    response += f"- Model used: {result_json.get('model_used', 'N/A')}\n"
                    response += f"- File saved: {result_json.get('file_path', 'N/A')}\n"
                    if result_json.get("dataset_id"):
                        response += f"- Dataset ID: {result_json.get('dataset_id')}\n"
                    response += f"\nThe data has been saved and is ready to use!"
                    
                    # Store the full JSON in a special format so metadata extraction can find it
                    response += f"\n\n<!--METADATA:{json.dumps(result_json)}-->"
                elif result_json.get("status") == "error":
                    response = f"❌ Error generating data: {result_json.get('message', 'Unknown error')}"
                else:
                    response = json.dumps(result_json, indent=2)
                    response += f"\n\n<!--METADATA:{json.dumps(result_json)}-->"
                
                return {"output": response}
            except Exception as e:
                logger.error(f"SimpleAgent generation failed: {e}", exc_info=True)
                return {
                    "output": f"❌ I encountered an error while trying to generate the data: {str(e)}\n\n" +
                              "Please check that you have uploaded a reference dataset or provided a complete schema with column names and types."
                }

    logger.info(f"Using SimpleAgent fallback for session: {session_id}")
    return SimpleAgent(tools)


async def stream_agent(session_id: str, user_message: str, callback_handler) -> None:
    """Stream agent tokens via provided callback handler."""
    # Build streaming LLM bound to callback
    llm = get_streaming_llm(callbacks=[callback_handler])

    memory = session_manager.get_memory(session_id)
    sdv_tool = SyntheticDataTool()
    viz_tool = VisualizationTool()
    tools = [sdv_tool, viz_tool]

    prompt = ChatPromptTemplate.from_messages([
        ("system", AGENT_SYSTEM_PROMPT),
        MessagesPlaceholder(variable_name="chat_history"),
        ("human", "{input}"),
        MessagesPlaceholder(variable_name="agent_scratchpad")
    ])

    if AgentExecutor is not None:
        agent = create_structured_chat_agent(llm=llm, tools=tools, prompt=prompt)
        agent_executor = AgentExecutor(
            agent=agent,
            tools=tools,
            memory=memory,
            verbose=True,
            max_iterations=5,
            handle_parsing_errors=True,
            return_intermediate_steps=False,
        )
        await agent_executor.ainvoke({"input": user_message})
    else:
        # Minimal fallback: run SDV tool once and call callback with result text
        tool = SyntheticDataTool()
        params = tool._extract_params_from_text(user_message)
        if "num_rows" not in params:
            params["num_rows"] = 5
        params.setdefault("schema", {"columns": ["id", "value"], "types": ["int", "float"], "constraints": {}})
        params.setdefault("session_id", session_id)
        result = tool._run(json.dumps(params))
        # Send whole JSON as a single chunk
        await callback_handler.on_llm_new_token(result)  # type: ignore

def process_user_message(session_id: str, user_message: str) -> dict:
    """
    Process user message through the agent with intent classification and persistence
    
    Args:
        session_id: Session identifier
        user_message: User's input message
        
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
        
        # Save user message to database
        session_manager.save_message_to_db(session_id, "user", user_message)
        
        # Get session context for intent classification
        session_context = session_manager.get_session_context_for_intent(session_id)
        
        # Direct parameter extraction for simple requests (fast path before LLM)
        logger.info("Attempting direct parameter extraction...")
        direct_params = _extract_params_directly(user_message)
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
        
        # Use thread pool with timeout for agent execution (max 50 seconds)
        from app.core.llm_setup import _executor
        future = _executor.submit(run_agent_with_timeout)
        try:
            result = future.result(timeout=50.0)
            logger.info("Agent invoke completed successfully")
        except concurrent.futures.TimeoutError:
            logger.error("Agent invoke timed out after 50 seconds")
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

def _extract_params_directly(message: str) -> dict:
    """
    Fast direct parameter extraction without LLM for simple requests.
    Returns dict with action, num_rows, domain, columns, model_type if detected.
    """
    text_lower = message.lower()
    params = {"action": None, "num_rows": None, "domain": None, "columns": [], "model_type": None}
    
    # Detect action
    if any(word in text_lower for word in ["generate", "create", "make", "produce"]):
        params["action"] = "generate"
    elif any(word in text_lower for word in ["analyze", "examine"]):
        params["action"] = "analyze"
    elif any(word in text_lower for word in ["visualize", "plot", "chart"]):
        params["action"] = "visualize"
    else:
        params["action"] = "question"
    
    # Extract num_rows - multiple patterns
    row_patterns = [
        (r"(\d+)\s*(k|thousand)", lambda m: int(m.group(1)) * 1000),
        (r"(\d+)\s*rows?", lambda m: int(m.group(1))),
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
    
    # Extract model type
    if "ctgan" in text_lower:
        params["model_type"] = "ctgan"
    elif "copulagan" in text_lower:
        params["model_type"] = "copulagan"
    elif "gaussian" in text_lower:
        params["model_type"] = "gaussian_copula"
    
    # Extract basic columns mentioned
    column_keywords = ["id", "name", "age", "email", "phone", "address", "date", "price", "amount", "category"]
    for keyword in column_keywords:
        if keyword in text_lower:
            params["columns"].append(keyword)
    
    logger.info(f"Direct extraction: {params}")
    return params

def extract_intent(message: str) -> dict:
    """Extract user intent from message"""
    message_lower = message.lower()
    
    intent = {
        "action": None,
        "num_rows": None,
        "model": None
    }
    
    # Detect action
    if any(word in message_lower for word in ["generate", "create", "make", "produce"]):
        intent["action"] = "generate"
    elif any(word in message_lower for word in ["visualize", "plot", "chart", "show", "compare"]):
        intent["action"] = "visualize"
    
    # Extract number of rows
    row_match = re.search(r"(\d+)\s*(k|thousand|rows?|records?|entries?)", message_lower)
    if row_match:
        num = int(row_match.group(1))
        if 'k' in row_match.group(2) or 'thousand' in row_match.group(2):
            num *= 1000
        intent["num_rows"] = num
    
    # Extract model preference
    if "ctgan" in message_lower:
        intent["model"] = "ctgan"
    elif "copulagan" in message_lower:
        intent["model"] = "copulagan"
    elif "gaussian" in message_lower or "copula" in message_lower:
        intent["model"] = "gaussian_copula"
    
    return intent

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

