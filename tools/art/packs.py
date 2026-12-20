"""
Booster pack fronts, composed from each game's painted art (no code-drawn shapes).
The page adds the pack's top seal band (with the casino's logo), the title, the label
strip and the crimped ends, so these images carry only the picture.

    python3 tools/art/packs.py      -> apps/web/public/packs/<id>.jpg (600x940)
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'apps/web/public/packs'
PM = ROOT / 'games/thunder-wheel/client/public/art'
LL = ROOT / 'games/lantern-lode/client/public/art'
LOBBY = ROOT / 'apps/web/public/art'
W, H = 600, 940


def rgba(p):
    return Image.open(p).convert('RGBA')


def trim(im, th=24):
    bb = im.split()[3].point(lambda v: 255 if v > th else 0).getbbox()
    return im.crop(bb) if bb else im


def fit_w(im, w):
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def fit_h(im, h):
    return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)


def cover(im, w, h, focus=(0.5, 0.5)):
    k = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x = round((im.width - w) * focus[0])
    y = round((im.height - h) * focus[1])
    return im.crop((x, y, x + w, y + h))


def shadow(im, blur=18, alpha=150, off=(0, 14)):
    a = im.split()[3].point(lambda v: v * alpha // 255)
    s = Image.new('RGBA', (im.width + blur * 4, im.height + blur * 4), (0, 0, 0, 0))
    s.paste(Image.new('RGBA', im.size, (0, 0, 0, 255)), (blur * 2, blur * 2), a)
    return s.filter(ImageFilter.GaussianBlur(blur)), (off[0] - blur * 2, off[1] - blur * 2)


def put(canvas, im, x, y, drop=True):
    """paste a cutout with a soft drop shadow, x/y = top-left"""
    if drop:
        s, (dx, dy) = shadow(im)
        _comp(canvas, s, x + dx, y + dy)
    _comp(canvas, im, x, y)


def _comp(canvas, im, x, y):
    # alpha_composite needs the layer inside the canvas: crop what falls outside
    l, t = max(0, -x), max(0, -y)
    r, b = min(im.width, canvas.width - x), min(im.height, canvas.height - y)
    if r <= l or b <= t:
        return
    canvas.alpha_composite(im.crop((l, t, r, b)), (x + l, y + t))


def vfade(im, start, end, top=False):
    """fade an image's alpha to 0 between rows start..end (fractions)"""
    a = im.split()[3]
    m = Image.new('L', im.size, 255)
    d = ImageDraw.Draw(m)
    h = im.height
    for y in range(round(start * h), round(end * h)):
        t = (y - start * h) / max(1, (end - start) * h)
        v = round(255 * (1 - t) if not top else 255 * t)
        d.line([(0, y), (im.width, y)], fill=v)
    if not top:
        d.rectangle([0, round(end * h), im.width, h], fill=0)
    from PIL import ImageChops
    im.putalpha(ImageChops.multiply(a, m))
    return im


def hfade(im, width=0.18):
    """feather the left edge (a cutout cropped from a wider picture)"""
    from PIL import ImageChops
    m = Image.new('L', im.size, 255)
    d = ImageDraw.Draw(m)
    w = round(im.width * width)
    for x in range(w):
        d.line([(x, 0), (x, im.height)], fill=round(255 * x / w))
    im.putalpha(ImageChops.multiply(im.split()[3], m))
    return im


def glow(canvas, cx, cy, r, color, strength=0.55):
    g = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color + (round(255 * strength),))
    g = g.filter(ImageFilter.GaussianBlur(r * 0.45))
    canvas.alpha_composite(g)


def grade(im, color, amount):
    """wash a background toward the pack colour so packs read as a set"""
    tint = Image.new('RGBA', im.size, color + (255,))
    return Image.blend(im, tint, amount)


