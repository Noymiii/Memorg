import os
import sys

pids = [12092, 24516, 27992, 22364]
for pid in pids:
    try:
        # Check if process exists on Windows
        import ctypes
        PROCESS_QUERY_INFORMATION = 0x0400
        PROCESS_VM_READ = 0x0010
        handle = ctypes.windll.kernel32.OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_VM_READ, False, pid)
        if handle:
            print(f"PID {pid} exists and is openable.")
            ctypes.windll.kernel32.CloseHandle(handle)
        else:
            print(f"PID {pid} cannot be opened (Access Denied or Not Found).")
    except Exception as e:
        print(f"Error checking {pid}: {e}")
