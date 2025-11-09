#!/usr/bin/env python3
"""
Quick Supabase Credentials Setup
"""

import os
import sys

def main():
    print("=" * 60)
    print("🚀 Quick Supabase Setup")
    print("=" * 60)
    print()
    
    # Current values
    print("Current .env has placeholder values:")
    print("  SUPABASE_URL=https://your-project-ref.supabase.co")
    print("  SUPABASE_KEY=your-anon-key-here")
    print()
    
    print("Get your credentials from:")
    print("  https://supabase.com/dashboard → Your Project → Settings → API")
    print()
    
    # Get credentials
    print("Enter your Supabase credentials:")
    url = input("Project URL: ").strip()
    key = input("Anon Key: ").strip()
    
    if not url or not key:
        print("❌ Both values are required!")
        sys.exit(1)
    
    # Read current .env
    try:
        with open('.env', 'r') as f:
            content = f.read()
    except FileNotFoundError:
        print("❌ .env file not found!")
        sys.exit(1)
    
    # Replace values
    content = content.replace(
        'SUPABASE_URL=https://your-project-ref.supabase.co',
        f'SUPABASE_URL={url}'
    )
    content = content.replace(
        'SUPABASE_KEY=your-anon-key-here',
        f'SUPABASE_KEY={key}'
    )
    
    # Write back
    with open('.env', 'w') as f:
        f.write(content)
    
    print()
    print("✅ Credentials updated!")
    print()
    
    # Verify
    print("Verifying...")
    os.system('python check_env.py')

if __name__ == '__main__':
    main()







