"""Render the Blackjack lobby art (tile, thumb, promo) from tile.html with Playwright.
   python3 tools/art/blackjack/render.py"""
import asyncio, pathlib
from PIL import Image
from playwright.async_api import async_playwright
here = pathlib.Path(__file__).resolve().parent
out = here.parents[2] / 'apps/web/public/art/blackjack'
async def main():
    out.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--allow-file-access-from-files'])
        pg = await b.new_page(viewport={'width': 1000, 'height': 1300})
        await pg.goto((here / 'tile.html').as_uri()); await pg.wait_for_timeout(800)
        await pg.locator('#tile').screenshot(path=str(out / 'tile.png'))
        await pg.locator('#promo').screenshot(path='/tmp/bj_promo.png')
        await b.close()
    Image.open(out / 'tile.png').convert('RGB').resize((432, 580), Image.LANCZOS).save(out / 'thumb.jpg', quality=90)
    Image.open('/tmp/bj_promo.png').convert('RGB').save(out / 'promo.jpg', quality=90)
asyncio.run(main())
