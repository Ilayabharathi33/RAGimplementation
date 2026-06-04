import json
import numpy as np
from typing import List, Dict, Any
from config import DB_PATH

class VectorStore:
    def __init__(self):
        self.db_path = DB_PATH
        # Database schema:
        # {
        #     "documents": { "filename": { "file_name": str, "file_type": str, "timestamp": float } },
        #     "chunks": [ { "text": str, "embedding": List[float], "metadata": dict } ]
        # }
        self.data = {"documents": {}, "chunks": []}
        self.load()

    def load(self):
        if self.db_path.exists():
            try:
                with open(self.db_path, "r", encoding="utf-8") as f:
                    self.data = json.load(f)
            except Exception as e:
                print(f"Error loading vector store: {e}")
                self.data = {"documents": {}, "chunks": []}

    def save(self):
        try:
            with open(self.db_path, "w", encoding="utf-8") as f:
                json.dump(self.data, f, ensure_ascii=False, indent=2)
        except Exception as e:
            print(f"Error saving vector store: {e}")

    def add_document(self, filename: str, file_type: str, chunks: List[Dict[str, Any]], embeddings: List[List[float]]):
        """
        Adds a parsed document and its text chunks with pre-computed embeddings to the index.
        """
        # Save document metadata
        timestamp = chunks[0]["metadata"]["timestamp"] if chunks else 0.0
        self.data["documents"][filename] = {
            "file_name": filename,
            "file_type": file_type,
            "timestamp": timestamp,
            "chunk_count": len(chunks)
        }
        
        # Add chunks with embeddings
        for chunk, embedding in zip(chunks, embeddings):
            self.data["chunks"].append({
                "text": chunk["text"],
                "embedding": embedding,
                "metadata": chunk["metadata"]
            })
            
        self.save()

    def delete_document(self, filename: str) -> bool:
        """
        Removes all chunks and metadata associated with a document from the index.
        """
        if filename not in self.data["documents"]:
            return False
            
        # Delete document record
        del self.data["documents"][filename]
        
        # Filter out chunks matching filename
        self.data["chunks"] = [
            chunk for chunk in self.data["chunks"] 
            if chunk["metadata"]["file_name"] != filename
        ]
        
        self.save()
        return True

    def list_documents(self) -> List[Dict[str, Any]]:
        """
        Returns list of indexed documents.
        """
        return list(self.data["documents"].values())

    def clear(self):
        """
        Clears all indexing data.
        """
        self.data = {"documents": {}, "chunks": []}
        self.save()

    def query(self, query_embedding: List[float], top_k: int = 5, file_ext: str = None) -> List[Dict[str, Any]]:
        """
        Queries the database for top-K matching chunks using Cosine Similarity.
        If file_ext is provided, filters the chunks to only search within that file type.
        """
        chunks = self.data["chunks"]
        if file_ext:
            chunks = [c for c in chunks if c["metadata"].get("file_type", "").lower() == file_ext.lower()]
            
        if not chunks:
            return []
            
        # Convert list of embeddings to numpy array
        embeddings_matrix = np.array([chunk["embedding"] for chunk in chunks])  # shape: (N, D)
        query_vector = np.array(query_embedding)  # shape: (D,)
        
        # Check dimensions match
        if embeddings_matrix.shape[1] != query_vector.shape[0]:
            print(f"Dimension mismatch: db has {embeddings_matrix.shape[1]}, query has {query_vector.shape[0]}")
            return []
            
        # Calculate dot products
        dot_products = np.dot(embeddings_matrix, query_vector)
        
        # Calculate norms
        norms_matrix = np.linalg.norm(embeddings_matrix, axis=1)
        norm_query = np.linalg.norm(query_vector)
        
        # Handle zero divisions gracefully
        norms_matrix = np.where(norms_matrix == 0, 1e-9, norms_matrix)
        norm_query = 1e-9 if norm_query == 0 else norm_query
        
        # Cosine similarity
        similarities = dot_products / (norms_matrix * norm_query)
        
        # Get top-K indices
        top_indices = np.argsort(similarities)[::-1][:top_k]
        
        results = []
        for idx in top_indices:
            score = float(similarities[idx])
            chunk = chunks[idx]
            results.append({
                "text": chunk["text"],
                "metadata": chunk["metadata"],
                "score": score
            })
            
        return results

# Global single-instance
vector_store = VectorStore()

