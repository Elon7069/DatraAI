"""
Chat API Routes - FastAPI endpoints for conversational agent
"""
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from typing import Optional, Dict, Any
from app.agents.synthetic_agent import process_user_message, stream_agent
from app.memory.session_memory import session_manager
import logging
import os
import asyncio
from app.services.tasks import get_task

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/chat", tags=["chat"])

class ChatRequest(BaseModel):
    """Chat request model"""
    message: str
    session_id: str

class ChatResponse(BaseModel):
    """Chat response model"""
    response: str
    metadata: Dict[str, Any]
    session_id: str

@router.post("/", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    Main chat endpoint - processes user messages through LangChain agent
    
    Args:
        request: ChatRequest with message and session_id
        
    Returns:
        ChatResponse with agent's response and metadata
    """
    try:
        logger.info(f"Chat request from session {request.session_id}: {request.message[:100]}")
        
        # Process message through agent
        result = process_user_message(
            session_id=request.session_id,
            user_message=request.message
        )
        
        return ChatResponse(**result)
        
    except Exception as e:
        logger.error(f"Chat endpoint error: {e}")
        # Graceful error response for MVP
        raise HTTPException(status_code=500, detail="There was a problem processing your message. Please try again.")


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

@router.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": "LangChain Synthetic Data Agent",
        "active_sessions": len(session_manager.sessions)
    }


@router.get("/tasks/{task_id}")
async def get_task_status(task_id: str):
    """Poll background task status/results."""
    return get_task(task_id)

