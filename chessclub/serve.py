#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import os
import subprocess
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
PORT = 8064


def main():
    global PORT
    if len(sys.argv) > 1:
        try:
            PORT = int(sys.argv[1])
        except ValueError:
            pass

    oxiserver = str(BASE_DIR / ".venv" / "bin" / "oxiserver")
    print(f"\033[2J\033[HRunning chess server process (PID {os.getpid()}) at 0.0.0.0:{PORT}\n\n")
    try:
        subprocess.run([oxiserver, "app:app", f"--port={PORT}", "--dev"], cwd=BASE_DIR)
    except KeyboardInterrupt:
        print(f"\n\nChess server (PID {os.getpid()}) exiting now...")
    except Exception as exc:
        print(f"\n\nERROR: {exc} has occurred. Process exiting now.")
    finally:
        print("Bye for now!\n\n")


if __name__ == "__main__":
    main()
