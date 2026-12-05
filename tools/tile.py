"""Square painted tile -> clean rounded-corner PNG. usage: tile.py in.png out.png [radius_frac] [crop x0,y0,x1,y1]"""
import sys
from PIL import Image, ImageDraw
src, dst = sys.argv[1], sys.argv[2]
rf = float(sys.argv[3]) if len(sys.argv) > 3 else 0.05
im = Image.open(src).convert('RGBA')
if len(sys.argv) > 4:
    im = im.crop(tuple(int(v) for v in sys.argv[4].split(',')))
s = min(im.size)
im = im.crop(((im.width - s) // 2, (im.height - s) // 2, (im.width - s) // 2 + s, (im.height - s) // 2 + s))
m = Image.new('L', (s * 4, s * 4), 0)
ImageDraw.Draw(m).rounded_rectangle((4, 4, s * 4 - 4, s * 4 - 4), radius=int(s * rf * 4), fill=255)
im.putalpha(m.resize((s, s), Image.LANCZOS))
im.resize((768, 768), Image.LANCZOS).save(dst)
print(dst, s)
