"""Trace the Slotzi "S" (games/chicken/client/public/art/coin_s.png) into a vector path and write the
Originals and Scratch Cards lobby icons with the S knocked out of them (same filled style and box as
the Material icons: viewBox 0 -960 960 960). Run icons.py after this.
"""
import numpy as np, potrace
from PIL import Image

im = Image.open('games/chicken/client/public/art/coin_s.png').convert('RGBA')
im = im.resize((im.width * 4, im.height * 4), Image.LANCZOS)
a = np.array(im)[:, :, 3] <= 128  # potracer traces the False pixels
bm = potrace.Bitmap(a)
plist = bm.trace(turdsize=20, alphamax=1.0, opticurve=True, opttolerance=0.2)
H, W = a.shape

def s_path(cx, cy, h):
    """the S, h units tall, centred on (cx, cy) in icon space"""
    k = h / H
    ox, oy = cx - W * k / 2, cy - H * k / 2
    P = lambda p: f'{ox + p.x * k:.1f} {oy + p.y * k:.1f}'
    d = []
    for c in plist:
        d.append('M' + P(c.start_point))
        for seg in c.segments:
            if seg.is_corner:
                d.append('L' + P(seg.c) + 'L' + P(seg.end_point))
            else:
                d.append('C' + P(seg.c1) + ' ' + P(seg.c2) + ' ' + P(seg.end_point))
        d.append('Z')
    return ''.join(d)

# Material "stars" circle and "local_activity" ticket, without their stars
circle = 'M480-80q-85 0-158-30.5T195-195q-54-54-84.5-127T80-480q0-84 30.5-157T195-764q54-54 127-85t158-31q84 0 157 31t127 85q54 54 85 127t31 157q0 85-31 158t-85 127q-54 54-127 84.5T480-80Z'
ticket = 'M140-160q-25 0-42.5-17.5T80-220v-132q0-10 5.5-17.5T100-380q31-11 48.5-39.5T166-480q0-31-17.5-60T100-580q-9-3-14.5-10.5T80-608v-132q0-25 17.5-42.5T140-800h680q25 0 42.5 17.5T880-740v132q0 10-5.5 17.5T860-580q-31 11-48.5 40T794-480q0 32 17.5 60.5T860-380q9 3 14.5 10.5T880-352v132q0 25-17.5 42.5T820-160H140Z'
open('tools/platform/icon_originals.svg', 'w').write(f'<path fill-rule="evenodd" d="{circle}{s_path(484, -480, 470)}"/>')
open('tools/platform/icon_scratch.svg', 'w').write(f'<path fill-rule="evenodd" d="{ticket}{s_path(482, -480, 380)}"/>')
print('ok', len(plist), 'curves')
