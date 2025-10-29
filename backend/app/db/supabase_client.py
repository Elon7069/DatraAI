"""
Supabase client initialization and connection management
"""
import os
import logging
from typing import Optional
from supabase import create_client, Client
from app.core.config import SUPABASE_URL, SUPABASE_KEY, validate_supabase_credentials

logger = logging.getLogger(__name__)

# Global Supabase client instance
_supabase_client: Optional[Client] = None

def get_supabase_client() -> Client:
    """
    Get or create Supabase client instance
    
    Returns:
        Supabase client instance
        
    Raises:
        RuntimeError: If Supabase credentials are not configured
    """
    global _supabase_client
    
    if _supabase_client is None:
        # Validate credentials first
        if not validate_supabase_credentials():
            raise RuntimeError(
                "Supabase credentials not properly configured. "
                "Please update your .env file with actual credentials from your Supabase dashboard.\n"
                "Run: python setup_credentials.py or manually edit the .env file."
            )
        
        try:
            _supabase_client = create_client(SUPABASE_URL, SUPABASE_KEY)
            logger.info("Supabase client initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize Supabase client: {e}")
            raise RuntimeError(f"Supabase connection failed: {e}")
    
    return _supabase_client

def test_connection() -> bool:
    """
    Test Supabase connection
    
    Returns:
        True if connection successful, False otherwise
    """
    try:
        client = get_supabase_client()
        # Simple query to test connection
        result = client.table("chat_history").select("id").limit(1).execute()
        logger.info("Supabase connection test successful")
        return True
    except Exception as e:
        logger.error(f"Supabase connection test failed: {e}")
        return False

def close_connection():
    """Close Supabase connection (if needed)"""
    global _supabase_client
    _supabase_client = None
    logger.info("Supabase connection closed")
