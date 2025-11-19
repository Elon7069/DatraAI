"""
File upload management system for datasets
"""
import os
import pandas as pd
import logging
import requests
from typing import Optional, Dict, Any, List
from datetime import datetime
from uuid import UUID
import chardet
from app.core.config import UPLOAD_DIR
from app.core.error_handler import handle_operation_with_degradation, log_operation
from app.db.models import DatasetUpload
from app.db.repositories import dataset_repo

logger = logging.getLogger(__name__)

class FileManager:
    """Manages file uploads and dataset metadata"""
    
    def __init__(self):
        self.upload_dir = UPLOAD_DIR
        os.makedirs(self.upload_dir, exist_ok=True)
    
    def download_from_supabase(self, file_url: str, session_id: str) -> Optional[bytes]:
        """
        Download file from Supabase Storage public URL
        
        Args:
            file_url: Public URL from Supabase Storage
            session_id: Session identifier for logging
            
        Returns:
            File content as bytes, or None if download failed
        """
        try:
            log_operation("download_from_supabase", session_id, "STARTED", f"URL: {file_url[:50]}...")
            
            # Download file from public URL
            response = requests.get(file_url, timeout=30)
            response.raise_for_status()
            
            file_content = response.content
            log_operation("download_from_supabase", session_id, "SUCCESS", f"Downloaded {len(file_content)} bytes")
            return file_content
            
        except Exception as e:
            log_operation("download_from_supabase", session_id, "FAILED", str(e))
            logger.error(f"Failed to download from Supabase Storage: {e}")
            return None
    
    def upload_dataset(
        self, 
        file_content: Optional[bytes] = None, 
        filename: Optional[str] = None, 
        session_id: Optional[str] = None,
        file_url: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Upload and process a dataset file
        
        Args:
            file_content: File content as bytes (optional if file_url provided)
            filename: Original filename (required)
            session_id: Session identifier (required)
            file_url: Supabase Storage URL (optional, will download if provided)
            
        Returns:
            Dictionary with dataset metadata and ID, including status and source
        """
        if not filename:
            raise ValueError("filename is required")
        if not session_id:
            raise ValueError("session_id is required")
        if not file_content and not file_url:
            raise ValueError("Either file_content or file_url must be provided")
        
        # If file_url provided, download from Supabase Storage first
        if file_url and not file_content:
            result = handle_operation_with_degradation(
                operation_name="download_file_from_supabase",
                session_id=session_id,
                primary_operation=lambda: self.download_from_supabase(file_url, session_id),
                fallback_operation=None,
                retry_transient=True,
                max_retries=2
            )
            
            if result["status"] == "success":
                file_content = result["data"]
            elif result["status"] == "error":
                # If download fails, raise error (no fallback for file download)
                raise RuntimeError(f"Failed to download file from Supabase: {result.get('error', 'Unknown error')}")
            else:
                raise RuntimeError(f"Unexpected result status: {result['status']}")
        
        try:
            # Create session-specific directory
            session_dir = os.path.join(self.upload_dir, session_id)
            os.makedirs(session_dir, exist_ok=True)
            
            # Generate unique filename with timestamp
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            safe_filename = self._sanitize_filename(filename)
            unique_filename = f"{timestamp}_{safe_filename}"
            file_path = os.path.join(session_dir, unique_filename)
            
            # Save file
            with open(file_path, 'wb') as f:
                f.write(file_content)
            
            # Detect encoding and load data
            encoding = chardet.detect(file_content)['encoding'] or 'utf-8'
            df = self._load_dataframe(file_content, encoding, filename)
            
            if df is None or df.empty:
                os.remove(file_path)  # Clean up
                raise ValueError("Could not parse file or file is empty")
            
            # Detect schema
            schema_json = self._detect_schema(df)
            
            # Create dataset record
            dataset = DatasetUpload(
                session_id=session_id,
                filename=filename,
                file_path=file_path,
                schema_json=schema_json,
                row_count=len(df),
                column_count=len(df.columns),
                file_size_bytes=len(file_content)
            )
            
            # Save to database
            success = dataset_repo.save_dataset(dataset)
            if not success:
                os.remove(file_path)  # Clean up
                raise RuntimeError("Failed to save dataset metadata")
            
            logger.info(f"Uploaded dataset {filename} for session {session_id}")
            
            return {
                "dataset_id": str(dataset.id),
                "filename": filename,
                "row_count": dataset.row_count,
                "column_count": dataset.column_count,
                "schema": schema_json,
                "file_path": file_path,
                "source": "supabase_storage" if file_url else "direct_upload"
            }
            
        except Exception as e:
            logger.error(f"Failed to upload dataset: {e}")
            raise
    
    def get_dataset_by_id(self, dataset_id: UUID) -> Optional[Dict[str, Any]]:
        """Get dataset by ID"""
        return dataset_repo.get_dataset_by_id(dataset_id)
    
    def get_session_datasets(self, session_id: str) -> List[Dict[str, Any]]:
        """Get all datasets for a session"""
        return dataset_repo.get_session_datasets(session_id)
    
    def get_last_dataset(self, session_id: str) -> Optional[Dict[str, Any]]:
        """Get the most recent dataset for a session"""
        return dataset_repo.get_last_dataset(session_id)
    
    def search_datasets(self, session_id: str, query: str) -> List[Dict[str, Any]]:
        """Search datasets by filename"""
        return dataset_repo.search_datasets(session_id, query)
    
    def load_dataset_data(self, dataset_id: UUID) -> Optional[pd.DataFrame]:
        """Load dataset data as DataFrame"""
        try:
            dataset = dataset_repo.get_dataset_by_id(dataset_id)
            if not dataset:
                return None
            
            file_path = dataset['file_path']
            
            # Check if file_path is a URL (Supabase Storage) or local path
            if file_path.startswith('http://') or file_path.startswith('https://'):
                # Download from Supabase Storage
                file_content = self.download_from_supabase(file_path, dataset.get('session_id', 'unknown'))
                if not file_content:
                    logger.error(f"Failed to download dataset from URL: {file_path}")
                    return None
            else:
                # Load from local file system
                # Handle legacy paths: /outputs/filename -> SDV_OUTPUT_DIR/filename
                actual_path = file_path
                if file_path.startswith('/outputs/'):
                    from app.core.config import SDV_OUTPUT_DIR
                    filename = file_path.replace('/outputs/', '')
                    actual_path = os.path.join(SDV_OUTPUT_DIR, filename)
                    logger.info(f"Converting legacy path {file_path} to {actual_path}")
                
                if not os.path.exists(actual_path):
                    logger.error(f"Dataset file not found: {actual_path} (original: {file_path})")
                    return None
                
                with open(actual_path, 'rb') as f:
                    file_content = f.read()
            
            # Detect encoding and load DataFrame
            encoding = chardet.detect(file_content)['encoding'] or 'utf-8'
            return self._load_dataframe(file_content, encoding, dataset['filename'])
            
        except Exception as e:
            logger.error(f"Failed to load dataset data: {e}")
            return None
    
    def _sanitize_filename(self, filename: str) -> str:
        """Sanitize filename for safe storage"""
        import re
        # Remove or replace problematic characters
        safe_name = re.sub(r'[<>:"/\\|?*]', '_', filename)
        # Limit length
        if len(safe_name) > 100:
            name, ext = os.path.splitext(safe_name)
            safe_name = name[:95] + ext
        return safe_name
    
    def _load_dataframe(self, content: bytes, encoding: str, filename: str) -> Optional[pd.DataFrame]:
        """Load DataFrame from file content"""
        try:
            text_content = content.decode(encoding, errors='ignore')
            
            # Try different formats based on extension
            filename_lower = filename.lower()
            
            if filename_lower.endswith('.csv'):
                # Try different separators
                for sep in [',', '\t', ';', '|']:
                    try:
                        df = pd.read_csv(pd.io.common.StringIO(text_content), sep=sep)
                        if not df.empty and len(df.columns) > 1:
                            return df
                    except:
                        continue
            
            elif filename_lower.endswith(('.xlsx', '.xls')):
                import io
                df = pd.read_excel(io.BytesIO(content))
                return df
            
            elif filename_lower.endswith('.json'):
                df = pd.read_json(pd.io.common.StringIO(text_content))
                return df
            
            # Fallback: try CSV with comma separator
            try:
                df = pd.read_csv(pd.io.common.StringIO(text_content), sep=',')
                return df
            except:
                pass
            
            return None
            
        except Exception as e:
            logger.error(f"Failed to load DataFrame: {e}")
            return None
    
    def _detect_schema(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Detect schema from DataFrame"""
        schema = {
            "columns": df.columns.tolist(),
            "types": [],
            "constraints": {},
            "statistics": {}
        }
        
        for col in df.columns:
            col_type = str(df[col].dtype)
            
            # Map pandas types to our schema types
            if 'int' in col_type:
                schema["types"].append("int")
                schema["constraints"][col] = {
                    "min": float(df[col].min()),
                    "max": float(df[col].max())
                }
            elif 'float' in col_type:
                schema["types"].append("float")
                schema["constraints"][col] = {
                    "min": float(df[col].min()),
                    "max": float(df[col].max())
                }
            elif 'datetime' in col_type or 'date' in col_type:
                schema["types"].append("datetime")
            elif 'bool' in col_type:
                schema["types"].append("bool")
            else:
                schema["types"].append("str")
                # For categorical columns, detect categories
                unique_count = df[col].nunique()
                if unique_count <= 20:  # Likely categorical
                    categories = df[col].value_counts().head(10).index.tolist()
                    schema["constraints"][col] = {
                        "categories": categories,
                        "unique_count": unique_count
                    }
            
            # Basic statistics
            schema["statistics"][col] = {
                "null_count": int(df[col].isnull().sum()),
                "unique_count": int(df[col].nunique())
            }
        
        return schema

# Global file manager instance
file_manager = FileManager()
