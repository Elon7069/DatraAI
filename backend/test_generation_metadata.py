"""Test if generation returns metadata properly"""
import requests
import json

print("Testing data generation with metadata...")

try:
    response = requests.post(
        'http://localhost:8000/chat',
        json={
            'message': 'Generate 10 rows of healthcare data',
            'session_id': 'test_metadata'
        },
        timeout=60
    )
    
    print(f"Status: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        
        print("\n[Response Keys]", list(data.keys()))
        print(f"\n[Response Preview]")
        print(data.get('response', '')[:300])
        
        print(f"\n[Metadata Keys]", list(data.get('metadata', {}).keys()))
        
        metadata = data.get('metadata', {})
        has_file = 'file_path' in metadata
        has_dataset_id = 'dataset_id' in metadata
        
        print(f"\n[Metadata Check]")
        print(f"  has file_path: {has_file}")
        print(f"  has dataset_id: {has_dataset_id}")
        
        if has_file:
            print(f"  file_path value: {metadata.get('file_path')}")
        if has_dataset_id:
            print(f"  dataset_id value: {metadata.get('dataset_id')}")
        
        if has_file or has_dataset_id:
            print("\n[PASS] Metadata is being returned!")
        else:
            print("\n[FAIL] No file_path or dataset_id in metadata")
            print(f"Full metadata: {json.dumps(metadata, indent=2)}")
    else:
        print(f"[FAIL] Status code: {response.status_code}")
        print(response.text[:500])
        
except Exception as e:
    print(f"[ERROR] {e}")

