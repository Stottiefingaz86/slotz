"""Lobby game card in the crypto-casino style: a colour card with the character
breaking out over its top edge, the game logo as the title, the studio underneath.

usage: lobby_card.py out.png --top '#6a35c9' --bottom '#1e0b45' --logo logo.png
                     [--char cutout.png --crop x0,y0,x1,y1 --char-w 1.1 --char-top 0.0 --char-x 0.5]
                     [--art painting.jpg]   (no cut-out: the painting fills the card)

Writes a 576x774 PNG (2x of 288x387) with a transparent band above the card.
"""
import argparse
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 576, 774
CARD_TOP = int(H * 0.15)
R = 24
FLAT = False
FONT = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'


def hexrgb(s):
    s = s.lstrip('#')
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def vgrad(w, h, top, bottom):
    g = Image.new('RGBA', (w, h))
    px = g.load()
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = c + (255,)
    return g


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--top', required=True)
    ap.add_argument('--bottom', required=True)
    ap.add_argument('--logo', required=True)
    ap.add_argument('--char')
    ap.add_argument('--crop')
    ap.add_argument('--char-w', type=float, default=1.1, help='character width as a fraction of the card width')
    ap.add_argument('--char-top', type=float, default=0.0, help='top of the character as a fraction of the card height')
    ap.add_argument('--char-x', type=float, default=0.5)
    ap.add_argument('--pop-w', type=float, default=0.62, help='width of the window above the card where the character may break out')
    ap.add_argument('--art')
    ap.add_argument('--studio', default='SLOTMAKER')
    ap.add_argument('--flat', action='store_true', help='full-bleed tile: no pop-out, the character stays inside the card')
    a = ap.parse_args()
    global CARD_TOP, R
    if a.flat:
        CARD_TOP, R = 0, 0

    top, bottom = hexrgb(a.top), hexrgb(a.bottom)
    ch = H - CARD_TOP
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))

    # card body: vertical gradient with a soft light behind the character
    card = vgrad(W, ch, top, bottom)
    glow = Image.new('RGBA', (W, ch), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((W * 0.1, -ch * 0.25, W * 0.9, ch * 0.55), fill=tuple(min(255, c + 70) for c in top) + (150,))
    card.alpha_composite(glow.filter(ImageFilter.GaussianBlur(60)))
    if a.art:
        art = Image.open(a.art).convert('RGBA')
        s = max(W / art.width, ch / art.height)
        art = art.resize((round(art.width * s), round(art.height * s)), Image.LANCZOS)
        card = art.crop(((art.width - W) // 2, 0, (art.width - W) // 2 + W, ch))
    card_mask = Image.new('L', (W * 4, ch * 4), 0)
    ImageDraw.Draw(card_mask).rounded_rectangle((0, 0, W * 4 - 1, ch * 4 - 1), radius=R * 4, fill=255)
    card_mask = card_mask.resize((W, ch), Image.LANCZOS)
    body = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    body.paste(card, (0, CARD_TOP), card_mask)
    out.alpha_composite(body)

    # the character, allowed out over the top edge, kept inside the card elsewhere
    if a.char:
        c = Image.open(a.char).convert('RGBA')
        if a.crop:
            c = c.crop(tuple(int(v) for v in a.crop.split(',')))
        cw = round(W * a.char_w)
        c = c.resize((cw, round(c.height * cw / c.width)), Image.LANCZOS)
        layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        layer.paste(c, (round(W * a.char_x - cw / 2), round(H * a.char_top)), c)
        clip = Image.new('L', (W, H), 0)
        clip.paste(card_mask, (0, CARD_TOP))
        # above the card only the head breaks out: a soft rounded window, fading out at the very top
        pop = Image.new('L', (W, H), 0)
        pw = W * a.pop_w
        cx = W * a.char_x
        ImageDraw.Draw(pop).rounded_rectangle((cx - pw / 2, -40, cx + pw / 2, CARD_TOP + R * 2), radius=pw * 0.45, fill=255)
        pop = pop.filter(ImageFilter.GaussianBlur(14))
        ramp = Image.linear_gradient('L').resize((W, 36))
        top_fade = Image.new('L', (W, H), 255)
        top_fade.paste(ramp, (0, 0))
        pop = Image.composite(pop, Image.new('L', (W, H), 0), top_fade)
        if not a.flat:
            clip = Image.fromarray(np.maximum(np.array(clip), np.array(pop)))
        la = layer.getchannel('A')
        layer.putalpha(Image.composite(la, Image.new('L', (W, H), 0), clip))
        # soft drop shadow on the card under the pop-out
        sh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        sh.putalpha(layer.getchannel('A').point(lambda v: int(v * 0.45)))
        sh = sh.filter(ImageFilter.GaussianBlur(10))
        shm = Image.new('L', (W, H), 0)
        shm.paste(card_mask, (0, CARD_TOP))
        sh.putalpha(Image.composite(sh.getchannel('A'), Image.new('L', (W, H), 0), shm))
        out.alpha_composite(sh, (0, 8))
        out.alpha_composite(layer)

    # bottom wash in the card colour so the title reads
    wash = Image.new('RGBA', (W, ch), (0, 0, 0, 0))
    wp = wash.load()
    for y in range(ch):
        t = y / ch
        al = 0 if t < 0.42 else min(1, (t - 0.42) / 0.3)
        for x in range(W):
            wp[x, y] = bottom + (int(255 * al),)
    wl = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    wl.paste(wash, (0, CARD_TOP), Image.composite(wash.getchannel('A'), Image.new('L', (W, ch), 0), card_mask))
    out.alpha_composite(wl)

    # the title: the game's own logo
    logo = Image.open(a.logo).convert('RGBA')
    logo = logo.crop(logo.getbbox())
    s = min(W * 0.86 / logo.width, H * 0.24 / logo.height)
    logo = logo.resize((round(logo.width * s), round(logo.height * s)), Image.LANCZOS)
    ly = round(H * 0.895 - logo.height)
    shadow = Image.new('RGBA', logo.size, (0, 0, 0, 0))
    shadow.putalpha(logo.getchannel('A').point(lambda v: int(v * 0.6)))
    out.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(8)), ((W - logo.width) // 2, ly + 6))
    out.alpha_composite(logo, ((W - logo.width) // 2, ly))

    # studio line
    d = ImageDraw.Draw(out)
    f = ImageFont.truetype(FONT, 20)
    text = ' '.join(a.studio)
    tw = d.textlength(text, font=f)
    d.text(((W - tw) / 2, H * 0.925), text, font=f, fill=(255, 255, 255, 150))

    out.save(a.out)
    print(a.out, out.size)


if __name__ == '__main__':
    main()
