"""
Quick test to verify SDV integration is working
"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

def test_sdv_imports():
    """Test SDV can be imported"""
    print("[TEST] Testing SDV imports...")
    try:
        from sdv.single_table import GaussianCopulaSynthesizer, CTGANSynthesizer
        from sdv.metadata import SingleTableMetadata
        print("[PASS] SDV imports successful")
        return True
    except Exception as e:
        print(f"[FAIL] SDV import failed: {e}")
        return False

def test_sdv_generation():
    """Test basic SDV data generation"""
    print("\n[TEST] Testing SDV generation...")
    try:
        import pandas as pd
        from sdv.single_table import GaussianCopulaSynthesizer
        from sdv.metadata import SingleTableMetadata
        
        # Create sample data
        data = pd.DataFrame({
            'id': [1, 2, 3, 4, 5],
            'age': [25, 30, 35, 40, 45],
            'income': [50000, 60000, 70000, 80000, 90000],
            'category': ['A', 'B', 'A', 'C', 'B']
        })
        
        print(f"  Sample data shape: {data.shape}")
        
        # Create metadata
        metadata = SingleTableMetadata()
        metadata.detect_from_dataframe(data)
        print("  [PASS] Metadata detected")
        
        # Train synthesizer
        synthesizer = GaussianCopulaSynthesizer(metadata)
        synthesizer.fit(data)
        print("  [PASS] Synthesizer trained")
        
        # Generate synthetic data
        synthetic_data = synthesizer.sample(num_rows=10)
        print(f"  [PASS] Generated {len(synthetic_data)} synthetic rows")
        print(f"  Columns: {list(synthetic_data.columns)}")
        
        return True
    except Exception as e:
        print(f"[FAIL] SDV generation failed: {e}")
        import traceback
        traceback.print_exc()
        return False

def test_sdv_tool():
    """Test SDV tool integration"""
    print("\n[TEST] Testing SDV Tool integration...")
    try:
        from app.tools.sdv_tool import SyntheticDataTool
        import json
        
        tool = SyntheticDataTool()
        print(f"  [PASS] SDV Tool initialized: {tool.name}")
        
        # Test with simple schema
        params = {
            "schema": {
                "columns": ["id", "name", "age"],
                "types": ["int", "str", "int"],
                "constraints": {
                    "age": {"min": 18, "max": 65}
                }
            },
            "num_rows": 5,
            "model_type": "gaussian_copula",
            "session_id": "test"
        }
        
        result_str = tool.run(json.dumps(params))
        result = json.loads(result_str)
        
        if result.get("status") == "success":
            print(f"  [PASS] SDV Tool generated {result.get('num_rows')} rows")
            print(f"  Model used: {result.get('model_used')}")
            print(f"  File: {result.get('file_path')}")
            return True
        else:
            print(f"  [FAIL] SDV Tool error: {result.get('message')}")
            return False
            
    except Exception as e:
        print(f"[FAIL] SDV Tool test failed: {e}")
        import traceback
        traceback.print_exc()
        return False

def test_chat_routes():
    """Test chat routes load"""
    print("\n[TEST] Testing Chat Routes...")
    try:
        from app.routes.chat_routes import router
        print(f"  [PASS] Chat routes loaded")
        return True
    except Exception as e:
        print(f"[FAIL] Chat routes failed: {e}")
        return False

if __name__ == "__main__":
    print("="*60)
    print("SDV Integration Test Suite")
    print("="*60)
    
    results = []
    results.append(("SDV Imports", test_sdv_imports()))
    results.append(("SDV Generation", test_sdv_generation()))
    results.append(("SDV Tool", test_sdv_tool()))
    results.append(("Chat Routes", test_chat_routes()))
    
    print("\n" + "="*60)
    print("Test Results:")
    print("="*60)
    
    for name, passed in results:
        status = "[PASS]" if passed else "[FAIL]"
        print(f"  {status}  {name}")
    
    all_passed = all(r[1] for r in results)
    
    print("\n" + "="*60)
    if all_passed:
        print("SUCCESS: All tests passed! SDV is properly integrated.")
    else:
        print("WARNING: Some tests failed. Check output above.")
    print("="*60)
    
    sys.exit(0 if all_passed else 1)

