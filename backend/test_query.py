import sys
import os
import traceback

# Add app to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.services.gemini import embed_query, generate_answer
from app.services.supabase_client import supabase
from app.config import MATCH_THRESHOLD, MATCH_COUNT

def test():
    try:
        print("Embedding query...")
        query_vector = embed_query("Who is Gerson?")
        print("Query vector length:", len(query_vector))
        
        print("Calling match_chunks RPC...")
        result = supabase.rpc("match_chunks", {
            "query_embedding": query_vector,
            "match_threshold": MATCH_THRESHOLD,
            "match_count": MATCH_COUNT,
        }).execute()
        
        print("Result metadata:", result)
        matched_chunks = result.data or []
        print(f"Matched {len(matched_chunks)} chunks.")
        for i, chunk in enumerate(matched_chunks):
            print(f"\nChunk {i} (Similarity: {chunk.get('similarity')}):")
            print(chunk.get('content')[:200])
            
    except Exception as e:
        traceback.print_exc()

if __name__ == "__main__":
    test()
