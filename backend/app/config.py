"""
Centralized configuration — loads secrets from .env once.
"""
import os
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_KEY: str = os.getenv("SUPABASE_SERVICE_KEY", "")
GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")

# RAG tuning knobs
CHUNK_SIZE: int = 800          # characters per chunk
CHUNK_OVERLAP: int = 200       # overlap between consecutive chunks
MATCH_THRESHOLD: float = 0.3   # minimum cosine similarity to include a chunk
MATCH_COUNT: int = 5           # top-K chunks to retrieve
