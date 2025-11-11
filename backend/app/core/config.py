"""
Configuration management for LangChain + SDV Agent
"""
import os
import logging
from typing import Optional
from dotenv import load_dotenv

# Load environment from .env if present
load_dotenv()

logger = logging.getLogger(__name__)

# OpenAI Configuration
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
OPENAI_TEMPERATURE = float(os.getenv("OPENAI_TEMPERATURE", "0.7"))

# Azure OpenAI Configuration (optional)
AZURE_OPENAI_ENDPOINT = os.getenv("AZURE_OPENAI_ENDPOINT")
AZURE_OPENAI_API_KEY = os.getenv("AZURE_OPENAI_API_KEY")
AZURE_OPENAI_DEPLOYMENT = os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o-mini")
AZURE_API_VERSION = os.getenv("AZURE_API_VERSION", "2024-02-15-preview")

# SDV Configuration
DEFAULT_SDV_MODEL = os.getenv("DEFAULT_SDV_MODEL", "gaussian_copula")
AVAILABLE_SDV_MODELS = ["ctgan", "gaussian_copula", "copulagan"]
SDV_OUTPUT_DIR = os.getenv("SDV_OUTPUT_DIR", "./generated_data")

# Memory Configuration
MAX_MEMORY_MESSAGES = int(os.getenv("MAX_MEMORY_MESSAGES", "10"))
MEMORY_PERSIST = os.getenv("MEMORY_PERSIST", "true").lower() == "true"

# Visualization Configuration
VISUALS_DIR = os.getenv("VISUALS_DIR", "./visuals")

# File Upload Configuration
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "./uploads")

# Supabase Configuration
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

# Validate Supabase credentials
def validate_supabase_credentials():
    """Validate that Supabase credentials are properly configured"""
    if not SUPABASE_URL or SUPABASE_URL == "https://your-project-ref.supabase.co":
        logger.error("❌ SUPABASE_URL is not configured!")
        logger.error("   Please update your .env file with your actual Supabase URL")
        return False
    
    if not SUPABASE_KEY or SUPABASE_KEY == "your-anon-key-here":
        logger.error("❌ SUPABASE_KEY is not configured!")
        logger.error("   Please update your .env file with your actual Supabase key")
        return False
    
    return True

# Create directories if they don't exist
os.makedirs(SDV_OUTPUT_DIR, exist_ok=True)
os.makedirs(VISUALS_DIR, exist_ok=True)
os.makedirs(UPLOAD_DIR, exist_ok=True)

# API Configuration
BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")

# Timeout Configuration (in seconds)
INTENT_CLASSIFICATION_TIMEOUT = int(os.getenv("INTENT_CLASSIFICATION_TIMEOUT", "8"))
AGENT_EXECUTION_TIMEOUT = int(os.getenv("AGENT_EXECUTION_TIMEOUT", "50"))
CHAT_REQUEST_TIMEOUT = int(os.getenv("CHAT_REQUEST_TIMEOUT", "60"))
STREAM_TIMEOUT = int(os.getenv("STREAM_TIMEOUT", "180"))

