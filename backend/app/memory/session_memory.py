"""
Enhanced Session Memory - Manages conversation history and context with Supabase persistence
"""
from langchain_core.chat_history import InMemoryChatMessageHistory
from langchain_core.messages import HumanMessage, AIMessage

# Simple wrapper to mimic ConversationBufferMemory interface for LangChain v1.0+
class ConversationBufferMemory:
    """Simple memory wrapper compatible with LangChain v1.0+"""
    def __init__(self, memory_key="chat_history", return_messages=True, max_token_limit=2000):
        self.memory_key = memory_key
        self.return_messages = return_messages
        self.max_token_limit = max_token_limit
        self.chat_memory = InMemoryChatMessageHistory()

from typing import Dict, Optional, Any, List
import json
import logging
from datetime import datetime
from app.db.repositories import chat_repo, session_repo, dataset_repo
from app.db.models import ChatMessage, SessionContext

logger = logging.getLogger(__name__)

class SessionMemoryManager:
    """Manages conversation memory and session-specific context with Supabase persistence"""
    
    def __init__(self):
        self.sessions: Dict[str, Dict[str, Any]] = {}
        self._persist_enabled = True
    
    def get_or_create_session(self, session_id: str) -> Dict[str, Any]:
        """Get existing session or create new one, loading from DB if available"""
        if session_id not in self.sessions:
            # Try to load from database first
            if self._persist_enabled:
                self._load_session_from_db(session_id)
            
            # If not found in DB or persistence disabled, create new
            if session_id not in self.sessions:
                self.sessions[session_id] = {
                    "memory": ConversationBufferMemory(
                        memory_key="chat_history",
                        return_messages=True,
                        max_token_limit=2000
                    ),
                    "context": {
                        "last_schema": None,
                        "domain": None,
                        "last_model": None,
                        "last_dataset_path": None,
                        "last_dataset_id": None,
                        "last_num_rows": None,
                        "created_at": datetime.now().isoformat()
                    },
                    "metadata": {}
                }
                logger.info(f"Created new session: {session_id}")
        
        return self.sessions[session_id]
    
    def get_memory(self, session_id: str) -> ConversationBufferMemory:
        """Get conversation memory for session"""
        session = self.get_or_create_session(session_id)
        return session["memory"]
    
    def get_context(self, session_id: str) -> Dict[str, Any]:
        """Get session context (schema, model, etc)"""
        session = self.get_or_create_session(session_id)
        return session["context"]
    
    def update_context(self, session_id: str, updates: Dict[str, Any]):
        """Update session context"""
        session = self.get_or_create_session(session_id)
        session["context"].update(updates)
        
        # Persist to database
        if self._persist_enabled:
            self._save_context_to_db(session_id)
        
        logger.info(f"Updated context for session {session_id}: {updates.keys()}")
    
    def clear_session(self, session_id: str):
        """Clear session memory and context"""
        if session_id in self.sessions:
            del self.sessions[session_id]
        
        # Clear from database
        if self._persist_enabled:
            session_repo.delete_context(session_id)
        
        logger.info(f"Cleared session: {session_id}")
    
    def get_chat_history(self, session_id: str) -> list:
        """Get chat history for session"""
        memory = self.get_memory(session_id)
        try:
            return memory.chat_memory.messages
        except:
            return []
    
    def has_active_schema(self, session_id: str) -> bool:
        """Check if session has an active schema"""
        context = self.get_context(session_id)
        return context.get("last_schema") is not None
    
    def get_session_summary(self, session_id: str) -> Dict[str, Any]:
        """Get summary of session state"""
        if session_id not in self.sessions:
            return {"exists": False}
        
        session = self.sessions[session_id]
        context = session["context"]
        history = self.get_chat_history(session_id)
        
        return {
            "exists": True,
            "message_count": len(history),
            "has_schema": context.get("last_schema") is not None,
            "last_model": context.get("last_model"),
            "last_dataset": context.get("last_dataset_path"),
            "last_dataset_id": context.get("last_dataset_id"),
            "created_at": context.get("created_at")
        }
    
    def save_message_to_db(self, session_id: str, role: str, content: str, metadata: Dict[str, Any] = None):
        """Save a message to the database"""
        if not self._persist_enabled:
            return
        
        try:
            message = ChatMessage(
                session_id=session_id,
                role=role,
                content=content,
                metadata=metadata
            )
            chat_repo.save_message(message)
        except Exception as e:
            logger.error(f"Failed to save message to DB: {e}")
    
    def get_session_datasets(self, session_id: str) -> List[Dict[str, Any]]:
        """Get all datasets uploaded for this session"""
        return dataset_repo.get_session_datasets(session_id)
    
    def get_last_dataset(self, session_id: str) -> Optional[Dict[str, Any]]:
        """Get the most recent dataset for this session"""
        return dataset_repo.get_last_dataset(session_id)
    
    def _load_session_from_db(self, session_id: str):
        """Load session from database"""
        try:
            # Load context
            context_data = session_repo.get_context(session_id)
            if context_data:
                # Load chat history
                chat_history = chat_repo.get_recent_messages(session_id, 20)  # Last 20 messages
                
                # Create memory and populate with history
                memory = ConversationBufferMemory(
                    memory_key="chat_history",
                    return_messages=True,
                    max_token_limit=2000
                )
                
                # Add messages to memory in chronological order
                for msg in reversed(chat_history):  # Reverse to get chronological order
                    if msg["role"] == "user":
                        memory.chat_memory.add_message(HumanMessage(content=msg["content"]))
                    elif msg["role"] == "assistant":
                        memory.chat_memory.add_message(AIMessage(content=msg["content"]))
                
                # Create session
                self.sessions[session_id] = {
                    "memory": memory,
                    "context": context_data["context_data"],
                    "metadata": {}
                }
                
                logger.info(f"Loaded session {session_id} from database with {len(chat_history)} messages")
                return
            
        except Exception as e:
            logger.error(f"Failed to load session from DB: {e}")
    
    def _save_context_to_db(self, session_id: str):
        """Save session context to database"""
        try:
            if session_id in self.sessions:
                context_data = self.sessions[session_id]["context"]
                
                session_context = SessionContext(
                    session_id=session_id,
                    context_data=context_data
                )
                
                session_repo.save_context(session_context)
        except Exception as e:
            logger.error(f"Failed to save context to DB: {e}")
    
    def get_session_context_for_intent(self, session_id: str) -> Dict[str, Any]:
        """Get session context formatted for intent classification"""
        context = self.get_context(session_id)
        datasets = self.get_session_datasets(session_id)
        
        return {
            "has_datasets": len(datasets) > 0,
            "last_dataset": datasets[0]["filename"] if datasets else None,
            "domain": context.get("domain"),
            "last_schema": context.get("last_schema"),
            "last_model": context.get("last_model")
        }

# Global session manager instance
session_manager = SessionMemoryManager()

