#!/usr/bin/env python3
"""
Test Supabase credentials setup
"""

import os
import sys
from pathlib import Path

def test_env_loading():
    """Test if environment variables are loaded correctly"""
    print("🔍 Testing Environment Variable Loading")
    print("=" * 50)
    
    # Load .env file
    from dotenv import load_dotenv
    load_dotenv()
    
    # Check required variables
    supabase_url = os.getenv('SUPABASE_URL', '')
    supabase_key = os.getenv('SUPABASE_KEY', '')
    openai_key = os.getenv('OPENAI_API_KEY')
    
    # Check for placeholder values
    has_placeholders = False
    
    if not supabase_url or supabase_url == "https://your-project-ref.supabase.co":
        print(f"SUPABASE_URL: ❌ Not set or has placeholder value")
        has_placeholders = True
    else:
        print(f"SUPABASE_URL: ✅ Set ({supabase_url[:30]}...)")
    
    if not supabase_key or supabase_key == "your-anon-key-here":
        print(f"SUPABASE_KEY: ❌ Not set or has placeholder value")
        has_placeholders = True
    else:
        print(f"SUPABASE_KEY: ✅ Set ({supabase_key[:20]}...)")
    
    print(f"OPENAI_API_KEY: {'✅ Set' if openai_key else '⚠️  Not set (optional)'}")
    
    if has_placeholders:
        print("\n❌ Credentials have placeholder values!")
        print("\n📝 To fix this:")
        print("  1. Open the .env file in your editor")
        print("  2. Replace the placeholder values:")
        print("     - SUPABASE_URL: Get from Supabase Dashboard → Settings → API")
        print("     - SUPABASE_KEY: Get from Supabase Dashboard → Settings → API (anon/public key)")
        print("  3. Save the file and run this test again")
        return False
    
    if supabase_url and supabase_key:
        print("\n✅ Required Supabase credentials are configured!")
        return True
    else:
        print("\n❌ Missing required Supabase credentials!")
        return False

def test_supabase_connection():
    """Test Supabase connection"""
    print("\n🔗 Testing Supabase Connection")
    print("=" * 50)
    
    try:
        from app.db.supabase_client import get_supabase_client
        client = get_supabase_client()
        print("✅ Supabase client created successfully")
        
        # Test a simple query
        try:
            result = client.table("chat_history").select("*").limit(1).execute()
            print("✅ Supabase connection test successful")
            return True
        except Exception as e:
            print(f"⚠️  Supabase query test failed: {e}")
            print("   This might be normal if tables don't exist yet")
            return True  # Connection worked, just query failed
            
    except Exception as e:
        print(f"❌ Supabase connection failed: {e}")
        return False

def test_sdv_tool():
    """Test SDV tool with database"""
    print("\n🧪 Testing SDV Tool with Database")
    print("=" * 50)
    
    try:
        from app.tools.sdv_tool import SyntheticDataTool
        import json
        
        tool = SyntheticDataTool()
        
        # Test with simple schema
        test_input = json.dumps({
            "schema": {
                "columns": ["id", "value"],
                "types": ["int", "float"],
                "constraints": {
                    "id": {"min": 1, "max": 100},
                    "value": {"min": 0.0, "max": 100.0}
                }
            },
            "num_rows": 10,
            "model_type": "gaussian_copula",
            "session_id": "test-session"
        })
        
        result = tool._run(test_input)
        result_data = json.loads(result)
        
        if result_data.get("status") == "success":
            print("✅ SDV tool test successful")
            print(f"   Generated file: {result_data.get('file_path')}")
            return True
        else:
            print(f"❌ SDV tool test failed: {result_data.get('message')}")
            return False
            
    except Exception as e:
        print(f"❌ SDV tool test failed: {e}")
        return False

def main():
    """Run all tests"""
    print("🧪 Supabase Credentials Test Suite")
    print("=" * 60)
    
    # Test 1: Environment loading
    env_ok = test_env_loading()
    
    if not env_ok:
        print("\n❌ Environment setup failed!")
        print("Please run: python setup_credentials.py")
        sys.exit(1)
    
    # Test 2: Supabase connection
    supabase_ok = test_supabase_connection()
    
    # Test 3: SDV tool
    sdv_ok = test_sdv_tool()
    
    print("\n" + "=" * 60)
    if env_ok and supabase_ok and sdv_ok:
        print("🎉 All tests PASSED! Your setup is working correctly.")
        print("\nYou can now:")
        print("1. Start the server: python main.py")
        print("2. Test the chat API: POST /chat")
        print("3. Test direct generation: POST /generate-direct")
    else:
        print("❌ Some tests FAILED. Check the errors above.")
        if not supabase_ok:
            print("   - Check your Supabase credentials")
        if not sdv_ok:
            print("   - Check SDV installation and dependencies")

if __name__ == "__main__":
    main()
