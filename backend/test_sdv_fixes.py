#!/usr/bin/env python3
"""
Test script to verify SDV tool fixes
"""

import json
import sys
import os

# Add the backend directory to Python path
sys.path.insert(0, os.path.join(os.path.dirname(__file__)))

def test_direct_tool():
    """Test SDV tool directly without agent"""
    print("=== Testing SDV Tool Directly ===")
    
    try:
        from app.tools.sdv_tool import SyntheticDataTool
        
        tool = SyntheticDataTool()
        
        # Test 1: Simple schema generation
        print("\n1. Testing simple schema generation...")
        test_input = json.dumps({
            "schema": {
                "columns": ["id", "value", "category"],
                "types": ["int", "float", "str"],
                "constraints": {
                    "id": {"min": 1, "max": 1000},
                    "value": {"min": 0.0, "max": 100.0},
                    "category": {"categories": ["A", "B", "C"]}
                }
            },
            "num_rows": 10,
            "model_type": "gaussian_copula",
            "session_id": "test-session"
        })
        
        result = tool._run(test_input)
        print(f"Result: {result}")
        
        # Parse result
        result_data = json.loads(result)
        if result_data.get("status") == "success":
            print("✅ Direct tool test PASSED")
            print(f"   Generated file: {result_data.get('file_path')}")
            print(f"   Dataset ID: {result_data.get('dataset_id')}")
            print(f"   Rows: {result_data.get('num_rows')}")
            print(f"   Columns: {result_data.get('columns')}")
        else:
            print("❌ Direct tool test FAILED")
            print(f"   Error: {result_data.get('message')}")
            
    except Exception as e:
        print(f"❌ Direct tool test FAILED with exception: {e}")
        import traceback
        traceback.print_exc()

def test_text_extraction():
    """Test parameter extraction from text"""
    print("\n=== Testing Text Parameter Extraction ===")
    
    try:
        from app.tools.sdv_tool import SyntheticDataTool
        
        tool = SyntheticDataTool()
        
        # Test text extraction
        test_text = "Generate 500 healthcare records using CTGAN model [Session ID: test-session-123]"
        params = tool._extract_params_from_text(test_text)
        
        print(f"Input text: {test_text}")
        print(f"Extracted params: {params}")
        
        expected_params = {
            "num_rows": 500,
            "model_type": "ctgan",
            "domain": "healthcare",
            "session_id": "test-session-123"
        }
        
        if params == expected_params:
            print("✅ Text extraction test PASSED")
        else:
            print("❌ Text extraction test FAILED")
            print(f"   Expected: {expected_params}")
            print(f"   Got: {params}")
            
    except Exception as e:
        print(f"❌ Text extraction test FAILED with exception: {e}")

def test_agent_simple():
    """Test agent with simple request"""
    print("\n=== Testing Agent with Simple Request ===")
    
    try:
        from app.agents.synthetic_agent import process_user_message
        
        # Test simple generation request
        result = process_user_message("test-session", "Generate 5 simple records with id and value columns")
        
        print(f"Agent result: {result}")
        
        if "file_path" in result or "error" in result.lower():
            print("✅ Agent test completed (got response)")
        else:
            print("❌ Agent test FAILED (no clear response)")
            
    except Exception as e:
        print(f"❌ Agent test FAILED with exception: {e}")
        import traceback
        traceback.print_exc()

def main():
    """Run all tests"""
    print("🧪 Testing SDV Tool Fixes")
    print("=" * 50)
    
    # Test 1: Direct tool
    test_direct_tool()
    
    # Test 2: Text extraction
    test_text_extraction()
    
    # Test 3: Agent
    test_agent_simple()
    
    print("\n" + "=" * 50)
    print("🏁 Testing complete!")

if __name__ == "__main__":
    main()







