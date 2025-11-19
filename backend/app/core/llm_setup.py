"""
Direct OpenAI API wrapper (replacing LangChain dependencies)
"""
from openai import OpenAI, AzureOpenAI
import openai
from app.core.config import (
    OPENAI_API_KEY,
    OPENAI_MODEL,
    OPENAI_TEMPERATURE,
    AZURE_OPENAI_ENDPOINT,
    AZURE_OPENAI_API_KEY,
    AZURE_OPENAI_DEPLOYMENT,
    AZURE_API_VERSION,
)
import logging
import time
import concurrent.futures
from typing import Optional, List, Dict, Any
from functools import wraps

logger = logging.getLogger(__name__)

# Global thread pool for timeout handling
_executor = concurrent.futures.ThreadPoolExecutor(max_workers=4)

# Global OpenAI client instances
_openai_client: Optional[OpenAI] = None
_azure_client: Optional[AzureOpenAI] = None


def get_openai_client() -> OpenAI:
    """Get or create OpenAI client instance"""
    global _openai_client
    if _openai_client is None:
        if not OPENAI_API_KEY:
            raise RuntimeError("OPENAI_API_KEY is not set. Please set it in backend/.env or environment variables.")
        _openai_client = OpenAI(api_key=OPENAI_API_KEY)
        logger.info("OpenAI client initialized")
    return _openai_client


def get_azure_client() -> AzureOpenAI:
    """Get or create Azure OpenAI client instance"""
    global _azure_client
    if _azure_client is None:
        if not AZURE_OPENAI_ENDPOINT or not AZURE_OPENAI_API_KEY:
            raise RuntimeError("Azure OpenAI credentials not configured")
        _azure_client = AzureOpenAI(
            api_key=AZURE_OPENAI_API_KEY,
            api_version=AZURE_API_VERSION,
            azure_endpoint=AZURE_OPENAI_ENDPOINT
        )
        logger.info("Azure OpenAI client initialized")
    return _azure_client


def call_openai(
    messages: List[Dict[str, str]],
    temperature: float = 0.7,
    model: Optional[str] = None,
    json_mode: bool = False,
    timeout: float = 30.0,
    max_retries: int = 3,
) -> str:
    """
    Direct OpenAI API call with timeout and retry logic
    
    Args:
        messages: List of message dicts with 'role' and 'content'
        temperature: Temperature for generation (0-1)
        model: Model name (defaults to config value)
        json_mode: Whether to use JSON response format
        timeout: Timeout in seconds
        max_retries: Maximum number of retries for transient errors
        
    Returns:
        Response content as string
        
    Raises:
        TimeoutError: If call times out
        RuntimeError: If all retries fail
    """
    model = model or OPENAI_MODEL
    
    def _make_call():
        attempt = 0
        last_error = None
        
        while attempt < max_retries:
            try:
                # Try Azure first if configured
                if AZURE_OPENAI_ENDPOINT and AZURE_OPENAI_API_KEY:
                    client = get_azure_client()
                    deployment = model if model != OPENAI_MODEL else AZURE_OPENAI_DEPLOYMENT
                    
                    kwargs = {
                        "model": deployment,
                        "messages": messages,
                        "temperature": temperature,
                    }
                    if json_mode:
                        kwargs["response_format"] = {"type": "json_object"}
                    
                    response = client.chat.completions.create(**kwargs)
                    logger.info(f"Azure OpenAI call successful (model: {deployment})")
                    return response.choices[0].message.content
                
                # Fallback to standard OpenAI
                client = get_openai_client()
                
                kwargs = {
                    "model": model,
                    "messages": messages,
                    "temperature": temperature,
                }
                if json_mode:
                    kwargs["response_format"] = {"type": "json_object"}
                
                response = client.chat.completions.create(**kwargs)
                logger.info(f"OpenAI call successful (model: {model})")
                return response.choices[0].message.content
                
            except openai.RateLimitError as e:
                attempt += 1
                last_error = e
                if attempt < max_retries:
                    wait_time = 2 ** attempt  # Exponential backoff
                    logger.warning(f"Rate limit hit, retrying in {wait_time}s (attempt {attempt}/{max_retries})")
                    time.sleep(wait_time)
                else:
                    logger.error(f"Rate limit exceeded after {max_retries} retries")
                    
            except (openai.APITimeoutError, openai.APIConnectionError) as e:
                attempt += 1
                last_error = e
                if attempt < max_retries:
                    wait_time = 1.5 ** attempt
                    logger.warning(f"Transient error, retrying in {wait_time}s (attempt {attempt}/{max_retries}): {e}")
                    time.sleep(wait_time)
                else:
                    logger.error(f"Transient errors persisted after {max_retries} retries")
                    
            except Exception as e:
                logger.error(f"OpenAI API call failed: {e}")
                raise RuntimeError(f"OpenAI API call failed: {e}")
        
        # If we get here, all retries failed
        raise RuntimeError(f"OpenAI API call failed after {max_retries} retries: {last_error}")
    
    # Execute with timeout
    try:
        future = _executor.submit(_make_call)
        result = future.result(timeout=timeout)
        return result
    except concurrent.futures.TimeoutError:
        logger.error(f"OpenAI call timed out after {timeout}s")
        raise TimeoutError(f"OpenAI call timed out after {timeout} seconds")
    except Exception as e:
        logger.error(f"OpenAI call failed: {e}")
        raise


