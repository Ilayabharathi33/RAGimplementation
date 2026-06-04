import numpy as np
from typing import List
from config import settings

# Lazy loading wrappers to avoid slow startup and import errors
_local_model = None

def get_local_model():
    global _local_model
    if _local_model is None:
        try:
            from sentence_transformers import SentenceTransformer
            # Using a fast, lightweight, and high quality model (all-MiniLM-L6-v2 is ~90MB)
            _local_model = SentenceTransformer("all-MiniLM-L6-v2")
        except ImportError:
            raise ImportError(
                "sentence-transformers is not installed. "
                "Please run `pip install sentence-transformers torch` or configure Gemini/OpenAI embeddings in Settings."
            )
    return _local_model

def get_embedding(text: str, provider: str = None, key: str = None) -> List[float]:
    """
    Computes embedding for a single text query or document chunk.
    """
    provider = provider or settings.embedding_provider
    
    # 1. Local Embeddings (Sentence Transformers)
    if provider == "local":
        model = get_local_model()
        vector = model.encode(text)
        return vector.tolist()
        
    # 2. Gemini Embeddings
    elif provider == "gemini":
        gemini_key = key or settings.gemini_key
        if not gemini_key:
            raise ValueError("Gemini API key is not configured. Please add it in Settings.")
        import google.generativeai as genai
        genai.configure(api_key=gemini_key)
        response = genai.embed_content(
            model="models/text-embedding-004",
            content=text,
            task_type="retrieval_document"
        )
        return response["embedding"]
        
    # 3. OpenAI Embeddings
    elif provider == "openai":
        openai_key = key or settings.openai_key
        if not openai_key:
            raise ValueError("OpenAI API key is not configured. Please add it in Settings.")
        from openai import OpenAI
        client = OpenAI(api_key=openai_key)
        response = client.embeddings.create(
            model="text-embedding-3-small",
            input=[text]
        )
        return response.data[0].embedding
        
    else:
        raise ValueError(f"Unknown embedding provider: {provider}")

def get_embeddings(texts: List[str], provider: str = None, key: str = None) -> List[List[float]]:
    """
    Computes embeddings for a batch of text segments.
    """
    provider = provider or settings.embedding_provider
    
    if not texts:
        return []
        
    if provider == "local":
        model = get_local_model()
        vectors = model.encode(texts)
        return vectors.tolist()
        
    elif provider == "gemini":
        gemini_key = key or settings.gemini_key
        if not gemini_key:
            raise ValueError("Gemini API key is not configured. Please add it in Settings.")
        import google.generativeai as genai
        genai.configure(api_key=gemini_key)
        
        # Batch embedding in Gemini (support list of inputs)
        response = genai.embed_content(
            model="models/text-embedding-004",
            content=texts,
            task_type="retrieval_document"
        )
        return response["embedding"]
        
    elif provider == "openai":
        openai_key = key or settings.openai_key
        if not openai_key:
            raise ValueError("OpenAI API key is not configured. Please add it in Settings.")
        from openai import OpenAI
        client = OpenAI(api_key=openai_key)
        response = client.embeddings.create(
            model="text-embedding-3-small",
            input=texts
        )
        return [item.embedding for item in response.data]
        
    else:
        raise ValueError(f"Unknown embedding provider: {provider}")
