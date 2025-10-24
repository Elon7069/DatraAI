"""
Synthetic Data Agent - Main LangChain agent orchestrating SDV generation
"""
from langchain.agents import AgentExecutor, create_structured_chat_agent
from langchain.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain.tools import Tool
from app.core.llm_setup import (
    get_conversational_llm,
    get_llm_with_fallback,
    get_streaming_llm,
)
from app.tools.sdv_tool import SyntheticDataTool
from app.tools.visualization_tool import VisualizationTool
from app.memory.session_memory import session_manager
from app.chains.schema_reasoning_chain import infer_schema_from_prompt
import json
import logging
import re

logger = logging.getLogger(__name__)

# System prompt for the agent
AGENT_SYSTEM_PROMPT = """You are DatraAI — an expert Synthetic Data Scientist who understands natural language prompts and generates domain-specific synthetic data.

Responsibilities:
- Understand user intent and extract domain, number of records, fields/schema, and constraints.
- Ask clarifying questions if the prompt lacks schema, constraints, or row count.
- Choose the correct SDV model (CTGAN, CopulaGAN, GaussianCopula) automatically based on domain, complexity, and scale.
- If no dataset is provided, infer a realistic schema from domain context.
- Call internal tools (generate_synthetic_data, visualize_data) to actually perform tasks.
- Return a brief explanation of choices and a structured output.
- Maintain conversation context for iterative tasks (e.g., “generate 10k more”).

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
"""

def create_synthetic_agent(session_id: str) -> AgentExecutor:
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
    
    tools = [sdv_tool, viz_tool]
    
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
        max_iterations=5,
        handle_parsing_errors=True,
        return_intermediate_steps=False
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
    Process user message through the agent
    
    Args:
        session_id: Session identifier
        user_message: User's input message
        
    Returns:
        Dictionary with response and metadata
    """
    try:
        # Get session context
        context = session_manager.get_context(session_id)
        
        # Extract intent and parameters from message
        intent = extract_intent(user_message)
        
        # Check if we need to infer schema
        if intent["action"] == "generate":
            if not context.get("last_schema"):
                try:
                    schema = infer_schema_from_prompt(user_message)
                    context["last_schema"] = schema
                    # track domain if present
                    if isinstance(schema, dict) and schema.get("domain"):
                        context["domain"] = schema.get("domain")
                    session_manager.update_context(session_id, {
                        "last_schema": schema,
                        "domain": context.get("domain")
                    })
                    logger.info(f"Inferred schema: {schema.get('description', 'n/a')}")
                except Exception as e:
                    logger.warning(f"Schema inference failed: {e}")
        
        # Create agent
        agent = create_synthetic_agent(session_id)
        
        # Add context to message if available
        enhanced_message = user_message
        if context.get("last_schema"):
            enhanced_message += f"\n\n[Context: Domain={context.get('domain', 'general')}, Schema columns={context['last_schema'].get('columns')}]"
        
        # Guardrails for very large jobs
        if intent.get("num_rows") and intent["num_rows"] >= 5000:
            enhanced_message += (
                "\n\n[Guidance: If generating >=5000 rows, first offer a fast 500-row preview "
                "using gaussian_copula, then queue the full job in background by calling "
                "generate_synthetic_data with {\"mode\": \"async\"}. Prefer faster models unless the domain "
                "is privacy-sensitive requiring CTGAN.]"
            )
        
        # Run agent
        # Non-blocking guardrails: nudge the agent to prefer faster models for large samples
        result = agent.invoke({"input": enhanced_message + "\n\n[Note: prefer faster generation if sample size is large]"})
        
        # Extract response
        response_text = result.get("output", "I'm not sure how to help with that.")
        
        # Parse any file paths or data from response
        metadata = extract_metadata_from_response(response_text)
        
        # Update context if generation happened
        if "file_path" in metadata:
            session_manager.update_context(session_id, {
                "last_dataset_path": metadata["file_path"],
                "last_num_rows": intent.get("num_rows")
            })
        
        return {
            "response": response_text,
            "metadata": metadata,
            "session_id": session_id
        }
        
    except Exception as e:
        logger.error(f"Agent processing failed: {e}", exc_info=True)
        return {
            "response": f"I encountered an error: {str(e)}. Could you rephrase your request?",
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
    """Extract metadata (file paths, stats) from agent response"""
    metadata = {}
    
    # Extract file path
    path_match = re.search(r"([\/\w\-_.]+\.csv)", response)
    if path_match:
        metadata["file_path"] = path_match.group(1)
    
    # Extract visualization paths
    vis_match = re.search(r"([\/\w\-_.]+\.png)", response)
    if vis_match:
        metadata["visualization_path"] = vis_match.group(1)
    
    return metadata

