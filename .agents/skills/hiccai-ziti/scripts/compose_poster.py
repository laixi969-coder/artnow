#!/usr/bin/env python3
"""Place an approved transparent lettering layer over a text-free photograph."""

import argparse
from pathlib import Path

from PIL import Image, ImageOps


def compose(lettering, photograph, width=0.8, center=(0.5, 0.35)):
    if not 0 < width <= 1 or not all(0 <= value <= 1 for value in center):
        raise ValueError('Width and center must be proportions of the photo.')
    if 'A' not in lettering.getbands() and 'transparency' not in lettering.info:
        raise ValueError('The lettering needs an alpha channel.')
    lettering = lettering.convert('RGBA')
    alpha = lettering.getchannel('A')
    if alpha.getextrema()[0] == 255 or alpha.getbbox() is None:
        raise ValueError('The lettering needs both visible strokes and transparent pixels.')
    lettering = lettering.crop(alpha.getbbox())
    photograph = ImageOps.exif_transpose(photograph).convert('RGBA')

    target_width = max(1, round(photograph.width * width))
    target_height = max(1, round(lettering.height * target_width / lettering.width))
    x = round(photograph.width * center[0] - target_width / 2)
    y = round(photograph.height * center[1] - target_height / 2)
    if x < 0 or y < 0 or x + target_width > photograph.width or y + target_height > photograph.height:
        raise ValueError('The lettering does not fit. Reduce its width or move its center.')
    scaled_lettering = lettering.resize((target_width, target_height), Image.Resampling.LANCZOS)
    photograph.alpha_composite(scaled_lettering, (x, y))
    return photograph.convert('RGB')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('lettering', type=Path)
    parser.add_argument('photograph', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--width', type=float, default=0.8)
    parser.add_argument('--center', type=float, nargs=2, default=(0.5, 0.35), metavar=('X', 'Y'))
    options = parser.parse_args()
    try:
        with Image.open(options.lettering) as lettering, Image.open(options.photograph) as photograph:
            result = compose(lettering, photograph, options.width, options.center)
        if options.output.suffix.lower() in {'.jpg', '.jpeg'}:
            result.save(options.output, quality=93, subsampling=0, optimize=True)
        else:
            result.save(options.output)
    except (OSError, ValueError) as error:
        parser.exit(1, f'{error}\n')


if __name__ == '__main__':
    main()
