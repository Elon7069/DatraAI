"""
Synthetic Data Agent - Main LangChain agent orchestrating SDV generation
"""
try:
    # Try langchain 0.2.x-0.3.x imports first
    from langchain.agents import AgentExecutor, create_structured_chat_agent
    from langchain.prompts import ChatPromptTemplate, MessagesPlaceholder
    from langchain.tools import Tool
except ImportError:
    try:
        # Fallback for langchain with separate core package
        from langchain_core.agents import AgentExecutor
        from langchain.agents import create_structured_chat_agent
        from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
        from langchain_core.tools import Tool
    except ImportError:
        # Fallback for newer langchain_core structure
        from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
        from langchain_core.tools import Tool
        # Stub for AgentExecutor if not available
        AgentExecutor = None
        create_structured_chat_agent = None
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

logger = logging.getLogger(__name__)

def answer_general_question(user_message: str, session_context: dict, intent: dict) -> str:
    """
    Answer general questions about data using OpenAI directly
    
    Args:
        user_message: User's question
        session_context: Session context with data info
        intent: Classified intent
        
    Returns:
        AI-generated answer
    """
    from app.core.llm_setup import get_llm
    
    # Build context about available data
    context_info = []
    if session_context.get("last_dataset"):
        context_info.append(f"- Last dataset uploaded: {session_context['last_dataset']}")
    if session_context.get("domain"):
        context_info.append(f"- Working domain: {session_context['domain']}")
    if session_context.get("last_schema"):
        schema = session_context["last_schema"]
        if schema.get("columns"):
            context_info.append(f"- Schema columns: {', '.join(schema['columns'])}")
    
    context_str = "\n".join(context_info) if context_info else "No data uploaded yet"
    
    # Create a prompt for answering questions
    prompt = f"""You are DatraAI, an expert assistant for synthetic data generation.

User's Question: {user_message}

Context about current session:
{context_str}

Your capabilities:
- Generate synthetic data using SDV models (CTGAN, GaussianCopula, CopulaGAN)
- Analyze uploaded datasets and recommend models
- Create visualizations and quality comparisons
- Answer questions about synthetic data, privacy, and data generation

Provide a helpful, concise answer to the user's question. If they ask about what you can do, explain your capabilities.
If they ask about data generation, guide them on how to proceed. Be friendly and conversational.

Answer:"""

    try:
        llm = get_llm(temperature=0.7)
        response = llm.invoke(prompt)
        
        # Extract text from response (handle different LangChain response types)
        if hasattr(response, 'content'):
            return response.content
        elif isinstance(response, str):
            return response
        else:
            return str(response)
    except Exception as e:
        logger.error(f"OpenAI question answering failed: {e}")
        # Fallback response
        return "I'm here to help you generate synthetic data! You can:\n\n" \
               "• Upload a CSV file and I'll create similar synthetic data\n" \
               "• Describe the data you need (e.g., '1000 customer records')\n" \
               "• Ask me to analyze or visualize your data\n\n" \
               "What would you like to do?"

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
    
    # Create agent
    agent = create_structured_chat_agent(
        llm=llm,
        tools=tools,
        prompt=prompt
    )
    
    # Create agent executor
    agent_executor = AgentExecutor(
        agent=agent,
        tools=tools,
        memory=memory,
        verbose=True,
        return_intermediate_steps=True,  # Show all steps
        max_iterations=10,
        handle_parsing_errors="Check your tool input formatting. Use proper JSON format for tool parameters."
    )
    
    logger.info(f"Agent created for session: {session_id}")
    return agent_executor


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

    # Stream execution
    await agent_executor.ainvoke({"input": user_message})

def process_user_message(session_id: str, user_message: str) -> dict:
    """
    Process user message through the agent with intent classification and persistence
    
    Args:
        session_id: Session identifier
        user_message: User's input message
        
    Returns:
        Dictionary with response and metadata
    """
    try:
        # Save user message to database
        session_manager.save_message_to_db(session_id, "user", user_message)
        
        # Get session context for intent classification
        session_context = session_manager.get_session_context_for_intent(session_id)
        
        # Classify user intent
        intent = classify_intent(user_message, session_context)
        
        # Check if clarification is needed
        if needs_clarification(intent):
            clarification = generate_clarification_question(intent)
            session_manager.save_message_to_db(session_id, "assistant", clarification)
            return {
                "response": clarification,
                "metadata": {"intent": intent, "clarification_needed": True},
                "session_id": session_id
            }
        
        # Handle different intents
        if intent["action"] == "question" or intent["action"] == "help":
            # Handle general questions using OpenAI directly for faster responses
            response_text = answer_general_question(user_message, session_context, intent)
            session_manager.save_message_to_db(session_id, "assistant", response_text, {"intent": intent})
            return {
                "response": response_text,
                "metadata": {"intent": intent, "answered_by": "openai_direct"},
                "session_id": session_id
            }
        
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
        
        # Run agent
        result = agent.invoke({"input": enhanced_message})
        
        # Extract response
        response_text = result.get("output", "I'm not sure how to help with that.")
        
        # Parse any file paths or data from response
        metadata = extract_metadata_from_response(response_text)
        metadata["intent"] = intent
        
        # Update context if generation happened
        if "file_path" in metadata:
            session_manager.update_context(session_id, {
                "last_dataset_path": metadata["file_path"],
                "last_dataset_id": metadata.get("dataset_id"),
                "last_num_rows": intent.get("num_rows"),
                "last_model": metadata.get("model_used")
            })
        
        # Save assistant response to database
        session_manager.save_message_to_db(session_id, "assistant", response_text, metadata)
        
        return {
            "response": response_text,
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
    
    # Extract file path
    path_match = re.search(r"([\/\w\-_.]+\.csv)", response)
    if path_match:
        metadata["file_path"] = path_match.group(1)
    
    # Extract dataset ID
    dataset_id_match = re.search(r'"dataset_id":\s*"([a-f0-9\-]+)"', response)
    if dataset_id_match:
        metadata["dataset_id"] = dataset_id_match.group(1)
    
    # Extract visualization paths
    vis_match = re.search(r"([\/\w\-_.]+\.png)", response)
    if vis_match:
        metadata["visualization_path"] = vis_match.group(1)
    
    # Extract model used
    model_match = re.search(r'"model_used":\s*"([^"]+)"', response)
    if model_match:
        metadata["model_used"] = model_match.group(1)
    
    return metadata

