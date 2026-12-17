#!/usr/bin/env python3
"""Render a case using only that case's original lettering and registered crops."""

import argparse
import json
from pathlib import Path
import shutil


ROOT = Path(__file__).resolve().parents[1]


def find_parts(line, parts):
    matches = {len(line): []}
    ordered_parts = sorted(parts, key=len, reverse=True)
    for offset in range(len(line) - 1, -1, -1):
        for part in ordered_parts:
            end = offset + len(part)
            if end in matches and line.startswith(part, offset):
                matches[offset] = [part, *matches[end]]
                break
    if 0 not in matches:
        raise ValueError(f'No complete set of same-case lettering parts for {line!r}.')
    return matches[0]


def render(case, text, output):
    reference = ROOT / case['lettering_reference']
    original = case['lettering_text']
    text = text.replace('\r\n', '\n')
    if text in {original, original.replace('\n', ''), original.replace('\n', ' ')}:
        if output.resolve() != reference.resolve():
            shutil.copyfile(reference, output)
        return 'original'
    if output.resolve() == reference.resolve():
        raise ValueError('Choose a different path to preserve the original lettering.')

    reuse = case.get('lettering_parts', {})
    parts = reuse.get('boxes', {})
    known = set(original + ''.join(parts) + '\n')
    missing = ''.join(dict.fromkeys(char for char in text if char not in known))
    if missing:
        raise ValueError(f'Missing same-case glyphs: {missing}')
    lines = text.split('\n')
    if any(not line for line in lines):
        raise ValueError('Lettering lines must be nonempty.')
    try:
        from PIL import Image
    except ImportError:
        raise ValueError('Rearranging lettering requires Pillow. Install the skill requirements.txt.') from None
    with Image.open(reference) as image:
        if text in parts:
            image.crop(parts[text]).save(output)
            return 'original parts'
        layouts = [[image.crop(parts[part]) for part in find_parts(line, parts)] for line in lines]

    spacing = reuse['tracking']
    line_gap = reuse['line_gap']
    widths = [sum(tile.width for tile in tiles) + spacing * (len(tiles) - 1) for tiles in layouts]
    heights = [max(tile.height for tile in tiles) for tiles in layouts]
    canvas = Image.new('RGBA', (max(widths), sum(heights) + line_gap * (len(lines) - 1)))
    y = 0
    for tiles, height in zip(layouts, heights):
        x = 0
        for tile in tiles:
            canvas.alpha_composite(tile, (x, y + height - tile.height))
            x += tile.width + spacing
        y += height + line_gap
    canvas.save(output)
    return 'original parts'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('case')
    parser.add_argument('text')
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    manifest = json.loads((ROOT / 'manifest.json').read_text(encoding='utf-8'))
    case = next((item for item in manifest['cases'] if item['id'] == args.case.upper()), None)
    if case is None or not case.get('lettering_reference'):
        parser.error('Choose a case with an original lettering layer.')
    if args.output.suffix.lower() != '.png':
        parser.error('Use a .png output path to preserve the lettering alpha.')
    try:
        result = render(case, args.text, args.output)
    except (OSError, ValueError) as error:
        parser.exit(1, f'{error}\n')
    print(f'{case["id"]}: {result} saved to {args.output}')


if __name__ == '__main__':
    main()
