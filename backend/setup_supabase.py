#!/usr/bin/env python3
"""
Set Supabase credentials in .env file
"""

import os
import sys
from pathlib import Path

def update_env_file():
    """Update .env file with actual credentials"""
    
    print("🔐 Supabase Credentials Setup")
    print("=" * 50)
    print("Please provide your Supabase credentials:")
    print("(Find these in your Supabase Dashboard → Settings → API)")
    print()
    
    # Get credentials from user
    supabase_url = input("1. Supabase Project URL: ").strip()
    if not supabase_url:
        print("❌ Supabase URL is required!")
        return False
    
    supabase_key = input("2. Supabase Anon Key: ").strip()
    if not supabase_key:
        print("❌ Supabase Key is required!")
        return False
    
    supabase_service_key = input("3. Supabase Service Role Key (optional): ").strip()
    openai_key = input("4. OpenAI API Key (optional): ").strip()
    
    # Create new .env content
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
    
    # Write to .env file
    try:
        with open(".env", 'w') as f:
            f.write(env_content)
        
        print("\n✅ Credentials saved to .env file!")
        
        # Test the setup
        print("\n🔍 Testing setup...")
        test_setup()
        
        return True
        
    except Exception as e:
        print(f"❌ Error saving credentials: {e}")
        return False

def test_setup():
    """Test if the credentials work"""
    try:
        from dotenv import load_dotenv
        load_dotenv()
        
        supabase_url = os.getenv('SUPABASE_URL')
        supabase_key = os.getenv('SUPABASE_KEY')
        
        if not supabase_url or not supabase_key:
            print("❌ Credentials not loaded properly!")
            return False
        
        print(f"✅ SUPABASE_URL: {supabase_url[:30]}...")
        print(f"✅ SUPABASE_KEY: {supabase_key[:20]}...")
        
        # Test Supabase connection
        try:
            from app.db.supabase_client import get_supabase_client
            client = get_supabase_client()
            print("✅ Supabase client created successfully")
            
            # Test a simple query
            try:
                result = client.table("chat_history").select("*").limit(1).execute()
                print("✅ Supabase connection test successful")
            except Exception as e:
                print(f"⚠️  Supabase query test: {e}")
                print("   (This is normal if tables don't exist yet)")
            
            return True
            
        except Exception as e:
            print(f"❌ Supabase connection failed: {e}")
            return False
            
    except Exception as e:
        print(f"❌ Setup test failed: {e}")
        return False

def main():
    """Main function"""
    print("This script will help you set up your Supabase credentials.")
    print("The credentials will be saved securely in the .env file.")
    print()
    
    success = update_env_file()
    
    if success:
        print("\n🎉 Setup complete!")
        print("\nNext steps:")
        print("1. Test the full system: python test_credentials.py")
        print("2. Test SDV tool: python test_sdv_fixes.py")
        print("3. Start the server: python main.py")
    else:
        print("\n❌ Setup failed. Please try again.")

if __name__ == "__main__":
    main()








