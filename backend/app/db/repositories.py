"""
Database repositories for Supabase operations
"""
import logging
from typing import List, Optional, Dict, Any
from datetime import datetime
from uuid import UUID
from app.db.supabase_client import get_supabase_client
from app.db.models import ChatMessage, DatasetUpload, GenerationJob, SessionContext

logger = logging.getLogger(__name__)

class ChatRepository:
    """Repository for chat message operations"""
    
    def __init__(self):
        self.client = get_supabase_client()
    
    def save_message(self, message: ChatMessage) -> bool:
        """Save a chat message to database"""
        try:
            result = self.client.table("chat_history").insert(message.dict()).execute()
            logger.info(f"Saved chat message for session {message.session_id}")
            return True
        except Exception as e:
            error_str = str(e).lower()
            # Handle 409 conflict errors gracefully
            if "409" in error_str or "conflict" in error_str or "duplicate" in error_str:
                logger.warning(f"Chat message already exists (conflict), skipping: {e}")
                return True  # Consider it successful if it already exists
            logger.error(f"Failed to save chat message: {e}")
            return False
    
    def get_chat_history(self, session_id: str, limit: int = 50) -> List[Dict[str, Any]]:
        """Get chat history for a session"""
        try:
            result = self.client.table("chat_history")\
                .select("*")\
                .eq("session_id", session_id)\
                .order("created_at", desc=False)\
                .limit(limit)\
                .execute()
            return result.data
        except Exception as e:
            logger.error(f"Failed to get chat history: {e}")
            return []
    
    def get_recent_messages(self, session_id: str, count: int = 10) -> List[Dict[str, Any]]:
        """Get recent messages for memory restoration"""
        try:
            result = self.client.table("chat_history")\
                .select("*")\
                .eq("session_id", session_id)\
                .order("created_at", desc=True)\
                .limit(count)\
                .execute()
            return result.data
        except Exception as e:
            logger.error(f"Failed to get recent messages: {e}")
            return []

class DatasetRepository:
    """Repository for dataset operations"""
    
    def __init__(self):
        self.client = get_supabase_client()
    
    def save_dataset(self, dataset: DatasetUpload) -> bool:
        """Save dataset metadata to database with graceful fallback"""
        try:
            result = self.client.table("dataset_uploads").insert(dataset.dict()).execute()
            logger.info(f"Saved dataset {dataset.filename} for session {dataset.session_id}")
            return True
        except Exception as e:
            error_str = str(e).lower()
            # Handle 409 conflict errors gracefully
            if "409" in error_str or "conflict" in error_str or "duplicate" in error_str:
                logger.warning(f"Dataset already exists (conflict), using existing: {e}")
                return True  # Consider it successful if it already exists
            logger.warning(f"Could not save dataset to DB: {e}")
            return False
    
    def get_dataset_by_id(self, dataset_id: UUID) -> Optional[Dict[str, Any]]:
        """Get dataset by ID with graceful fallback"""
        try:
            result = self.client.table("dataset_uploads")\
                .select("*")\
                .eq("id", str(dataset_id))\
                .execute()
            return result.data[0] if result.data else None
        except Exception as e:
            logger.warning(f"Supabase unavailable for get_dataset_by_id: {e}")
            return None
    
    def get_session_datasets(self, session_id: str) -> List[Dict[str, Any]]:
        """Get all datasets for a session"""
        try:
            result = self.client.table("dataset_uploads")\
                .select("*")\
                .eq("session_id", session_id)\
                .order("created_at", desc=True)\
                .execute()
            return result.data
        except Exception as e:
            logger.error(f"Failed to get session datasets: {e}")
            return []
    
    def get_last_dataset(self, session_id: str) -> Optional[Dict[str, Any]]:
        """Get the most recent dataset for a session"""
        try:
            result = self.client.table("dataset_uploads")\
                .select("*")\
                .eq("session_id", session_id)\
                .order("created_at", desc=True)\
                .limit(1)\
                .execute()
            return result.data[0] if result.data else None
        except Exception as e:
            logger.error(f"Failed to get last dataset: {e}")
            return None
    
    def search_datasets(self, session_id: str, query: str) -> List[Dict[str, Any]]:
        """Search datasets by filename"""
        try:
            result = self.client.table("dataset_uploads")\
                .select("*")\
                .eq("session_id", session_id)\
                .ilike("filename", f"%{query}%")\
                .order("created_at", desc=True)\
                .execute()
            return result.data
        except Exception as e:
            logger.error(f"Failed to search datasets: {e}")
            return []

