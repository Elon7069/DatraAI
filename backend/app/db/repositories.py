"""
Database repositories for Supabase operations with graceful degradation
"""
import logging
from typing import List, Optional, Dict, Any
from datetime import datetime
from uuid import UUID
from app.db.supabase_client import get_supabase_client
from app.db.models import ChatMessage, DatasetUpload, GenerationJob, SessionContext
from app.core.error_handler import (
    handle_operation_with_degradation, 
    is_transient_error,
    retry_with_backoff,
    log_operation
)

logger = logging.getLogger(__name__)

# In-memory fallback storage for graceful degradation
_memory_storage = {
    "chat_messages": {},
    "datasets": {},
    "jobs": {},
    "session_contexts": {}
}

class ChatRepository:
    """Repository for chat message operations with graceful degradation"""
    
    def __init__(self):
        try:
            self.client = get_supabase_client()
        except Exception as e:
            logger.warning(f"Supabase client initialization failed, using in-memory fallback: {e}")
            self.client = None
    
    def save_message(self, message: ChatMessage) -> bool:
        """Save a chat message to database with graceful degradation"""
        session_id = message.session_id
        
        def save_to_supabase():
            if not self.client:
                raise RuntimeError("Supabase client not available")
            result = self.client.table("chat_history").insert(message.dict_for_db()).execute()
            log_operation("save_message", session_id, "SUCCESS", "source: supabase")
            return True
        
        def save_to_memory():
            if session_id not in _memory_storage["chat_messages"]:
                _memory_storage["chat_messages"][session_id] = []
            _memory_storage["chat_messages"][session_id].append(message.dict())
            log_operation("save_message", session_id, "DEGRADED", "source: memory")
            return True
        
        result = handle_operation_with_degradation(
            operation_name="save_chat_message",
            session_id=session_id,
            primary_operation=save_to_supabase,
            fallback_operation=save_to_memory,
            retry_transient=True,
            max_retries=3
        )
        
        if result["status"] in ["success", "degraded"]:
            return True
        else:
            # Handle 409 conflicts as success
            error_str = str(result.get("error", "")).lower()
            if "409" in error_str or "conflict" in error_str or "duplicate" in error_str:
                logger.warning(f"Chat message already exists (conflict), treating as success")
                return True
            return False
    
    def get_chat_history(self, session_id: str, limit: int = 50) -> List[Dict[str, Any]]:
        """Get chat history for a session with graceful degradation"""
        def get_from_supabase():
            if not self.client:
                raise RuntimeError("Supabase client not available")
            result = self.client.table("chat_history")\
                .select("*")\
                .eq("session_id", session_id)\
                .order("created_at", desc=False)\
                .limit(limit)\
                .execute()
            return result.data
        
        def get_from_memory():
            messages = _memory_storage["chat_messages"].get(session_id, [])
            # Sort by created_at if available
            try:
                messages.sort(key=lambda x: x.get("created_at", ""))
            except:
                pass
            return messages[:limit]
        
        result = handle_operation_with_degradation(
            operation_name="get_chat_history",
            session_id=session_id,
            primary_operation=get_from_supabase,
            fallback_operation=get_from_memory,
            retry_transient=True,
            max_retries=2
        )
        
        if result["status"] in ["success", "degraded"]:
            return result["data"] or []
        return []
    
    def get_recent_messages(self, session_id: str, count: int = 10) -> List[Dict[str, Any]]:
        """Get recent messages for memory restoration with graceful degradation"""
        def get_from_supabase():
            if not self.client:
                raise RuntimeError("Supabase client not available")
            result = self.client.table("chat_history")\
                .select("*")\
                .eq("session_id", session_id)\
                .order("created_at", desc=True)\
                .limit(count)\
                .execute()
            return result.data
        
        def get_from_memory():
            messages = _memory_storage["chat_messages"].get(session_id, [])
            # Sort by created_at descending if available
            try:
                messages.sort(key=lambda x: x.get("created_at", ""), reverse=True)
            except:
                pass
            return messages[:count]
        
        result = handle_operation_with_degradation(
            operation_name="get_recent_messages",
            session_id=session_id,
            primary_operation=get_from_supabase,
            fallback_operation=get_from_memory,
            retry_transient=True,
            max_retries=2
        )
        
        if result["status"] in ["success", "degraded"]:
            return result["data"] or []
        return []

