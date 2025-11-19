# routes/chat.py

import uuid
import re
from fastapi import APIRouter, Header, HTTPException, Request
from pydantic import BaseModel
from typing import Optional
import logging
from services.chat_service import process_message
from services.supabase_service import save_chat_message
from core.supabase_client import supabase

router = APIRouter()
logger = logging.getLogger(__name__)


class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None


def get_user_from_token(authorization: Optional[str] = Header(None)) -> Optional[str]:
    """
    Extract and validate user ID from authorization token using supabase.auth.get_user().
    
    Args:
        authorization: Authorization header value (Bearer <token>)
        
    Returns:
        User ID (UUID string) or None if not provided/invalid
    """
    if not authorization:
        return None
    
    try:
        # Extract token from "Bearer <token>" format
        token = authorization.replace("Bearer ", "").strip()
        if not token:
            return None
        
        # Use supabase.auth.get_user(token) to validate and extract user
        user_response = supabase.auth.get_user(token)
        
        if not user_response or not hasattr(user_response, 'user') or not user_response.user:
            logger.debug("No user found in token response")
            return None
        
        return user_response.user.id
    except Exception as e:
        logger.warning(f"Failed to extract user from token: {e}")
        return None


@router.get("/chat/health")
async def chat_health():
    """Health check endpoint for chat service."""
    return {"status": "healthy", "service": "chat"}


@router.get("/chat")
async def chat_info():
    """Info endpoint for chat route."""
    return {
        "message": "Chat endpoint",
        "method": "POST",
        "path": "/chat",
        "description": "Send a message to the AI chat assistant",
        "body": {
            "message": "string (required)",
            "session_id": "string (optional)"
        },
        "headers": {
            "Authorization": "Bearer <token> (optional)"
        },
        "example": {
            "message": "What is synthetic data?"
        }
    }


@router.post("/chat")
async def chat_endpoint(
    request: Request,
    chat_request: ChatRequest,
    authorization: Optional[str] = Header(None)
):
    """
    Chat endpoint that handles both normal chat and SDV generation.
    
    When user says "generate 500 rows", it:
    1. Accesses the last DataFrame from request.app.state.last_df
    2. Trains CTGAN model
    3. Generates synthetic data
    4. Returns CSV as string
    
    Otherwise, delegates to chat service for normal conversation.
    """
    message_lower = chat_request.message.lower()
    
    # Check if this is a generate request
    if "generate" in message_lower:
        try:
            # Extract user_id for authentication
            user_id = get_user_from_token(authorization)
            if not user_id:
                return {
                    "response": "Please authenticate to generate synthetic data.",
                    "synthetic_csv": None
                }
            
            # Check if DataFrame is available
            if not hasattr(request.app.state, 'last_df') or request.app.state.last_df is None:
                return {
                    "response": "Please upload a dataset first, then say 'generate 500 rows'",
                    "synthetic_csv": None
                }
            
            df = request.app.state.last_df
            
            # Extract number of rows to generate
            match = re.search(r"(\d+)", chat_request.message)
            n = int(match.group(1)) if match else 200
            
            # Limit to reasonable range
            n = max(10, min(n, 10000))
            
            logger.info(f"Generating {n} synthetic rows using CTGAN")
            
            # Import CTGAN from SDV
            try:
                from sdv.single_table import CTGANSynthesizer
                from sdv.metadata.single_table import SingleTableMetadata
            except ImportError:
                return {
                    "response": "SDV library not available. Please install sdv package.",
                    "synthetic_csv": None
                }
            
            # Create metadata and model
            metadata = SingleTableMetadata()
            metadata.detect_from_dataframe(df)
            model = CTGANSynthesizer(metadata)
            
            # Train model
            model.fit(df)
            
            # Generate synthetic data
            synthetic_df = model.sample(n)
            
            # Convert to CSV string
            synthetic_csv = synthetic_df.to_csv(index=False)
            
            logger.info(f"Generated {n} synthetic rows successfully")
            
            return {
                "response": f"Generated {n} synthetic rows!",
                "synthetic_csv": synthetic_csv
            }
            
        except Exception as e:
            logger.exception(f"SDV generation failed: {e}")
            return {
                "response": f"I encountered an error generating synthetic data: {str(e)}",
                "synthetic_csv": None
            }
    
    # Normal chat flow (existing logic)
    # Initialize result dict to ensure we always return JSON
    result = {}
    
    try:
        # Extract user_id from JWT token using supabase.auth.get_user(token)
        # If no token -> user_id = None (nullable)
        user_id = get_user_from_token(authorization)
        
        # Generate session_id if not provided
        session_id = chat_request.session_id or str(uuid.uuid4())
        
        # Save user message to messages table (wrapped in try/except - failure does NOT stop chat)
        try:
            # Use messages table with nullable user_id
            payload = {
                "user_id": user_id,  # Can be None
                "role": "user",
                "content": chat_request.message
            }
            
            # Try the standard pattern first (with select)
            try:
                res = supabase.table("messages").insert(payload).select("*").execute()
            except AttributeError:
                # If select() is not available, try without it
                res = supabase.table("messages").insert(payload).execute()
            
            logger.debug(f"Saved user message to database: {res.data[0].get('id') if hasattr(res, 'data') and res.data else 'unknown'}")
        except Exception as e:
            # Log but don't fail - chat should continue even if DB insert fails
            logger.warning(f"Failed to save user message to database (continuing anyway): {e}")
        
        # Process message (this is the core functionality - must not fail)
        try:
            result = await process_message(
                user_message=chat_request.message,
                user_id=user_id,
                session_context=None
            )
        except Exception as e:
            logger.error(f"Chat processing failed: {e}")
            # Return error response in JSON format
            return {
                "reply": "I'm sorry, I encountered an error processing your message. Please try again.",
                "session_id": session_id,
                "error": str(e),
                "route": None,
                "next_step": None,
                "ready_for_tool": False
            }
        
        # Save assistant reply to messages table (wrapped in try/except - failure does NOT stop chat)
        if result.get("reply"):
            try:
                payload = {
                    "user_id": user_id,  # Can be None
                    "role": "assistant",
                    "content": result.get("reply", "")
                }
                
                # Try the standard pattern first (with select)
                try:
                    res = supabase.table("messages").insert(payload).select("*").execute()
                except AttributeError:
                    # If select() is not available, try without it
                    res = supabase.table("messages").insert(payload).execute()
                
                logger.debug(f"Saved assistant reply to database: {res.data[0].get('id') if hasattr(res, 'data') and res.data else 'unknown'}")
            except Exception as e:
                # Log but don't fail - chat response is already generated
                logger.warning(f"Failed to save assistant reply to database (continuing anyway): {e}")
        
        # Add session_id to response
        result["session_id"] = session_id
        
        # Ensure we always return a valid JSON response
        return result
        
    except Exception as e:
        # Catch-all: ensure we always return JSON even on unexpected errors
        logger.error(f"Chat endpoint error: {e}")
        return {
            "reply": "I'm sorry, I encountered an unexpected error. Please try again.",
            "session_id": chat_request.session_id or str(uuid.uuid4()),
            "error": str(e),
            "route": None,
            "next_step": None,
            "ready_for_tool": False
        }
