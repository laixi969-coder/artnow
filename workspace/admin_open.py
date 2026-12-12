"""One-time local operator sign-in without exposing a persistent credential to the browser."""
import hashlib
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile
import urllib.request
import webbrowser

from server import folder

base = Path(__file__).resolve().parent
subprocess.run([sys.executable, str(base/'launcher.py'),'--no-open'],check=True)
home = folder()
port = int((home/'last-port').read_text())
origin = f'http://127.0.0.1:{port}'
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
with opener.open(origin+'/local/health',timeout=4) as response:
    if json.load(response)['checkout'] != hashlib.sha256(str(base).encode()).hexdigest()[:16]:
        raise SystemExit('当前服务不是此 ArtNow 工作台。')
ticket = secrets.token_urlsafe(36)
with tempfile.NamedTemporaryFile('w',dir=home,delete=False) as f:
    f.write(hashlib.sha256(ticket.encode()).hexdigest())
os.replace(f.name,home/'.operator-ticket')
webbrowser.open(origin+'/ops/enter/'+ticket+('#settings' if '--settings' in sys.argv else ''))
