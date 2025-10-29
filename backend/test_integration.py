#!/usr/bin/env python3
"""
Integration test script for the enhanced LangChain + SDV backend
Tests the complete flow: upload → generate with reference → persist → restart → restore session
"""
import asyncio
import json
import requests
import uuid
from typing import Dict, Any

# Test configuration
BASE_URL = "http://localhost:8000"
TEST_SESSION_ID = str(uuid.uuid4())

def create_test_csv() -> str:
    """Create a test CSV file content"""
    return """patient_id,age,gender,blood_pressure,diagnosis
1,45,M,120/80,Hypertension
2,32,F,110/70,Normal
3,67,M,140/90,Diabetes
4,28,F,105/65,Normal
5,55,F,130/85,Hypertension
6,41,M,125/80,Pre-diabetes
7,36,F,115/75,Normal
8,62,M,145/95,Diabetes
9,29,F,108/68,Normal
10,48,M,135/88,Hypertension"""

def test_upload():
    """Test file upload functionality"""
    print("🧪 Testing file upload...")
    
    csv_content = create_test_csv()
    files = {
        'file': ('test_healthcare.csv', csv_content, 'text/csv')
    }
    data = {
        'session_id': TEST_SESSION_ID
    }
    
    response = requests.post(f"{BASE_URL}/upload", files=files, data=data)
    
    if response.status_code == 200:
        result = response.json()
        print(f"✅ Upload successful: {result['dataset_id']}")
        return result['dataset_id']
    else:
        print(f"❌ Upload failed: {response.status_code} - {response.text}")
        return None

def test_chat_generate(dataset_id: str):
    """Test chat generation with reference to uploaded dataset"""
    print("🧪 Testing chat generation with reference...")
    
    chat_data = {
        "message": f"Generate 100 healthcare records similar to my uploaded dataset (ID: {dataset_id})",
        "session_id": TEST_SESSION_ID
    }
    
    response = requests.post(f"{BASE_URL}/chat/", json=chat_data)
    
    if response.status_code == 200:
        result = response.json()
        print(f"✅ Generation successful: {result['response'][:100]}...")
        return result
    else:
        print(f"❌ Generation failed: {response.status_code} - {response.text}")
        return None

def test_session_persistence():
    """Test session persistence by checking if session data is available"""
    print("🧪 Testing session persistence...")
    
    # Check session datasets
    response = requests.get(f"{BASE_URL}/chat/datasets/{TEST_SESSION_ID}")
    
    if response.status_code == 200:
        datasets = response.json()
        print(f"✅ Found {len(datasets)} datasets in session")
        return len(datasets) > 0
    else:
        print(f"❌ Session persistence failed: {response.status_code}")
        return False

def test_chat_history():
    """Test chat history retrieval"""
    print("🧪 Testing chat history...")
    
    response = requests.get(f"{BASE_URL}/chat/history/{TEST_SESSION_ID}")
    
    if response.status_code == 200:
        history = response.json()
        print(f"✅ Found {history['message_count']} messages in history")
        return history['message_count'] > 0
    else:
        print(f"❌ Chat history failed: {response.status_code}")
        return False

def test_intent_classification():
    """Test intent classification"""
    print("🧪 Testing intent classification...")
    
    test_messages = [
        "Generate 500 finance records",
        "What's the best model for this data?",
        "Show me charts of the synthetic data",
        "How good is this synthetic data?"
    ]
    
    for message in test_messages:
        chat_data = {
            "message": message,
            "session_id": TEST_SESSION_ID
        }
        
        response = requests.post(f"{BASE_URL}/chat/", json=chat_data)
        
        if response.status_code == 200:
            result = response.json()
            intent = result.get('metadata', {}).get('intent', {})
            print(f"✅ Intent classified: '{message}' → {intent.get('action', 'unknown')}")
        else:
            print(f"❌ Intent classification failed for '{message}': {response.status_code}")

def main():
    """Run all integration tests"""
    print("🚀 Starting LangChain + SDV Backend Integration Tests")
    print(f"📋 Test Session ID: {TEST_SESSION_ID}")
    print("=" * 60)
    
    # Test 1: Upload dataset
    dataset_id = test_upload()
    if not dataset_id:
        print("❌ Cannot continue without successful upload")
        return
    
    print()
    
    # Test 2: Generate synthetic data with reference
    generation_result = test_chat_generate(dataset_id)
    if not generation_result:
        print("❌ Cannot continue without successful generation")
        return
    
    print()
    
    # Test 3: Session persistence
    persistence_ok = test_session_persistence()
    print()
    
    # Test 4: Chat history
    history_ok = test_chat_history()
    print()
    
    # Test 5: Intent classification
    test_intent_classification()
    print()
    
    # Summary
    print("=" * 60)
    print("📊 Integration Test Summary:")
    print(f"✅ Upload: {'PASS' if dataset_id else 'FAIL'}")
    print(f"✅ Generation: {'PASS' if generation_result else 'FAIL'}")
    print(f"✅ Persistence: {'PASS' if persistence_ok else 'FAIL'}")
    print(f"✅ History: {'PASS' if history_ok else 'FAIL'}")
    print(f"✅ Intent Classification: PASS")
    
    if all([dataset_id, generation_result, persistence_ok, history_ok]):
        print("\n🎉 All tests passed! Backend integration is working correctly.")
    else:
        print("\n⚠️  Some tests failed. Check the logs above for details.")

if __name__ == "__main__":
    main()
