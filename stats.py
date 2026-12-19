#!/usr/bin/env python3
"""Measure a screenshot set: mean luminance, mean saturation, per-channel std."""
import sys, os
from PIL import Image
import colorsys


def stats(path):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    px = im.load()
    n = 0
    sl = sv = ss = 0.0
    sums = [0.0, 0.0, 0.0]
    sqs = [0.0, 0.0, 0.0]
    for y in range(0, h, 2):
        for x in range(0, w, 2):
            r, g, b = px[x, y]
            sums[0] += r; sums[1] += g; sums[2] += b
            sqs[0] += r * r; sqs[1] += g * g; sqs[2] += b * b
            hh, ss_, vv = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
            sl += 0.2126 * r + 0.7152 * g + 0.0722 * b
            sv += ss_ * 255.0
            n += 1
    lum = sl / n
    sat = sv / n
    stds = []
    for c in range(3):
        m = sums[c] / n
        var = sqs[c] / n - m * m
        stds.append(max(0.0, var) ** 0.5)
    return {'size': (w, h), 'bytes': os.path.getsize(path),
            'lum': lum, 'sat': sat, 'std': sum(stds) / 3.0, 'stds': stds}


if __name__ == '__main__':
    rows = []
    for p in sys.argv[1:]:
        if not os.path.exists(p):
            print(p, 'MISSING')
            continue
        s = stats(p)
        print(f"{os.path.basename(p):16s} {s['size'][0]}x{s['size'][1]} "
              f"{s['bytes']:7d}B lum={s['lum']:6.1f} sat={s['sat']:6.1f} "
              f"std={s['std']:5.1f} rgb_std=({s['stds'][0]:.1f},{s['stds'][1]:.1f},{s['stds'][2]:.1f})")
        rows.append(s)
    if rows:
        n = len(rows)
        print(f"{'MEAN':16s} {'':9s} {'':8s} lum={sum(r['lum'] for r in rows)/n:6.1f} "
              f"sat={sum(r['sat'] for r in rows)/n:6.1f} std={sum(r['std'] for r in rows)/n:5.1f}")
