"""
Where the pack's hologram shows (packs/etch.png, alpha): fine etched contour lines over the
pouch like the scratch cards' foil, a faint film between them, stronger on the crimped seals.
    python3 tools/art/etch.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parents[2] / 'apps/web/public/packs'
W, H = 600, 940
TOP, BOT = 0.055, 0.955
rng = np.random.default_rng(23)
y, x = np.mgrid[0:H, 0:W].astype(float)
x /= W; y /= W  # square units so rings stay round
f = np.zeros((H, W))
for _ in range(7):
    a, k, ph = rng.uniform(0, np.pi), rng.uniform(0.8, 2.2), rng.uniform(0, 6.3)
    f += np.sin((x * np.cos(a) + y * np.sin(a)) * k * 2 * np.pi + ph) * rng.uniform(0.5, 1.0)
f += np.hypot(x - 0.62, y - 0.55) * 3  # a centre the rings wrap around
n = 9  # contour count
t = (f * n / 8) % 1.0
d = np.minimum(t, 1 - t)  # distance to the nearest contour, in contour units
line = np.clip(1 - d / 0.045, 0, 1) ** 1.4
alpha = 0.10 + 0.9 * line * 0.55
yy = y * W / H
seal = (yy < TOP) | (yy > BOT)
alpha = np.where(seal, 0.55 + 0.45 * line, alpha)
img = Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(0.5))
Image.merge('RGBA', (img, img, img, img)).save(OUT / 'etch.png')
print('etch.png')
