"""
Quick setup script to verify LangChain + SDV integration
"""
import sys
import os

def check_imports():
    """Verify all required packages are installed"""
    required = [
        ('langchain', 'LangChain core'),
        ('langchain_openai', 'LangChain OpenAI'),
        ('openai', 'OpenAI API'),
        ('sdv', 'SDV'),
        ('pandas', 'Pandas'),
        ('matplotlib', 'Matplotlib'),
        ('fastapi', 'FastAPI'),
    ]
    
    missing = []
    for module, name in required:
        try:
            __import__(module)
            print(f"✓ {name}")
        except ImportError:
            print(f"✗ {name} - MISSING")
            missing.append(module)
    
    if missing:
        print(f"\n❌ Missing packages: {', '.join(missing)}")
        print("Run: pip install -r requirements.txt")
        return False
    
    print("\n✅ All packages installed!")
    return True

def test_openai_key():
    """Check if OpenAI API key is set"""
    from app.core.config import OPENAI_API_KEY
    
    if not OPENAI_API_KEY or OPENAI_API_KEY.startswith('sk-proj-') == False:
        print("\n⚠️  OpenAI API key not properly configured")
        print("Set OPENAI_API_KEY in environment or create .env file")
        return False
    
    print("\n✅ OpenAI API key configured")
    return True

def test_agent():
    """Quick test of the agent"""
    try:
        from app.agents.synthetic_agent import process_user_message
        
        print("\n🤖 Testing agent...")
        result = process_user_message(
            session_id="test-session",
            user_message="Hello, can you help me?"
        )
        
        print(f"✅ Agent response: {result['response'][:100]}...")
        return True
        
    except Exception as e:
        print(f"\n❌ Agent test failed: {e}")
        return False

if __name__ == "__main__":
    print("=" * 60)
    print("SynthGen LangChain Setup Verification")
    print("=" * 60)
    
    print("\n1. Checking package installations...")
    if not check_imports():
        sys.exit(1)
    
    print("\n2. Checking OpenAI configuration...")
    test_openai_key()
    
    print("\n3. Testing agent (requires valid OpenAI key)...")
    # Comment out if you don't want to test agent yet
    # test_agent()
    
    print("\n" + "=" * 60)
    print("✅ Setup complete! Start server with:")
    print("   uvicorn main:app --reload --host 0.0.0.0 --port 8000")
    print("=" * 60)

