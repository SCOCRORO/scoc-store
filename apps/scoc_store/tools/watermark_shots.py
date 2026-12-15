#!/usr/bin/env python3
"""Add a review-only provenance band to synthetic fixture screenshots.

The raw mgu-render protocol sessions and PAM frames remain untouched. Only PNG
review exports receive the visible DEMO / NOT FROM VEHICLE label.
"""
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont

root = Path(sys.argv[1])
band_h = 28
font_path = Path('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')
for path in sorted(root.glob('*.png')):
    with Image.open(path) as src:
        image = src.convert('RGB')
    if image.height in (660, 792):  # already watermarked: ID7/ID8 review exports
        continue
    w, h = image.size
    canvas = Image.new('RGB', (w, h + band_h), '#111923')
    canvas.paste(image, (0, 0))
    draw = ImageDraw.Draw(canvas)
    draw.rectangle((0, h, w, h + 2), fill='#0066B1')
    size = 14 if w < 2200 else 16
    try:
        font = ImageFont.truetype(str(font_path), size)
    except OSError:
        font = ImageFont.load_default()
    draw.text((14, h + 6), 'DEMO / NOT FROM VEHICLE', fill='#F4F5F2', font=font)
    draw.text((w - 14, h + 7), 'SYNTHETIC FIXTURE DATA', fill='#B7C2CF', font=font, anchor='ra')
    canvas.save(path, format='PNG', optimize=True)
