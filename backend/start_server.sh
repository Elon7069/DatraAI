#!/bin/bash
# Quick start script for SynthGen backend

echo "Starting SynthGen AI-Powered Backend..."

# Check if .env exists
if [ ! -f .env ]; then
    echo "⚠️  No .env file found. Creating from template..."
    cp .env.example .env
    echo "✓ Created .env - please add your OPENAI_API_KEY"
fi

# Install dependencies if needed
if ! python -c "import langchain" 2>/dev/null; then
    echo "Installing dependencies..."
    pip install -r requirements.txt
fi

# Create output directories
mkdir -p generated_data visuals

# Start server
echo "🚀 Starting FastAPI server on port 8000..."
uvicorn main:app --reload --host 0.0.0.0 --port 8000

