"""Quick test for chat endpoint"""
import requests
import json

print("Testing chat endpoint...")

try:
    response = requests.post(
        'http://localhost:8000/chat',
        json={
            'message': 'Hello',
            'session_id': 'test123'
        },
        timeout=10
    )
    
    print(f"Status Code: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        print("[PASS] Chat endpoint working!")
        print(f"Response preview: {data.get('response', '')[:100]}...")
    elif response.status_code == 404:
        print("[FAIL] 404 - Chat endpoint not found (routes not loaded)")
    else:
        print(f"[WARN] Unexpected status: {response.status_code}")
        print(f"Response: {response.text[:200]}")
        
except requests.exceptions.ConnectionError:
    print("[FAIL] Cannot connect to server - is it running?")
except Exception as e:
    print(f"[ERROR] {e}")

