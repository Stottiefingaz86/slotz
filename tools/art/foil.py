"""
The foil pouch every pack is printed on, as two images the page layers over the art:
  packs/foil.png  — light and shade of the pouch (neutral grey = no change), blended with overlay:
                    pillowed body, ribbed crimp seals top and bottom, soft creases in the foil
  packs/mask.png  — the pouch outline: crimped teeth along the seals, tear notches, rounded corners
    python3 tools/art/foil.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parents[2] / 'apps/web/public/packs'
W, H = 600, 940
TOP, BOT = 0.055, 0.955          # crimp seal lines (fractions of height)
rng = np.random.default_rng(7)

y = np.linspace(0, 1, H)[:, None]
x = np.linspace(0, 1, W)[None, :]

# pillow: the filled pouch bulges, so light falls off toward the sides and the seals
side = np.cos((x - 0.5) * np.pi * 0.92) ** 0.55
ends = np.clip(np.minimum(y - TOP, BOT - y) / 0.09, 0, 1) ** 0.6
body = 0.55 + 0.45 * side * ends
shade = (body - body.mean()) * 70

# crimp seals: tight vertical ribs, catching light
ribs = np.sin(x * W / 5.2 * 2 * np.pi)
seal = ((y < TOP) | (y > BOT)).astype(float)
shade = shade + seal * (ribs * 26 - 18)
# a bright lip where the seal meets the pouch
lip = np.exp(-((y - TOP) / 0.006) ** 2) + np.exp(-((y - BOT) / 0.006) ** 2)
shade = shade + lip * 55

# creases: a few soft diagonal folds near the sides and seals, light on one side, dark on the other
cre = np.zeros((H, W))
for _ in range(16):
    cx, cy = rng.choice([rng.uniform(0, 0.16), rng.uniform(0.84, 1)]), rng.uniform(0.1, 0.9)
    if rng.random() < 0.35:
        cx, cy = rng.uniform(0.1, 0.9), rng.choice([rng.uniform(0.09, 0.16), rng.uniform(0.84, 0.91)])
    ang = rng.uniform(-0.9, 0.9) + (np.pi / 2 if rng.random() < 0.5 else 0)
    length = rng.uniform(0.05, 0.14)
    d = (x - cx) * np.cos(ang) + (y - cy) * np.sin(ang) * H / W
    along = (x - cx) * -np.sin(ang) + (y - cy) * np.cos(ang) * H / W
    fall = np.exp(-(along / length) ** 2)
    cre += (np.exp(-((d - 0.003) / 0.004) ** 2) - np.exp(-((d + 0.004) / 0.005) ** 2)) * fall * rng.uniform(25, 45)
shade = shade + cre

# fine foil grain
grain = rng.normal(0, 1, (H // 2, W // 2))
grain = np.array(Image.fromarray(((grain * 20) + 128).clip(0, 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), dtype=float) - 128
shade = shade + grain * 0.35

img = np.clip(128 + shade, 0, 255).astype(np.uint8)
OUT.mkdir(parents=True, exist_ok=True)
Image.fromarray(img, 'L').convert('RGB').filter(ImageFilter.GaussianBlur(0.6)).save(OUT / 'foil.png', optimize=False)

# outline: rounded corners, crimped teeth along the top and bottom edge, a tear notch each side at the top seal
m = np.ones((H, W))
teeth = 5.0
tooth = (np.abs(((x * W) % (teeth * 2)) - teeth) / teeth) * 4.0  # 0..4 px zigzag
m[(y * H) < tooth[0][None, :].repeat(H, 0)[:, :W] * 0 + tooth] = 0
m[(H - y * H) < tooth] = 0
r = 18
yy, xx = np.mgrid[0:H, 0:W]
for cx, cy in [(r, r), (W - r, r), (r, H - r), (W - r, H - r)]:
    corner = ((xx < r) if cx == r else (xx > W - r)) & ((yy < r) if cy == r else (yy > H - r))
    m[corner & (((xx - cx) ** 2 + (yy - cy) ** 2) > r * r)] = 0
ny = int(H * (TOP + 0.012))
for cx in (0, W):
    m[((xx - cx) ** 2 + (yy - ny) ** 2) < 9 ** 2] = 0
mask = Image.fromarray((m * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(0.7))
Image.merge('RGBA', (mask, mask, mask, mask)).save(OUT / 'mask.png')
print('foil.png, mask.png')
