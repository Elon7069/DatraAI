# services/chat_service.py
"""
Main orchestrator for the unified chat pipeline.
Combines Step 2 (intent classification) and Step 3 (routing).
"""

from typing import Dict, Any, Optional
from services.intent_service import classify_intent
from services.router_service import route_action
import logging

logger = logging.getLogger(__name__)


async def process_message(
    user_message: str,
    user_id: Optional[str] = None,
    session_context: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Main entry point for processing user messages.
    Orchestrates intent classification and routing.
    
    Args:
        user_message: The user's message
        user_id: UUID of the user (optional)
        session_context: Optional session context
        
    Returns:
        Dict with structure:
        {
            "route": str,  # "chat", "question", "clarify", "generate", "analyze", "visualize", "compare"
            "reply": str,  # GPT-style conversational response
            "intent": Dict,  # Classified intent data (includes user_id)
            "next_step": Optional[str],  # "sdv_generate", "analysis_agent", etc. (if applicable)
            "ready_for_tool": bool,  # True if ready to call /generate endpoint
        }
    """
    try:
        # STEP 2: Classify intent
        intent = await classify_intent(user_message, session_context)
        
        # Always include user_id in intent if provided
        if user_id:
            intent["user_id"] = user_id
        
        # STEP 3: Route action
        routing_result = await route_action(intent, user_message)
        
        # Determine if ready for tool (generate route and no clarification needed)
        route = routing_result.get("route", "chat")
        clarification_needed = intent.get("clarification_needed", [])
        multi_table = intent.get("multi_table", False)
        ready_for_tool = (
            route == "generate" and 
            len(clarification_needed) == 0 and
            user_id is not None
        )
        
        # Add multi-table flag to intent for downstream processing
        if multi_table:
            intent["multi_table"] = True
        
        # Return unified response
        return {
            "route": route,
            "reply": routing_result.get("reply", ""),
            "intent": routing_result.get("intent", intent),
            "next_step": routing_result.get("next_step"),
            "ready_for_tool": ready_for_tool
        }
        
    except Exception as e:
        logger.error(f"Error processing message: {e}")
        # Fallback response
        fallback_intent = {
            "action": "chat",
            "domain": None,
            "num_rows": None,
            "scenario": None,
            "sensors": [],
            "model_preference": None,
            "columns": [],
            "dataset_reference": None,
            "clarification_needed": [],
            "confidence": 0.0
        }
        if user_id:
            fallback_intent["user_id"] = user_id
        
        return {
            "route": "chat",
            "reply": "I apologize, but I encountered an error processing your message. Could you please try again?",
            "intent": fallback_intent,
            "next_step": None,
            "ready_for_tool": False
        }


def format_job_completion_message(job_status: Dict[str, Any]) -> str:
    """
    Format a chat message when a synthetic generation job completes successfully.
    Includes validation report summary.
    
    Args:
        job_status: Job status dictionary from get_job_status endpoint
                   Should contain: status, validation, download_url
        
    Returns:
        Formatted message string with validation summary
    """
    if job_status.get("status") != "success":
        return "Your synthetic data generation job has completed, but there was an issue. Please check the job status for details."
    
    validation = job_status.get("validation") or {}
    bias_report = job_status.get("bias_report") or {}
    download_url = job_status.get("download_url")
    
    # Extract validation metrics
    ks_drift = validation.get("ks_drift", {})
    tvd_drift = validation.get("tvd_drift", {})
    correlation_drift = validation.get("correlation_drift", {})
    overall_quality_score = validation.get("overall_quality_score", 0.0)
    
    # Calculate summary statistics
    ks_values = list(ks_drift.values()) if ks_drift else []
    tvd_values = list(tvd_drift.values()) if tvd_drift else []
    corr_drift_score = correlation_drift.get("drift_score", 0.0)
    
    # Format KS drift summary
    ks_summary = "N/A"
    if ks_values:
        avg_ks = sum(ks_values) / len(ks_values)
        ks_summary = f"{avg_ks:.3f} (avg across {len(ks_values)} columns)"
    
    # Format TVD drift summary
    tvd_summary = "N/A"
    if tvd_values:
        avg_tvd = sum(tvd_values) / len(tvd_values)
        tvd_summary = f"{avg_tvd:.3f} (avg across {len(tvd_values)} columns)"
    
    # Format correlation drift summary
    corr_summary = f"{corr_drift_score:.3f}" if corr_drift_score > 0 else "N/A"
    
    # Extract bias metrics
    sensitive_columns = bias_report.get("sensitive_columns_found", [])
    bias_details = bias_report.get("bias_details", [])
    overall_bias_risk_score = bias_report.get("overall_bias_risk_score", 0.0)
    
    # Find max drift across all sensitive columns
    max_drift_value = 0.0
    max_drift_column = None
    for bias_detail in bias_details:
        max_drift = bias_detail.get("max_drift", 0.0)
        if max_drift > max_drift_value:
            max_drift_value = max_drift
            max_drift_column = bias_detail.get("column")
    
    # Build message
    message = f"""Your synthetic dataset is ready! I also generated a full validation report comparing real vs synthetic distributions. Here's a quick summary:

**Validation Metrics:**
• **KS Drift**: {ks_summary}
• **TVD Drift**: {tvd_summary}
• **Correlation Drift**: {corr_summary}
• **Overall Quality Score**: {overall_quality_score:.3f} (out of 1.0)

"""
    
    # Add bias analysis section if sensitive columns were found
    if sensitive_columns:
        message += f"""**Fairness Analysis:**
I also evaluated fairness across demographic groups:

• **Sensitive Columns**: {', '.join(sensitive_columns)}
"""
        if max_drift_column:
            max_drift_pct = max_drift_value * 100
            message += f"• **Max drift in {max_drift_column} distribution**: {max_drift_pct:.1f}%\n"
        
        bias_risk_label = "acceptable" if overall_bias_risk_score < 0.2 else "moderate" if overall_bias_risk_score < 0.4 else "high"
        message += f"• **Overall Bias Risk Score**: {overall_bias_risk_score:.3f} ({bias_risk_label})\n\n"
    else:
        message += "\n**Fairness Analysis:** No sensitive demographic columns detected.\n\n"
    
    if download_url:
        message += f"You can download the synthetic data from the link below:\n\n{download_url}"
    else:
        message += "You can download the synthetic data from your job status page."
    
    return message