"""Register the same two display faces with the picker, typesetter and outline exporter."""
import base64
import hashlib
import json
from pathlib import Path
import re
import shutil
import sys

BUNDLE = Path(__file__).with_name('fonts')
FONTS = (
    ('hunter', '创意猎人峻黑体', 'HunterNarrowCN-Heavy.ttf', 'HunterNarrowCN-OFL.txt'),
    ('kuaile', '站酷快乐体', 'ZCOOLKuaiLe-Regular.ttf', 'ZCOOLKuaiLe-OFL.txt'),
)


def replace_once(source, marker, replacement):
    if replacement in source:
        return source
    if source.count(marker) != 1:
        raise SystemExit(f'当前工作台的字体接口有变化，请核对 {marker[:30]}')
    return source.replace(marker, replacement)


def coverage(font, ranges):
    """The pinned editor indexes a packed, little-endian coverage map by file stem."""
    cmap = font.getBestCmap()
    bits = bytearray()
    pos = 0
    for first, last in ranges:
        for cp in range(first, last + 1):
            if pos % 8 == 0:
                bits.append(0)
            if cp in cmap:
                bits[-1] |= 1 << (pos % 8)
            pos += 1
    return base64.b64encode(bits).decode('ascii')


def install_title_fonts(root):
    # Use the same local wheel as font_api.py. No machine-wide fonts or network required.
    sys.path.insert(0, str(root / 'vendor/fonttools-4.60.2-py3-none-any.whl'))
    from fontTools.ttLib import TTFont

    catalog = root / 'fonts/sources.json'
    sources = [row for row in json.loads(catalog.read_text()) if row['file'] not in {f[2] for f in FONTS}]
    renderer = root / 'render-design.mjs'
    render = renderer.read_text()
    api = root / 'font_api.py'
    backend = api.read_text()
    store = root / 'site/assets/studio-store-Cd4q5AbK.js'
    # Add site overrides. Leave the archived copies alone.
    assets = root.parent / 'engineering/raw/assets'
    js = (store if store.exists() else assets / store.name).read_text()
    local = store.with_name('local-fonts-DJKRJbnc.js')
    labels = (local if local.exists() else assets / local.name).read_text()
    # font_api resolves these legacy ids to the same local files. Keep imported
    # font detection and old documents intact, but name the actual bundled fonts.
    labels = replace_once(labels, 'te={"bk-hans":"小米黑体","bk-hant":"小米黑体 · 繁体"},re=new Set',
                          'te={},re=new Set')
    for old, new in (('MiSans TC','Noto Sans SC'), ('MiSans','Noto Sans SC'), ('思源宋体','Noto Serif SC'),
                     ('硬笔手写','霞鹜文楷'), ('资源圆体','Noto Sans SC Light'), ('标小智无界黑','Noto Sans SC Black')):
        js = js.replace(old, new)
    # Accept the space after the comma emitted by render-design. Otherwise the
    # picker reports "mixed" for a single face and drops the original weight.
    js = replace_once(js, r'(?:@(\d+))?","([^"@]+)', r'(?:@(\d+))?",\s*"([^"@]+)')
    ranges = json.loads(re.search(r'ranges:(\[\[.*?\]\]),files:', js)[1])
    entry = root / 'site/assets/app-BLONGLGC.js'
    hook = 'a=k.map(M=>M.value+M.label+M.disabled+M.reason)'
    app = replace_once(entry.read_text(), hook,
        'u.dispatchEvent(new CustomEvent("artnow:font-menu",{bubbles:true,'
        'detail:{id:o.select.id,families:Ho,ensure:Hh,covers:Rh}}));' + hook)
    # Keep a legacy alias selectable when it is active, favorited, or the
    # canonical font is unavailable for the current text.
    app = replace_once(app, '[...o?.select.options||[]].filter(x=>x.value!=="")',
        '[...o?.select.options||[]].filter(x=>{const alias={"bk-hant":"bk-hans","bk-hand":"bk-kai"}[x.value];'
        'return x.value!==""&&(!alias||x.selected||t.has(x.value)||'
        '![...o.select.options].some(opt=>opt.value===alias&&!opt.disabled))})')

    bitmaps, faces, keys, weights, specs = [], [], [], [], []
    for key, name, filename, license_file in FONTS:
        path = BUNDLE / filename
        with TTFont(path, lazy=True) as font:
            weight = font['OS/2'].usWeightClass
            bitmap = coverage(font, ranges)
        sources.append(dict(file=filename, source='workspace/fonts/' + filename, license=license_file,
                            sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
        family = 'bk-' + key
        face = dict(name=name, zh=True, files={weight: key + '-regular.woff2'}, core=[weight, weight], lazy=True)
        bitmaps.append(f'{key}:"{bitmap}",')
        faces.append(json.dumps(family) + ':' + json.dumps(face, ensure_ascii=False, separators=(',', ':')) + ',')
        keys.append(key)
        weights.append(f"'{family}':[{weight}],")
        specs.append(f"    if name == '{family}':\n        return '{filename}', {weight}, 100\n")

    js = replace_once(js, 'files:{hans:', 'files:{' + ''.join(bitmaps) + 'hans:')
    js = replace_once(js, '"bk-kai":', ''.join(faces) + '"bk-kai":')
    render = replace_once(render, "new Set('hans ", "new Set('hans " + ' '.join(keys) + ' ')
    render = replace_once(render, 'const fileWeights={', "const fileWeights={\n  " + ''.join(weights))
    marker = '    if name in VAR:'
    backend = replace_once(backend, marker, ''.join(specs) + marker)

    compile(backend, str(api), 'exec')
    for _, _, filename, license_file in FONTS:
        for file in (filename, license_file):
            shutil.copy2(BUNDLE / file, catalog.parent / file)
    for path, content in ((catalog, json.dumps(sources, indent=2, ensure_ascii=False) + '\n'),
                          (store, js), (local, labels), (renderer, render), (api, backend), (entry, app)):
        if not path.exists() or path.read_text() != content:
            path.write_text(content)
