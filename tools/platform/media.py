"""Index of the marketing assets the back office Media page packs for casinos.

    python3 tools/platform/media.py

Reads the lobby art (apps/web/public/art/<game>/), each game's logo and the screenshots taken by
media_shots.py, and writes apps/web/public/media/index.json (paths are from the site root).
"""
import datetime, json, os, shutil
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PUB = os.path.join(ROOT, 'apps/web/public')
LABELS = [
    ('logo.png', 'Game logo', 'logo'),
    ('tile.png', 'Lobby tile', 'tile'),
    ('thumb.jpg', 'Lobby thumbnail', 'thumb'),
    ('card.png', 'Character card', 'card'),
    ('promo.jpg', 'Promo banner', 'promo'),
    ('hero.jpg', 'Hero banner', 'hero'),
    ('banner.png', 'Banner cut-out', 'banner'),
    ('screenshot-desktop.jpg', 'Screenshot · desktop', 'screenshot-desktop'),
    ('screenshot-mobile.jpg', 'Screenshot · phone', 'screenshot-mobile'),
]


# out-of-date art kept for history but never sent to casinos: Power Monger's early concept hero
# (Thunder Herd symbols on the old wheel) and its card with the old "Slotmaker" name
EXCLUDE = {'thunder-wheel': {'hero.jpg', 'card.png'}}


def entry(rel, label, kind):
    p = os.path.join(PUB, rel)
    with Image.open(p) as im:
        w, h = im.size
    return {'path': rel, 'label': label, 'kind': kind, 'w': w, 'h': h, 'bytes': os.path.getsize(p)}


games = {}
for g in json.load(open(os.path.join(PUB, 'catalogue.json'))):
    if g['status'] != 'live':
        continue
    gid = g['id']
    media = os.path.join(PUB, 'media', gid)
    os.makedirs(media, exist_ok=True)
    logo = os.path.join(ROOT, 'games', gid, 'client/public/art/logo.png')
    if os.path.exists(logo):
        shutil.copyfile(logo, os.path.join(media, 'logo.png'))
    files = []
    for name, label, kind in LABELS:
        if name in EXCLUDE.get(gid, ()):
            continue
        for rel in (f'media/{gid}/{name}', f'art/{gid}/{name}'):
            if os.path.exists(os.path.join(PUB, rel)):
                files.append(entry(rel, label, kind))
                break
    games[gid] = files

brand = [entry('brand/slotzi.png', 'Slotzi logo', 'logo'), entry('brand/slotzi-120.png', 'Slotzi logo, small', 'logo-small')]
out = {'builtAt': datetime.date.today().isoformat(), 'brand': brand, 'games': games}
json.dump(out, open(os.path.join(PUB, 'media/index.json'), 'w'), indent=1)
print('media index:', {k: len(v) for k, v in games.items()})
