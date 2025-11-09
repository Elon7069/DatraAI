#!/usr/bin/env python3
"""
Quick .env file setup for Supabase
"""

import os
from pathlib import Path

def create_env_file():
    """Create .env file with template"""
    
    env_content = """# Supabase Configuration
# Replace these with your actual Supabase credentials
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_KEY=your-anon-key-here
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

# OpenAI Configuration
OPENAI_API_KEY=your-openai-api-key-here

# Application Configuration
UPLOAD_DIR=uploads
SDV_OUTPUT_DIR=generated_data

# Development Settings
DEBUG=True
LOG_LEVEL=INFO
"""
    
    env_path = Path(".env")
    
    try:
        with open(env_path, 'w') as f:
            f.write(env_content)
        
        print("✅ .env file created successfully!")
        print(f"📁 Location: {env_path.absolute()}")
        print("\n📝 Next steps:")
        print("1. Edit the .env file with your actual Supabase credentials")
        print("2. Find your credentials in Supabase Dashboard → Settings → API")
        print("3. Replace the placeholder values with your real credentials")
        print("4. Run: python test_credentials.py")
        
        return True
        
    except Exception as e:
        print(f"❌ Error creating .env file: {e}")
        return False

if __name__ == "__main__":
    create_env_file()







