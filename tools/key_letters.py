"""Cut gem letters (gold rim) off a green screen. Background = large connected
screen-coloured regions (outside + holes), so green gems inside the rim survive."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage

def cut(src):
    im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    k = 20
    bg = np.median(np.concatenate([im[:k,:k], im[:k,-k:], im[-k:,:k], im[-k:,-k:]]).reshape(-1,3), axis=0)
    d = np.sqrt(((im - bg) ** 2).sum(-1))
    screen = d < 90
    lab, n = ndimage.label(screen)
    sizes = ndimage.sum(screen, lab, range(1, n + 1))
    keep = np.isin(lab, 1 + np.nonzero(sizes > 1500)[0])
    fg = ~keep
    fg = ndimage.binary_fill_holes(fg) & ~keep            # fill tiny gaps only
    fg = ndimage.binary_erosion(fg, iterations=1)          # choke 1px past the rim's screen-mixed edge
    lab, n = ndimage.label(fg)
    if n > 1:
        s = ndimage.sum(fg, lab, range(1, n + 1)); fg = np.isin(lab, 1 + np.nonzero(s > 400)[0])
    a = ndimage.gaussian_filter(fg.astype(np.float32), 0.8)
    a = np.clip((a - 0.15) / 0.7, 0, 1)
    # despill the edge band: gold rim has r >= g, so clamp green there
    edge = ndimage.binary_dilation(~fg, iterations=4) & (a > 0)
    g = im[..., 1]; im[..., 1] = np.where(edge, np.minimum(g, im[..., 0] * 0.95), g)
    return np.dstack([im, a * 255]).clip(0, 255).astype(np.uint8)

def fit(rgba, size, pad=0.06):
    img = Image.fromarray(rgba, 'RGBA'); img = img.crop(img.getbbox())
    s = size * (1 - 2 * pad) / max(img.size)
    img = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    out = Image.new('RGBA', (size, size)); out.alpha_composite(img, ((size - img.width) // 2, (size - img.height) // 2))
    return out

if __name__ == '__main__':
    fit(cut(sys.argv[1]), int(sys.argv[3]) if len(sys.argv) > 3 else 768).save(sys.argv[2])
