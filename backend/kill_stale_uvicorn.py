import os
import signal
import sys

pids = [12092, 24516, 27992, 22364]
for pid in pids:
    try:
        print(f"Attempting to kill PID {pid}...")
        os.kill(pid, signal.SIGTERM)
        print(f"Successfully sent SIGTERM to PID {pid}")
    except Exception as e:
        print(f"SIGTERM to {pid} failed: {e}")
        try:
            os.kill(pid, signal.SIGABRT)
            print(f"Successfully sent SIGABRT to PID {pid}")
        except Exception as e2:
            print(f"SIGABRT to {pid} failed: {e2}")
            # Try Windows-specific taskkill command via subprocess without PID in quotes
            import subprocess
            res = subprocess.run(f"taskkill /F /PID {pid}", shell=True, capture_output=True, text=True)
            print(f"Subprocess taskkill result: stdout={res.stdout.strip()}, stderr={res.stderr.strip()}")
