"""Cut an object out of a flat magenta (#FF00FF) background: soft alpha + magenta despill, trimmed.
usage: key_magenta.py in.png out.png [max_side]"""
import sys, cv2, numpy as np
src, dst = sys.argv[1], sys.argv[2]
side = int(sys.argv[3]) if len(sys.argv) > 3 else 0
im = cv2.imread(src, cv2.IMREAD_COLOR).astype(np.float32)
b, g, r = im[..., 0], im[..., 1], im[..., 2]
# how magenta a pixel is: red and blue high, green low
m = np.minimum(r, b) - g
a = 1 - np.clip((m - 60) / (150 - 60), 0, 1)
a = cv2.GaussianBlur(a, (0, 0), 0.6)
# despill: take back the magenta cast on edge pixels
spill = np.clip(np.minimum(r, b) - g, 0, None) * (1 - a) + np.clip(np.minimum(r, b) - np.maximum(g, 0) - 40, 0, None) * a * 0.0
r2 = r - spill; b2 = b - spill
out = np.dstack([b2, g, r2, a * 255]).clip(0, 255).astype(np.uint8)
ys, xs = np.where(out[..., 3] > 8)
out = out[max(0, ys.min() - 4):ys.max() + 5, max(0, xs.min() - 4):xs.max() + 5]
if side:
    k = side / max(out.shape[:2])
    out = cv2.resize(out, (round(out.shape[1] * k), round(out.shape[0] * k)), interpolation=cv2.INTER_AREA)
cv2.imwrite(dst, out)
print(dst, out.shape)
