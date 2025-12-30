# core/llm.py
"""
Centralized Mistral AI client initialization.
This is the ONLY place where Mistral AI is initialized.
"""

import os
from typing import List, Dict, Optional
from dotenv import load_dotenv
import logging

# Load environment variables
load_dotenv()

logger = logging.getLogger(__name__)

# Initialize Mistral AI API key
MISTRAL_API_KEY = os.getenv("MISTRAL_API_KEY")

if not MISTRAL_API_KEY:
    logger.warning("MISTRAL_API_KEY not found in environment variables")


async def llm_chat(
    messages: List[Dict[str, str]], 
    model: str = "mistral-small",
    temperature: float = 0.7
) -> str:
    """
    Send messages to Mistral AI Chat API and return the response.
    
    Args:
        messages: List of message dicts with "role" and "content" keys
                 Example: [{"role": "user", "content": "Hello"}]
        model: Mistral model to use (default: mistral-small)
        temperature: Sampling temperature (0-2), default 0.7
        
    Returns:
        str: The assistant's response content
        
    Raises:
        RuntimeError: If MISTRAL_API_KEY is not set
        Exception: If API call fails
    """
    if not MISTRAL_API_KEY:
        raise RuntimeError(
            "MISTRAL_API_KEY is not set. Please set it in .env or environment variables."
        )
    
    try:
        from mistralai import AsyncMistralClient
        
        client = AsyncMistralClient(api_key=MISTRAL_API_KEY)
        
        response = await client.chat.complete(
            model=model,
            messages=messages,
            temperature=temperature,
        )
        
        content = response.choices[0].message.content
        if not content:
            raise ValueError("Empty response from Mistral AI API")
            
        return content
        
    except ImportError:
        # Fallback to requests if mistralai package not available
        import json
        import aiohttp
        
        async with aiohttp.ClientSession() as session:
            headers = {
                "Authorization": f"Bearer {MISTRAL_API_KEY}",
                "Content-Type": "application/json"
            }
            
            payload = {
                "model": model,
                "messages": messages,
                "temperature": temperature
            }
            
            async with session.post(
                "https://api.mistral.ai/v1/chat/completions",
                headers=headers,
                json=payload
            ) as resp:
                if resp.status != 200:
                    error_text = await resp.text()
                    raise RuntimeError(f"Mistral AI API error: {resp.status} - {error_text}")
                
                data = await resp.json()
                content = data["choices"][0]["message"]["content"]
                if not content:
                    raise ValueError("Empty response from Mistral AI API")
                    
                return content
                
    except Exception as e:
        logger.error(f"Mistral AI API call failed: {e}")
        raise

