"""
OpenAI/Azure OpenAI LLM initialization with LangChain
"""
from langchain_openai import ChatOpenAI, AzureChatOpenAI
from langchain.callbacks import get_openai_callback
try:
    from langchain.callbacks import AsyncIteratorCallbackHandler  # langchain <0.2.10
except Exception:  # pragma: no cover
    try:
        from langchain_core.callbacks import AsyncIteratorCallbackHandler  # newer
    except Exception:
        AsyncIteratorCallbackHandler = None  # type: ignore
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

logger = logging.getLogger(__name__)


def get_llm(temperature: float = None, model: str = None):
    """
    Initialize and return a ChatOpenAI or AzureChatOpenAI instance depending on environment.
    """
    try:
        # Prefer Azure when endpoint and key provided
        if AZURE_OPENAI_ENDPOINT and AZURE_OPENAI_API_KEY:
            llm = AzureChatOpenAI(
                azure_endpoint=AZURE_OPENAI_ENDPOINT,
                api_key=AZURE_OPENAI_API_KEY,
                api_version=AZURE_API_VERSION,
                deployment_name=model or AZURE_OPENAI_DEPLOYMENT,
                temperature=temperature if temperature is not None else OPENAI_TEMPERATURE,
                max_retries=3,
                request_timeout=60,
            )
            logger.info(f"Azure LLM initialized: {model or AZURE_OPENAI_DEPLOYMENT}")
            return llm

        # Fallback to standard OpenAI
        if not OPENAI_API_KEY:
            raise RuntimeError("OPENAI_API_KEY is not set. Please set it in backend/.env or environment variables.")
        llm = ChatOpenAI(
            api_key=OPENAI_API_KEY,
            model=model or OPENAI_MODEL,
            temperature=temperature if temperature is not None else OPENAI_TEMPERATURE,
            max_retries=3,
            request_timeout=60,
        )
        logger.info(f"OpenAI LLM initialized: {model or OPENAI_MODEL}")
        return llm
    except Exception as e:
        logger.error(f"Failed to initialize LLM: {e}")
        raise


def get_schema_llm() -> ChatOpenAI:
    """Get LLM optimized for schema reasoning (lower temperature)"""
    return get_llm(temperature=0.3)


def get_conversational_llm() -> ChatOpenAI:
    """Get LLM optimized for conversational responses"""
    return get_llm(temperature=0.7)


def get_llm_with_fallback(temperature: float = None, model: str = None):
    """Get LLM with fallback error handling"""
    try:
        return get_llm(temperature, model)
    except Exception as e:
        logger.error(f"Failed to initialize primary LLM: {e}")
        if OPENAI_API_KEY:
            try:
                logger.warning("Falling back to basic OpenAI configuration")
                return ChatOpenAI(
                    api_key=OPENAI_API_KEY,
                    model="gpt-3.5-turbo",
                    temperature=temperature if temperature is not None else 0.7,
                    max_retries=2,
                )
            except Exception as inner:
                logger.error(f"Fallback LLM also failed: {inner}")
        raise RuntimeError("Cannot initialize any LLM provider")


def get_streaming_llm(callbacks):
    """Return a streaming-enabled LLM wired to provided callbacks."""
    llm = get_llm(temperature=0.7)
    # Recreate with streaming flag preserving provider type
    try:
        if isinstance(llm, AzureChatOpenAI):
            streaming_llm = AzureChatOpenAI(
                azure_endpoint=AZURE_OPENAI_ENDPOINT,
                api_key=AZURE_OPENAI_API_KEY,
                api_version=AZURE_API_VERSION,
                deployment_name=llm.deployment_name if hasattr(llm, "deployment_name") else AZURE_OPENAI_DEPLOYMENT,
                temperature=llm.temperature,
                max_retries=3,
                request_timeout=60,
                streaming=True,
                callbacks=callbacks,
            )
        else:
            streaming_llm = ChatOpenAI(
                api_key=OPENAI_API_KEY,
                model=OPENAI_MODEL,
                temperature=llm.temperature,
                max_retries=3,
                request_timeout=60,
                streaming=True,
                callbacks=callbacks,
            )
        return streaming_llm
    except Exception as e:
        logger.error(f"Failed to init streaming LLM: {e}")
        return llm


def create_async_iterator_handler():
    """Create an AsyncIteratorCallbackHandler if available."""
    if AsyncIteratorCallbackHandler is None:
        raise RuntimeError("AsyncIteratorCallbackHandler not available in current langchain version")
    return AsyncIteratorCallbackHandler()

