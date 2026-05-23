import requests
from app.services.gemini import embed_query
from app.services.supabase_client import supabase

def get_similarity():
    test_content = """
    MemOrg is a RAG-based knowledge management system for student organizations.
    It was created during a hackathon in May 2026.
    The developers are working on pair programming to build a robust MVP.
    The primary stack is Next.js, FastAPI, Supabase, and Google Gemini.
    """
    
    with open("similarity_test.txt", "w", encoding="utf-8") as f:
        f.write(test_content)
        
    try:
        # 1. Upload
        print("Uploading document...")
        with open("similarity_test.txt", "rb") as f:
            r = requests.post("http://localhost:8080/upload", files={"file": f})
        doc_id = r.json()["document_id"]
        print("Uploaded doc_id:", doc_id)
        
        # 2. Get query embedding
        query = "When was MemOrg created and what is its stack?"
        print(f"Embedding query: '{query}'")
        q_vector = embed_query(query)
        
        # 3. Fetch all chunks and calculate similarity manually in Python or print them
        res = supabase.table("document_chunks").select("id, content, embedding").eq("document_id", doc_id).execute()
        chunks = res.data or []
        print(f"Total chunks found: {len(chunks)}")
        
        import json
        import math
        
        for chunk in chunks:
            # Parse embedding
            emb = chunk["embedding"]
            if isinstance(emb, str):
                emb = json.loads(emb)
            
            # Pure Python Cosine Similarity
            dot = sum(x * y for x, y in zip(emb, q_vector))
            norm_a = math.sqrt(sum(x * x for x in emb))
            norm_b = math.sqrt(sum(x * x for x in q_vector))
            cos_sim = dot / (norm_a * norm_b) if norm_a and norm_b else 0.0
            print(f"Chunk content: {chunk['content'].strip()}")
            print(f"Dot product: {dot}")
            print(f"Norm A: {norm_a}, Norm B: {norm_b}")
            print(f"Cosine Similarity: {cos_sim}")
            
        # 4. Try RPC directly
        print("\nCalling match_chunks RPC via Supabase client...")
        rpc_res = supabase.rpc("match_chunks", {
            "query_embedding": q_vector,
            "match_threshold": -1.0,  # Set threshold to -1 to get all matches
            "match_count": 5
        }).execute()
        print("RPC Result:", rpc_res.data)
        
        # Clean up
        requests.delete(f"http://localhost:8080/documents/{doc_id}")
        
    finally:
        import os
        if os.path.exists("similarity_test.txt"):
            os.remove("similarity_test.txt")

if __name__ == "__main__":
    get_similarity()
