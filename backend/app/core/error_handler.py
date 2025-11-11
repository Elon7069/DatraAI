"""
Centralized error handling with graceful degradation support
"""
import logging
import time
from typing import Dict, Any, Optional, Callable, TypeVar, Tuple
from functools import wraps

logger = logging.getLogger(__name__)

T = TypeVar('T')

class DegradationError(Exception):
    """Error that indicates graceful degradation occurred"""
    def __init__(self, message: str, degraded_data: Any = None, source: str = "unknown"):
        super().__init__(message)
        self.degraded_data = degraded_data
        self.source = source

def is_transient_error(error: Exception) -> bool:
    """
    Determine if an error is transient (can be retried) or permanent
    
    Args:
        error: The exception that occurred
        
    Returns:
        True if error is transient (network, timeout), False if permanent (auth, schema)
    """
    error_str = str(error).lower()
    error_type = type(error).__name__.lower()
    
    # Transient errors
    transient_indicators = [
        "timeout", "connection", "network", "unreachable", 
        "temporary", "retry", "503", "502", "504", "429"
    ]
    
    # Permanent errors
    permanent_indicators = [
        "authentication", "authorization", "401", "403", 
        "not found", "404", "schema", "invalid", "malformed",
        "409"  # Conflict - usually permanent
    ]
    
    # Check for transient errors first
    if any(indicator in error_str for indicator in transient_indicators):
        return True
    
    # Check for permanent errors
    if any(indicator in error_str for indicator in permanent_indicators):
        return False
    
    # Default: assume transient for unknown errors (can retry)
    return True

def retry_with_backoff(
    func: Callable[[], T],
    max_retries: int = 3,
    initial_delay: float = 1.0,
    max_delay: float = 10.0,
    backoff_factor: float = 2.0
) -> Tuple[T, bool]:
    """
    Retry a function with exponential backoff
    
    Args:
        func: Function to retry (no arguments)
        max_retries: Maximum number of retry attempts
        initial_delay: Initial delay in seconds
        max_delay: Maximum delay in seconds
        backoff_factor: Multiplier for delay between retries
        
    Returns:
        Tuple of (result, success_flag)
    """
    delay = initial_delay
    
    for attempt in range(max_retries + 1):
        try:
            result = func()
            if attempt > 0:
                logger.info(f"Operation succeeded after {attempt} retries")
            return result, True
        except Exception as e:
            if attempt == max_retries:
                logger.error(f"Operation failed after {max_retries} retries: {e}")
                return None, False
            
            if not is_transient_error(e):
                logger.warning(f"Permanent error detected, not retrying: {e}")
                return None, False
            
            logger.warning(f"Attempt {attempt + 1}/{max_retries} failed: {e}, retrying in {delay}s...")
            time.sleep(delay)
            delay = min(delay * backoff_factor, max_delay)
    
    return None, False

def handle_operation_with_degradation(
    operation_name: str,
    session_id: Optional[str] = None,
    primary_operation: Optional[Callable[[], T]] = None,
    fallback_operation: Optional[Callable[[], T]] = None,
    retry_transient: bool = True,
    max_retries: int = 3
) -> Dict[str, Any]:
    """
    Execute an operation with graceful degradation support
    
    Args:
        operation_name: Name of the operation for logging
        session_id: Optional session ID for context
        primary_operation: Primary operation to try first
        fallback_operation: Fallback operation if primary fails
        retry_transient: Whether to retry transient errors
        max_retries: Maximum retries for transient errors
        
    Returns:
        Dictionary with status, data, source, and optional warning
    """
    context = f"[{session_id or 'unknown'}] [{operation_name}]"
    
    # Try primary operation
    if primary_operation:
        try:
            if retry_transient:
                result, success = retry_with_backoff(primary_operation, max_retries=max_retries)
                if success:
                    logger.info(f"{context} [SUCCESS] [source: primary]")
                    return {
                        "status": "success",
                        "data": result,
                        "source": "primary"
                    }
            else:
                result = primary_operation()
                logger.info(f"{context} [SUCCESS] [source: primary]")
                return {
                    "status": "success",
                    "data": result,
                    "source": "primary"
                }
        except Exception as e:
            error_type = "transient" if is_transient_error(e) else "permanent"
            logger.warning(f"{context} [PRIMARY_FAILED] [type: {error_type}] {e}")
            
            # If permanent error or no retries left, try fallback
            if not is_transient_error(e) or not retry_transient:
                if fallback_operation:
                    try:
                        fallback_result = fallback_operation()
                        logger.info(f"{context} [DEGRADED] [source: fallback]")
                        return {
                            "status": "degraded",
                            "data": fallback_result,
                            "source": "fallback",
                            "warning": f"Primary operation failed, using fallback: {str(e)[:100]}"
                        }
                    except Exception as fallback_error:
                        logger.error(f"{context} [FALLBACK_FAILED] {fallback_error}")
                        return {
                            "status": "error",
                            "error": str(e),
                            "fallback_error": str(fallback_error),
                            "user_message": f"{operation_name} failed. Please try again later."
                        }
                else:
                    logger.error(f"{context} [NO_FALLBACK] {e}")
                    return {
                        "status": "error",
                        "error": str(e),
                        "user_message": f"{operation_name} failed: {str(e)[:200]}"
                    }
    
    # If we get here, primary failed and we should have tried fallback
    return {
        "status": "error",
        "error": "Operation failed",
        "user_message": f"{operation_name} failed. Please try again later."
    }

def log_operation(
    operation_name: str,
    session_id: Optional[str] = None,
    status: str = "unknown",
    details: Optional[str] = None
):
    """
    Log an operation with consistent format
    
    Args:
        operation_name: Name of the operation
        session_id: Optional session ID
        status: Status (SUCCESS, FAILED, DEGRADED, etc.)
        details: Optional details string
    """
    context = f"[{session_id or 'unknown'}] [{operation_name}] [{status}]"
    if details:
        context += f" {details}"
    logger.info(context)

