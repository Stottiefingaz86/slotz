"""Game tiles as WebP: the same picture at about a tenth of the weight (a 576x774 tile is ~600 KB as PNG, ~60 KB as
WebP). Writes art/<game>/tile.webp beside each tile.png when missing or older; the catalogue uses the WebP when
there is one. Run after adding or changing a tile:  python3 tools/platform/webp-tiles.py"""
import os, sys
from PIL import Image

root = os.path.join(os.path.dirname(__file__), '..', '..', 'apps', 'web', 'public', 'art')
done = 0
for g in sorted(os.listdir(root)):
    src = os.path.join(root, g, 'tile.png')
    if not os.path.isfile(src):
        continue
    out = os.path.join(root, g, 'tile.webp')
    if os.path.isfile(out) and os.path.getmtime(out) >= os.path.getmtime(src):
        continue
    Image.open(src).save(out, 'WEBP', quality=84, method=6)
    done += 1
    print(f'{g}: {os.path.getsize(src) // 1024} KB png -> {os.path.getsize(out) // 1024} KB webp')
print(f'{done} tiles written', file=sys.stderr)
