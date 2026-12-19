#!/usr/bin/env python3
"""Convert the rendered shot PNGs into the four hand-in JPEGs, sized and budgeted."""
import os
from PIL import Image

MAP = [('start', '1-runway.jpg'), ('play', '2-cruise.jpg'),
       ('target', '3-gate.jpg'), ('end', '4-touchdown.jpg')]
OUT = '/home/hermes/makefun/flight/cumulus-run/screenshots'
os.makedirs(OUT, exist_ok=True)
for shot, name in MAP:
    im = Image.open(f'/home/hermes/makefun/flight/cumulus-run/shots_tmp/{shot}.png').convert('RGB')
    assert im.size == (1280, 720), im.size
    dest = os.path.join(OUT, name)
    q = 88
    while True:
        im.save(dest, 'JPEG', quality=q, optimize=True, subsampling=0)
        if os.path.getsize(dest) < 262144 or q <= 40:
            break
        q -= 4
    print(f'{name:16s} {im.size[0]}x{im.size[1]} {os.path.getsize(dest):7d}B q={q}')
