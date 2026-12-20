"""
Square game icons (thumb.jpg, 432 x 432) for every place a game shows as a square: the loading screen, the side
menu's last game, search, the game's info. Cut from the game's portrait tile around its hero, above the title and
clear of the corner mark, so no title is ever sliced in half.

    python3 tools/art/thumbs.py            -> apps/web/public/art/<id>/thumb.jpg
"""
from pathlib import Path
import sys
from PIL import Image

ART = Path(__file__).resolve().parents[2] / 'apps/web/public/art'
SIZE = 432
# per game: where the square sits, as (horizontal centre, top, bottom) shares of the tile. The top stays below the
# corner mark (about 11%); the bottom stays above the title (most start near 76%; logos with art start higher)
BOUNDS = {
    'default': (0.5, 0.135, 0.76),
    'thunder-wheel': (0.5, 0.11, 0.655),
    'thunder-herd': (0.5, 0.10, 0.70),
    'lantern-lode': (0.5, 0.12, 0.71),
    'craps': (0.46, 0.135, 0.76),
    'crash': (0.56, 0.135, 0.76),
}


def icon(gid: str):
    tile = ART / gid / 'tile.png'
    if not tile.exists():
        return False
    im = Image.open(tile).convert('RGB')
    w, h = im.size
    cx, top, bottom = BOUNDS.get(gid, BOUNDS['default'])
    y0, y1 = round(h * top), round(h * bottom)
    s = min(w, y1 - y0)
    x0 = min(max(0, round(w * cx - s / 2)), w - s)
    sq = im.crop((x0, y0, x0 + s, y0 + s)).resize((SIZE, SIZE), Image.LANCZOS)
    sq.save(ART / gid / 'thumb.jpg', quality=88)
    return True


if __name__ == '__main__':
    ids = sys.argv[1:] or sorted(p.name for p in ART.iterdir() if (p / 'tile.png').exists())
    for gid in ids:
        print(gid, 'ok' if icon(gid) else 'no tile')
