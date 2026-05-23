"""
Gemini API helpers — embedding + generation.

Embedding model:  models/gemini-embedding-001  (truncated to 768-dim)
Generation model: gemini-1.5-flash             (fast, cheap)
"""
import google.generativeai as genai
from app.config import GEMINI_API_KEY

genai.configure(api_key=GEMINI_API_KEY)

# We truncate to 768 dims to stay compatible with pgvector indexing limits
EMBEDDING_DIMS = 768

# ---------------------------------------------------------------------------
# Embedding
# ---------------------------------------------------------------------------

def embed_text(text: str) -> list[float]:
    """Embed a single text string → 768-dim float vector."""
    result = genai.embed_content(
        model="models/gemini-embedding-001",
        content=text,
        output_dimensionality=EMBEDDING_DIMS,
    )
    return result["embedding"]


def embed_texts(texts: list[str]) -> list[list[float]]:
    """Embed a list of text strings → list of 768-dim float vectors."""
    if not texts:
        return []
    result = genai.embed_content(
        model="models/gemini-embedding-001",
        content=texts,
        output_dimensionality=EMBEDDING_DIMS,
    )
    return result["embedding"]


def embed_query(text: str) -> list[float]:
    """Embed a user query → 768-dim float vector."""
    result = genai.embed_content(
        model="models/gemini-embedding-001",
        content=text,
        output_dimensionality=EMBEDDING_DIMS,
    )
    return result["embedding"]


# ---------------------------------------------------------------------------
# Generation (RAG answer synthesis)
# ---------------------------------------------------------------------------

_gen_model = genai.GenerativeModel("gemini-2.5-flash")

def generate_answer(query: str, context_chunks: list[str]) -> str:
    """
    Given a user query and retrieved context chunks,
    synthesize a grounded answer. The prompt forces the model
    to ONLY use the provided context — no hallucination.
    """
    context_block = "\n\n---\n\n".join(context_chunks)

    prompt = f"""You are MemOrg, an AI assistant for student organizations.
Your ONLY job is to answer the user's question using ONLY the context provided below.

RULES:
- Answer ONLY based on the provided context. Do NOT use outside knowledge.
- If the context does not contain enough information to answer, say:
  "I couldn't find that information in the uploaded documents."
- Be concise, specific, and cite which document or section the info came from when possible.
- Format your response with markdown for readability.

CONTEXT (from uploaded organizational documents):
{context_block}

USER QUESTION:
{query}

ANSWER:"""

    response = _gen_model.generate_content(prompt)
    return response.text
