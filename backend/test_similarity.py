import os
import requests
from app.services.supabase_client import supabase

def test_similarity():
    test_content = """
    MemOrg is a RAG-based knowledge management system for student organizations.
    It was created during a hackathon in May 2026.
    The developers are working on pair programming to build a robust MVP.
    The primary stack is Next.js, FastAPI, Supabase, and Google Gemini.
    """
    
    with open("hackathon_test.txt", "w", encoding="utf-8") as f:
        f.write(test_content)
        
    try:
        # 1. Upload
        print("Uploading...")
        with open("hackathon_test.txt", "rb") as f:
            r = requests.post("http://localhost:8080/upload", files={"file": f})
        doc_id = r.json()["document_id"]
        print("Uploaded doc_id:", doc_id)
        
        # 2. Let's see what is stored in the database
        res = supabase.table("document_chunks").select("id, content, embedding").eq("document_id", doc_id).execute()
        chunks = res.data or []
        print(f"Chunks in DB: {len(chunks)}")
        if chunks:
            emb = chunks[0]["embedding"]
            # Print first 5 dimensions of the embedding
            print("First 5 embedding dimensions:", emb[:5])
            print("Embedding dimension count:", len(emb))
            
        # 3. Query with different thresholds
        for threshold in [0.0, 0.1, 0.2, 0.3, 0.5]:
            print(f"\nQuerying with threshold {threshold}...")
            r = requests.post(
                "http://localhost:8080/query",
                json={"question": "When was MemOrg created?"}
            )
            print("Query Response:", r.json())
            
        # Clean up
        requests.delete(f"http://localhost:8080/documents/{doc_id}")
        
    finally:
        if os.path.exists("hackathon_test.txt"):
            os.remove("hackathon_test.txt")

if __name__ == "__main__":
    test_similarity()
