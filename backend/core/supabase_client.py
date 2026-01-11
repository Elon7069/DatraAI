# core/supabase_client.py
"""
Supabase client initialization for backend server.
Uses SERVICE_ROLE_KEY for server-side operations that bypass RLS.
DO NOT expose this key to frontend - frontend should use anon key.
"""
import os
import logging
from typing import Optional
from pathlib import Path
from supabase import create_client, Client
from dotenv import load_dotenv

# Load environment variables from root .env file (parent directory)
env_path = Path(__file__).parent.parent.parent / '.env'
load_dotenv(env_path)
# Also try loading from current directory (for backward compatibility)
load_dotenv()

logger = logging.getLogger(__name__)

# Get environment variables
# Fallback to NEXT_PUBLIC_SUPABASE_URL if SUPABASE_URL is not set (they have the same value)
SUPABASE_URL: Optional[str] = os.getenv("SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY: Optional[str] = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

# Validate required environment variables
if not SUPABASE_URL:
    error_msg = (
        "SUPABASE_URL environment variable is required.\n"
        "Please set it in your .env file or environment variables.\n"
        "Get your Supabase URL from: https://app.supabase.com/project/_/settings/api\n"
        "Example: SUPABASE_URL=https://your-project-id.supabase.co"
    )
    logger.error(error_msg)
    raise RuntimeError(error_msg)

if not SUPABASE_SERVICE_ROLE_KEY:
    error_msg = (
        "SUPABASE_SERVICE_ROLE_KEY environment variable is required.\n"
        "Please set it in your .env file or environment variables.\n"
        "Get your Service Role Key from: https://app.supabase.com/project/_/settings/api\n"
        "⚠️  WARNING: Never expose the service role key to the frontend!"
    )
    logger.error(error_msg)
    raise RuntimeError(error_msg)

# Initialize Supabase client with service role key
# Service role key bypasses RLS, so use only in backend
try:
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    logger.info("Supabase client initialized successfully")
except Exception as e:
    logger.error(f"Failed to initialize Supabase client: {e}")
    raise

# Storage bucket names (convention)
STORAGE_BUCKETS = {
    "user_datasets": "user-datasets",  # Original uploaded datasets
    "synthetic_outputs": "synthetic-outputs",  # Generated synthetic data files
    "temp_files": "temp-files",  # Temporary processing files
    "datasets": "datasets",  # Storage-based architecture bucket
    "visual_datasets": "visual-datasets"  # Images, videos, annotated media
}

# Signed URL expiration (in seconds)
SIGNED_URL_EXPIRES_IN = 3600  # 1 hour default
