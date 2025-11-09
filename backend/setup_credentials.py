#!/usr/bin/env python3
"""
Secure Supabase Credentials Setup Script
This script helps you set up your Supabase credentials securely.
"""

import os
import sys
from pathlib import Path

def create_env_file():
    """Create .env file with Supabase credentials"""
    
    print("🔐 Supabase Credentials Setup")
    print("=" * 50)
    
    # Check if .env already exists
    env_path = Path(".env")
    if env_path.exists():
        print("⚠️  .env file already exists!")
        response = input("Do you want to overwrite it? (y/N): ").lower()
        if response != 'y':
            print("❌ Setup cancelled.")
            return False
    
    print("\nPlease provide your Supabase credentials:")
    print("(You can find these in your Supabase project dashboard → Settings → API)")
    
    # Get credentials from user
    supabase_url = input("\n1. Supabase Project URL: ").strip()
    if not supabase_url:
        print("❌ Supabase URL is required!")
        return False
    
    supabase_key = input("2. Supabase Anon Key: ").strip()
    if not supabase_key:
        print("❌ Supabase Key is required!")
        return False
    
    supabase_service_key = input("3. Supabase Service Role Key (optional): ").strip()
    
    openai_key = input("4. OpenAI API Key (optional): ").strip()
    
    # Create .env content
    env_content = f"""# Supabase Configuration
SUPABASE_URL={supabase_url}
SUPABASE_KEY={supabase_key}
SUPABASE_SERVICE_ROLE_KEY={supabase_service_key}

# OpenAI Configuration
OPENAI_API_KEY={openai_key}

# Application Configuration
UPLOAD_DIR=uploads
SDV_OUTPUT_DIR=generated_data

# Development Settings
DEBUG=True
LOG_LEVEL=INFO
"""
    
    # Write .env file
    try:
        with open(env_path, 'w') as f:
            f.write(env_content)
        
        print(f"\n✅ .env file created successfully!")
        print(f"📁 Location: {env_path.absolute()}")
        
        # Verify the setup
        print("\n🔍 Verifying setup...")
        verify_setup()
        
        return True
        
    except Exception as e:
        print(f"❌ Error creating .env file: {e}")
        return False

def verify_setup():
    """Verify that the credentials are working"""
    try:
        # Load environment variables
        from dotenv import load_dotenv
        load_dotenv()
        
        # Check required variables
        supabase_url = os.getenv('SUPABASE_URL')
        supabase_key = os.getenv('SUPABASE_KEY')
        
        if not supabase_url or not supabase_key:
            print("❌ Required Supabase credentials not found!")
            return False
        
        print("✅ Supabase URL configured")
        print("✅ Supabase Key configured")
        
        # Test Supabase connection
        try:
            from app.db.supabase_client import get_supabase_client
            client = get_supabase_client()
            print("✅ Supabase client created successfully")
        except Exception as e:
            print(f"⚠️  Supabase connection test failed: {e}")
            print("   This might be normal if the credentials are new")
        
        # Test OpenAI if configured
        openai_key = os.getenv('OPENAI_API_KEY')
        if openai_key:
            print("✅ OpenAI API Key configured")
        else:
            print("⚠️  OpenAI API Key not configured (optional)")
        
        return True
        
    except ImportError as e:
        print(f"⚠️  Could not verify setup: {e}")
        print("   Make sure you're running this from the backend directory")
        return False
    except Exception as e:
        print(f"❌ Verification failed: {e}")
        return False

def main():
    """Main setup function"""
    print("This script will help you set up Supabase credentials securely.")
    print("The .env file will be created in the current directory.")
    print()
    
    # Check if we're in the right directory
    if not Path("app").exists():
        print("❌ Please run this script from the backend directory!")
        print("   Expected to find 'app' directory")
        sys.exit(1)
    
    # Create .env file
    success = create_env_file()
    
    if success:
        print("\n🎉 Setup complete!")
        print("\nNext steps:")
        print("1. Test the SDV tool: python test_sdv_minimal.py")
        print("2. Test with database: python test_sdv_fixes.py")
        print("3. Start the server: python main.py")
    else:
        print("\n❌ Setup failed. Please check the errors above.")
        sys.exit(1)

if __name__ == "__main__":
    main()







