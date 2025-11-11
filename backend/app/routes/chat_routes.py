"""
Chat API Routes - FastAPI endpoints for conversational agent
"""
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from typing import Optional, Dict, Any
from app.agents.synthetic_agent import process_user_message
from app.memory.session_memory import session_manager
from app.services.file_manager import file_manager
from app.db.repositories import dataset_repo, job_repo
from app.db.models import ChatResponse, DatasetResponse, JobResponse
from app.core.config import CHAT_REQUEST_TIMEOUT
import logging
import os
import asyncio
from app.services.tasks import get_task

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/chat", tags=["chat"], redirect_slashes=False)

class ChatRequest(BaseModel):
    """Chat request model"""
    message: str
    session_id: str
    file_url: Optional[str] = None  # Optional Supabase Storage URL
    dataset_id: Optional[str] = None  # Optional dataset ID from direct upload

@router.post("", response_model=ChatResponse)  # Matches /chat (no trailing slash)
@router.post("/", response_model=ChatResponse)  # Also matches /chat/ (with trailing slash)
async def chat(request: ChatRequest):
    """
    Main chat endpoint - processes user messages through LangChain agent
    
    Args:
        request: ChatRequest with message and session_id
        
    Returns:
        ChatResponse with agent's response and metadata
    """
    import asyncio
    import concurrent.futures
    
    try:
        logger.info(f"Chat request from session {request.session_id}: {request.message[:100]}")
        
        # Process message through agent with overall timeout
        from app.core.llm_setup import _executor
        future = _executor.submit(process_user_message, request.session_id, request.message, request.file_url, request.dataset_id)
        try:
            result = future.result(timeout=float(CHAT_REQUEST_TIMEOUT))
        except concurrent.futures.TimeoutError:
            logger.error(f"Chat request timed out after {CHAT_REQUEST_TIMEOUT} seconds for session {request.session_id}")
            return ChatResponse(
                response="⏱️ Your request is taking too long to process. This might be due to:\n\n"
                        "• Large dataset generation\n"
                        "• Complex schema inference\n"
                        "• Slow API responses\n\n"
                        "Please try:\n"
                        "• Reducing the number of rows\n"
                        "• Using a simpler request\n"
                        "• Trying again later",
                metadata={"error": "request_timeout", "timeout_seconds": CHAT_REQUEST_TIMEOUT},
                session_id=request.session_id
            )
        
        return ChatResponse(**result)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Chat endpoint error: {e}", exc_info=True)
        # Return graceful error response instead of raising
        return ChatResponse(
            response=f"❌ An unexpected error occurred: {str(e)[:200]}\n\n"
                    "Please try again or contact support if the issue persists.",
            metadata={"error": str(e)[:200]},
            session_id=request.session_id
        )


# --- Streaming endpoint (SSE) ---
try:
    from sse_starlette.sse import EventSourceResponse  # lightweight SSE
except Exception:  # pragma: no cover
    EventSourceResponse = None  # type: ignore


@router.get("/stream")
async def stream(session_id: str, q: str):
    """Server-Sent Events: streams tokens as they arrive."""
    if EventSourceResponse is None:
        raise HTTPException(status_code=501, detail="SSE not available")

    from app.core.llm_setup import create_async_iterator_handler

    try:
        handler = create_async_iterator_handler()

        async def event_generator():
            task = asyncio.create_task(stream_agent(session_id, q, handler))
            try:
                async for token in handler.aiter():
                    yield {"event": "message", "data": token}
                await task
            except asyncio.CancelledError:
                task.cancel()
                raise

        return EventSourceResponse(event_generator())
    except Exception as e:
        logger.error(f"Streaming failed: {e}")
        raise HTTPException(status_code=500, detail="Streaming failed")


# --- Diagnostics ---
@router.get("/diagnose")
async def diagnose():
    """Basic readiness checks for chat service."""
    issues = []
    from app.core.config import OPENAI_API_KEY, SDV_OUTPUT_DIR, VISUALS_DIR
    if not OPENAI_API_KEY:
        issues.append("OPENAI_API_KEY missing")
    try:
        os.makedirs(SDV_OUTPUT_DIR, exist_ok=True)
        os.makedirs(VISUALS_DIR, exist_ok=True)
    except Exception as e:
        issues.append(f"FS perms: {e}")
    status = "ok" if not issues else "degraded"
    return {"status": status, "issues": issues}

