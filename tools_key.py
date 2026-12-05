"""Green-screen cut-out for AI symbol art: soft alpha, despill, trim, square, resize.
usage: python3 -I key.py in.png out.png [size]"""
import sys
from PIL import Image
import numpy as np
src, dst = sys.argv[1], sys.argv[2]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 512
a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
dom = g - np.maximum(r, b)
alpha = 1 - np.clip((dom - 25) / (120 - 25), 0, 1)
g = g - np.clip(dom, 0, None) * np.clip(1.6 - alpha, 0, 1)
g = np.where(alpha < 0.96, np.minimum(g, b * 0.92), g)   # glow stays blue, not teal
o = Image.fromarray(np.dstack([r, g, b, alpha * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
o = o.crop(o.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
s = max(o.size)
c = Image.new('RGBA', (s, s), (0, 0, 0, 0))
c.paste(o, ((s - o.width) // 2, (s - o.height) // 2))
c.resize((size, size), Image.LANCZOS).save(dst)
print(dst, o.size)
