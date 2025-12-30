# SynthGen Backend - AI-Powered Synthetic Data API

Backend service for generating synthetic data using OpenAI + SDV (Synthetic Data Vault).

## Features

- 🤖 **Conversational AI Agent**: Natural language interface powered by OpenAI
- 🧠 **Schema Reasoning**: GPT-4 automatically designs dataset schemas from prompts
- 🎲 **Multiple SDV Models**: CTGAN, GaussianCopula, CopulaGAN
- 💬 **Session Memory**: Context-aware conversations
- 📊 **Visualizations**: Compare real vs synthetic data distributions
- 📁 **Multi-format Support**: CSV, Excel, JSON, PDF, TXT

## Quick Start

### 1. Install Dependencies

```bash
pip install -r requirements.txt
```

### 2. Set Environment Variables

Copy `.env.example` to `.env` and configure your API keys:

**On Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

**On Linux/Mac:**
```bash
cp .env.example .env
```

Edit `.env` with your credentials:

```env
# Supabase Configuration (REQUIRED)
# Get these from: https://app.supabase.com/project/_/settings/api
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

# Mistral AI Configuration (REQUIRED for chat features)
# Get your API key from: https://console.mistral.ai/
MISTRAL_API_KEY=your-mistral-api-key-here
MISTRAL_MODEL=mistral-large-latest

# Server Configuration (Optional)
PORT=8000
```

**Important:** 
- Never commit your `.env` file to git (it's already in `.gitignore`)
- The `SUPABASE_SERVICE_ROLE_KEY` bypasses Row Level Security - keep it secret!

### 3. Run the Server

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`

## API Endpoints

### Chat Endpoint (Conversational Agent)

**POST /chat**

Interact with the AI agent for synthetic data generation.

```json
{
  "message": "Generate 5000 healthcare patient records with age, gender, and diagnosis",
  "session_id": "user-session-123"
}
```

Response:
```json
{
  "response": "I'll help you generate healthcare data...",
  "metadata": {
    "file_path": "./generated_data/synthetic_ctgan_20251010_143022.csv",
    "num_rows": 5000,
    "columns": ["patient_id", "age", "gender", "diagnosis"]
  },
  "session_id": "user-session-123"
}
```

### Legacy Generate Endpoint

**POST /generate**

Direct file-based generation (backwards compatible).

```bash
curl -X POST http://localhost:8000/generate \
  -F "file=@data.csv" \
  -F "num_rows=1000"
```

### Session Management

- **GET /chat/sessions/{session_id}** - Get conversation history
- **POST /chat/sessions/{session_id}/reset** - Clear session memory

### Health Check

- **GET /health** - Service health status
## Architecture

```
backend/
├── core/               # Core clients (mistral_client, supabase_client)
├── services/           # Business logic services (supabase_service, sdv_service, files_service)
├── routes/             # FastAPI routes (/chat, /upload, /generate)
├── main.py             # FastAPI application entry point
└── requirements.txt    # Python dependencies
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `SUPABASE_URL` | ✅ Yes | - | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ Yes | - | Supabase service role key (backend only) |
| `MISTRAL_API_KEY` | ✅ Yes | - | Mistral AI API key for chat features |
| `MISTRAL_MODEL` | No | `mistral-large-latest` | Mistral model to use |
| `PORT` | No | `8000` | Server port |

## SDV Models

1. **CTGAN** (`ctgan`)
   - Best for: Complex distributions, mixed data types
   - Training: Slower (~100-300 epochs)
   - Quality: Highest

2. **GaussianCopula** (`gaussian_copula`)
   - Best for: Normally distributed continuous data
   - Training: Fast
   - Quality: Good

3. **CopulaGAN** (`copulagan`)
   - Best for: Balance between CTGAN and GaussianCopula
   - Training: Medium
   - Quality: Very good

## Deployment

### Render

1. Create new Web Service
2. Connect your GitHub repository
3. Set Build Command: `pip install -r requirements.txt`
4. Set Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
5. Add environment variable: `OPENAI_API_KEY`

### Docker

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

## Development

Run tests:
```bash
pytest
```

Format code:
```bash
black .
```

## License

MIT