def call_openai_simple(
    prompt: str,
    system_prompt: Optional[str] = None,
    temperature: float = 0.7,
    model: Optional[str] = None,
    json_mode: bool = False,
    timeout: float = 30.0,
) -> str:
    """
    Simplified OpenAI call with just prompt and system prompt
    
    Args:
        prompt: User prompt
        system_prompt: Optional system prompt
        temperature: Temperature for generation
        model: Model name
        json_mode: Whether to use JSON response format
        timeout: Timeout in seconds
        
    Returns:
        Response content as string
    """
    messages = []
    if system_prompt:
        messages.append({"role": "system", "content": system_prompt})
    messages.append({"role": "user", "content": prompt})
    
    return call_openai(
        messages=messages,
        temperature=temperature,
        model=model,
        json_mode=json_mode,
        timeout=timeout
    )


def stream_openai(
    messages: List[Dict[str, str]],
    temperature: float = 0.7,
    model: Optional[str] = None,
):
    """
    Stream OpenAI responses (for chat streaming)
    
    Args:
        messages: List of message dicts
        temperature: Temperature for generation
        model: Model name
        
    Yields:
        Response chunks as strings
    """
    model = model or OPENAI_MODEL
    
    try:
        # Try Azure first if configured
        if AZURE_OPENAI_ENDPOINT and AZURE_OPENAI_API_KEY:
            client = get_azure_client()
            deployment = model if model != OPENAI_MODEL else AZURE_OPENAI_DEPLOYMENT
            
            stream = client.chat.completions.create(
                model=deployment,
                messages=messages,
                temperature=temperature,
                stream=True
            )
        else:
            # Standard OpenAI
            client = get_openai_client()
            stream = client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=temperature,
                stream=True
            )
        
        for chunk in stream:
            if chunk.choices[0].delta.content is not None:
                yield chunk.choices[0].delta.content
                
    except Exception as e:
        logger.error(f"OpenAI streaming failed: {e}")
        raise


# Convenience functions for different use cases
def get_intent_classification(
    user_message: str,
    system_prompt: str,
    context: Optional[Dict[str, Any]] = None,
    timeout: float = 8.0
) -> str:
    """Call OpenAI for intent classification (low temperature, JSON mode)"""
    prompt = user_message
    if context:
        prompt = f"{user_message}\n\nContext: {context}"
    
    return call_openai_simple(
        prompt=prompt,
        system_prompt=system_prompt,
        temperature=0.1,
        json_mode=True,
        timeout=timeout
    )


def get_schema_inference(
    user_request: str,
    domain: str,
    system_prompt: str,
    timeout: float = 12.0
) -> str:
    """Call OpenAI for schema inference (moderate temperature, JSON mode)"""
    prompt = f"User Request: {user_request}\nDomain: {domain}"
    
    return call_openai_simple(
        prompt=prompt,
        system_prompt=system_prompt,
        temperature=0.3,
        json_mode=True,
        timeout=timeout
    )


def get_conversational_response(
    user_message: str,
    system_prompt: str,
    chat_history: Optional[List[Dict[str, str]]] = None,
    timeout: float = 30.0
) -> str:
    """Call OpenAI for conversational responses (higher temperature)"""
    messages = []
    messages.append({"role": "system", "content": system_prompt})
    
    if chat_history:
        messages.extend(chat_history)
    
    messages.append({"role": "user", "content": user_message})
    
    return call_openai(
        messages=messages,
        temperature=0.7,
        timeout=timeout
    )
