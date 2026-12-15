"""Lantern Lode lobby art: tile (576x774), thumb (432x580) and promo banner (960x400), composited from the game's art."""
import cv2, numpy as np, os
A = '/home/claude/slotmaker/games/lantern-lode/client/public/art/'
SRC = '/home/claude/slotmaker/art-src/lantern-lode/'
OUT = '/home/claude/slotmaker/apps/web/public/art/lantern-lode/'

def rgba(p):
    im = cv2.imread(p, cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 3: im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
    return im.astype(np.float32)

def fit(im, w=None, h=None):
    ih, iw = im.shape[:2]
    s = (w / iw) if w else (h / ih)
    return cv2.resize(im, (max(1, int(iw * s)), max(1, int(ih * s))), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)

def over(dst, src, cx, cy, blur=0, alpha=1.0, rot=0):
    if rot:
        h, w = src.shape[:2]; M = cv2.getRotationMatrix2D((w / 2, h / 2), rot, 1.0)
        src = cv2.warpAffine(src, M, (w, h), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
    if blur: src = cv2.GaussianBlur(pad(src, 0.1), (0, 0), blur)
    h, w = src.shape[:2]; x0, y0 = int(cx - w / 2), int(cy - h / 2)
    X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(dst.shape[1], x0 + w), min(dst.shape[0], y0 + h)
    if X1 <= X0 or Y1 <= Y0: return
    s = src[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]; a = s[..., 3:4] / 255 * alpha
    dst[Y0:Y1, X0:X1, :3] = dst[Y0:Y1, X0:X1, :3] * (1 - a) + s[..., :3] * a

def glow(dst, cx, cy, r, color, strength):
    h, w = dst.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / r
    g = np.clip(1 - d, 0, 1) ** 2 * strength
    dst[..., :3] += g[..., None] * np.array(color, np.float32)

def pad(src, k=0.25):
    p = int(max(src.shape[:2]) * k)
    return cv2.copyMakeBorder(src, p, p, p, p, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))

def gem_shadow(src):
    # a soft dark halo so floating gems separate from the background (padded so it never shows a box edge)
    src = pad(src)
    a = src[..., 3]; sh = np.zeros_like(src); sh[..., 3] = cv2.GaussianBlur(a, (0, 0), max(2, src.shape[1] * 0.05)) * 0.55
    return sh

def scene(W, H, layout):
    bg = cv2.imread(SRC + ('bg_portrait.png' if layout != 'promo' else 'bg_landscape.png')).astype(np.float32)
    s = max(W / bg.shape[1], H / bg.shape[0]) * (1.15 if layout != 'promo' else 1.0)
    bg = cv2.resize(bg, (int(bg.shape[1] * s), int(bg.shape[0] * s)), interpolation=cv2.INTER_CUBIC)
    oy = int((bg.shape[0] - H) * (0.35 if layout != 'promo' else 0.55)); ox = int((bg.shape[1] - W) / 2)
    bg = bg[oy:oy + H, ox:ox + W]
    bg = cv2.GaussianBlur(bg, (0, 0), 3.2 if layout == 'promo' else 7)  # depth: the tunnel sits well behind Digby
    bg = bg * (0.62 if layout == 'promo' else 0.42)
    img = np.dstack([bg, np.full((H, W), 255, np.float32)])
    return img

def tile():
    W, H = 576, 774
    img = scene(W, H, 'tile')
    glow(img, W * 0.5, H * 0.4, W * 0.95, (30, 110, 255), 0.75)    # a big warm lantern glow behind Digby (BGR): the tile's colour
    glow(img, W * 0.5, H * 1.0, W * 1.0, (25, 120, 240), 0.55)     # warm floor glow: the bottom is not dark
    gems = {k: rgba(A + f'{k}.png') for k in 'CTAESRD'}
    lantern = rgba(A + 'W.png'); nug = rgba(A + 'N.png')
    # far gems (small, soft)
    for k, x, y, sz, b, r in [('A', .12, .14, 60, 2.2, -12), ('S', .86, .12, 66, 2.2, 10), ('T', .9, .45, 56, 1.8, 18), ('C', .08, .5, 58, 1.8, -8)]:
        g = fit(gems[k], w=sz); over(img, g, W * x, H * y, blur=b, alpha=0.85, rot=r)
    # Digby, the hero
    dig = fit(rgba(A + 'digby_cheer.png'), h=int(H * 0.62))
    over(img, gem_shadow(dig), W * 0.5, H * 0.39 + 8)
    over(img, dig, W * 0.5, H * 0.39)
    # lantern beside him, glowing
    lw = fit(lantern, h=int(H * 0.15)); glow(img, W * 0.17, H * 0.56, W * 0.22, (60, 170, 255), 0.6); over(img, lw, W * 0.17, H * 0.56, rot=-8)
    # near gems (big, a touch of blur, in front)
    for k, x, y, sz, b, r in [('R', .85, .55, 112, 0.6, 14), ('E', .13, .27, 96, 0.8, -14), ('D', .86, .25, 100, 0.4, 12)]:
        g = fit(gems[k], w=sz); over(img, gem_shadow(g), W * x, H * y + 6); over(img, g, W * x, H * y, blur=b, rot=r)
    # nuggets spilling along the floor
    for x, sz, r in [(.08, 90, 10), (.22, 70, -20), (.36, 58, 30), (.64, 62, -10), (.78, 78, 25), (.93, 96, -15)]:
        n = fit(nug, w=sz); over(img, gem_shadow(n), W * x, H * 0.7 + 6); over(img, n, W * x, H * 0.7, rot=r)
    # title: the hanging sign
    logo = fit(rgba(A + 'logo.png'), w=int(W * 0.78))
    over(img, gem_shadow(logo), W * 0.5, H * 0.8 + 8)
    over(img, logo, W * 0.5, H * 0.8)
    out = np.clip(img[..., :3], 0, 255).astype(np.uint8)
    # SLOTZI small at the bottom
    txt = 'SLOTZI'; font = cv2.FONT_HERSHEY_DUPLEX; sc = 0.62; th = 1
    (tw, tht), _ = cv2.getTextSize(txt, font, sc, th)
    spaced = np.zeros((40, tw + 60, 3), np.uint8)
    x = 0
    for ch in txt:
        cv2.putText(spaced, ch, (x, 28), font, sc, (190, 215, 235), th, cv2.LINE_AA); x += cv2.getTextSize(ch, font, sc, th)[0][0] + 5
    spaced = spaced[:, :x]
    y0 = H - 46; x0 = (W - spaced.shape[1]) // 2
    roi = out[y0:y0 + 40, x0:x0 + spaced.shape[1]]
    m = spaced.max(axis=2, keepdims=True) / 255.0
    out[y0:y0 + 40, x0:x0 + spaced.shape[1]] = (roi * (1 - m * 0.85) + spaced * m * 0.85).astype(np.uint8)
    return out

def promo():
    W, H = 960, 400
    img = scene(W, H, 'promo')
    # fade the left into the site's dark so the banner copy reads
    x = np.linspace(0, 1, W)[None, :, None]
    fade = np.clip((x - 0.18) / 0.42, 0, 1)
    img[..., :3] = img[..., :3] * (0.25 + 0.75 * fade) + np.array([24, 19, 14], np.float32) * (1 - fade) * 0.75
    glow(img, W * 0.76, H * 0.55, W * 0.38, (40, 120, 255), 0.55)
    gems = {k: rgba(A + f'{k}.png') for k in 'CTAESRD'}
    for k, x2, y, sz, b, r in [('S', .56, .2, 54, 2, 10), ('A', .97, .18, 58, 2, -10), ('T', .6, .78, 50, 2, 14)]:
        over(img, fit(gems[k], w=sz), W * x2, H * y, blur=b, alpha=0.85, rot=r)
    dig = fit(rgba(A + 'digby_cheer.png'), h=int(H * 1.05))
    over(img, gem_shadow(dig), W * 0.77, H * 0.56 + 8); over(img, dig, W * 0.77, H * 0.56)
    for k, x2, y, sz, b, r in [('R', .93, .7, 96, .5, 14), ('E', .63, .42, 84, .6, -12), ('D', .93, .3, 80, .4, 10)]:
        g = fit(gems[k], w=sz); over(img, gem_shadow(g), W * x2, H * y + 5); over(img, g, W * x2, H * y, blur=b, rot=r)
    nug = rgba(A + 'N.png')
    for x2, sz, r in [(.66, 64, 10), (.86, 76, -20)]:
        n = fit(nug, w=sz); over(img, n, W * x2, H * 0.93, rot=r)
    return np.clip(img[..., :3], 0, 255).astype(np.uint8)

t = tile()
cv2.imwrite(OUT + 'tile.png', t)
cv2.imwrite(OUT + 'thumb.jpg', cv2.resize(t, (432, 580), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 88])
cv2.imwrite(OUT + 'promo.jpg', promo(), [cv2.IMWRITE_JPEG_QUALITY, 88])
print('ok')
