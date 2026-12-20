"""Render the booster pack fronts (Starter, Originals, Scratch Cards) from fronts.html.  python3 tools/art/packfronts/render.py

The scratch cards in it (gold-bullion.png and friends) are the games' own printed cards, captured
from each game and cut out; the Originals use the Chicken and Roulette art, the Starter the house coin.
"""
import asyncio, pathlib
from PIL import Image
from playwright.async_api import async_playwright
here = pathlib.Path(__file__).resolve().parent
out = here.parents[2] / 'apps/web/public/packs'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--allow-file-access-from-files'])
        pg = await b.new_page(viewport={'width': 640, 'height': 3000}, device_scale_factor=1)
        await pg.goto((here / 'fronts.html').as_uri()); await pg.wait_for_function('window.done === true'); await pg.wait_for_timeout(300)
        for pid in ('starter', 'originals', 'scratch'):
            await pg.locator(f'#{pid}').screenshot(path=f'/tmp/pk_{pid}.png')
            Image.open(f'/tmp/pk_{pid}.png').convert('RGB').save(out / f'{pid}.jpg', quality=88)
            print('wrote', pid)
        await b.close()
asyncio.run(main())
