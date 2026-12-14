"""Green-screen cut-out for wide scene layers: keeps the full frame (no crop or squaring).
   python3 tools/art/key_layer.py in.png out.png"""
import sys
import numpy as np
from PIL import Image
src, dst = sys.argv[1:3]
a = np.asarray(Image.open(src).convert('RGB')).astype(float)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
# how "screen green" a pixel is: green well above both red and blue
lime = np.clip((g - np.maximum(r, b) - 20) / 60, 0, 1)
alpha = 1 - lime
from scipy import ndimage
# shrink the matte by a pixel so the green halo goes, keeping soft edges
alpha = np.minimum(alpha, ndimage.minimum_filter(alpha, size=3) * 0.6 + alpha * 0.4)
# despill everywhere near the cut (3 px band): green can't exceed red/blue there
band = ndimage.binary_dilation(alpha < 0.98, iterations=3)
g2 = np.where(band, np.minimum(g, np.maximum(r, b) * 0.98), g)
out = np.dstack([r, g2, b, alpha * 255]).clip(0, 255).astype(np.uint8)
Image.fromarray(out, 'RGBA').save(dst)
print(Image.open(dst).size)
