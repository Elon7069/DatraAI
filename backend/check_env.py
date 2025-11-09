#!/usr/bin/env python3
"""
Check if .env file has valid credentials
"""

import os
from pathlib import Path
from dotenv import load_dotenv

def check_env():
    """Check if .env has valid credentials"""
    print("🔍 Checking .env file...")
    print("=" * 60)
    
    # Load .env
    env_path = Path(".env")
    if not env_path.exists():
        print("❌ .env file not found!")
        print("\nTo create one:")
        print("  1. Copy from template or run: python setup_credentials.py")
        print("  2. Edit the .env file and add your actual credentials")
        return False
    
    load_dotenv()
    
    # Check credentials
    supabase_url = os.getenv('SUPABASE_URL', '')
    supabase_key = os.getenv('SUPABASE_KEY', '')
    
    issues = []
    
    if not supabase_url or supabase_url == "https://your-project-ref.supabase.co":
        issues.append("SUPABASE_URL is not set or still has placeholder value")
    
    if not supabase_key or supabase_key == "your-anon-key-here":
        issues.append("SUPABASE_KEY is not set or still has placeholder value")
    
    if issues:
        print("❌ Issues found with .env file:")
        for issue in issues:
            print(f"   • {issue}")
        
        print("\n📝 How to fix:")
        print("  1. Open the .env file in your editor")
        print("  2. Replace the placeholder values with your actual credentials:")
        print("     - SUPABASE_URL: Get from Supabase Dashboard → Settings → API → Project URL")
        print("     - SUPABASE_KEY: Get from Supabase Dashboard → Settings → API → anon/public key")
        print("  3. Save the file and try again")
        
        return False
    
    print("✅ Credentials are configured!")
    print(f"   SUPABASE_URL: {supabase_url[:30]}...")
    print(f"   SUPABASE_KEY: {supabase_key[:20]}...")
    
    return True

if __name__ == "__main__":
    success = check_env()
    exit(0 if success else 1)







