"""Render the Refer-A-Friend promo art from promo.html with Playwright.
   python3 tools/art/refer/render.py"""
import asyncio, pathlib
from PIL import Image
from playwright.async_api import async_playwright
here = pathlib.Path(__file__).resolve().parent
out = here.parents[2] / 'apps/web/public/art/refer'
async def main():
    out.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--allow-file-access-from-files'])
        pg = await b.new_page(viewport={'width': 1000, 'height': 500})
        await pg.goto((here / 'promo.html').as_uri()); await pg.wait_for_timeout(600)
        await pg.locator('#promo').screenshot(path='/tmp/refer_promo.png')
        await b.close()
    Image.open('/tmp/refer_promo.png').convert('RGB').save(out / 'promo.jpg', quality=90)
asyncio.run(main())
