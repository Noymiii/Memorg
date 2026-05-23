"""
MemOrg FastAPI Backend — Core RAG API

Routes:
  POST /upload     → Ingest a document (PDF/TXT) into the vector store
  POST /query      → Ask a question against the knowledge base
  GET  /documents  → List all uploaded documents
  DELETE /documents/{id} → Remove a document and its chunks
"""
import time
import traceback
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.services.supabase_client import supabase
from app.services.gemini import embed_text, embed_texts, embed_query, generate_answer
from app.services.chunker import extract_text, chunk_text
from app.config import MATCH_THRESHOLD, MATCH_COUNT

# ---------------------------------------------------------------------------
# App setup
# ---------------------------------------------------------------------------

app = FastAPI(title="MemOrg API", version="0.1.0")

# Allow Next.js frontend (dev) to call us
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class QueryRequest(BaseModel):
    question: str


class QueryResponse(BaseModel):
    answer: str
    sources: list[dict]
    duration_ms: int


# ---------------------------------------------------------------------------
# POST /upload — Document Ingestion Pipeline
# ---------------------------------------------------------------------------

@app.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    """
    Full ingestion pipeline:
    1. Validate file type
    2. Extract text
    3. Chunk text
    4. Generate embeddings via Gemini
    5. Store document + chunks in Supabase
    """
    # Step 1: Validate
    filename = file.filename or "unknown"
    ext = filename.rsplit(".", 1)[-1].lower()
    if ext not in ("pdf", "txt"):
        raise HTTPException(status_code=400, detail="Only PDF and TXT files are supported.")

    try:
        file_bytes = await file.read()
        file_size = len(file_bytes)

        # Step 2: Extract raw text
        raw_text = extract_text(file_bytes, filename)
        if not raw_text.strip():
            raise HTTPException(status_code=400, detail="No text could be extracted from the file.")

        # Step 3: Chunk text
        chunks = chunk_text(raw_text)

        # Step 4: Create document record in Supabase
        doc_result = supabase.table("documents").insert({
            "filename": filename,
            "file_type": ext,
            "file_size_bytes": file_size,
            "chunk_count": len(chunks),
        }).execute()

        doc_id = doc_result.data[0]["id"]

        # Step 5: Embed chunks in a single batch and bulk insert them into Supabase
        embeddings = embed_texts(chunks)
        
        chunks_to_insert = [
            {
                "document_id": doc_id,
                "content": chunk,
                "chunk_index": i,
                "embedding": emb,
            }
            for i, (chunk, emb) in enumerate(zip(chunks, embeddings))
        ]
        
        if chunks_to_insert:
            supabase.table("document_chunks").insert(chunks_to_insert).execute()

        return {
            "message": "Document uploaded and processed successfully.",
            "document_id": doc_id,
            "filename": filename,
            "chunk_count": len(chunks),
            "text_length": len(raw_text),
        }

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {str(e)}")


# ---------------------------------------------------------------------------
# POST /query — RAG Retrieval + Generation
# ---------------------------------------------------------------------------

@app.post("/query", response_model=QueryResponse)
async def query_knowledge_base(req: QueryRequest):
    """
    RAG pipeline:
    1. Embed the user's question
    2. Vector similarity search in Supabase (pgvector)
    3. Pass retrieved chunks to Gemini for grounded answer
    """
    start = time.time()

    try:
        # Step 1: Embed the query
        query_vector = embed_query(req.question)

        # Step 2: Call the match_chunks SQL function for similarity search
        result = supabase.rpc("match_chunks", {
            "query_embedding": query_vector,
            "match_threshold": MATCH_THRESHOLD,
            "match_count": MATCH_COUNT,
        }).execute()

        matched_chunks = result.data or []

        # If no relevant chunks found, return early
        if not matched_chunks:
            return QueryResponse(
                answer="I couldn't find any relevant information in the uploaded documents. Try uploading more documents or rephrasing your question.",
                sources=[],
                duration_ms=int((time.time() - start) * 1000),
            )

        # Step 3: Build context and generate answer
        context_texts = [chunk["content"] for chunk in matched_chunks]
        answer = generate_answer(req.question, context_texts)

        # Build source references for the frontend
        sources = [
            {
                "chunk_id": chunk["id"],
                "document_id": chunk["document_id"],
                "similarity": round(chunk["similarity"], 3),
                "preview": chunk["content"][:150] + "...",
            }
            for chunk in matched_chunks
        ]

        duration_ms = int((time.time() - start) * 1000)

        return QueryResponse(
            answer=answer,
            sources=sources,
            duration_ms=duration_ms,
        )

    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Query failed: {str(e)}")


# ---------------------------------------------------------------------------
# GET /documents — List all uploaded documents
# ---------------------------------------------------------------------------

@app.get("/documents")
async def list_documents():
    """Return all documents, newest first."""
    try:
        result = supabase.table("documents") \
            .select("*") \
            .order("created_at", desc=True) \
            .execute()
        return {"documents": result.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------------------------------------------------------------------------
# DELETE /documents/{id} — Remove a document and all its chunks
# ---------------------------------------------------------------------------

@app.delete("/documents/{doc_id}")
async def delete_document(doc_id: str):
    """Delete a document and cascade-delete its chunks."""
    try:
        supabase.table("documents").delete().eq("id", doc_id).execute()
        return {"message": "Document deleted successfully."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------

@app.get("/health")
async def health():
    return {"status": "ok", "service": "memorg-api"}
