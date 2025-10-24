"""
Simple smoke tests to validate automatic model selection logic for domains.
Run: python -m app.tools.smoke_test_selection
"""
from app.tools.sdv_tool import SyntheticDataTool
import json


def run_case(title: str, schema: dict, num_rows: int, model_type: str, domain: str = None):
    tool = SyntheticDataTool()
    payload = {
        "schema": schema,
        "num_rows": num_rows,
        "model_type": model_type,
    }
    if domain:
        payload["domain"] = domain
    print(f"\n=== {title} ===")
    result = tool._run(json.dumps(payload))
    print(result)


if __name__ == "__main__":
    healthcare_schema = {
        "columns": ["patient_id", "age", "gender", "diagnosis"],
        "types": ["int", "int", "str", "str"],
        "constraints": {"age": {"min": 0, "max": 120}, "gender": {"categories": ["M", "F", "Other"]}},
    }
    finance_schema = {
        "columns": ["transaction_id", "income", "credit_score", "loan_amount"],
        "types": ["int", "float", "int", "float"],
    }
    ecommerce_schema = {
        "columns": ["order_id", "price", "product_name", "category"],
        "types": ["int", "float", "str", "str"],
    }

    run_case("Healthcare auto", healthcare_schema, 5000, "auto", domain="healthcare")
    run_case("Finance auto", finance_schema, 5000, "auto", domain="finance")
    run_case("Ecommerce fast", ecommerce_schema, 1000, "auto", domain="ecommerce")

