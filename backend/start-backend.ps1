# Backend startup script
$ErrorActionPreference = "Stop"

Write-Host "Starting SynthGen Backend..." -ForegroundColor Cyan

# Navigate to backend directory
Set-Location "$PSScriptRoot"
Set-Location "..\backend"

# Activate backend virtual environment and start uvicorn
Write-Host "Launching FastAPI server on http://localhost:8000..." -ForegroundColor Yellow
if (Test-Path ".\.venv\Scripts\Activate.ps1") {
    . .\.venv\Scripts\Activate.ps1
}
uvicorn main:app --reload --port 8000 --host 0.0.0.0
