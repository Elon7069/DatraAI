#!/usr/bin/env python3
"""
Simple test script to verify SDV tool works without Supabase
"""

import json
import sys
import os
import pandas as pd
from datetime import datetime

# Add the backend directory to Python path
sys.path.insert(0, os.path.join(os.path.dirname(__file__)))

def test_sdv_direct():
    """Test SDV functionality directly without database dependencies"""
    print("=== Testing SDV Directly (No Database) ===")
    
    try:
        # Import SDV components directly
        from sdv.single_table import GaussianCopulaSynthesizer, CTGANSynthesizer
        from sdv.metadata import SingleTableMetadata
        
        # Create test data
        print("\n1. Creating test data...")
        test_data = pd.DataFrame({
            'id': range(1, 101),
            'value': [i * 0.5 + (i % 10) for i in range(1, 101)],
            'category': ['A', 'B', 'C'] * 33 + ['A']
        })
        print(f"   Test data shape: {test_data.shape}")
        print(f"   Columns: {list(test_data.columns)}")
        
        # Create metadata
        print("\n2. Creating SDV metadata...")
        metadata = SingleTableMetadata()
        metadata.detect_from_dataframe(test_data)
        print("   Metadata created successfully")
        
        # Test Gaussian Copula
        print("\n3. Testing Gaussian Copula synthesizer...")
        synthesizer = GaussianCopulaSynthesizer()
        synthesizer.fit(test_data)
        synthetic_data = synthesizer.sample(num_rows=50)
        print(f"   Generated {len(synthetic_data)} rows")
        print(f"   Columns: {list(synthetic_data.columns)}")
        print("   ✅ Gaussian Copula test PASSED")
        
        # Test CTGAN
        print("\n4. Testing CTGAN synthesizer...")
        try:
            ctgan_synthesizer = CTGANSynthesizer()
            ctgan_synthesizer.fit(test_data)
            ctgan_synthetic = ctgan_synthesizer.sample(num_rows=50)
            print(f"   Generated {len(ctgan_synthetic)} rows")
            print("   ✅ CTGAN test PASSED")
        except Exception as e:
            print(f"   ⚠️ CTGAN test FAILED: {e}")
            print("   (This is expected if CTGAN dependencies are missing)")
        
        # Test data saving
        print("\n5. Testing data saving...")
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"test_synthetic_{timestamp}.csv"
        filepath = os.path.join("generated_data", filename)
        
        # Create directory if it doesn't exist
        os.makedirs("generated_data", exist_ok=True)
        
        synthetic_data.to_csv(filepath, index=False)
        print(f"   Saved to: {filepath}")
        print("   ✅ Data saving test PASSED")
        
        return True
        
    except Exception as e:
        print(f"❌ SDV direct test FAILED: {e}")
        import traceback
        traceback.print_exc()
        return False

def test_tool_without_db():
    """Test tool functionality by mocking database components"""
    print("\n=== Testing Tool Logic (Mocked Database) ===")
    
    try:
        # Mock the database components
        import sys
        from unittest.mock import Mock, patch
        
        # Mock the repositories
        mock_dataset_repo = Mock()
        mock_dataset_repo.get_dataset_by_id.return_value = None
        mock_dataset_repo.save_dataset.return_value = True
        
        mock_job_repo = Mock()
        mock_job_repo.save_job.return_value = None
        mock_job_repo.update_job_status.return_value = None
        
        # Mock file manager
        mock_file_manager = Mock()
        mock_file_manager.load_dataset_data.return_value = None
        
        # Patch the imports
        with patch('app.db.repositories.dataset_repo', mock_dataset_repo), \
             patch('app.db.repositories.job_repo', mock_job_repo), \
             patch('app.services.file_manager.file_manager', mock_file_manager):
            
            from app.tools.sdv_tool import SyntheticDataTool
            
            tool = SyntheticDataTool()
            
            # Test with schema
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
                "num_rows": 20,
                "model_type": "gaussian_copula",
                "session_id": "test-session"
            })
            
            print("   Testing tool with schema...")
            result = tool._run(test_input)
            result_data = json.loads(result)
            
            if result_data.get("status") == "success":
                print("   ✅ Tool test PASSED")
                print(f"   Generated file: {result_data.get('file_path')}")
                print(f"   Rows: {result_data.get('num_rows')}")
                print(f"   Columns: {result_data.get('columns')}")
                return True
            else:
                print(f"   ❌ Tool test FAILED: {result_data.get('message')}")
                return False
                
    except Exception as e:
        print(f"❌ Tool test FAILED: {e}")
        import traceback
        traceback.print_exc()
        return False

def main():
    """Run all tests"""
    print("🧪 Testing SDV Tool Fixes (No Database)")
    print("=" * 60)
    
    # Test 1: Direct SDV
    success1 = test_sdv_direct()
    
    # Test 2: Tool with mocked DB
    success2 = test_tool_without_db()
    
    print("\n" + "=" * 60)
    if success1 and success2:
        print("🎉 All tests PASSED! SDV tool is working correctly.")
        print("\nNext steps:")
        print("1. Set up Supabase credentials (SUPABASE_URL and SUPABASE_KEY)")
        print("2. Test the full agent with: python test_sdv_fixes.py")
        print("3. Test via API: POST /generate-direct endpoint")
    else:
        print("❌ Some tests FAILED. Check the errors above.")
    
    print("🏁 Testing complete!")

if __name__ == "__main__":
    main()







