from app.services.gemini import embed_query

def generate_sql():
    query = "When was MemOrg created and what is its stack?"
    q_vector = embed_query(query)
    
    # Format the vector as a PostgreSQL array/vector string: [x1, x2, ...]
    vector_str = "[" + ",".join(map(str, q_vector)) + "]"
    
    sql = f"""
    SELECT 
      id, 
      1 - (embedding <=> '{vector_str}'::vector) as similarity,
      embedding <=> '{vector_str}'::vector as distance
    FROM public.document_chunks;
    """
    
    with open("query_similarity.sql", "w") as f:
        f.write(sql)
    print("SQL written to query_similarity.sql")

if __name__ == "__main__":
    generate_sql()
