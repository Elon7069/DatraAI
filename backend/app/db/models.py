"""
Database models for Supabase tables
"""
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from datetime import datetime
from uuid import UUID, uuid4

class ChatMessage(BaseModel):
    """Chat message model"""
    id: UUID = Field(default_factory=uuid4)
    session_id: str = Field(description="Session identifier")
    role: str = Field(description="Message role: user, assistant, or system")
    content: str = Field(description="Message content")
    metadata: Optional[Dict[str, Any]] = Field(default=None, description="Additional metadata")
    created_at: datetime = Field(default_factory=datetime.utcnow)

class DatasetUpload(BaseModel):
    """Dataset upload model"""
    id: UUID = Field(default_factory=uuid4)
    session_id: str = Field(description="Session identifier")
    filename: str = Field(description="Original filename")
    file_path: str = Field(description="Path to stored file")
    schema_json: Optional[Dict[str, Any]] = Field(default=None, description="Detected schema", alias="schemaJson")
    row_count: int = Field(description="Number of rows in dataset")
    column_count: int = Field(description="Number of columns")
    file_size_bytes: Optional[int] = Field(default=None, description="File size in bytes")
    created_at: datetime = Field(default_factory=datetime.utcnow)

class GenerationJob(BaseModel):
    """Synthetic data generation job model"""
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

class SessionContext(BaseModel):
    """Session context model"""
    session_id: str = Field(description="Session identifier")
    context_data: Dict[str, Any] = Field(description="Session context data")
    last_accessed: datetime = Field(default_factory=datetime.utcnow)
    created_at: datetime = Field(default_factory=datetime.utcnow)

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
