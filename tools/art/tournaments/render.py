"""Render the Tournaments banner (art/banners/tournaments.jpg) from banner.html.  python3 tools/art/tournaments/render.py"""
import asyncio, pathlib
from PIL import Image
from playwright.async_api import async_playwright
here = pathlib.Path(__file__).resolve().parent
out = here.parents[2] / 'apps/web/public/art/banners/tournaments.jpg'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--allow-file-access-from-files'])
        pg = await b.new_page(viewport={'width': 960, 'height': 400}, device_scale_factor=2)
        await pg.goto((here / 'banner.html').as_uri()); await pg.wait_for_timeout(800)
        await pg.locator('#b').screenshot(path='/tmp/tournaments.png')
        await b.close()
    Image.open('/tmp/tournaments.png').convert('RGB').resize((960, 400), Image.LANCZOS).save(out, quality=92)
asyncio.run(main())
