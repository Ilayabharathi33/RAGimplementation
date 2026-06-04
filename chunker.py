import time
from typing import List, Dict, Any

def chunk_text(parsed_sections: List[Dict[str, Any]], chunk_size: int = 500, overlap: int = 50) -> List[Dict[str, Any]]:
    """
    Chunks extracted document sections into overlapping segments.
    Each section in parsed_sections typically corresponds to a page (PDF),
    a row (Excel/CSV), or the entire file (text/MD).
    
    Returns a list of chunk dicts:
    [
        {
            "text": "chunk text...",
            "metadata": {
                "file_name": "filename.ext",
                "file_type": ".pdf",
                "location_label": "Page 1",
                "chunk_index": 0,
                "timestamp": 1672531199.0
            }
        }
    ]
    """
    chunks = []
    timestamp = time.time()
    
    for section in parsed_sections:
        text = section["text"]
        metadata = section["metadata"]
        
        # Approximate tokens using word splitting:
        # In general, 1 token is about 0.75 words, or 1 word is ~1.33 tokens.
        # To hit chunk_size tokens (default 500), we target:
        # chunk_size_words = chunk_size * 0.75
        # overlap_words = overlap * 0.75
        words = text.split()
        
        chunk_size_words = max(1, int(chunk_size * 0.75))
        overlap_words = max(0, int(overlap * 0.75))
        
        # If the text is shorter than the chunk size, keep it as a single chunk
        if len(words) <= chunk_size_words:
            chunks.append({
                "text": text,
                "metadata": {
                    **metadata,
                    "chunk_index": 0,
                    "timestamp": timestamp
                }
            })
            continue
            
        # Perform overlapping sliding window split
        idx = 0
        chunk_count = 0
        while idx < len(words):
            window = words[idx : idx + chunk_size_words]
            chunk_text_str = " ".join(window)
            
            chunks.append({
                "text": chunk_text_str,
                "metadata": {
                    **metadata,
                    "chunk_index": chunk_count,
                    "timestamp": timestamp
                }
            })
            
            chunk_count += 1
            idx += (chunk_size_words - overlap_words)
            
            # Avoid infinite loop if overlap_words >= chunk_size_words
            if chunk_size_words <= overlap_words:
                break
                
    return chunks
