"""Relight a keyed sprite to sit in a dark, lantern-lit scene.

python3 grade_scene.py in.png out.png [--key left|right]
- darker and a little desaturated overall (the scene is dim)
- warm lantern rim on the key side, cool crystal rim on the other
- falls off into shadow towards the bottom (contact / occlusion)
"""
import sys, cv2, numpy as np

src, dst = sys.argv[1], sys.argv[2]
key = sys.argv[sys.argv.index('--key') + 1] if '--key' in sys.argv else 'left'
im = cv2.imread(src, cv2.IMREAD_UNCHANGED)
bgr = im[..., :3].astype(np.float32) / 255
a = im[..., 3].astype(np.float32) / 255
h, w = a.shape

# dim + desaturate, a touch of warm ambient
grey = bgr.mean(axis=2, keepdims=True)
bgr = grey + (bgr - grey) * 0.82
bgr = bgr * 0.70
bgr *= np.array([0.92, 0.98, 1.06], np.float32)  # BGR: warmer (less blue, more red)

# vertical falloff: full light over the top 45%, down to 30% at the very bottom
y = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
fall = np.clip(1 - np.clip((y - 0.45) / 0.55, 0, 1) ** 1.4 * 0.7, 0.3, 1)
bgr *= fall

# rims: pixels near the silhouette edge on each side
k = max(3, int(w * 0.03))
def side(dx):
    shifted = np.roll(a, dx, axis=1)
    if dx > 0: shifted[:, :dx] = 0
    else: shifted[:, dx:] = 0
    r = np.clip(a - shifted, 0, 1)
    return cv2.GaussianBlur(r, (0, 0), k * 0.6) * a
warm = side(k if key == 'left' else -k)
cool = side(-k if key == 'left' else k)
# rims fade out towards the bottom too
warm *= (1 - y[..., 0] * 0.8)
cool *= (1 - y[..., 0] * 0.6)
bgr += warm[..., None] * np.array([0.25, 0.55, 1.0], np.float32) * 0.85   # lantern orange (BGR)
bgr += cool[..., None] * np.array([1.0, 0.8, 0.3], np.float32) * 0.45    # crystal cyan (BGR)

out = np.dstack([np.clip(bgr, 0, 1) * 255, a * 255]).astype(np.uint8)
cv2.imwrite(dst, out)
