# Enhanced LangChain + SDV Backend

## Overview

This backend has been refactored to provide a GPT-like conversational synthetic data assistant that uses LangChain agents to understand user intent, reason about data requirements, generate synthetic data via SDV, and persist all conversations and generated datasets to Supabase.

## Key Features

### 🧠 Conversational Intelligence
- **Intent Classification**: Automatically detects user intent (generate, analyze, visualize, compare, upload, question)
- **Context Awareness**: Maintains conversation context and references previous uploads
- **Clarifying Questions**: Asks for missing information when needed
- **Multi-turn Conversations**: Handles iterative requests like "generate more like this"

### 🔧 Enhanced Tools
- **Schema Analyzer**: Analyzes datasets and recommends optimal SDV models
- **Quality Comparison**: Compares real vs synthetic data using statistical metrics
- **File Upload Management**: Tracks uploaded datasets with metadata
- **Job Tracking**: Monitors generation jobs with status updates

### 💾 Persistent Storage
- **Supabase Integration**: All chat history, datasets, and jobs stored in Supabase
- **Session Persistence**: Sessions survive server restarts
- **Dataset Tracking**: Uploaded files linked to sessions with full metadata

### 🚀 Smart Data Generation
- **Reference Datasets**: Generate data similar to uploaded files using dataset IDs
- **Automatic Model Selection**: Chooses optimal SDV model based on data characteristics
- **Async Processing**: Background jobs for large datasets
- **Quality Metrics**: Built-in quality assessment and comparison

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Frontend      │    │   FastAPI        │    │   Supabase      │
│   (Next.js)     │◄──►│   Backend        │◄──►│   Database      │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌──────────────────┐
                       │   LangChain      │
                       │   Agent          │
                       └──────────────────┘
                              │
                              ▼
                       ┌──────────────────┐
                       │   SDV Tools      │
                       │   + Analysis     │
                       └──────────────────┘
```

## API Endpoints

### Chat Endpoints
- `POST /chat/` - Main chat endpoint with intent classification
- `GET /chat/history/{session_id}` - Get chat history
- `GET /chat/sessions/{session_id}` - Get session summary
- `POST /chat/sessions/{session_id}/reset` - Clear session

### Dataset Endpoints
- `POST /upload` - Upload dataset file
- `GET /chat/datasets/{session_id}` - List session datasets
- `GET /chat/datasets/{session_id}/last` - Get last dataset
- `GET /chat/datasets/{dataset_id}/details` - Get dataset details

### Job Endpoints
- `GET /chat/jobs/{job_id}` - Get generation job status
- `GET /chat/tasks/{task_id}` - Get background task status

## Usage Examples

### 1. Upload and Generate
```bash
# Upload a dataset
curl -X POST "http://localhost:8000/upload" \
  -F "file=@healthcare_data.csv" \
  -F "session_id=test-session-123"

# Generate similar data
curl -X POST "http://localhost:8000/chat/" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Generate 5k healthcare records similar to my last upload",
    "session_id": "test-session-123"
  }'
```

### 2. Analyze and Compare
```bash
# Analyze dataset
curl -X POST "http://localhost:8000/chat/" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "What is the best model for this data?",
    "session_id": "test-session-123"
  }'

# Compare quality
curl -X POST "http://localhost:8000/chat/" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "How good is this synthetic data compared to the real data?",
    "session_id": "test-session-123"
  }'
```

### 3. Visualize Results
```bash
curl -X POST "http://localhost:8000/chat/" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Show me charts comparing the real and synthetic data",
    "session_id": "test-session-123"
  }'
```

## Setup Instructions

### 1. Environment Configuration
Create a `.env` file with:
```env
OPENAI_API_KEY=your_openai_api_key
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_anon_key
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Database Setup
The database tables are automatically created via Supabase migrations when the application starts.

### 4. Run the Server
```bash
python main.py
```

### 5. Test Integration
```bash
python test_integration.py
```

## Database Schema

### Tables Created
- `chat_history` - Stores all chat messages
- `dataset_uploads` - Tracks uploaded datasets
- `generation_jobs` - Monitors generation jobs
- `session_contexts` - Persists session state

## Key Components

### Intent Classification
- Detects user intent using LLM
- Extracts parameters (num_rows, domain, model_preference)
- Identifies dataset references ("last upload", specific names)

### Schema Analysis
- Analyzes uploaded datasets
- Recommends optimal SDV models
- Provides data quality insights

### Quality Comparison
- Statistical comparison of real vs synthetic data
- KS tests, correlation preservation
- Quality scores and recommendations

### Session Management
- Persistent session state
- Context restoration on restart
- Dataset tracking per session

## Testing

Run the integration test to verify all components work together:

```bash
python test_integration.py
```

This tests:
- File upload functionality
- Intent classification
- Data generation with references
- Session persistence
- Chat history retrieval

## Error Handling

The system includes comprehensive error handling:
- Graceful fallbacks for LLM failures
- Database connection error handling
- File upload validation
- Job status monitoring

## Performance Considerations

- **Async Jobs**: Large datasets processed in background
- **Model Selection**: Automatic optimization for speed vs quality
- **Memory Management**: Configurable memory limits
- **Caching**: Session data cached in memory with DB sync

## Future Enhancements

- Multi-table dataset support
- Advanced visualization options
- Custom constraint definitions
- Real-time collaboration features
- Advanced quality metrics
