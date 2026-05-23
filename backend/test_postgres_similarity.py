from app.services.gemini import embed_query
from app.services.supabase_client import supabase
import json

def test():
    # Get query embedding
    query = "When was MemOrg created and what is its stack?"
    q_vector = embed_query(query)
    
    # Execute raw SQL query using RPC or direct SELECT if we can. 
    # Since we can't run raw SQL SELECT with parameters easily through PostgREST client, 
    # we can run it via supabase.rpc using a custom wrapper or just check the match_chunks RPC.
    
    # Wait, let's call match_chunks with threshold -1.0 on the existing chunk in DB
    # (id: 6fad53ac-017b-473d-9521-5cf7113a1b49)
    print("Calling match_chunks RPC with query vector...")
    res = supabase.rpc("match_chunks", {
        "query_embedding": q_vector,
        "match_threshold": -1.0,
        "match_count": 5
    }).execute()
    print("RPC Result:", res.data)

if __name__ == "__main__":
    test()
