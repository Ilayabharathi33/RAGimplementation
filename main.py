import os
import shutil
import pandas as pd
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, HTTPException, Form
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel
from typing import Optional

from config import settings, UPLOAD_DIR, BASE_DIR
from parser import parse_file
from chunker import chunk_text
from embedder import get_embedding, get_embeddings
from vector_store import vector_store
from llm import generate_grounded_response

app = FastAPI(title="RAGbot Assistant API")

# Ensure static directory exists
STATIC_DIR = BASE_DIR / "static"
STATIC_DIR.mkdir(exist_ok=True)
(STATIC_DIR / "css").mkdir(exist_ok=True)
(STATIC_DIR / "js").mkdir(exist_ok=True)
(STATIC_DIR / "js" / "ui").mkdir(exist_ok=True)
(STATIC_DIR / "js" / "utils").mkdir(exist_ok=True)

# Pydantic schemas
class QueryRequest(BaseModel):
    query: str

class ConfigUpdateRequest(BaseModel):
    openai_key: Optional[str] = None
    gemini_key: Optional[str] = None
    embedding_provider: Optional[str] = None
    embedding_model: Optional[str] = None
    llm_provider: Optional[str] = None
    llm_model: Optional[str] = None
    chunk_size: Optional[int] = None
    chunk_overlap: Optional[int] = None
    top_k: Optional[int] = None

# --- REST Endpoints ---

@app.post("/api/upload")
async def upload_document(file: UploadFile = File(...)):
    filename = file.filename
    ext = Path(filename).suffix.lower()
    
    # 1. Reject unsupported file types early
    if ext not in [".pdf", ".xlsx", ".xls", ".csv", ".txt", ".md"]:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Please upload a PDF, Excel, or text file."
        )
        
    temp_path = UPLOAD_DIR / filename
    
    # Check if file already exists in vector store
    if filename in vector_store.data["documents"]:
        # Delete old record and file to allow overwrite
        vector_store.delete_document(filename)
        if temp_path.exists():
            os.remove(temp_path)
            
    try:
        # Save uploaded file
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        # Parse document
        parsed_sections = parse_file(temp_path, filename)
        if not parsed_sections:
            raise ValueError("Document was parsed successfully but no text content was found.")
            
        # Chunk text
        chunks = chunk_text(
            parsed_sections,
            chunk_size=settings.chunk_size,
            overlap=settings.chunk_overlap
        )
        
        # Embed chunks
        texts = [chunk["text"] for chunk in chunks]
        embeddings = get_embeddings(texts)
        
        # Add to Vector Store
        vector_store.add_document(
            filename=filename,
            file_type=ext,
            chunks=chunks,
            embeddings=embeddings
        )
        
        return {
            "success": True,
            "filename": filename,
            "chunk_count": len(chunks),
            "file_type": ext
        }
        
    except ValueError as ve:
        if temp_path.exists():
            os.remove(temp_path)
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        if temp_path.exists():
            os.remove(temp_path)
        raise HTTPException(status_code=500, detail=f"Failed to process upload: {str(e)}")

import re

# Abbreviation synonyms — maps common user shorthand to normalized equivalents
_ABBREV_SYNONYMS = [
    # (pattern_to_find_in_query,  replacement_in_query)
    (r'\bno\.?\s*of\b',   'num of'),
    (r'\bnumber\s+of\b',  'num of'),
    (r'\bno\.?\b',        'num'),
    (r'\bnr\.?\b',        'num'),
    (r'\bqty\.?\b',       'num'),
    (r'\bquantity\b',     'num'),
    (r'\bcount\s+of\b',   'num of'),
    (r'\bhighway\b',      'highway'),   # keep as-is but strip 'mpg' alias below
    (r'\bcity\b',         'city'),
    (r'\bmpg\b',          'mpg'),
    (r'\bhp\b',           'horsepower'),
    (r'\bcc\b',           'engine size'),
]

def _normalize_query_for_columns(query: str) -> str:
    """Return a version of query with abbreviations expanded for column matching."""
    q = query.lower().strip()
    for pattern, replacement in _ABBREV_SYNONYMS:
        q = re.sub(pattern, replacement, q)
    # strip punctuation that can confuse matching (periods, commas)
    q = re.sub(r'[^\w\s]', ' ', q)
    return q

