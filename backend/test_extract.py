from app.agents.synthetic_agent import _extract_params_directly

result = _extract_params_directly('generate 20 rows finance dataset')
print('Direct extraction test:')
print(f'  action: {result.get("action")}')
print(f'  num_rows: {result.get("num_rows")}')
print(f'  domain: {result.get("domain")}')
print(f'  columns: {result.get("columns")}')
print(f'\\nCondition check:')
print(f'  action == "generate": {result.get("action") == "generate"}')
print(f'  has num_rows: {bool(result.get("num_rows"))}')
print(f'  has domain: {bool(result.get("domain"))}')
print(f'  Should skip LLM: {result.get("action") == "generate" and result.get("num_rows") and result.get("domain")}')

