from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
import pandas as pd
import io
from sdv.single_table import GaussianCopulaSynthesizer
from sdv.metadata import SingleTableMetadata
import re
import chardet
from typing import Optional, List, Dict
import logging
from pydantic import BaseModel
import numpy as np
import json
from datetime import datetime
from app.services.file_manager import file_manager
from app.db.repositories import dataset_repo

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

def sanitize_for_json(obj):
    """Convert pandas/numpy types to JSON-serializable Python types"""
    if obj is None or (isinstance(obj, float) and (np.isnan(obj) or np.isinf(obj))):
        return None
    if isinstance(obj, (pd.Timestamp, datetime)):
        return obj.isoformat()
    if isinstance(obj, np.integer):
        return int(obj)
    if isinstance(obj, np.floating):
        return None if np.isnan(obj) or np.isinf(obj) else float(obj)
    if isinstance(obj, np.ndarray):
        return obj.tolist()
    if isinstance(obj, dict):
        return {k: sanitize_for_json(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [sanitize_for_json(item) for item in obj]
    return obj

app = FastAPI(title="SynthGen API", version="2.0.0", description="AI-Powered Synthetic Data Generation with LangChain + SDV", redirect_slashes=False)

# CORS middleware
allowed_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\\.vercel\\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Optional: LangChain chat routes
CHAT_ENABLED = False
try:
    from app.routes.chat_routes import router as chat_router
    app.include_router(chat_router)
    logger.info("Chat routes enabled")
    CHAT_ENABLED = True
except Exception as e:
    logger.warning(f"Chat routes disabled: {e}")

if not CHAT_ENABLED:
    @app.get("/chat/health")
    async def chat_health_fallback():
        return {"status": "disabled"}

# Serve generated synthetic data files
@app.get("/outputs/{filename}")
async def serve_generated_file(filename: str):
    """Serve generated CSV files from SDV output directory"""
    from app.core.config import SDV_OUTPUT_DIR
    import os
    
    filepath = os.path.join(SDV_OUTPUT_DIR, filename)
    if os.path.exists(filepath):
        return FileResponse(filepath, media_type="text/csv", filename=filename)
    else:
        return JSONResponse({"error": "File not found"}, status_code=404)

class Edge(BaseModel):
    source: str
    target: str

class Pipeline(BaseModel):
    nodes: List[Dict]
    edges: List[Edge]

@app.post("/pipelines/parse")
async def parse_pipeline(pipeline: Pipeline):
    num_nodes = len(pipeline.nodes)
    num_edges = len(pipeline.edges)

    # DAG check (Kahn's algorithm)
    adjacency: Dict[str, List[str]] = {}
    indegree: Dict[str, int] = {}

    # Initialize from nodes if they have ids, otherwise derive ids from edges
    node_ids = set()
    for n in pipeline.nodes:
        nid = str(n.get("id", ""))
        if nid:
            node_ids.add(nid)
    for e in pipeline.edges:
        node_ids.add(str(e.source))
        node_ids.add(str(e.target))

    for nid in node_ids:
        adjacency[nid] = []
        indegree[nid] = 0

    for e in pipeline.edges:
        s, t = str(e.source), str(e.target)
        if s not in adjacency:
            adjacency[s] = []
        if t not in indegree:
            indegree[t] = 0
        adjacency[s].append(t)
        indegree[t] += 1
        
    from collections import deque
    q = deque([n for n, d in indegree.items() if d == 0])
    visited = 0
    while q:
        u = q.popleft()
        visited += 1
        if u in adjacency:
            for v in adjacency[u]:
                indegree[v] -= 1
                if indegree[v] == 0:
                    q.append(v)

    is_dag = visited == len(node_ids)
    return {"num_nodes": num_nodes, "num_edges": num_edges, "is_dag": is_dag}


logger.info("SynthGen API initialized")

@app.post("/upload")
async def upload_dataset(
    file: UploadFile = File(...),
    session_id: str = Form(...)
):
    """
    Upload a dataset file for synthetic data generation
    
    Parameters:
    - file: CSV/Excel/JSON file to upload
    - session_id: Session identifier
    
    Returns:
    - JSON with dataset metadata and ID
    """
    try:
        if not file.filename:
            return JSONResponse(status_code=400, content={"detail": "No file provided"})
        
        # Read file content
        contents = await file.read()
        
        # Upload using file manager
        result = file_manager.upload_dataset(contents, file.filename, session_id)
        
        logger.info(f"Uploaded dataset {file.filename} for session {session_id}")
        
        return {
            "status": "success",
            "message": f"Dataset '{file.filename}' uploaded successfully",
            "dataset_id": result["dataset_id"],
            "filename": result["filename"],
            "row_count": result["row_count"],
            "column_count": result["column_count"],
            "schema": result["schema"]
        }
        
    except Exception as e:
        logger.error(f"Upload failed: {e}")
        return JSONResponse(status_code=500, content={
            "detail": f"Upload failed: {str(e)}",
            "error_type": type(e).__name__
        })

@app.get("/")
async def root():
    return {
        "message": "SynthGen API",
        "version": "1.0.0",
        "docs": "/docs"
    }

@app.post("/generate")
async def generate_synthetic_data(
    file: Optional[UploadFile] = File(None),
    num_rows: Optional[int] = Form(None),
    prompt: Optional[str] = Form(None)
):
    """
    Generate synthetic data from uploaded CSV file
    
    Parameters:
    - file: CSV file to upload
    - num_rows: Number of synthetic rows to generate
    
    Returns:
    - JSON with synthetic data and metadata
    """
    try:
        extracted_prompt = prompt or None
        parsed_rows: Optional[int] = num_rows

        # If PDF provided, try to extract text to use as prompt
        if file and (file.filename or '').lower().endswith('.pdf'):
            try:
                from PyPDF2 import PdfReader  # type: ignore
                contents = await file.read()
                reader = PdfReader(io.BytesIO(contents))
                text_chunks: List[str] = []
                for i, page in enumerate(reader.pages[:3]):  # read up to first 3 pages
                    try:
                        text_chunks.append(page.extract_text() or '')
                    except Exception:
                        continue
                pdf_text = '\n'.join(text_chunks).strip()
                if pdf_text:
                    extracted_prompt = (extracted_prompt or '') + ('\n' if extracted_prompt else '') + pdf_text
            except Exception:
                # Ignore PDF extraction errors and proceed
                pass

        # If no explicit num_rows, try to parse from prompt
        if parsed_rows is None and extracted_prompt:
            match = re.search(r"(\d{1,6})", extracted_prompt)
            if match:
                try:
                    parsed_rows = int(match.group(1))
                except Exception:
                    parsed_rows = None

        # Enforce providing number of rows (no silent defaults)
        if parsed_rows is None:
            return JSONResponse(status_code=400, content={"detail": "Please specify number of rows (e.g., 'generate 200 rows')."})

        # If CSV/TSV/TXT file provided, use SDV flow
        if file and not (file.filename or '').lower().endswith('.pdf'):
            contents = await file.read()
            fname = (file.filename or '').lower()
            logger.info(f"Processing file: {fname}, size: {len(contents)} bytes")
            df = None
            # Excel
            if fname.endswith('.xlsx') or fname.endswith('.xls'):
                try:
                    df = pd.read_excel(io.BytesIO(contents))
                except Exception:
                    df = None
            # JSON
            if df is None and (fname.endswith('.json')):
                try:
                    # detect encoding
                    detect = chardet.detect(contents)
                    enc = detect.get('encoding') or 'utf-8'
                    txt = contents.decode(enc, errors='ignore')
                    df = pd.read_json(io.StringIO(txt))
                except Exception:
                    df = None
            # CSV/TSV/TXT
            if df is None:
                detect = chardet.detect(contents)
                enc = detect.get('encoding') or 'utf-8'
                txt = contents.decode(enc, errors='ignore')
                # Try comma, tab, semicolon
                for sep in [',', '\t', ';']:
                    try:
                        df = pd.read_csv(io.StringIO(txt), sep=sep)
                        if not df.empty:
                            break
                    except Exception:
                        continue

            if df is None or df.empty:
                return JSONResponse(status_code=400, content={"detail": "Uploaded file has no data or could not be parsed"})

            # Store original column names for response
            original_columns = df.columns.tolist()
            
            # 1. Robust date parsing with dayfirst=True for DD-MM-YYYY format
            for col in df.columns:
                if df[col].dtype == 'object':
                    try:
                        parsed_dates = pd.to_datetime(df[col], dayfirst=True, errors='coerce')
                        # Only convert if at least 50% are valid dates
                        if parsed_dates.notna().sum() / len(df) > 0.5:
                            df[col] = parsed_dates
                    except Exception:
                        pass
            
            # 2. Sanitize column names: replace problematic chars with underscore
            column_mapping = {}
            for old_col in df.columns:
                new_col = re.sub(r'[()\/,\s]+', '_', str(old_col)).strip('_')
                column_mapping[new_col] = old_col
            df.columns = list(column_mapping.keys())
            
            # 3. Detect metadata and fit synthesizer with fallback
            metadata = SingleTableMetadata()
            metadata.detect_from_dataframe(df)
            
            synthesizer = None
            model_used = "GaussianCopula"
            try:
                logger.info(f"Attempting GaussianCopula for {len(df)} rows, {len(df.columns)} columns")
                synthesizer = GaussianCopulaSynthesizer(metadata)
                synthesizer.fit(df)
            except Exception as e:
                logger.warning(f"GaussianCopula failed: {str(e)[:200]}, falling back to CTGAN")
                try:
                    from sdv.single_table import CTGANSynthesizer
                    model_used = "CTGAN"
                    synthesizer = CTGANSynthesizer(metadata, epochs=10)
                    synthesizer.fit(df)
                except Exception as ctgan_error:
                    logger.error(f"CTGAN also failed: {str(ctgan_error)[:200]}")
                    return JSONResponse(
                        status_code=500, 
                        content={"detail": f"Model training failed. Try simplifying your data or reducing columns. Error: {str(ctgan_error)[:100]}"}
                    )
            
            if synthesizer is None:
                return JSONResponse(status_code=500, content={"detail": "Failed to initialize synthesizer"})
            
            logger.info(f"Sampling {parsed_rows} rows using {model_used}")
            synthetic_df = synthesizer.sample(num_rows=parsed_rows)
            
            # Restore original column names
            synthetic_df.columns = [column_mapping.get(col, col) for col in synthetic_df.columns]
            # Convert to JSON-safe format
            synthetic_data = sanitize_for_json(synthetic_df.to_dict('records'))
            return {
                "data": synthetic_data,
                "metadata": {
                    "rows_generated": len(synthetic_data),
                    "columns": len(synthetic_df.columns),
                    "column_names": list(synthetic_df.columns),
                    "model_used": model_used
                }
            }

        # Otherwise, generate from prompt-only
        inferred_columns = _infer_columns_from_prompt(extracted_prompt or '')
        if not inferred_columns:
            inferred_columns = ['id', 'value']

        rows: List[Dict[str, object]] = []
        for i in range(parsed_rows):
            row: Dict[str, object] = {}
            for col in inferred_columns:
                row[col] = _generate_value_for_column(col, i)
            rows.append(row)

        return {
            "data": rows,
            "metadata": {
                "rows_generated": len(rows),
                "columns": len(inferred_columns),
                "column_names": inferred_columns
            }
        }

    except Exception as e:
        logger.exception("Error in /generate endpoint")
        return JSONResponse(status_code=500, content={
            "detail": f"Error generating synthetic data: {str(e)}",
            "error_type": type(e).__name__
        })


def _infer_columns_from_prompt(prompt: str) -> List[str]:
    text = prompt.lower()
    columns: List[str] = []
    mapping = [
        ('name', 'name'),
        ('email', 'email'),
        ('age', 'age'),
        ('date', 'date'),
        ('phone', 'phone'),
        ('address', 'address'),
        ('city', 'city'),
        ('country', 'country'),
        ('price', 'price'),
        ('amount', 'amount'),
        ('id', 'id'),
        ('status', 'status')
    ]
    for key, col in mapping:
        if key in text and col not in columns:
            columns.append(col)
    # Fallback if user lists columns in CSV format: "cols: a,b,c"
    if not columns:
        m = re.search(r"cols?:\s*([a-z0-9_,\-\s]+)", text)
        if m:
            parts = [p.strip().replace(' ', '_') for p in m.group(1).split(',') if p.strip()]
            columns.extend(parts[:10])
    # Ensure at least id exists
    if 'id' not in columns:
        columns.insert(0, 'id')
    return columns[:12]


def _generate_value_for_column(column: str, index: int):
    import random
    column_l = column.lower()
    if column_l == 'id':
        return index + 1
    if column_l == 'name':
        first = random.choice(['Alex', 'Sam', 'Jordan', 'Taylor', 'Casey', 'Riley'])
        last = random.choice(['Smith', 'Johnson', 'Lee', 'Brown', 'Garcia', 'Davis'])
        return f"{first} {last}"
    if column_l == 'email':
        user = f"user{index+1}"
        domain = random.choice(['example.com', 'mail.com', 'test.org'])
        return f"{user}@{domain}"
    if column_l == 'age':
        return random.randint(18, 75)
    if column_l == 'date':
        from datetime import datetime, timedelta
        base = datetime(2020, 1, 1)
        return (base + timedelta(days=random.randint(0, 1800))).strftime('%Y-%m-%d')
    if column_l == 'phone':
        return f"+1-{random.randint(200,999)}-{random.randint(200,999)}-{random.randint(1000,9999)}"
    if column_l == 'address':
        num = random.randint(100, 9999)
        street = random.choice(['Main St', 'Highland Ave', 'Maple Rd', 'Oak St'])
        return f"{num} {street}"
    if column_l == 'city':
        return random.choice(['New York', 'San Francisco', 'Austin', 'Seattle', 'Chicago'])
    if column_l == 'country':
        return random.choice(['USA', 'Canada', 'UK', 'Germany', 'India'])
    if column_l in ('price', 'amount'):
        return round(random.uniform(5, 500), 2)
    if column_l == 'status':
        return random.choice(['new', 'active', 'suspended', 'closed'])
    # Default numeric-ish
    return random.choice([None, '', random.randint(1, 1000), round(random.uniform(0, 100), 2)])

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
