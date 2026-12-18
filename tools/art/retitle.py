"""Redraw a lobby tile's baked-in title as flat white, with no coloured drop shadow.

usage: python3 tools/art/retitle.py in.png out.png "TITLE" ["SECOND LINE"]
The old title (bright letters plus their glow or offset shadow) is found in the bottom of the tile,
inpainted away, the bottom is eased darker so the new title reads, and the title is set in
Montserrat Black, white, centred on the same spot."""
import sys
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/truetype/google-fonts/ofl/montserrat/Montserrat[wght].ttf'


def font(size):
    f = ImageFont.truetype(FONT, size)
    f.set_variation_by_axes([900])
    return f


def main():
    src, dst, *lines = sys.argv[1:]
    im = Image.open(src).convert('RGBA')
    W, H = im.size
    a = np.array(im.convert('RGB'))
    # the old title: the lowest band of rows full of near-white pixels (one run per line of text)
    bright = a.min(axis=2) > 225
    rows = bright.sum(axis=1) > max(12, W // 40)
    y = H - 1
    while y > 0 and not rows[y]:
        y -= 1
    runs, end, gap = [], y, 0
    while y > H * 0.45:
        if rows[y]:
            if gap >= 5:
                runs.append((y + gap + 1, end))
                if gap > 30:
                    break
                end = y
            gap = 0
        else:
            gap += 1
            if gap > 30:
                break
        y -= 1
    if not gap > 30 and y <= H * 0.45:
        pass
    runs.append((y + gap + 1, end))
    runs = [r for r in runs if r[1] - r[0] >= 18][: len(lines)][::-1]
    y0, y1 = runs[0][0], runs[-1][1]
    cols = np.nonzero(bright[y0:y1 + 1].sum(axis=0) > 1)[0]
    x0, x1 = cols.min(), cols.max()
    # mask the letters and whatever shadow or glow sits around them
    pad = 32
    mask = np.zeros((H, W), np.uint8)
    mask[max(0, y0 - pad):min(H, y1 + pad + 10), max(0, x0 - pad):min(W, x1 + pad)] = 255
    bgr = cv2.cvtColor(a, cv2.COLOR_RGB2BGR)
    clean = cv2.inpaint(bgr, mask, 9, cv2.INPAINT_TELEA)
    # blend the patch in through a feathered edge so no box shows
    soft = cv2.GaussianBlur(mask.astype(np.float32) / 255.0, (0, 0), 14)[..., None]
    clean = cv2.GaussianBlur(clean, (0, 0), 6) * soft + bgr * (1 - soft)
    out = Image.fromarray(cv2.cvtColor(clean.astype(np.uint8), cv2.COLOR_BGR2RGB)).convert('RGBA')
    # ease the bottom darker so the white title reads without any shadow
    fade_top = max(0, y0 - 120)
    g = np.zeros((H, W), np.float32)
    for y in range(fade_top, H):
        g[y] = min(1.0, (y - fade_top) / max(1, (y0 + (y1 - y0) // 2) - fade_top)) * 0.55
    dark = Image.new('RGBA', (W, H), (10, 8, 20, 0))
    dark.putalpha(Image.fromarray((g * 255).astype(np.uint8)))
    out.alpha_composite(dark)
    # the new title, same height and centre as the old one
    d = ImageDraw.Draw(out)
    # match each line's cap height (Montserrat caps are ~0.70 em) and keep it inside the tile
    for ln, (ra, rb) in zip(lines, runs):
        size = int((rb - ra) / 0.70)
        while True:
            f = font(size)
            bb = d.textbbox((0, 0), ln, font=f)
            if bb[2] - bb[0] <= W * 0.88:
                break
            size -= 2
        tw = bb[2] - bb[0]
        cap = d.textbbox((0, 0), 'H', font=f)
        ly = (ra + rb) / 2 - (cap[1] + cap[3]) / 2
        d.text((W / 2 - tw / 2 - bb[0], ly), ln, font=f, fill=(255, 255, 255, 255))
    out.convert('RGB').save(dst) if dst.endswith('.jpg') else out.save(dst)


if __name__ == '__main__':
    main()
