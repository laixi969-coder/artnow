"""Detect local subject bounds for layout. Never store a second copy of a photo."""
from collections import OrderedDict
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading

from storage import Problem

_cache = OrderedDict()
_gate = threading.Lock()
MAX_ZONES = 20


def regions(raw, subjects=False):
    if sys.platform != 'darwin' or not shutil.which('swift'):
        return None
    digest = hashlib.sha256(raw).digest(), subjects
    with _gate:
        if digest in _cache:
            return _cache[digest]
        try:
            with tempfile.TemporaryDirectory(prefix='artnow-layout-') as folder:
                path = Path(folder) / 'preview'
                path.write_bytes(raw)
                command = ['swift', str(Path(__file__).with_suffix('.swift')), str(path)]
                if subjects:
                    command.append('--subjects')
                reply = subprocess.run(command, check=True, capture_output=True, timeout=10)
                boxes = json.loads(reply.stdout)
        except (OSError, ValueError, subprocess.SubprocessError):
            return None
        if len(_cache) >= 32:
            _cache.popitem(last=False)
        _cache[digest] = boxes
        return boxes


def zones(boxes, width, height):
    result = []
    for index, box in enumerate((boxes or [])[:MAX_ZONES]):
        face = box['kind'] == 'face'
        # Include forehead and hair above the detected facial features.
        px = .012 + box['w'] * (.16 if face else .02)
        left = max(0, box['x'] - px)
        right = min(1, box['x'] + box['w'] + px)
        top = max(0, box['y'] - .012 - box['h'] * (.36 if face else .04))
        bottom = min(1, box['y'] + box['h'] * (1.12 if face else 1) + .012)
        result.append(dict(id=f"person-{box['kind']}-{index}", kind='subject',
                           label='人脸' if face else '人物', auto=True, hard=True,
                           points=[dict(x=round(x*width, 3), y=round(y*height, 3))
                                   for x,y in ((left,top),(right,top),(right,bottom),(left,bottom))]))
    return result


def preview(data):
    from editor_api import decode_image
    from editor_vision import size_of
    image = data.get('image')
    if not isinstance(image, str) or len(image) > 3_000_000:
        raise Problem('invalid_image', '请重新选择图片。')
    mime, raw = decode_image(image)
    if mime != 'image/jpeg' or not raw.startswith(b'\xff\xd8') or max(size_of(raw)) > 1024:
        raise Problem('invalid_image', '请使用缩小的 JPEG 预览图。')
    analyze = data.get('subjects') is True
    boxes = regions(raw, analyze)
    people = [b for b in boxes or [] if b['kind'] in ('face', 'body')]
    result = dict(available=boxes is not None, zones=zones(people, 1, 1))
    if analyze:
        # The editor limits editable zones. Keep the rest in the crop union too.
        result['subjects'] = [b for b in boxes or [] if b['kind'] == 'focus'] + people[MAX_ZONES:]
    return result
