"""Cut-out by distance from the sampled background colour (for art that is itself green).
usage: python3 -I key_dist.py in.png out.png [size]"""
import sys
from PIL import Image
import numpy as np
src, dst = sys.argv[1], sys.argv[2]
size = int(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3].isdigit() else 512
disc = '--disc' in sys.argv  # art is a full coin: keep everything inside its rim
a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
h, w, _ = a.shape
k = 24
corners = np.concatenate([a[:k, :k].reshape(-1, 3), a[:k, -k:].reshape(-1, 3), a[-k:, :k].reshape(-1, 3), a[-k:, -k:].reshape(-1, 3)])
bg = np.median(corners, axis=0)
d = np.sqrt(((a - bg) ** 2).sum(-1))
alpha = np.clip((d - 35) / (95 - 35), 0, 1)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
if disc:
    ys, xs = np.nonzero(alpha > 0.5)
    cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    rad = (xs.max() - xs.min() + ys.max() - ys.min()) / 4
    yy, xx = np.mgrid[0:h, 0:w]
    alpha = np.where(np.hypot(xx - cx, yy - cy) < rad - 6, 1.0, alpha)
soft = alpha < 0.98
g = np.where(soft, np.minimum(g, np.maximum(r, b) * 1.05 + 20), g)
o = Image.fromarray(np.dstack([r, g, b, alpha * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
o = o.crop(o.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
s = max(o.size)
c = Image.new('RGBA', (s, s), (0, 0, 0, 0))
c.paste(o, ((s - o.width) // 2, (s - o.height) // 2))
c.resize((size, size), Image.LANCZOS).save(dst)
print(dst, o.size, 'bg', bg.round())
