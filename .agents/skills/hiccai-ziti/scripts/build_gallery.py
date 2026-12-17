#!/usr/bin/env python3
"""Build an editorial visual contact-sheet gallery (docs/gallery-overview.jpg) from manifest & assets."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT_PATH = ROOT / 'docs' / 'gallery-overview.jpg'

FONT_BOLD_CANDIDATES = [
    '/System/Library/Fonts/Hiragino Sans GB.ttc',
    '/System/Library/Fonts/STHeiti Medium.ttc',
    '/System/Library/Fonts/PingFang.ttc',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',
]
FONT_REG_CANDIDATES = [
    '/System/Library/Fonts/STHeiti Light.ttc',
    '/System/Library/Fonts/Hiragino Sans GB.ttc',
    '/System/Library/Fonts/STHeiti Medium.ttc',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
]

def load_font(candidates, size):
    for p in candidates:
        if Path(p).exists():
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                continue
    return ImageFont.load_default()


def main():
    manifest = json.loads((ROOT / 'manifest.json').read_text(encoding='utf-8'))
    styles_data = json.loads((ROOT / 'references' / 'styles.json').read_text(encoding='utf-8'))
    style_names = {s['id']: s['name'] for s in styles_data['styles']}

    cases = manifest['cases']
    cols = 4
    rows = (len(cases) + cols - 1) // cols

    thumb_w, thumb_h = 300, 400
    caption_h = 74
    card_w = thumb_w
    card_h = thumb_h + caption_h
    gap_x, gap_y = 26, 28
    pad_x, pad_top, pad_bottom = 48, 128, 48

    canvas_w = pad_x * 2 + cols * card_w + (cols - 1) * gap_x
    canvas_h = pad_top + rows * card_h + (rows - 1) * gap_y + pad_bottom

    canvas = Image.new('RGB', (canvas_w, canvas_h), (247, 246, 243))
    draw = ImageDraw.Draw(canvas)

    font_title = load_font(FONT_BOLD_CANDIDATES, 36)
    font_sub = load_font(FONT_REG_CANDIDATES, 19)
    font_id = load_font(FONT_BOLD_CANDIDATES, 18)
    font_style = load_font(FONT_BOLD_CANDIDATES, 17)
    font_small = load_font(FONT_REG_CANDIDATES, 13)

    # Header
    draw.text((pad_x, 34), f'hiccai-ziti · V{manifest["version"]} 字体风格总览图鉴（{len(cases)} 案例 / {len(style_names)} 风格）',
              fill=(24, 24, 27), font=font_title)
    draw.text((pad_x, 84),
              '原字形参考与场景海报见案例索引。',
              fill=(102, 102, 110), font=font_sub)

    for idx, c in enumerate(cases):
        r, col = divmod(idx, cols)
        x = pad_x + col * (card_w + gap_x)
        y = pad_top + r * (card_h + gap_y)

        # Card container background + subtle shadow border
        draw.rounded_rectangle([x - 2, y - 2, x + card_w + 2, y + card_h + 2],
                               radius=10, fill=(255, 255, 255), outline=(224, 222, 216), width=1)

        with Image.open(ROOT / c['image']) as original:
            image = original.convert('RGB')
            image.thumbnail((thumb_w, thumb_h), Image.Resampling.LANCZOS)
            draw.rectangle([x, y, x + thumb_w - 1, y + thumb_h - 1], fill=(249, 249, 248))
            canvas.paste(image, (x + (thumb_w - image.width) // 2, y + (thumb_h - image.height) // 2))

        # Caption strip
        cy = y + thumb_h
        draw.rectangle([x, cy, x + card_w, cy + caption_h], fill=(255, 255, 255))
        draw.line([x, cy, x + card_w, cy], fill=(235, 233, 228), width=1)

        # Badge: Case ID + Style ID
        id_label = f"{c['id']} · {c['style']}"
        draw.text((x + 12, cy + 10), id_label, fill=(30, 30, 34), font=font_id)

        sname = style_names[c['style']]
        draw.text((x + 12, cy + 33), sname, fill=(72, 72, 82), font=font_style)

        title = c.get('showcase_text', c['title']).replace('\n', ' ')
        title_short = title if len(title) <= 16 else title[:15] + '…'
        draw.text((x + 12, cy + 54), f'例：{title_short}', fill=(135, 135, 145), font=font_small)

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(OUT_PATH, 'JPEG', quality=88, optimize=True)
    print(f'Saved gallery overview: {OUT_PATH} ({OUT_PATH.stat().st_size:,} bytes, {canvas_w}x{canvas_h})')


if __name__ == '__main__':
    main()
