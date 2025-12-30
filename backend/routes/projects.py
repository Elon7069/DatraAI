# routes/projects.py
from fastapi import APIRouter, Header, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
import logging
from services.supabase_service import (
    create_project,
    list_user_projects
)
from core.supabase_client import supabase

router = APIRouter()
logger = logging.getLogger(__name__)


class CreateProjectRequest(BaseModel):
    name: str
    description: Optional[str] = None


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


@router.post("/projects")
async def create_project_endpoint(
    request: CreateProjectRequest,
    user_id: str = Depends(get_user_from_token)
):
    """
    Create a new project.
    
    Args:
        request: Project creation request with name and description
        user_id: Extracted from auth token
        
    Returns:
        Created project record
    """
    try:
        project = create_project(
            user_id=user_id,
            name=request.name,
            description=request.description
        )
        return project
    except Exception as e:
        logger.error(f"Failed to create project: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/projects")
async def list_projects_endpoint(
    user_id: str = Depends(get_user_from_token),
    limit: int = 50
):
    """
    List user projects.
    
    Args:
        user_id: Extracted from auth token
        limit: Maximum number of projects to return
        
    Returns:
        List of project records
    """
    try:
        projects = list_user_projects(user_id=user_id, limit=limit)
        return {"projects": projects}
    except Exception as e:
        logger.error(f"Failed to list projects: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/projects/{project_id}")
async def get_project_endpoint(
    project_id: str,
    user_id: str = Depends(get_user_from_token)
):
    """
    Get project details.
    
    Args:
        project_id: UUID of the project
        user_id: Extracted from auth token
        
    Returns:
        Project record
        
    Raises:
        HTTPException: If project not found or access denied
    """
    try:
        res = supabase.table("projects")\
            .select("*")\
            .eq("id", project_id)\
            .eq("user_id", user_id)\
            .limit(1)\
            .execute()
        
        if not res.data:
            raise HTTPException(status_code=404, detail="Project not found")
        
        return res.data[0]
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get project: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/projects/{project_id}")
async def delete_project_endpoint(
    project_id: str,
    user_id: str = Depends(get_user_from_token)
):
    """
    Delete a project.
    
    Args:
        project_id: UUID of the project
        user_id: Extracted from auth token
        
    Returns:
        Success message
        
    Raises:
        HTTPException: If project not found or access denied
    """
    try:
        # Verify project exists and belongs to user
        res = supabase.table("projects")\
            .select("id")\
            .eq("id", project_id)\
            .eq("user_id", user_id)\
            .limit(1)\
            .execute()
        
        if not res.data:
            raise HTTPException(status_code=404, detail="Project not found")
        
        # Delete project (cascade will handle related records)
        supabase.table("projects")\
            .delete()\
            .eq("id", project_id)\
            .eq("user_id", user_id)\
            .execute()
        
        return {"message": "Project deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to delete project: {e}")
        raise HTTPException(status_code=500, detail=str(e))

