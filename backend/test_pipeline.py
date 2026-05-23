import os
import requests

def test_pipeline():
    print("Creating test document...")
    test_content = """
    MemOrg is a RAG-based knowledge management system for student organizations.
    It was created during a hackathon in May 2026.
    The developers are working on pair programming to build a robust MVP.
    The primary stack is Next.js, FastAPI, Supabase, and Google Gemini.
    """
    
    with open("hackathon_test.txt", "w", encoding="utf-8") as f:
        f.write(test_content)
        
    try:
        # 1. Test /upload
        print("Uploading test document to backend...")
        with open("hackathon_test.txt", "rb") as f:
            r = requests.post("http://localhost:8080/upload", files={"file": f})
        
        print("Upload Status:", r.status_code)
        print("Upload Response:", r.json())
        assert r.status_code == 200, "Upload failed"
        
        doc_id = r.json()["document_id"]
        
        # 2. Test /query
        print("\nQuerying backend...")
        r = requests.post(
            "http://localhost:8080/query",
            json={"question": "When was MemOrg created and what is its stack?"}
        )
        print("Query Status:", r.status_code)
        print("Query Response:", r.json())
        assert r.status_code == 200, "Query failed"
        
        # 3. Clean up document in DB
        print("\nDeleting test document...")
        r = requests.delete(f"http://localhost:8080/documents/{doc_id}")
        print("Delete Status:", r.status_code)
        print("Delete Response:", r.json())
        
    finally:
        if os.path.exists("hackathon_test.txt"):
            os.remove("hackathon_test.txt")

if __name__ == "__main__":
    test_pipeline()
