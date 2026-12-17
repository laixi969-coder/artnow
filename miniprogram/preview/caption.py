"""Local-only model adapter. No external model selection or API key access."""
import base64
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root.parent / "artnow-workbench" / "whole"))
from image_copy import MODEL, PROJECTOR, infer, prompt_for, MODEL_ERRORS
from operations import agent
from quick_copy import suggest

raw = sys.stdin.buffer.read()
if sys.argv[1:2] == ["design"]:
    from operations.design import review
    print(json.dumps(review(json.loads(raw)), ensure_ascii=False))
    sys.exit(0)

models = Path(os.environ.get("ARTNOW_MODEL_DIR") or Path.home() / "Library/Application Support/ArtNow Workbench/models")
cli = shutil.which("llama-server") or "/opt/homebrew/bin/llama-server"
try:
    if not all(p.is_file() for p in (Path(cli), models / MODEL, models / PROJECTOR)):
        raise FileNotFoundError
    jpeg = "data:image/jpeg;base64," + base64.b64encode(raw).decode("ascii")
    prompt = agent.instructions(True) + "\n" + prompt_for(True)
    result = dict(source="qwen", **infer(cli, models, jpeg, prompt, {}))
except MODEL_ERRORS:
    with tempfile.TemporaryDirectory() as tmp:
        image = Path(tmp) / "preview.jpg"
        image.write_bytes(raw)
        result = suggest(image, raw)
print(json.dumps(result, ensure_ascii=False))
