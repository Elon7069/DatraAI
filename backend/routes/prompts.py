# routes/prompts.py
from fastapi import APIRouter, Header, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, Dict, Any
import logging
from services.supabase_service import create_prompt, list_prompts
from core.supabase_client import supabase

router = APIRouter()
logger = logging.getLogger(__name__)


class CreatePromptRequest(BaseModel):
    name: str
    prompt_text: str
    project_id: Optional[str] = None
    description: Optional[str] = None
    variables: Optional[Dict[str, Any]] = None


def get_user_from_token(authorization: Optional[str] = Header(None)) -> str:
    """
    Extract and validate user ID from authorization token.
    
    Args:
        authorization: Authorization header value
        
    Returns:
        User ID (UUID string)
        
    Raises:
        HTTPException: If authentication fails
    """
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization header")
    
    try:
        token = authorization.replace("Bearer ", "").strip()
        user_response = supabase.auth.get_user(token)
        
        if not user_response or not hasattr(user_response, 'user') or not user_response.user:
            raise HTTPException(status_code=401, detail="Invalid or expired token")
        
        return user_response.user.id
    except Exception as e:
        logger.error(f"Auth error: {e}")
        raise HTTPException(status_code=401, detail="Authentication failed")


@router.post("/prompts")
async def create_prompt_endpoint(
    request: CreatePromptRequest,
    user_id: str = Depends(get_user_from_token)
):
    """
    Create a prompt template.
    
    Args:
        request: Prompt creation request
        user_id: Extracted from auth token
        
    Returns:
        Created prompt record
    """
    try:
        prompt = create_prompt(
            created_by=user_id,
            name=request.name,
            prompt_text=request.prompt_text,
            project_id=request.project_id,
            description=request.description,
            variables=request.variables
        )
        return prompt
    except Exception as e:
        logger.error(f"Failed to create prompt: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/prompts")
async def list_prompts_endpoint(
    user_id: str = Depends(get_user_from_token),
    project_id: Optional[str] = None,
    limit: int = 100
):
    """
    List prompt templates.
    
    Args:
        user_id: Extracted from auth token
        project_id: Optional project filter
        limit: Maximum number of prompts to return
        
    Returns:
        List of prompt records
    """
    try:
        prompts = list_prompts(user_id=user_id, project_id=project_id, limit=limit)
        return {"prompts": prompts}
    except Exception as e:
        logger.error(f"Failed to list prompts: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/prompts/{prompt_id}")
async def get_prompt_endpoint(
    prompt_id: str,
    user_id: str = Depends(get_user_from_token)
):
    """
    Get prompt details.
    
    Args:
        prompt_id: UUID of the prompt
        user_id: Extracted from auth token
        
    Returns:
        Prompt record
        
    Raises:
        HTTPException: If prompt not found or access denied
    """
    try:
        res = supabase.table("prompts")\
            .select("*")\
            .eq("id", prompt_id)\
            .eq("created_by", user_id)\
            .limit(1)\
            .execute()
        
        if not res.data:
            raise HTTPException(status_code=404, detail="Prompt not found")
        
        return res.data[0]
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get prompt: {e}")
        raise HTTPException(status_code=500, detail=str(e))