class DatasetRepository:
    """Repository for dataset operations with graceful degradation"""
    
    def __init__(self):
        try:
            self.client = get_supabase_client()
        except Exception as e:
            logger.warning(f"Supabase client initialization failed, using in-memory fallback: {e}")
            self.client = None
    
    def save_dataset(self, dataset: DatasetUpload) -> bool:
        """Save dataset metadata to database with graceful degradation"""
        session_id = dataset.session_id
        
        def save_to_supabase():
            if not self.client:
                raise RuntimeError("Supabase client not available")
            result = self.client.table("dataset_uploads").insert(dataset.dict_for_db()).execute()
            log_operation("save_dataset", session_id, "SUCCESS", f"filename: {dataset.filename}, source: supabase")
            return True
        
        def save_to_memory():
            dataset_id = str(dataset.id)
            if session_id not in _memory_storage["datasets"]:
                _memory_storage["datasets"][session_id] = {}
            _memory_storage["datasets"][session_id][dataset_id] = dataset.dict()
            log_operation("save_dataset", session_id, "DEGRADED", f"filename: {dataset.filename}, source: memory")
            return True
        
        result = handle_operation_with_degradation(
            operation_name="save_dataset",
            session_id=session_id,
            primary_operation=save_to_supabase,
            fallback_operation=save_to_memory,
            retry_transient=True,
            max_retries=3
        )
        
        if result["status"] in ["success", "degraded"]:
            return True
        else:
            # Handle 409 conflicts as success
            error_str = str(result.get("error", "")).lower()
            if "409" in error_str or "conflict" in error_str or "duplicate" in error_str:
                logger.warning(f"Dataset already exists (conflict), treating as success")
                return True
            return False
    
    def get_dataset_by_id(self, dataset_id: UUID) -> Optional[Dict[str, Any]]:
        """Get dataset by ID with graceful degradation"""
        dataset_id_str = str(dataset_id)
        
        def get_from_supabase():
            if not self.client:
                raise RuntimeError("Supabase client not available")
            result = self.client.table("dataset_uploads")\
                .select("*")\
                .eq("id", dataset_id_str)\
                .execute()
            return result.data[0] if result.data else None
        
        def get_from_memory():
            # Search all sessions for this dataset ID
            for session_datasets in _memory_storage["datasets"].values():
                if dataset_id_str in session_datasets:
                    return session_datasets[dataset_id_str]
            return None
        
        result = handle_operation_with_degradation(
            operation_name="get_dataset_by_id",
            session_id=None,
            primary_operation=get_from_supabase,
            fallback_operation=get_from_memory,
            retry_transient=True,
            max_retries=2
        )
        
        if result["status"] in ["success", "degraded"]:
            return result["data"]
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
    """Repository for generation job operations with graceful degradation"""
    
    def __init__(self):
        try:
            self.client = get_supabase_client()
        except Exception as e:
            logger.warning(f"Supabase client initialization failed, using in-memory fallback: {e}")
            self.client = None
    
    def save_job(self, job: GenerationJob) -> bool:
        """Save generation job to database"""
        try:
            result = self.client.table("generation_jobs").insert(job.dict_for_db()).execute()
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
    """Repository for session context operations with graceful degradation"""
    
    def __init__(self):
        try:
            self.client = get_supabase_client()
        except Exception as e:
            logger.warning(f"Supabase client initialization failed, using in-memory fallback: {e}")
            self.client = None
    
    def save_context(self, context: SessionContext) -> bool:
        """Save session context with graceful degradation"""
        session_id = context.session_id
        
        def save_to_supabase():
            if not self.client:
                raise RuntimeError("Supabase client not available")
            result = self.client.table("session_contexts")\
                .upsert(context.dict_for_db(), on_conflict="session_id")\
                .execute()
            log_operation("save_context", session_id, "SUCCESS", "source: supabase")
            return True
        
        def save_to_memory():
            _memory_storage["session_contexts"][session_id] = context.dict()
            log_operation("save_context", session_id, "DEGRADED", "source: memory")
            return True
        
        result = handle_operation_with_degradation(
            operation_name="save_session_context",
            session_id=session_id,
            primary_operation=save_to_supabase,
            fallback_operation=save_to_memory,
            retry_transient=True,
            max_retries=3
        )
        
        if result["status"] in ["success", "degraded"]:
            return True
        else:
            # Handle conflicts as success
            error_str = str(result.get("error", "")).lower()
            if "409" in error_str or "conflict" in error_str:
                logger.warning(f"Session context conflict resolved, treating as success")
                return True
            return False
    
    def get_context(self, session_id: str) -> Optional[Dict[str, Any]]:
        """Get session context with graceful degradation"""
        def get_from_supabase():
            if not self.client:
                raise RuntimeError("Supabase client not available")
            result = self.client.table("session_contexts")\
                .select("*")\
                .eq("session_id", session_id)\
                .execute()
            return result.data[0] if result.data else None
        
        def get_from_memory():
            return _memory_storage["session_contexts"].get(session_id)
        
        result = handle_operation_with_degradation(
            operation_name="get_session_context",
            session_id=session_id,
            primary_operation=get_from_supabase,
            fallback_operation=get_from_memory,
            retry_transient=True,
            max_retries=2
        )
        
        if result["status"] in ["success", "degraded"]:
            return result["data"]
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