class JobRepository:
    """Repository for generation job operations"""
    
    def __init__(self):
        self.client = get_supabase_client()
    
    def save_job(self, job: GenerationJob) -> bool:
        """Save generation job to database"""
        try:
            result = self.client.table("generation_jobs").insert(job.dict()).execute()
            logger.info(f"Saved generation job {job.id}")
            return True
        except Exception as e:
            error_str = str(e).lower()
            # Handle 409 conflict errors gracefully
            if "409" in error_str or "conflict" in error_str or "duplicate" in error_str:
                logger.warning(f"Generation job already exists (conflict), skipping: {e}")
                return True  # Consider it successful if it already exists
            logger.error(f"Failed to save generation job: {e}")
            return False
    
    def get_job_by_id(self, job_id: UUID) -> Optional[Dict[str, Any]]:
        """Get job by ID"""
        try:
            result = self.client.table("generation_jobs")\
                .select("*")\
                .eq("id", str(job_id))\
                .execute()
            return result.data[0] if result.data else None
        except Exception as e:
            logger.error(f"Failed to get job by ID: {e}")
            return None
    
    def update_job_status(self, job_id: UUID, status: str, output_path: str = None, 
                         output_dataset_id: UUID = None, error_message: str = None) -> bool:
        """Update job status"""
        try:
            update_data = {"status": status}
            if output_path:
                update_data["output_path"] = output_path
            if output_dataset_id:
                update_data["output_dataset_id"] = str(output_dataset_id)
            if error_message:
                update_data["error_message"] = error_message
            if status in ["completed", "failed"]:
                update_data["completed_at"] = datetime.utcnow().isoformat()
            
            result = self.client.table("generation_jobs")\
                .update(update_data)\
                .eq("id", str(job_id))\
                .execute()
            logger.info(f"Updated job {job_id} status to {status}")
            return True
        except Exception as e:
            logger.error(f"Failed to update job status: {e}")
            return False
    
    def get_session_jobs(self, session_id: str) -> List[Dict[str, Any]]:
        """Get all jobs for a session"""
        try:
            result = self.client.table("generation_jobs")\
                .select("*")\
                .eq("session_id", session_id)\
                .order("created_at", desc=True)\
                .execute()
            return result.data
        except Exception as e:
            logger.error(f"Failed to get session jobs: {e}")
            return []

class SessionRepository:
    """Repository for session context operations"""
    
    def __init__(self):
        self.client = get_supabase_client()
    
    def save_context(self, context: SessionContext) -> bool:
        """Save session context"""
        try:
            result = self.client.table("session_contexts")\
                .upsert(context.dict(), on_conflict="session_id")\
                .execute()
            logger.info(f"Saved context for session {context.session_id}")
            return True
        except Exception as e:
            error_str = str(e).lower()
            # Handle 409 conflict errors gracefully (shouldn't happen with upsert, but just in case)
            if "409" in error_str or "conflict" in error_str:
                logger.warning(f"Session context conflict resolved via upsert: {e}")
                return True
            logger.error(f"Failed to save session context: {e}")
            return False
    
    def get_context(self, session_id: str) -> Optional[Dict[str, Any]]:
        """Get session context"""
        try:
            result = self.client.table("session_contexts")\
                .select("*")\
                .eq("session_id", session_id)\
                .execute()
            return result.data[0] if result.data else None
        except Exception as e:
            logger.error(f"Failed to get session context: {e}")
            return None
    
    def update_last_accessed(self, session_id: str) -> bool:
        """Update last accessed timestamp"""
        try:
            result = self.client.table("session_contexts")\
                .update({"last_accessed": datetime.utcnow().isoformat()})\
                .eq("session_id", session_id)\
                .execute()
            return True
        except Exception as e:
            logger.error(f"Failed to update last accessed: {e}")
            return False
    
    def delete_context(self, session_id: str) -> bool:
        """Delete session context"""
        try:
            result = self.client.table("session_contexts")\
                .delete()\
                .eq("session_id", session_id)\
                .execute()
            logger.info(f"Deleted context for session {session_id}")
            return True
        except Exception as e:
            logger.error(f"Failed to delete session context: {e}")
            return False

# Global repository instances
chat_repo = ChatRepository()
dataset_repo = DatasetRepository()
job_repo = JobRepository()
session_repo = SessionRepository()
