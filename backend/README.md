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

Copy `.env.example` to `.env` and add your OpenAI API key:

```bash
cp .env.example .env
```

Edit `.env`:
```
OPENAI_API_KEY=sk-your-actual-api-key-here
```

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
- **GET /chat/health** - Agent health check

## Architecture

```
backend/
├── core/               # Core LLM client (OpenAI)
├── services/           # Business logic services
│   ├── intent_service.py    # Intent classification
│   ├── router_service.py    # Request routing
│   └── chat_service.py      # Main orchestrator
├── routes/             # FastAPI routes
├── app/                # Legacy app directory (deprecated)
├── main.py             # FastAPI application entry point
└── requirements.txt    # Python dependencies
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `OPENAI_API_KEY` | *required* | Your OpenAI API key |
| `OPENAI_MODEL` | `gpt-4o-mini` | OpenAI model to use |
| `OPENAI_TEMPERATURE` | `0.7` | LLM creativity (0-1) |
| `DEFAULT_SDV_MODEL` | `gaussian_copula` | Default SDV model |
| `SDV_OUTPUT_DIR` | `./generated_data` | Where to save synthetic CSVs |
| `VISUALS_DIR` | `./visuals` | Where to save visualization PNGs |
| `MAX_MEMORY_MESSAGES` | `10` | Max messages to remember |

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

