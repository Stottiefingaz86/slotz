"""Render the Rakeback banner (art/banners/rewards.jpg) from banner.html: the Chicken Road coin.
   python3 tools/art/rakeback/render.py"""
import asyncio, pathlib
from PIL import Image
from playwright.async_api import async_playwright
here = pathlib.Path(__file__).resolve().parent
out = here.parents[2] / 'apps/web/public/art/banners/rewards.jpg'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--allow-file-access-from-files'])
        pg = await b.new_page(viewport={'width': 960, 'height': 400}, device_scale_factor=2)
        await pg.goto((here / 'banner.html').as_uri()); await pg.wait_for_function('window.done === true')
        await pg.locator('#b').screenshot(path='/tmp/rakeback.png')
        await b.close()
    Image.open('/tmp/rakeback.png').convert('RGB').resize((960, 400), Image.LANCZOS).save(out, quality=90)
asyncio.run(main())