def is_column_in_query(column: str, query: str) -> bool:
    column_lower = column.lower().strip()
    query_lower = query.lower().strip()

    # Helper: normalize delimiters (hyphens/underscores → spaces)
    def normalize_delim(s: str) -> str:
        return re.sub(r'[-_]', ' ', s)

    col_norm = normalize_delim(column_lower)
    query_norm_delim = normalize_delim(query_lower)
    # Also apply abbreviation expansion to query
    query_expanded = _normalize_query_for_columns(query)
    query_expanded_norm = normalize_delim(query_expanded)

    # 1. Direct substring checks
    if column_lower in query_lower:
        return True
    if col_norm in query_norm_delim:
        return True
    if col_norm in query_expanded_norm:
        return True

    # 2. All words of column present as whole words in the (expanded) query
    col_words = col_norm.split()
    for q_variant in [query_norm_delim, query_expanded_norm]:
        if col_words and all(
            re.search(r'\b' + re.escape(w) + r'\b', q_variant) for w in col_words
        ):
            return True

    # 3. Plural / singular match for single-word columns (e.g. "makes" → "make")
    query_words = re.findall(r'\b\w+\b', query_lower)
    for qw in query_words:
        if qw == column_lower:
            return True
        if qw.endswith('s') and qw[:-1] == column_lower:
            return True
        if column_lower.endswith('s') and column_lower[:-1] == qw:
            return True

    return False

def filter_text_by_query(text: str, query: str, metadata: dict) -> str:
    # 1. Get column-value pairs
    pairs = []
    if "row_dict" in metadata and isinstance(metadata["row_dict"], dict):
        pairs = list(metadata["row_dict"].items())
    else:
        # Fallback to parsing text string (e.g., for backward compatibility)
        parts = text.split(", ")
        for part in parts:
            if ": " in part:
                k, v = part.split(": ", 1)
                pairs.append((k.strip(), v.strip()))
                
    if not pairs:
        return text # Not a key-value formatted text (e.g. PDF/TXT)
        
    # 2. Find matching columns
    matched_pairs = []
    for col, val in pairs:
        if is_column_in_query(col, query):
            matched_pairs.append((col, val))
            
    # 3. If any columns matched, format and return them
    if matched_pairs:
        return ", ".join(f"{col}: {val}" for col, val in matched_pairs)
        
    # 4. Otherwise, return the original text
    return text

