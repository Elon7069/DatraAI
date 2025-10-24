"""
Configuration management for LangChain + SDV Agent
"""
import os
from typing import Optional
from dotenv import load_dotenv

# Load environment from .env if present
load_dotenv()

# OpenAI Configuration
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
OPENAI_TEMPERATURE = float(os.getenv("OPENAI_TEMPERATURE", "0.7"))

# Azure OpenAI Configuration (optional)
AZURE_OPENAI_ENDPOINT = os.getenv("AZURE_OPENAI_ENDPOINT")
AZURE_OPENAI_API_KEY = os.getenv("AZURE_OPENAI_API_KEY")
AZURE_OPENAI_DEPLOYMENT = os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o-mini")
AZURE_API_VERSION = os.getenv("AZURE_API_VERSION", "2024-02-15-preview")

# SDV Configuration
DEFAULT_SDV_MODEL = os.getenv("DEFAULT_SDV_MODEL", "gaussian_copula")
AVAILABLE_SDV_MODELS = ["ctgan", "gaussian_copula", "copulagan"]
SDV_OUTPUT_DIR = os.getenv("SDV_OUTPUT_DIR", "./generated_data")

# Memory Configuration
MAX_MEMORY_MESSAGES = int(os.getenv("MAX_MEMORY_MESSAGES", "10"))
MEMORY_PERSIST = os.getenv("MEMORY_PERSIST", "true").lower() == "true"

# Visualization Configuration
VISUALS_DIR = os.getenv("VISUALS_DIR", "./visuals")

# API Configuration
BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")

# Create directories if they don't exist
os.makedirs(SDV_OUTPUT_DIR, exist_ok=True)
os.makedirs(VISUALS_DIR, exist_ok=True)

