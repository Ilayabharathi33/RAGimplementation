import fitz  # PyMuPDF
import pandas as pd
from typing import List, Dict, Any
from pathlib import Path
import io

def parse_file(file_path: Path, filename: str) -> List[Dict[str, Any]]:
    """
    Parses a file based on its extension.
    Returns a list of dicts, where each dict represents a page/section of content:
    [
        {
            "text": "content text...",
            "metadata": {
                "file_name": "filename.ext",
                "file_type": ".pdf",
                "location_label": "Page 1"  # Page or Row indicator
            }
        }
    ]
    """
    ext = file_path.suffix.lower()
    
    # 1. Accepted file types validation
    if ext not in [".pdf", ".xlsx", ".xls", ".csv", ".txt", ".md"]:
        raise ValueError("Unsupported file type. Please upload a PDF, Excel, or text file.")
        
    results = []
    
    try:
        if ext == ".pdf":
            # PDF parser using PyMuPDF
            doc = fitz.open(file_path)
            for page_num in range(len(doc)):
                page = doc.load_page(page_num)
                text = page.get_text().strip()
                if text:
                    results.append({
                        "text": text,
                        "metadata": {
                            "file_name": filename,
                            "file_type": ext,
                            "location_label": f"Page {page_num + 1}"
                        }
                    })
            doc.close()
            
        elif ext in [".csv", ".xlsx", ".xls"]:
            # Excel/CSV parser using pandas
            if ext == ".csv":
                df = pd.read_csv(file_path)
            else:
                df = pd.read_excel(file_path)
                
            # Fill NaN values with empty string
            df = df.fillna("")
            
            # Format rows to preserve column context
            headers = df.columns.tolist()
            for index, row in df.iterrows():
                row_str_parts = []
                for col in headers:
                    val = str(row[col]).strip()
                    if val:
                        row_str_parts.append(f"{col}: {val}")
                row_text = ", ".join(row_str_parts)
                
                if row_text.strip():
                    results.append({
                        "text": row_text,
                        "metadata": {
                            "file_name": filename,
                            "file_type": ext,
                            "location_label": f"Row {index + 1}",
                            "row_dict": {col: str(row[col]).strip() for col in headers if str(row[col]).strip()}
                        }
                    })
                    
        elif ext in [".txt", ".md"]:
            # Text/Markdown parser
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                content = f.read().strip()
                
            if content:
                # Text files don't have pages, we treat them as a single document source
                # Chunker will split it up into parts, keeping the same location label
                results.append({
                    "text": content,
                    "metadata": {
                        "file_name": filename,
                        "file_type": ext,
                        "location_label": "Entire Document"
                    }
                })
                
    except Exception as e:
        raise RuntimeError(f"Error parsing file: {str(e)}")
        
    return results