def classify_and_execute_csv_query(query: str, documents: list) -> dict or None:
    # 1. Find all CSV/Excel files currently indexed
    spreadsheet_files = [
        info["file_name"] for info in documents
        if info.get("file_type") in [".csv", ".xlsx", ".xls"]
    ]
    if not spreadsheet_files:
        return None

    query_lower = query.lower().strip()

    # --- Aggregation operation detection ---
    AGGREGATION_MAP = {
        "average": "mean", "avg": "mean", "mean": "mean",
        "sum": "sum", "total": "sum",
        "minimum": "min", "min": "min", "lowest": "min", "smallest": "min",
        "maximum": "max", "max": "max", "highest": "max", "largest": "max",
        "count": "count", "how many": "count", "number of": "count",
    }
    detected_agg = None
    for keyword, agg_func in AGGREGATION_MAP.items():
        if re.search(r'\b' + re.escape(keyword) + r'\b', query_lower):
            detected_agg = agg_func
            break

    # Common global (listing) indicators
    global_indicators = [
        "all", "list", "unique", "every", "fetch", "get", "show", "what are",
        "makes", "prices", "columns", "headers", "names", "values", "distinct"
    ]

    # 2. Check each spreadsheet file
    for fname in spreadsheet_files:
        file_path = UPLOAD_DIR / fname
        if not file_path.exists():
            continue

        try:
            if fname.endswith(".csv"):
                df_head = pd.read_csv(file_path, nrows=5)
            else:
                df_head = pd.read_excel(file_path, nrows=5)
            columns = df_head.columns.tolist()

            # Find which column matches the query
            matched_column = None
            for col in columns:
                if is_column_in_query(col, query):
                    matched_column = col
                    break
            if not matched_column:
                continue

            # ---- Branch A: Aggregation query ----
            if detected_agg:
                if fname.endswith(".csv"):
                    full_df = pd.read_csv(file_path)
                else:
                    full_df = pd.read_excel(file_path)

                str_df = full_df.fillna("").astype(str)
                filters = {}
                for col in columns:
                    if col == matched_column:
                        continue
                    for val in str_df[col].unique():
                        val_clean = val.strip()
                        if not val_clean or len(val_clean) < 2:
                            continue
                        if re.search(r'\b' + re.escape(val_clean.lower()) + r'\b', query_lower):
                            filters[col] = val_clean
                            break

                filtered_df = full_df.copy()
                filter_descriptions = []
                for col, val in filters.items():
                    filtered_df = filtered_df[filtered_df[col].astype(str).str.lower() == val.lower()]
                    filter_descriptions.append(f"**{col}** = '{val}'")
                filter_suffix = f" (filtered by {', '.join(filter_descriptions)})" if filter_descriptions else ""

                numeric_series = pd.to_numeric(filtered_df[matched_column], errors="coerce")
                valid_count = int(numeric_series.notna().sum())

                if valid_count == 0:
                    answer = (
                        f"The column **{matched_column}** in `{fname}` does not contain numeric data "
                        f"and cannot be aggregated{filter_suffix}."
                    )
                else:
                    if detected_agg == "mean":
                        result_val = round(float(numeric_series.mean()), 4)
                        op_label = "Average"
                    elif detected_agg == "sum":
                        result_val = round(float(numeric_series.sum()), 4)
                        op_label = "Sum"
                    elif detected_agg == "min":
                        result_val = float(numeric_series.min())
                        op_label = "Minimum"
                    elif detected_agg == "max":
                        result_val = float(numeric_series.max())
                        op_label = "Maximum"
                    else:
                        result_val = valid_count
                        op_label = "Count"

                    answer = (
                        f"**{op_label} of {matched_column}**{filter_suffix} in `{fname}`:\n\n"
                        f"## {result_val}\n\n"
                        f"*(Computed from {valid_count} valid numeric records out of {len(filtered_df)} matching rows)*"
                    )

                chunks = [{
                    "text": f"{op_label} of '{matched_column}' in {fname}{filter_suffix}: {result_val}",
                    "score": 1.0,
                    "metadata": {
                        "file_name": fname,
                        "file_type": Path(fname).suffix,
                        "location_label": f"Full Column Aggregation ({op_label})"
                    }
                }]
                return {"answer": answer, "chunks": chunks}

            # ---- Branch B: Global listing query ----
            is_global = any(indicator in query_lower for indicator in global_indicators)
            if (matched_column.lower() + "s") in query_lower:
                is_global = True
            # Also trigger for any column match that isn't already an aggregation
            if matched_column and not detected_agg:
                is_global = True

            if is_global:
                if fname.endswith(".csv"):
                    full_df = pd.read_csv(file_path)
                else:
                    full_df = pd.read_excel(file_path)
                full_df = full_df.fillna("").astype(str)

                filters = {}
                for col in columns:
                    if col == matched_column:
                        continue
                    for val in full_df[col].unique():
                        val_clean = val.strip()
                        if not val_clean or len(val_clean) < 2:
                            continue
                        if re.search(r'\b' + re.escape(val_clean.lower()) + r'\b', query_lower):
                            filters[col] = val_clean
                            break

                filtered_df = full_df
                filter_descriptions = []
                for col, val in filters.items():
                    filtered_df = filtered_df[filtered_df[col].str.lower() == val.lower()]
                    filter_descriptions.append(f"**{col}** = '{val}'")

                col_series = filtered_df[matched_column].str.strip().replace("", None).dropna()
                value_counts = col_series.value_counts().sort_index()
                filter_suffix = f" (filtered by {', '.join(filter_descriptions)})" if filter_descriptions else ""

                if value_counts.empty:
                    answer = f"I couldn't find any values for **{matched_column}** in `{fname}`{filter_suffix}."
                else:
                    # Build a table-style breakdown: value — count
                    rows = [f"- **{v}**: {c} record(s)" for v, c in value_counts.items()]
                    unique_count = len(value_counts)
                    total_count = int(value_counts.sum())
                    answer = (
                        f"**{matched_column}** values{filter_suffix} in `{fname}`:"
                        f" ({unique_count} unique values across {total_count} records)\n\n"
                        + "\n".join(rows)
                    )

                chunks = [{
                    "text": f"Sourced directly from full column '{matched_column}' of {fname}. Contains {unique_count} unique values{filter_suffix}.",
                    "score": 1.0,
                    "metadata": {
                        "file_name": fname,
                        "file_type": Path(fname).suffix,
                        "location_label": "Full Column Scan"
                    }
                }]
                return {"answer": answer, "chunks": chunks}

        except Exception as e:
            print(f"Error executing global CSV query for {fname}: {e}")