@router.get("/sessions/{session_id}")
async def get_session(session_id: str):
    """
    Get session summary and history
    
    Args:
        session_id: Session identifier
        
    Returns:
        Session summary with chat history
    """
    try:
        summary = session_manager.get_session_summary(session_id)
        
        if not summary["exists"]:
            raise HTTPException(status_code=404, detail="Session not found")
        
        # Get chat history
        history = session_manager.get_chat_history(session_id)
        context = session_manager.get_context(session_id)
        
        return {
            "session_id": session_id,
            "summary": summary,
            "context": context,
            "message_count": len(history)
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get session error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/sessions/{session_id}/reset")
async def reset_session(session_id: str):
    """
    Clear session memory and context
    
    Args:
        session_id: Session identifier
        
    Returns:
        Confirmation message
    """
    try:
        session_manager.clear_session(session_id)
        
        return {
            "status": "success",
            "message": f"Session {session_id} cleared",
            "session_id": session_id
        }
        
    except Exception as e:
        logger.error(f"Reset session error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/generate-direct")
async def generate_direct(
    num_rows: int = 100,
    domain: str = "general",
    session_id: str = "test",
    model_type: str = "gaussian_copula"
):
    """Direct SDV generation endpoint for testing (bypasses agent)"""
    try:
        from app.tools.sdv_tool import SyntheticDataTool
        import json
        
        # Create simple schema for testing
        schema = {
            "columns": ["id", "value", "category"],
            "types": ["int", "float", "str"],
            "constraints": {
                "id": {"min": 1, "max": 10000},
                "value": {"min": 0.0, "max": 100.0},
                "category": {"categories": ["A", "B", "C", "D"]}
            }
        }
        
        # Prepare tool input
        tool_input = json.dumps({
            "schema": schema,
            "num_rows": num_rows,
            "model_type": model_type,
            "domain": domain,
            "session_id": session_id,
            "mode": "sync"
        })
        
        # Call tool directly
        tool = SyntheticDataTool()
        result = tool._run(tool_input)
        
        return {"status": "success", "result": json.loads(result)}
        
    except Exception as e:
        logger.error(f"Direct generation failed: {e}")
        return {"status": "error", "message": str(e)}

@router.get("/health")
async def health_check():
    """
    Health check endpoint - delegates to diagnose for accurate status.
    Returns healthy only if all checks pass (no issues).
    """
    # Get diagnosis result
    diagnosis = await diagnose()
    
    # If there are issues, return degraded status
    if diagnosis["status"] == "degraded":
        return {
            "status": "degraded",
            "service": "LangChain Synthetic Data Agent",
            "active_sessions": len(session_manager.sessions),
            "issues": diagnosis["issues"]
        }
    
    # All checks passed
    return {
        "status": "healthy",
        "service": "LangChain Synthetic Data Agent",
        "active_sessions": len(session_manager.sessions)
    }


@router.get("/jobs/{job_id}")
async def get_job_status(job_id: str):
    """Get generation job status and results"""
    try:
        job = job_repo.get_job_by_id(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        
        return JobResponse(**job)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get job status error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/datasets/{session_id}")
async def get_session_datasets(session_id: str):
    """Get all datasets for a session"""
    try:
        datasets = dataset_repo.get_session_datasets(session_id)
        
        return [DatasetResponse(**dataset) for dataset in datasets]
        
    except Exception as e:
        logger.error(f"Get session datasets error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/datasets/{session_id}/last")
async def get_last_dataset(session_id: str):
    """Get the most recent dataset for a session"""
    try:
        dataset = dataset_repo.get_last_dataset(session_id)
        if not dataset:
            raise HTTPException(status_code=404, detail="No datasets found for session")
        
        return DatasetResponse(**dataset)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get last dataset error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/datasets/{dataset_id}/details")
async def get_dataset_details(dataset_id: str):
    """Get detailed information about a specific dataset"""
    try:
        dataset = dataset_repo.get_dataset_by_id(dataset_id)
        if not dataset:
            raise HTTPException(status_code=404, detail="Dataset not found")
        
        return DatasetResponse(**dataset)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get dataset details error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/history/{session_id}")
async def get_chat_history(session_id: str, limit: int = 50):
    """Get full chat history for a session"""
    try:
        history = session_manager.get_chat_history(session_id)
        
        # Limit results
        if limit and len(history) > limit:
            history = history[-limit:]
        
        return {
            "session_id": session_id,
            "message_count": len(history),
            "messages": history
        }
        
    except Exception as e:
        logger.error(f"Get chat history error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

