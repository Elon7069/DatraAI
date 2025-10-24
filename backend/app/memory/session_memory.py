"""
Session Memory - Manages conversation history and context
"""
from langchain.memory import ConversationBufferMemory
from typing import Dict, Optional, Any
import json
import logging
from datetime import datetime

logger = logging.getLogger(__name__)

class SessionMemoryManager:
    """Manages conversation memory and session-specific context"""
    
    def __init__(self):
        self.sessions: Dict[str, Dict[str, Any]] = {}
    
    def get_or_create_session(self, session_id: str) -> Dict[str, Any]:
        """Get existing session or create new one"""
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
        logger.info(f"Updated context for session {session_id}: {updates.keys()}")
    
    def clear_session(self, session_id: str):
        """Clear session memory and context"""
        if session_id in self.sessions:
            del self.sessions[session_id]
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
            "created_at": context.get("created_at")
        }

# Global session manager instance
session_manager = SessionMemoryManager()