@app.post("/api/query")
async def query_assistant(request: QueryRequest):
    query = request.query.strip()
    if not query:
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
        
    try:
        # 0. Check for global CSV/Excel query first
        docs = vector_store.list_documents()
        global_result = classify_and_execute_csv_query(query, docs)
        if global_result:
            return {
                "query": query,
                "answer": global_result["answer"],
                "chunks": global_result["chunks"]
            }
            
        # 1. Embed Query
        query_embedding = get_embedding(query)
        
        # 1b. Determine if a specific file type is requested
        query_lower_type = query.lower()
        file_ext_filter = None
        if "pdf" in query_lower_type:
            file_ext_filter = ".pdf"
        elif "csv" in query_lower_type:
            file_ext_filter = ".csv"
        elif "excel" in query_lower_type or "xlsx" in query_lower_type:
            file_ext_filter = ".xlsx"
        elif "txt" in query_lower_type or "text" in query_lower_type:
            file_ext_filter = ".txt"
        elif "md" in query_lower_type or "markdown" in query_lower_type:
            file_ext_filter = ".md"
        
        # 2. Retrieve top-K chunks
        retrieved_chunks = vector_store.query(query_embedding, top_k=settings.top_k, file_ext=file_ext_filter)
        
        # 2b. Filter chunks dynamically based on query
        filtered_chunks = []
        for c in retrieved_chunks:
            filtered_text = filter_text_by_query(c["text"], query, c["metadata"])
            filtered_chunks.append({
                "text": filtered_text,
                "score": c["score"],
                "metadata": c["metadata"]
            })
            
        # 3. Generate response using filtered chunks
        answer = generate_grounded_response(query, filtered_chunks)

        # If LLM returned an error (API key issue), build a fallback answer from the chunks directly
        _llm_error_markers = (
            "error communicating",
            "api key",
            "not configured",
            "api_key_invalid",
            "unsupported llm provider",
        )
        if any(m in answer.lower() for m in _llm_error_markers):
            # Synthesize answer from the retrieved chunks without LLM
            fallback_lines = []
            seen = set()
            for c in filtered_chunks:
                txt = c["text"].strip()
                loc = c["metadata"].get("location_label", "")
                fname_c = c["metadata"].get("file_name", "")
                if txt and txt not in seen:
                    seen.add(txt)
                    fallback_lines.append(f"- {txt}  *(source: {fname_c}, {loc})*")
            if fallback_lines:
                answer = (
                    f"Here is the relevant data found in your documents for **\"{query}\"**:\n\n"
                    + "\n".join(fallback_lines[:20])
                    + ("\n\n*(Showing top 20 results — configure a valid Gemini/OpenAI API key in Settings for a summarized answer)*"
                       if len(fallback_lines) > 20 else
                       "\n\n*(Configure a valid Gemini/OpenAI API key in Settings for a summarized answer)*")
                )
            else:
                answer = "I couldn't find relevant information in the uploaded documents."

        # Formulate sanitized output
        sanitized_chunks = []
        for c in filtered_chunks:
            sanitized_chunks.append({
                "text": c["text"],
                "score": c["score"],
                "metadata": {
                    "file_name": c["metadata"].get("file_name"),
                    "file_type": c["metadata"].get("file_type"),
                    "location_label": c["metadata"].get("location_label")
                }
            })

        return {
            "query": query,
            "answer": answer,
            "chunks": sanitized_chunks
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating answer: {str(e)}")

@app.get("/api/documents")
async def list_documents():
    return vector_store.list_documents()

@app.delete("/api/documents/{filename}")
async def delete_document(filename: str):
    # Remove from index
    deleted = vector_store.delete_document(filename)
    if not deleted:
        raise HTTPException(status_code=404, detail="Document not found in database.")
        
    # Remove file from uploads directory
    file_path = UPLOAD_DIR / filename
    if file_path.exists():
        try:
            os.remove(file_path)
        except Exception as e:
            print(f"Error removing physical file {filename}: {e}")
            
    return {"success": True, "detail": f"Document {filename} deleted successfully."}

@app.get("/api/config")
async def get_config():
    # Return masked/boolean settings for key checks
    return {
        "gemini_key_set": bool(settings.gemini_key),
        "openai_key_set": bool(settings.openai_key),
        "embedding_provider": settings.embedding_provider,
        "embedding_model": settings.embedding_model,
        "llm_provider": settings.llm_provider,
        "llm_model": settings.llm_model,
        "chunk_size": settings.chunk_size,
        "chunk_overlap": settings.chunk_overlap,
        "top_k": settings.top_k
    }

@app.post("/api/config")
async def update_config(req: ConfigUpdateRequest):
    update_data = req.dict(exclude_unset=True)
    settings.update(update_data)
    return {"success": True, "detail": "Configuration updated successfully."}

# --- Serve Static Files ---

@app.get("/")
async def read_index():
    index_file = STATIC_DIR / "index.html"
    if not index_file.exists():
        return JSONResponse(
            status_code=404,
            content={"detail": "static/index.html not found. Ensure frontend is deployed."}
        )
    return FileResponse(index_file)

app.mount("/", StaticFiles(directory=str(STATIC_DIR)), name="static")
