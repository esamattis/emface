#!/usr/bin/env python3
"""Makes resources/fonts/small.fnt and small.png, a font smaller than FONT_XTINY.

The vívoactive 5 has no scalable fonts, so a smaller size must be a bitmap font in the app. Needs
Pillow, and Roboto, which is the system font of the watch:
https://github.com/google/fonts/tree/main/ofl/roboto

Usage: scripts/make-small-font.py Roboto.ttf
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SIZE = 23  # FONT_XTINY is about 27.
WIDTH = 256
CHARS = [chr(code) for code in range(32, 127)]

font = ImageFont.truetype(sys.argv[1], SIZE)
ascent, descent = font.getmetrics()
height = ascent + descent
out = Path(__file__).resolve().parent.parent / "resources" / "fonts"

image = Image.new("L", (WIDTH, 1024), 0)
draw = ImageDraw.Draw(image)
x = y = 0
lines = []
for char in CHARS:
    left, _, right, _ = font.getbbox(char)
    width = max(right - left, 1)
    if x + width > WIDTH:
        x, y = 0, y + height + 1
    draw.text((x - left, y), char, font=font, fill=255)
    lines.append(f"char id={ord(char)} x={x} y={y} width={width} height={height} "
                 f"xoffset={left} yoffset=0 xadvance={round(font.getlength(char))} page=0 chnl=15")
    x += width + 1
image = image.crop((0, 0, WIDTH, y + height))
image.save(out / "small.png", optimize=True)
(out / "small.fnt").write_text("\n".join([
    f'info face="Roboto" size={SIZE} bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=1 aa=1 '
    "padding=0,0,0,0 spacing=1,1 outline=0",
    f"common lineHeight={height} base={ascent} scaleW={WIDTH} scaleH={image.height} pages=1 packed=0",
    'page id=0 file="small.png"',
    f"chars count={len(CHARS)}",
    *lines,
]) + "\n")
