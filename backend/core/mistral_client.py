import os
import logging
from typing import List, Dict
from pathlib import Path
from dotenv import load_dotenv
import requests

# Load environment variables from root .env file (parent directory)
env_path = Path(__file__).parent.parent.parent / '.env'
load_dotenv(env_path)
# Also try loading from current directory (for backward compatibility)
load_dotenv()

logger = logging.getLogger(__name__)


class MistralClient:
    """
    Minimal synchronous client for Mistral chat completions.
    No agent prompts or intent logic.
    """

    def __init__(self):
        self.key = os.getenv("MISTRAL_API_KEY")
        self.model = os.getenv("MISTRAL_MODEL", "mistral-large-latest")
        self.url = "https://api.mistral.ai/v1/chat/completions"

        if not self.key:
            logger.error("MISTRAL_API_KEY not found in environment variables")
            raise RuntimeError("MISTRAL_API_KEY not set; backend chat must be configured with a valid key.")

        logger.info(f"MistralClient initialized with model: {self.model}")

    def generate_response(self, messages: List[Dict[str, str]], temperature: float = 0.7) -> str:
        """
        Call Mistral chat API with provided messages (expects caller to include any system prompts).
        """
        headers = {"Authorization": f"Bearer {self.key}"}
        payload = {
            "model": self.model,
            "temperature": temperature,
            "messages": list(messages or []),
        }

        response = requests.post(self.url, json=payload, headers=headers, timeout=60)
        response.raise_for_status()
        data = response.json()

        content = data["choices"][0]["message"]["content"]
        return content
