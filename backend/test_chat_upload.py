#!/usr/bin/env python3
"""Test the complete chat upload flow"""

import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))

import asyncio
from fastapi import UploadFile
from io import BytesIO
from main import upload_dataset

async def test_upload():
    print('🧪 Testing Chat Upload Flow...\n')
    
    # Create test CSV content
    csv_content = """id,name,age,email
1,Alice Johnson,28,alice@example.com
2,Bob Smith,35,bob@example.com
3,Charlie Brown,42,charlie@example.com
""".encode('utf-8')
    
    # Simulate uploaded file
    file = UploadFile(
        filename="test_dataset.csv",
        file=BytesIO(csv_content)
    )
    
    session_id = f"test-chat-{int(__import__('time').time())}"
    
    try:
        result = await upload_dataset(file=file, session_id=session_id)
        
        print('✅ Upload Response:')
        print(f'   Status: {result.get("status")}')
        print(f'   Dataset ID: {result.get("dataset_id")}')
        print(f'   Filename: {result.get("filename")}')
        print(f'   Rows: {result.get("row_count")}')
        print(f'   Columns: {result.get("column_count")}')
        
        # Now verify it's in Supabase
        from app.db.supabase_client import get_supabase_client
        client = get_supabase_client()
        
        query_result = client.table('dataset_uploads').select('*').eq('session_id', session_id).execute()
        
        if query_result.data and len(query_result.data) > 0:
            print('\n✅ Dataset Found in Supabase!')
            dataset = query_result.data[0]
            print(f'   Session ID: {dataset["session_id"]}')
            print(f'   Filename: {dataset["filename"]}')
            print(f'   File Path: {dataset["file_path"]}')
            print(f'   Row Count: {dataset["row_count"]}')
            print(f'   Schema: {dataset["schema_json"]}')
            
            # Cleanup
            client.table('dataset_uploads').delete().eq('session_id', session_id).execute()
            print('\n✅ Cleanup completed')
            
            print('\n' + '='*60)
            print('🎉 SUCCESS! Chat upload saves to Supabase correctly!')
            print('='*60)
            return True
        else:
            print('\n❌ Dataset NOT found in Supabase!')
            print('   The upload succeeded but data was not saved to database.')
            return False
            
    except Exception as e:
        print(f'\n❌ Upload failed: {e}')
        import traceback
        traceback.print_exc()
        return False

if __name__ == '__main__':
    success = asyncio.run(test_upload())
    sys.exit(0 if success else 1)

