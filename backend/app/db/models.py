"""
Database models for Supabase tables
"""
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, Dict, Any
from datetime import datetime
from uuid import UUID, uuid4
import json

class ChatMessage(BaseModel):
    """Chat message model"""
    model_config = ConfigDict(json_encoders={UUID: str, datetime: lambda v: v.isoformat()})
    
    id: UUID = Field(default_factory=uuid4)
    session_id: str = Field(description="Session identifier")
    role: str = Field(description="Message role: user, assistant, or system")
    content: str = Field(description="Message content")
    metadata: Optional[Dict[str, Any]] = Field(default=None, description="Additional metadata")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    def dict_for_db(self) -> Dict[str, Any]:
        """Convert to dict with UUIDs as strings for database"""
        data = self.model_dump()
        data['id'] = str(data['id'])
        if isinstance(data.get('created_at'), datetime):
            data['created_at'] = data['created_at'].isoformat()
        return data

class DatasetUpload(BaseModel):
    """Dataset upload model"""
    model_config = ConfigDict(json_encoders={UUID: str, datetime: lambda v: v.isoformat()})
    
    id: UUID = Field(default_factory=uuid4)
    session_id: str = Field(description="Session identifier")
    filename: str = Field(description="Original filename")
    file_path: str = Field(description="Path to stored file")
    schema_json: Optional[Dict[str, Any]] = Field(default=None, description="Detected schema", alias="schemaJson")
    row_count: int = Field(description="Number of rows in dataset")
    column_count: int = Field(description="Number of columns")
    file_size_bytes: Optional[int] = Field(default=None, description="File size in bytes")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    def dict_for_db(self) -> Dict[str, Any]:
        """Convert to dict with UUIDs as strings for database"""
        data = self.model_dump()
        data['id'] = str(data['id'])
        if isinstance(data.get('created_at'), datetime):
            data['created_at'] = data['created_at'].isoformat()
        return data

class GenerationJob(BaseModel):
    """Synthetic data generation job model"""
    model_config = ConfigDict(json_encoders={UUID: str, datetime: lambda v: v.isoformat()})
    
    id: UUID = Field(default_factory=uuid4)
    session_id: str = Field(description="Session identifier")
    reference_dataset_id: Optional[UUID] = Field(default=None, description="Reference dataset ID")
    model_used: str = Field(description="SDV model used (ctgan, gaussian_copula, copulagan)")
    num_rows: int = Field(description="Number of rows to generate")
    status: str = Field(default="queued", description="Job status: queued, running, completed, failed")
    output_path: Optional[str] = Field(default=None, description="Path to generated file")
    output_dataset_id: Optional[UUID] = Field(default=None, description="Generated dataset ID")
    error_message: Optional[str] = Field(default=None, description="Error message if failed")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    completed_at: Optional[datetime] = Field(default=None, description="Completion timestamp")
    
    def dict_for_db(self) -> Dict[str, Any]:
        """Convert to dict with UUIDs as strings for database"""
        data = self.model_dump()
        data['id'] = str(data['id'])
        if data.get('reference_dataset_id'):
            data['reference_dataset_id'] = str(data['reference_dataset_id'])
        if data.get('output_dataset_id'):
            data['output_dataset_id'] = str(data['output_dataset_id'])
        if isinstance(data.get('created_at'), datetime):
            data['created_at'] = data['created_at'].isoformat()
        if data.get('completed_at') and isinstance(data['completed_at'], datetime):
            data['completed_at'] = data['completed_at'].isoformat()
        return data

class SessionContext(BaseModel):
    """Session context model"""
    model_config = ConfigDict(json_encoders={UUID: str, datetime: lambda v: v.isoformat()})
    
    session_id: str = Field(description="Session identifier")
    context_data: Dict[str, Any] = Field(description="Session context data")
    last_accessed: datetime = Field(default_factory=datetime.utcnow)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    def dict_for_db(self) -> Dict[str, Any]:
        """Convert to dict with proper serialization for database"""
        data = self.model_dump()
        if isinstance(data.get('last_accessed'), datetime):
            data['last_accessed'] = data['last_accessed'].isoformat()
        if isinstance(data.get('created_at'), datetime):
            data['created_at'] = data['created_at'].isoformat()
        return data

# Response models for API
class ChatResponse(BaseModel):
    """Chat response model"""
    response: str
    metadata: Dict[str, Any]
    session_id: str

class DatasetResponse(BaseModel):
    """Dataset response model"""
    id: str
    filename: str
    row_count: int
    column_count: int
    created_at: str
    dataset_schema: Optional[Dict[str, Any]] = Field(default=None, description="Dataset schema")

class JobResponse(BaseModel):
    """Job response model"""
    id: str
    status: str
    model_used: str
    num_rows: int
    created_at: str
    completed_at: Optional[str] = None
    output_path: Optional[str] = None
    error_message: Optional[str] = None
