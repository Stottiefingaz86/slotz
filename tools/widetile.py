"""Pull the gold-bordered square tile out of a wide image. usage: widetile.py in.png out.png"""
import sys
import numpy as np
from PIL import Image, ImageDraw
im = Image.open(sys.argv[1]).convert('RGB')
a = np.asarray(im).astype(np.float32)
gold = (a[..., 0] > 150) & (a[..., 1] > 115) & (a[..., 2] < 130) & (a[..., 0] - a[..., 2] > 60)
xs = np.nonzero(gold.sum(0) > a.shape[0] * 0.5)[0]
ys = np.nonzero(gold.sum(1) > (xs.max() - xs.min()) * 0.5)[0]
x0, x1, y0, y1 = xs.min() - 3, xs.max() + 4, max(0, ys.min() - 3), min(a.shape[0], ys.max() + 4)
t = im.crop((x0, y0, x1, y1)).resize((768, 768), Image.LANCZOS).convert('RGBA')
m = Image.new('L', (768 * 4, 768 * 4), 0)
ImageDraw.Draw(m).rounded_rectangle((6, 6, 768 * 4 - 6, 768 * 4 - 6), radius=int(768 * 0.085 * 4), fill=255)
t.putalpha(m.resize((768, 768), Image.LANCZOS))
t.save(sys.argv[2])
print(sys.argv[2], (x0, y0, x1, y1))