def game_pack(tile, logo, bg, bgcolor, logo_w, logo_y, crop_bottom=0.66, char_y=0):
    """one game: its lobby tile's character over its own backdrop, with its painted logo"""
    c = Image.new('RGBA', (W, H), bgcolor + (255,))
    back = cover(rgba(bg), W, H, (0.5, 0.35))
    back = ImageEnhance.Brightness(back).enhance(0.62)
    c.alpha_composite(back)
    t = rgba(tile)
    t = t.crop((0, 0, t.width, round(t.height * crop_bottom)))
    t = fit_w(t, W)
    t = vfade(t, 0.72, 1.0)
    _comp(c, t, 0, char_y)
    lg = fit_w(trim(rgba(logo)), logo_w)
    put(c, lg, (W - lg.width) // 2, logo_y)
    return c


def collage(bg, color, items):
    c = Image.new('RGBA', (W, H), (12, 10, 18, 255))
    back = cover(rgba(bg), W, H, (0.5, 0.3))
    back = grade(ImageEnhance.Brightness(back).enhance(0.55), color, 0.28)
    c.alpha_composite(back)
    glow(c, W // 2, 420, 260, color, 0.5)
    for it in items:
        im = trim(rgba(it['src']))
        if 'crop' in it:
            x0, y0, x1, y1 = it['crop']
            im = im.crop((round(x0 * im.width), round(y0 * im.height), round(x1 * im.width), round(y1 * im.height)))
        im = fit_h(im, it['h']) if 'h' in it else fit_w(im, it['w'])
        if it.get('rot'):
            im = im.rotate(it['rot'], resample=Image.BICUBIC, expand=True)
        if it.get('flip'):
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        if it.get('fade'):
            im = vfade(im, *it['fade'])
        if it.get('hfade'):
            im = hfade(im, it['hfade'])
        x = round(it['x'] * W - im.width / 2)
        y = round(it['y'] * H - im.height / 2)
        put(c, im, x, y, drop=it.get('drop', True))
    return c


SKIP: set = set()


def save(c, name):
    if name in SKIP:
        return
    OUT.mkdir(parents=True, exist_ok=True)
    c.convert('RGB').save(OUT / f'{name}.jpg', quality=88)
    print('wrote', name)


KING = {'src': LOBBY / 'thunder-wheel/banner.png', 'crop': (0.4, 0, 1, 1), 'fade': (0.62, 0.98), 'hfade': 0.16}
DIGBY = {'src': LL / 'digby_cheer.png'}

# painted pack fronts (art/booster-pack-prompts.md): drop the Gemini image at tools/art/packs_src/<id>.png|jpg
SRC = Path(__file__).resolve().parent / 'packs_src'


def painted(pid, focus=(0.5, 0.42)):
    """a painted 2:3 front, cropped to the pack (hero kept in the upper part) with the bottom darkened for the title"""
    for ext in ('png', 'jpg', 'jpeg', 'webp'):
        f = SRC / f'{pid}.{ext}'
        if f.exists():
            im = cover(Image.open(f).convert('RGB'), W, H, focus)
            # the name and label sit in the bottom third: a soft dark ramp keeps them readable on any art
            ramp = Image.new('L', (1, H))
            for y in range(H):
                t = max(0.0, (y / H - 0.58) / 0.42)
                ramp.putpixel((0, y), int(150 * t * t))
            ramp = ramp.resize((W, H))
            dark = Image.new('RGB', (W, H), (8, 9, 12))
            return Image.composite(dark, im, ramp).convert('RGBA')
    return None


if __name__ == '__main__':
    save(game_pack(LOBBY / 'thunder-wheel/tile.png', PM / 'logo.png', PM / 'bg_tall.jpg', (38, 18, 70), 470, 520), 'power-monger')
    save(game_pack(LOBBY / 'lantern-lode/tile.png', LL / 'logo.png', LL / 'bg_portrait.jpg', (40, 24, 14), 480, 520), 'lantern-lode')

    # painted fronts win where they exist (Power Monger keeps its own)
    done = set()
    for pid in ('starter', 'lantern-lode', 'bonus-buy', 'mega-bonus'):
        im = painted(pid)
        if im is not None:
            save(im, pid)
            done.add(pid)
    SKIP.update(done)
    # mixed packs: both heroes with their treasure, title set by the page
    save(collage(LL / 'bg_portrait.jpg', (20, 184, 166), [
        {'src': PM / 'H1.png', 'w': 250, 'x': 0.29, 'y': 0.31, 'rot': -8},
        {**DIGBY, 'h': 360, 'x': 0.70, 'y': 0.36, 'flip': True},
        {'src': PM / 'C.png', 'w': 150, 'x': 0.16, 'y': 0.55, 'rot': 12},
        {'src': LL / 'R.png', 'w': 120, 'x': 0.52, 'y': 0.58, 'rot': -10},
        {'src': LL / 'N.png', 'w': 120, 'x': 0.86, 'y': 0.60, 'rot': 8},
        {'src': LL / 'W.png', 'h': 170, 'x': 0.36, 'y': 0.56, 'rot': -6},
    ]), 'starter')
    save(collage(PM / 'bg_tall.jpg', (236, 72, 153), [
        {**DIGBY, 'h': 380, 'x': 0.72, 'y': 0.36, 'flip': True},
        {'src': PM / 'H1.png', 'w': 280, 'x': 0.29, 'y': 0.30, 'rot': 7},
        {'src': PM / 'B.png', 'w': 190, 'x': 0.20, 'y': 0.58, 'rot': -10},
        {'src': PM / 'C.png', 'w': 140, 'x': 0.52, 'y': 0.62, 'rot': 8},
        {'src': LL / 'N.png', 'w': 130, 'x': 0.84, 'y': 0.62, 'rot': -6},
    ]), 'bonus-buy')
    save(collage(PM / 'bg_tall.jpg', (244, 63, 94), [
        {'src': PM / 'H1.png', 'w': 300, 'x': 0.30, 'y': 0.33, 'rot': -6},
        {**DIGBY, 'h': 380, 'x': 0.72, 'y': 0.37, 'flip': True},
        {'src': PM / 'C.png', 'w': 170, 'x': 0.18, 'y': 0.62, 'rot': 10},
        {'src': PM / 'C.png', 'w': 130, 'x': 0.40, 'y': 0.66, 'rot': -14},
        {'src': LL / 'N.png', 'w': 150, 'x': 0.66, 'y': 0.64, 'rot': 6},
        {'src': LL / 'R.png', 'w': 120, 'x': 0.88, 'y': 0.60, 'rot': 12},
    ]), 'mega-bonus')
