#!/usr/bin/env python3
"""
Debug Supabase configuration issues
"""

import os
import sys
from pathlib import Path

def debug_env_loading():
    """Debug environment variable loading"""
    print("🔍 Debugging Environment Variable Loading")
    print("=" * 60)
    
    # Check if .env file exists
    env_path = Path(".env")
    if env_path.exists():
        print(f"✅ .env file exists: {env_path.absolute()}")
        print(f"   Size: {env_path.stat().st_size} bytes")
        
        # Show first few lines
        with open(env_path, 'r') as f:
            lines = f.readlines()[:5]
            print("   First 5 lines:")
            for i, line in enumerate(lines, 1):
                print(f"   {i}: {line.strip()}")
    else:
        print("❌ .env file does not exist!")
        return False
    
    # Test dotenv loading
    print("\n📦 Testing python-dotenv...")
    try:
        from dotenv import load_dotenv
        print("✅ python-dotenv imported successfully")
        
        # Load .env
        result = load_dotenv()
        print(f"✅ load_dotenv() returned: {result}")
        
    except ImportError:
        print("❌ python-dotenv not installed!")
        print("   Run: pip install python-dotenv")
        return False
    except Exception as e:
        print(f"❌ Error loading .env: {e}")
        return False
    
    # Check environment variables
    print("\n🔑 Checking Environment Variables:")
    vars_to_check = [
        'SUPABASE_URL',
        'SUPABASE_KEY', 
        'SUPABASE_SERVICE_ROLE_KEY',
        'OPENAI_API_KEY'
    ]
    
    for var in vars_to_check:
        value = os.getenv(var)
        if value:
            # Show partial value for security
            display_value = value[:20] + "..." if len(value) > 20 else value
            print(f"✅ {var}: {display_value}")
        else:
            print(f"❌ {var}: Not set")
    
    return True

def debug_supabase_client():
    """Debug Supabase client creation"""
    print("\n🔗 Debugging Supabase Client")
    print("=" * 60)
    
    try:
        from app.db.supabase_client import get_supabase_client
        print("✅ Supabase client module imported")
        
        client = get_supabase_client()
        print("✅ Supabase client created successfully")
        
        # Test connection
        try:
            result = client.table("chat_history").select("*").limit(1).execute()
            print("✅ Supabase query successful")
            return True
        except Exception as e:
            print(f"⚠️  Supabase query failed: {e}")
            print("   (This might be normal if tables don't exist)")
            return True
            
    except Exception as e:
        print(f"❌ Supabase client error: {e}")
        import traceback
        traceback.print_exc()
        return False

def debug_config():
    """Debug configuration loading"""
    print("\n⚙️  Debugging Configuration")
    print("=" * 60)
    
    try:
        from app.core.config import SUPABASE_URL, SUPABASE_KEY
        print("✅ Config module imported")
        
        if SUPABASE_URL:
            print(f"✅ SUPABASE_URL from config: {SUPABASE_URL[:30]}...")
        else:
            print("❌ SUPABASE_URL not set in config")
            
        if SUPABASE_KEY:
            print(f"✅ SUPABASE_KEY from config: {SUPABASE_KEY[:20]}...")
        else:
            print("❌ SUPABASE_KEY not set in config")
            
        return bool(SUPABASE_URL and SUPABASE_KEY)
        
    except Exception as e:
        print(f"❌ Config error: {e}")
        import traceback
        traceback.print_exc()
        return False

def main():
    """Main debug function"""
    print("🐛 Supabase Configuration Debug Tool")
    print("=" * 60)
    
    # Debug 1: Environment loading
    env_ok = debug_env_loading()
    
    if not env_ok:
        print("\n❌ Environment loading failed!")
        return
    
    # Debug 2: Configuration
    config_ok = debug_config()
    
    # Debug 3: Supabase client
    client_ok = debug_supabase_client()
    
    print("\n" + "=" * 60)
    print("📊 Debug Summary:")
    print(f"   Environment Loading: {'✅' if env_ok else '❌'}")
    print(f"   Configuration: {'✅' if config_ok else '❌'}")
    print(f"   Supabase Client: {'✅' if client_ok else '❌'}")
    
    if env_ok and config_ok and client_ok:
        print("\n🎉 All systems working! Your Supabase setup is correct.")
    else:
        print("\n❌ Issues found. Please check the errors above.")
        
        if not env_ok:
            print("   → Fix: Check .env file format and python-dotenv installation")
        if not config_ok:
            print("   → Fix: Update .env file with correct credentials")
        if not client_ok:
            print("   → Fix: Check Supabase credentials and network connection")

if __name__ == "__main__":
    main()








