from typing import List, Dict, Any
from config import settings

GROUNDING_PROMPT = """You are a helpful, document-aware AI assistant. You answer user queries strictly based on the retrieved document context provided below.

Strict Grounding Rules:
1. Your response MUST be derived directly and only from the retrieved document context.
2. If the context does not contain the information needed to answer the question, or if the context is empty, respond EXACTLY with:
"I couldn't find relevant information in the uploaded documents."
Do not attempt to answer using pre-trained knowledge, external internet knowledge, or fabricate any facts.
3. Cite your sources directly in the text where they are used. Formulate citations in brackets with the file name and the location (page or row), for example: [report.pdf, Page 3] or [data.csv, Row 10].

Retrieved Document Context:
{context}

User Query: {query}

Answer:"""

def generate_grounded_response(query: str, retrieved_chunks: List[Dict[str, Any]], provider: str = None, key: str = None) -> str:
    """
    Generates a response using the selected LLM provider (Gemini or OpenAI).
    Enforces strict grounding rules using a system prompt and formatted context.
    """
    provider = provider or settings.llm_provider
    
    # 1. Format the context blocks with filename, location, and snippet text
    context_blocks = []
    for i, chunk in enumerate(retrieved_chunks):
        meta = chunk["metadata"]
        loc = meta.get("location_label", "Unknown Page")
        filename = meta.get("file_name", "Unknown File")
        context_blocks.append(
            f"--- [Source {i+1}]: [{filename}, {loc}] ---\n"
            f"{chunk['text'].strip()}"
        )
    
    context_str = "\n\n".join(context_blocks)
    
    if not retrieved_chunks:
        return "I couldn't find relevant information in the uploaded documents."
        
    prompt = GROUNDING_PROMPT.format(context=context_str, query=query)
    
    # 2. Invoke Selected LLM
    if provider == "gemini":
        gemini_key = key or settings.gemini_key
        if not gemini_key:
            return "Gemini API key is not configured. Please add your key in the Settings panel."
            
        try:
            import google.generativeai as genai
            genai.configure(api_key=gemini_key)
            model_name = settings.llm_model or "gemini-1.5-flash"
            model = genai.GenerativeModel(model_name)
            
            # Using low temperature for maximum determinism and grounding safety
            response = model.generate_content(
                prompt,
                generation_config=genai.types.GenerationConfig(temperature=0.0)
            )
            return response.text.strip()
        except Exception as e:
            return f"Error communicating with Gemini API: {str(e)}"
            
    elif provider == "openai":
        openai_key = key or settings.openai_key
        if not openai_key:
            return "OpenAI API key is not configured. Please add your key in the Settings panel."
            
        try:
            from openai import OpenAI
            client = OpenAI(api_key=openai_key)
            model_name = settings.llm_model or "gpt-4o-mini"
            
            response = client.chat.completions.create(
                model=model_name,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.0
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            return f"Error communicating with OpenAI API: {str(e)}"
            
    else:
        return f"Unsupported LLM provider: {provider}"
