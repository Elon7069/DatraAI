@echo off
REM Quick start script for SynthGen backend (Windows)

echo Starting SynthGen AI-Powered Backend...

REM Check if .env exists
if not exist .env (
    echo WARNING: No .env file found. Creating from template...
    copy .env.example .env
    echo Created .env - please add your OPENAI_API_KEY
)

REM Create output directories
if not exist generated_data mkdir generated_data
if not exist visuals mkdir visuals

REM Start server
echo Starting FastAPI server on port 8000...
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000

