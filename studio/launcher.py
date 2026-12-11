"""Locate the local studio or start it, then open its workspace."""
import argparse
import os
import socket
import subprocess
import sys
import time
import urllib.request
import webbrowser
from pathlib import Path

from server import default_folder

ROOT = Path(__file__).resolve().parent
MARKER = b'<meta name="application-name" content="ARTNOW">'
def studio_url(port):
    return f"http://127.0.0.1:{port}/"

def running(port):
    try:
        with urllib.request.urlopen(studio_url(port), timeout=.55) as response:
            return MARKER in response.read(1700)
    except (OSError, ValueError):
        return False

def main():
    parser = argparse.ArgumentParser(description="Start ARTNOW")
    parser.add_argument("--no-open", action="store_true")
    args = parser.parse_args()
    folder = default_folder()
    folder.mkdir(parents=True, exist_ok=True)
    marker = folder / "last-port"
    try:
        saved = int(marker.read_text().strip())
    except (OSError, ValueError):
        saved = 8765
    port = next((p for p in dict.fromkeys((saved, 8765)) if 0 < p < 65536 and running(p)), None)
    if port is None:
        with socket.socket() as probe:
            try:
                probe.bind(("127.0.0.1", 8765))
            except OSError:
                probe.bind(("127.0.0.1", 0))
            port = probe.getsockname()[1]
        log_path = folder / "studio.log"
        with log_path.open("ab") as log:
            process = subprocess.Popen(
                [sys.executable, "-u", str(ROOT / "server.py"), "--port", str(port), "--data-dir", str(folder)],
                stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True,
                env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"})
        for _ in range(50):
            if running(port):
                break
            if process.poll() is not None:
                raise SystemExit(f"工作台启动失败。详情见 {log_path}")
            time.sleep(.08)
        else:
            raise SystemExit(f"工作台尚未就绪。详情见 {log_path}")
    marker.write_text(str(port))
    url = studio_url(port)
    print(url)
    if not args.no_open:
        webbrowser.open(url)

if __name__ == "__main__":
    main()
