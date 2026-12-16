"""Marketing screenshots of every live game, for the back office Media area.

    python3 tools/platform/media_shots.py [http://localhost:8790/]

Desktop 1920x1080 and phone 1179x2556 (iPhone portrait), JPEG, in apps/web/public/media/<game>/.
Needs the built site served at the given URL.
"""
import asyncio, io, json, os, sys
from PIL import Image
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8790/'
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
OUT = os.path.join(ROOT, 'apps/web/public/media')
GAMES = [g['id'] for g in json.load(open(os.path.join(ROOT, 'apps/web/public/catalogue.json'))) if g['status'] == 'live']

async def shoot(browser, gid, w, h, scale, name):
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale)
    pg = await ctx.new_page()
    await pg.goto(f'{BASE}games/{gid}/')
    await pg.wait_for_timeout(9000)
    btn = pg.locator('text=/^play$/i')
    if await btn.count():
        try:
            await btn.first.click()
            await pg.wait_for_timeout(3000)
        except Exception:
            pass
    png = await pg.screenshot()
    await ctx.close()
    os.makedirs(os.path.join(OUT, gid), exist_ok=True)
    Image.open(io.BytesIO(png)).convert('RGB').save(os.path.join(OUT, gid, name), quality=84, optimize=False)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        for gid in GAMES:
            await shoot(b, gid, 1600, 900, 1.2, 'screenshot-desktop.jpg')
            await shoot(b, gid, 393, 852, 3, 'screenshot-mobile.jpg')
            print('shot', gid, flush=True)
        await b.close()

asyncio.run(main())
