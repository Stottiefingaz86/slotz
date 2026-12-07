"""
Lobby art, composed from each game's own assets (no screenshots):
  thumb.jpg   600x800  art-led tile: key art, the title, the studio
  banner.png  720x420  transparent cut-out for the promo cards (the card colour is CSS)
Run: python3 tools/platform/tiles.py
"""
import math, os, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'apps/web/public/art')
DISPLAY = os.path.join(HERE, 'fonts/AlfaSlabOne.ttf')
UI = os.path.join(HERE, 'fonts/Inter-Bold.otf')
GAMES = os.path.join(ROOT, 'games')
BUFFALO = os.path.join(HERE, 'art/buffalo.png')
random.seed(7)


def cover(im, w, h, fy=0.5):
    s = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x = (im.width - w) // 2
    y = int((im.height - h) * fy)
    return im.crop((x, y, x + w, y + h))


def glow(size, xy, r, color, alpha):
    g = Image.new('RGBA', size, (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    d.ellipse((xy[0] - r, xy[1] - r, xy[0] + r, xy[1] + r), fill=color + (alpha,))
    return g.filter(ImageFilter.GaussianBlur(r * 0.45))


def vignette(im, strength=0.75, bottom=0.85):
    w, h = im.size
    m = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(m)
    # dark band at the bottom for the title, soft edges all round
    for y in range(h):
        t = max(0, (y - h * 0.45) / (h * 0.55))
        d.line((0, y, w, y), fill=int(255 * bottom * t ** 1.4))
    edge = Image.new('L', (w, h), 0)
    ImageDraw.Draw(edge).rectangle((0, 0, w, h), outline=255, width=int(w * 0.08))
    edge = edge.filter(ImageFilter.GaussianBlur(w * 0.08))
    m = ImageChops.lighter(m, edge.point(lambda v: int(v * strength)))
    dark = Image.new('RGBA', (w, h), (6, 8, 20, 255))
    return Image.composite(dark, im, m)


def title(im, lines, y_bottom, max_w, size, fill_top=(255, 244, 196), fill_bot=(255, 178, 28), stroke=(40, 14, 0)):
    """heavy display title, gold gradient, dark outline and a drop shadow, bottom-anchored"""
    w, h = im.size
    fonts = []
    for ln in lines:
        s = size
        f = ImageFont.truetype(DISPLAY, s)
        while f.getlength(ln) > max_w and s > 20:
            s -= 2
            f = ImageFont.truetype(DISPLAY, s)
        fonts.append(f)
    heights = [f.getbbox(ln)[3] - f.getbbox(ln)[1] for f, ln in zip(fonts, lines)]
    gap = int(size * 0.08)
    y = y_bottom - sum(heights) - gap * (len(lines) - 1)
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    shadow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for f, ln, hh in zip(fonts, lines, heights):
        bb = f.getbbox(ln)
        x = (w - (bb[2] - bb[0])) // 2 - bb[0]
        yy = y - bb[1]
        sw = max(4, int(f.size * 0.09))
        ImageDraw.Draw(shadow).text((x, yy + sw * 1.2), ln, font=f, fill=(0, 0, 0, 200), stroke_width=sw + 2, stroke_fill=(0, 0, 0, 200))
        # outline
        ImageDraw.Draw(layer).text((x, yy), ln, font=f, fill=stroke + (255,), stroke_width=sw, stroke_fill=stroke + (255,))
        # gradient face
        mask = Image.new('L', (w, h), 0)
        ImageDraw.Draw(mask).text((x, yy), ln, font=f, fill=255)
        grad = Image.new('RGBA', (w, h))
        gd = ImageDraw.Draw(grad)
        top, bot = y, y + hh
        for yy2 in range(max(0, top - 4), min(h, bot + 8)):
            t = min(1, max(0, (yy2 - top) / max(1, hh)))
            c = tuple(int(fill_top[i] + (fill_bot[i] - fill_top[i]) * t) for i in range(3))
            gd.line((0, yy2, w, yy2), fill=c + (255,))
        layer = Image.composite(grad, layer, mask)
        # specular line across the upper third of the letters
        hi = Image.new('L', (w, h), 0)
        ImageDraw.Draw(hi).rectangle((0, top + hh * 0.12, w, top + hh * 0.3), fill=90)
        hi = ImageChops.multiply(hi, mask)
        layer = Image.composite(Image.new('RGBA', (w, h), (255, 255, 255, 255)), layer, hi)
        y += hh + gap
    shadow = shadow.filter(ImageFilter.GaussianBlur(6))
    im.alpha_composite(shadow)
    im.alpha_composite(layer)


def caption(im, text, y):
    w = im.width
    f = ImageFont.truetype(UI, 22)
    tw = f.getlength(text)
    d = ImageDraw.Draw(im)
    d.text(((w - tw) / 2 + 1, y + 1), text, font=f, fill=(0, 0, 0, 180))
    d.text(((w - tw) / 2, y), text, font=f, fill=(206, 214, 238, 255))


def wheel(R, skin):
    """a prize wheel drawn flat: slices, gold rim, studs, hub"""
    S = R * 2 + 40
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = S / 2
    n = 8
    cols = {'mega': [(90, 42, 168), (61, 27, 125)], 'ultra': [(168, 23, 47), (116, 16, 31)], 'super': [(15, 111, 143), (11, 79, 110)]}[skin]
    vals = ['50×', '100×', '75×', '250×', '50×', '150×', '100×', '75×'] if skin == 'mega' else ['250×', '500×', '1000×', '250×', '2000×', '500×', '5000×', '750×']
    r = R * 0.9
    for i in range(n):
        a0 = i * 360 / n - 90 - 360 / n / 2
        d.pieslice((c - r, c - r, c + r, c + r), a0, a0 + 360 / n, fill=cols[i % 2] + (255,))
    # radial shading
    sh = Image.new('L', (S, S), 0)
    sd = ImageDraw.Draw(sh)
    for k in range(40):
        rr = r * (1 - k / 40)
        sd.ellipse((c - rr, c - rr, c + rr, c + rr), fill=int(120 * (1 - k / 40) ** 2))
    im = Image.composite(Image.new('RGBA', (S, S), (0, 0, 0, 255)), im, sh.point(lambda v: int(v * 0.55)))
    d = ImageDraw.Draw(im)
    for i in range(n):
        a = math.radians(i * 360 / n - 90 - 360 / n / 2)
        d.line((c, c, c + math.cos(a) * r, c + math.sin(a) * r), fill=(255, 227, 160, 220), width=4)
    # numbers
    f = ImageFont.truetype(DISPLAY, int(R * 0.15))
    for i, v in enumerate(vals):
        a = i * 360 / n - 90
        t = Image.new('RGBA', (int(R * 0.9), int(R * 0.3)), (0, 0, 0, 0))
        td = ImageDraw.Draw(t)
        tw = f.getlength(v)
        td.text(((t.width - tw) / 2, 4), v, font=f, fill=(255, 214, 90, 255), stroke_width=4, stroke_fill=(32, 12, 0, 255))
        t = t.rotate(-a, expand=True, resample=Image.BICUBIC)
        px = c + math.cos(math.radians(a)) * r * 0.62 - t.width / 2
        py = c + math.sin(math.radians(a)) * r * 0.62 - t.height / 2
        im.alpha_composite(t, (int(px), int(py)))
    # rim: dark, gold, highlight
    d.ellipse((c - R, c - R, c + R, c + R), outline=(42, 22, 0, 255), width=int(R * 0.12))
    d.ellipse((c - R * 0.985, c - R * 0.985, c + R * 0.985, c + R * 0.985), outline=(242, 183, 49, 255), width=int(R * 0.085))
    d.ellipse((c - R * 0.93, c - R * 0.93, c + R * 0.93, c + R * 0.93), outline=(255, 241, 184, 255), width=3)
    for i in range(24):
        a = math.radians(i * 15)
        x, y = c + math.cos(a) * R * 0.945, c + math.sin(a) * R * 0.945
        on = i % 3 == 0
        d.ellipse((x - R * 0.026, y - R * 0.026, x + R * 0.026, y + R * 0.026), fill=(255, 246, 204, 255) if on else (255, 194, 61, 255), outline=(58, 34, 0, 255), width=2)
    # hub
    d.ellipse((c - R * 0.19, c - R * 0.19, c + R * 0.19, c + R * 0.19), fill=(240, 176, 42, 255), outline=(58, 29, 0, 255), width=5)
    d.ellipse((c - R * 0.13, c - R * 0.13, c + R * 0.13, c + R * 0.13), fill=(11, 26, 51, 255), outline=(255, 224, 138, 255), width=3)
    s = R * 0.011
    pts = [(2, -9), (-5, 1), (0, 1), (-2, 9), (5, -1), (0, -1)]
    d.polygon([(c + x * s, c + y * s) for x, y in pts], fill=(255, 210, 63, 255))
    return im


def buffalo(scale):
    b = Image.open(BUFFALO).convert('RGBA')
    return b.resize((int(b.width * scale), int(b.height * scale)), Image.LANCZOS)


def thunder_wheel():
    W, H = 600, 800
    bg = Image.open(os.path.join(GAMES, 'thunder-wheel/client/public/art/bg_tall.jpg')).convert('RGBA')
    im = cover(bg, W, H, 0.25)
    im.alpha_composite(glow((W, H), (W // 2, 250), 300, (120, 70, 255), 150))
    wh = wheel(265, 'mega')
    im.alpha_composite(wh, ((W - wh.width) // 2, -60))
    im.alpha_composite(glow((W, H), (W // 2, 400), 200, (80, 200, 255), 120))
    b = buffalo(0.9)
    im.alpha_composite(b, ((W - b.width) // 2, 175))
    im = vignette(im, 0.8, 0.92)
    logo = Image.open(os.path.join(GAMES, 'thunder-wheel/client/public/art/logo.png')).convert('RGBA')
    lw = W - 120
    logo = logo.resize((lw, int(logo.height * lw / logo.width)), Image.LANCZOS)
    im.alpha_composite(logo, ((W - lw) // 2, H - 60 - logo.height))
    caption(im, 'SLOTMAKER', H - 50)
    return im.convert('RGB')


def thunder_herd():
    W, H = 600, 800
    bg = Image.open(os.path.join(GAMES, 'thunder-herd/client/public/art/bg_tall.jpg')).convert('RGBA')
    im = cover(bg, W, H, 0.2)
    im.alpha_composite(glow((W, H), (W // 2, 330), 280, (60, 190, 255), 170))
    b = buffalo(1.1)
    im.alpha_composite(b, ((W - b.width) // 2, 10))
    im = vignette(im, 0.8, 0.95)
    logo = Image.open(os.path.join(GAMES, 'thunder-herd/client/public/art/logo.png')).convert('RGBA')
    lw = W - 110
    logo = logo.resize((lw, int(logo.height * lw / logo.width)), Image.LANCZOS)
    im.alpha_composite(logo, ((W - lw) // 2, H - 64 - logo.height))
    caption(im, 'SLOTMAKER', H - 50)
    return im.convert('RGB')


def prototype():
    W, H = 600, 800
    im = Image.new('RGBA', (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H
        d.line((0, y, W, y), fill=(int(120 - 80 * t), int(40 + 10 * t), int(170 - 60 * t), 255))
    rng = random.Random(3)
    for _ in range(26):
        x, y, r = rng.randint(0, W), rng.randint(0, H - 200), rng.randint(30, 80)
        col = rng.choice([(255, 120, 200), (120, 220, 255), (255, 210, 90), (160, 255, 150)])
        im.alpha_composite(glow((W, H), (x, y), r, col, 160))
        ImageDraw.Draw(im).ellipse((x - r * 0.5, y - r * 0.5, x + r * 0.5, y + r * 0.5), fill=col + (255,), outline=(255, 255, 255, 200), width=4)
    im = vignette(im, 0.7, 0.95)
    title(im, ['PROTOTYPE'], H - 80, W - 70, 96, fill_top=(255, 255, 255), fill_bot=(190, 210, 255), stroke=(30, 10, 60))
    caption(im, 'SLOTMAKER', H - 50)
    return im.convert('RGB')


def banner_wheel():
    W, H = 720, 420
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    wh = wheel(200, 'ultra')
    im.alpha_composite(wh, (300, -10))
    b = buffalo(0.78)
    im.alpha_composite(b, (190, H - b.height + 20))
    return im


def banner_herd():
    W, H = 720, 420
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    b = buffalo(0.92)
    im.alpha_composite(b, (260, H - b.height + 40))
    return im


if __name__ == '__main__':
    for gid, fn in (('thunder-wheel', thunder_wheel), ('thunder-herd', thunder_herd), ('proto', prototype)):
        os.makedirs(os.path.join(OUT, gid), exist_ok=True)
        fn().save(os.path.join(OUT, gid, 'thumb.jpg'), quality=88)
    banner_wheel().save(os.path.join(OUT, 'thunder-wheel', 'banner.png'))
    banner_herd().save(os.path.join(OUT, 'thunder-herd', 'banner.png'))
    print('tiles written')
