import os
import json
from pathlib import Path
from dotenv import load_dotenv

# Load server environment variables if present
load_dotenv()

BASE_DIR = Path(__file__).parent.resolve()
DATA_DIR = BASE_DIR / "data"
UPLOAD_DIR = DATA_DIR / "uploads"
DB_PATH = DATA_DIR / "vector_store.json"
CONFIG_PATH = DATA_DIR / "config.json"

# Create directories
DATA_DIR.mkdir(exist_ok=True)
UPLOAD_DIR.mkdir(exist_ok=True)

class Settings:
    def __init__(self):
        self.openai_key = os.getenv("OPENAI_API_KEY", "")
        self.gemini_key = os.getenv("GEMINI_API_KEY", "")
        self.embedding_provider = "local"  # "local", "gemini", "openai"
        self.embedding_model = "all-MiniLM-L6-v2"
        self.llm_provider = "gemini"  # "gemini", "openai"
        self.llm_model = "gemini-1.5-flash"
        self.chunk_size = 500
        self.chunk_overlap = 50
        self.top_k = 5
        self.load_persisted_config()

    def load_persisted_config(self):
        if CONFIG_PATH.exists():
            try:
                with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.openai_key = data.get("openai_key", self.openai_key)
                    self.gemini_key = data.get("gemini_key", self.gemini_key)
                    self.embedding_provider = data.get("embedding_provider", self.embedding_provider)
                    self.embedding_model = data.get("embedding_model", self.embedding_model)
                    self.llm_provider = data.get("llm_provider", self.llm_provider)
                    self.llm_model = data.get("llm_model", self.llm_model)
                    self.chunk_size = int(data.get("chunk_size", self.chunk_size))
                    self.chunk_overlap = int(data.get("chunk_overlap", self.chunk_overlap))
                    self.top_k = int(data.get("top_k", self.top_k))
            except Exception as e:
                print(f"Error loading persisted config: {e}")

    def save_config(self):
        data = {
            "openai_key": self.openai_key,
            "gemini_key": self.gemini_key,
            "embedding_provider": self.embedding_provider,
            "embedding_model": self.embedding_model,
            "llm_provider": self.llm_provider,
            "llm_model": self.llm_model,
            "chunk_size": self.chunk_size,
            "chunk_overlap": self.chunk_overlap,
            "top_k": self.top_k
        }
        try:
            with open(CONFIG_PATH, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=4, ensure_ascii=False)
        except Exception as e:
            print(f"Error saving config: {e}")

    def update(self, new_settings: dict):
        if "openai_key" in new_settings:
            self.openai_key = new_settings["openai_key"]
        if "gemini_key" in new_settings:
            self.gemini_key = new_settings["gemini_key"]
        if "embedding_provider" in new_settings:
            self.embedding_provider = new_settings["embedding_provider"]
        if "embedding_model" in new_settings:
            self.embedding_model = new_settings["embedding_model"]
        if "llm_provider" in new_settings:
            self.llm_provider = new_settings["llm_provider"]
        if "llm_model" in new_settings:
            self.llm_model = new_settings["llm_model"]
        if "chunk_size" in new_settings:
            self.chunk_size = int(new_settings["chunk_size"])
        if "chunk_overlap" in new_settings:
            self.chunk_overlap = int(new_settings["chunk_overlap"])
        if "top_k" in new_settings:
            self.top_k = int(new_settings["top_k"])
        self.save_config()

settings = Settings()
