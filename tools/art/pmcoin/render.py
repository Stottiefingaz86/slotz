"""Render Power Monger's Gold Rush coin (games/thunder-wheel/client/public/art/C.png) from coin.html."""
import asyncio, pathlib
from playwright.async_api import async_playwright
here = pathlib.Path(__file__).resolve().parent
out = here.parents[2] / 'games/thunder-wheel/client/public/art/C.png'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--allow-file-access-from-files'])
        pg = await b.new_page(viewport={'width': 768, 'height': 768})
        await pg.goto((here / 'coin.html').as_uri()); await pg.wait_for_function('window.done === true')
        await pg.locator('#c').screenshot(path=str(out), omit_background=True)
        await b.close()
    print('wrote', out)
asyncio.run(main())
