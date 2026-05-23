import subprocess
import time
import requests
import sys

def debug_server():
    print("Starting uvicorn in subprocess...")
    # Start uvicorn with reload disabled so it is simple and doesn't spawn child processes
    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8085"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        bufsize=1
    )
    
    # Wait for startup
    time.sleep(3)
    
    try:
        print("Sending request to port 8085...")
        r = requests.post(
            "http://127.0.0.1:8085/query",
            json={"question": "test query"}
        )
        print("Response Status:", r.status_code)
        print("Response Text:", r.text)
        
    except Exception as e:
        print("Request failed:", e)
        
    finally:
        print("Terminating uvicorn...")
        proc.terminate()
        try:
            stdout, stderr = proc.communicate(timeout=5)
            print("\n=== Uvicorn STDOUT ===")
            print(stdout)
            print("\n=== Uvicorn STDERR ===")
            print(stderr)
        except subprocess.TimeoutExpired:
            proc.kill()
            stdout, stderr = proc.communicate()
            print("\n=== Uvicorn STDOUT ===")
            print(stdout)
            print("\n=== Uvicorn STDERR ===")
            print(stderr)

if __name__ == "__main__":
    debug_server()
