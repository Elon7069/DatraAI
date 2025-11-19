# core/llm.py
"""
Centralized OpenAI client initialization.
This is the ONLY place where OpenAI is initialized.
"""

import os
from typing import List, Dict, Optional
from dotenv import load_dotenv
import logging

# Load environment variables
load_dotenv()

logger = logging.getLogger(__name__)

# Initialize OpenAI API key
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

if not OPENAI_API_KEY:
    logger.warning("OPENAI_API_KEY not found in environment variables")


async def llm_chat(
    messages: List[Dict[str, str]], 
    model: str = "gpt-4o-mini",
    temperature: float = 0.7
) -> str:
    """
    Send messages to OpenAI ChatCompletion API and return the response.
    
    Args:
        messages: List of message dicts with "role" and "content" keys
                 Example: [{"role": "user", "content": "Hello"}]
        model: OpenAI model to use (default: gpt-4o-mini)
        temperature: Sampling temperature (0-2), default 0.7
        
    Returns:
        str: The assistant's response content
        
    Raises:
        RuntimeError: If OPENAI_API_KEY is not set
        Exception: If API call fails
    """
    if not OPENAI_API_KEY:
        raise RuntimeError(
            "OPENAI_API_KEY is not set. Please set it in .env or environment variables."
        )
    
    try:
        from openai import AsyncOpenAI
        
        client = AsyncOpenAI(api_key=OPENAI_API_KEY)
        
        response = await client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=temperature,
        )
        
        content = response.choices[0].message.content
        if not content:
            raise ValueError("Empty response from OpenAI API")
            
        return content
        
    except ImportError:
        # Fallback to requests if openai package not available
        import json
        import aiohttp
        
        async with aiohttp.ClientSession() as session:
            headers = {
                "Authorization": f"Bearer {OPENAI_API_KEY}",
                "Content-Type": "application/json"
            }
            
            payload = {
                "model": model,
                "messages": messages,
                "temperature": temperature
            }
            
            async with session.post(
                "https://api.openai.com/v1/chat/completions",
                headers=headers,
                json=payload
            ) as resp:
                if resp.status != 200:
                    error_text = await resp.text()
                    raise RuntimeError(f"OpenAI API error: {resp.status} - {error_text}")
                
                data = await resp.json()
                content = data["choices"][0]["message"]["content"]
                if not content:
                    raise ValueError("Empty response from OpenAI API")
                    
                return content
                
    except Exception as e:
        logger.error(f"OpenAI API call failed: {e}")
        raise

