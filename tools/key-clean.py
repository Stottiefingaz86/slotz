"""Clean green-screen cut-out for AI art (no fringe):
- alpha from colour distance to the sampled background
- background un-mixed out of edge pixels (no green or cyan halo)
- matte choked 1px and lightly feathered, specks removed
usage: python3 -I key2.py in.png out.png [--size N] [--keep-aspect] [--disc]"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

args = sys.argv[1:]
src, dst = args[0], args[1]
size = int(args[args.index('--size') + 1]) if '--size' in args else 768
keep = '--keep-aspect' in args
disc = '--disc' in args

im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
h, w, _ = im.shape
k = 20
bg = np.median(np.concatenate([im[:k, :k], im[:k, -k:], im[-k:, :k], im[-k:, -k:]]).reshape(-1, 3), axis=0)

# 1. alpha: how far each pixel is from the background colour, plus green dominance
d = np.sqrt(((im - bg) ** 2).sum(-1))
dom = im[..., 1] - np.maximum(im[..., 0], im[..., 2])
a1 = np.clip((d - 40) / 110, 0, 1)
a2 = 1 - np.clip((dom - 40) / 110, 0, 1)
alpha = np.minimum(1, np.maximum(a1, a2 * (d > 60)))
if disc:
    ys, xs = np.nonzero(alpha > 0.5)
    cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    rad = (xs.max() - xs.min() + ys.max() - ys.min()) / 4
    yy, xx = np.mgrid[0:h, 0:w]
    r = np.hypot(xx - cx, yy - cy)
    alpha = np.clip((rad - 1.5 - r) / 1.5, 0, 1)  # exact circle, 1.5px soft edge

# 2. drop specks: keep only big connected shapes
solid = alpha > 0.35
lab, n = ndimage.label(solid)
if n > 1:
    sizes = ndimage.sum(solid, lab, range(1, n + 1))
    keep_ids = np.nonzero(sizes >= max(400, sizes.max() * 0.002))[0] + 1
    mask = np.isin(lab, keep_ids)
    mask = ndimage.binary_dilation(mask, iterations=6)
    alpha = alpha * mask

# 3. choke 1px and feather: removes the bright rim left by anti-aliasing
A = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
alpha = np.asarray(A).astype(np.float32) / 255

# 4. un-mix the background out of the colour: C = (I - (1-a)*bg) / a
a = np.clip(alpha, 0.02, 1)[..., None]
rgb = (im - (1 - a) * bg) / a
rgb = np.clip(rgb, 0, 255)
# any green cast that survives on edges goes neutral
g_excess = rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2])
rgb[..., 1] = np.where((alpha < 0.98) & (g_excess > 0), rgb[..., 1] - g_excess, rgb[..., 1])
# glow over the green screen keeps its blue, not teal
rgb[..., 1] = np.where(alpha < 0.95, np.minimum(rgb[..., 1], rgb[..., 2] * 0.86), rgb[..., 1])

o = Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), 'RGBA')
o = o.crop(o.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox())
if keep:
    o.thumbnail((size * 2, size * 2), Image.LANCZOS)
    o.save(dst)
else:
    s = max(o.size)
    c = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    c.paste(o, ((s - o.width) // 2, (s - o.height) // 2))
    c.resize((size, size), Image.LANCZOS).save(dst)
print(dst, 'bg', bg.round(), o.size)
