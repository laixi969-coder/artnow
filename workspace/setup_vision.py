"""Download the two official Qwen3-VL GGUF files into ArtNow's model cache."""
import hashlib
import os
from pathlib import Path
import shutil
import sys
import tempfile
import urllib.request

FILES = {
    "Qwen3VL-2B-Instruct-Q4_K_M.gguf": "089d75c52f4b7ffc56ba998ffc50aae89fcafc755f9e7208aacca281dca6c2ae",
    "mmproj-Qwen3VL-2B-Instruct-Q8_0.gguf": "f9a68fabba69c3b81e153367b2c7521030b0fa8bb0de400c9599c8e6725f9c82",
}
URL = "https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct-GGUF/resolve/main/"


def install():
    if not shutil.which("llama-server"):
        raise SystemExit("请先安装 llama.cpp，确认可以运行 llama-server。")
    base = (Path.home() / 'Library/Application Support/ArtNow Workbench' if sys.platform == 'darwin'
            else Path(os.environ.get('XDG_DATA_HOME', Path.home()/'.local/share')) / 'artnow-workbench')
    folder = Path(os.environ.get('ARTNOW_MODEL_DIR') or base / 'models')
    folder.mkdir(parents=True, exist_ok=True)
    for name, digest in FILES.items():
        target = folder / name
        if target.is_file():
            with target.open('rb') as f:
                if hashlib.file_digest(f, 'sha256').hexdigest() == digest:
                    print('已校验', target)
                    continue
        print('正在下载', name, flush=True)
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            path = Path(tmp) / name
            with urllib.request.urlopen(URL + name + '?download=true', timeout=90) as src, path.open('wb') as out:
                shutil.copyfileobj(src, out)
            with path.open('rb') as f:
                if hashlib.file_digest(f, 'sha256').hexdigest() != digest:
                    raise SystemExit('文件校验失败，请重新下载。')
            path.replace(target)
            print('已安装', target)


if __name__ == '__main__':
    install()
