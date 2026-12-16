"""
Holographic foil texture for the packs (packs/holo.jpg): smooth rainbow interference bands
with fine glitter, tiled at 2x so it can slide under the pointer.   python3 tools/art/holo.py
"""
from pathlib import Path
import colorsys
import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parents[2] / 'apps/web/public/packs'
S = 900
rng = np.random.default_rng(11)
y, x = np.mgrid[0:S, 0:S] / S
# interference: a few slow waves at different angles, summed into a hue field
h = np.zeros((S, S))
for _ in range(5):
    a = rng.uniform(0, np.pi)
    f = rng.uniform(1.2, 3.2)
    h += np.sin((x * np.cos(a) + y * np.sin(a)) * f * 2 * np.pi + rng.uniform(0, 6.3)) * rng.uniform(0.4, 1)
h += (x * 0.9 + y * 0.6) * 3.4  # a diagonal sweep through the spectrum
h = (h / 4.0) % 1.0
# map onto an iridescent palette (silver-cyan, violet, pink): no yellow or green
pal = np.array([[0.78, 0.93, 1.00], [0.62, 0.78, 1.00], [0.74, 0.62, 1.00], [0.96, 0.66, 0.98], [1.00, 0.78, 0.90], [0.86, 0.96, 1.00], [0.78, 0.93, 1.00]])
t = h * (len(pal) - 1)
i0 = np.floor(t).astype(int).clip(0, len(pal) - 2)
f = (t - i0)[..., None]
img = pal[i0] * (1 - f) + pal[i0 + 1] * f
# fine diffraction lines and a soft sheen
lines = 0.95 + 0.05 * np.sin((x * 1.0 - y * 0.75) * 180 + np.sin(y * 7) * 3) ** 2
sheen = 0.82 + 0.18 * np.sin((x * 0.7 + y * 1.2) * 5) ** 2
img = img * (lines * sheen)[..., None]
# glitter: tiny bright specks
n = rng.random((S, S))
specks = (n > 0.9965).astype(float)
specks = np.array(Image.fromarray((specks * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)), dtype=float) / 255
img = np.clip(img + specks[..., None] * 1.6, 0, 1)
OUT.mkdir(parents=True, exist_ok=True)
Image.fromarray((img * 255).astype(np.uint8)).save(OUT / 'holo.jpg', quality=88)
print('holo.jpg')
