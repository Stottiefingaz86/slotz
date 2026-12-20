"""Render Coin Flip's art: the two coin faces (games/coinflip/client/public/art/heads.webp, tails.webp) from
faces.html, and the lobby tile, thumb and promo (apps/web/public/art/coinflip/) from tile.html.
    python3 tools/art/coinflip/render.py [faces|tile]"""
import asyncio, pathlib, sys
from PIL import Image
from playwright.async_api import async_playwright
here = pathlib.Path(__file__).resolve().parent
root = here.parents[2]
game_art = root / 'games/coinflip/client/public/art'
lobby_art = root / 'apps/web/public/art/coinflip'
what = sys.argv[1:] or ['faces', 'tile']


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--allow-file-access-from-files'])
        if 'faces' in what:
            game_art.mkdir(parents=True, exist_ok=True)
            pg = await b.new_page(viewport={'width': 1400, 'height': 700})
            await pg.goto((here / 'faces.html').as_uri()); await pg.wait_for_function('window.done === true')
            for side in ('heads', 'tails'):
                await pg.locator(f'#{side}').screenshot(path=f'/tmp/cf_{side}.png', omit_background=True)
                Image.open(f'/tmp/cf_{side}.png').save(game_art / f'{side}.webp', quality=92, method=6)
                # the foil mask: only its alpha matters, so it ships small (white, at half size)
                await pg.locator(f'#{side}-foil').screenshot(path=f'/tmp/cf_{side}_foil.png', omit_background=True)
                m = Image.open(f'/tmp/cf_{side}_foil.png').convert('RGBA').resize((320, 320), Image.LANCZOS)
                Image.merge('RGBA', (*[Image.new('L', m.size, 255)] * 3, m.getchannel('A'))).save(game_art / f'{side}-foil.webp', lossless=True)
            await pg.close()
        if 'tile' in what:
            lobby_art.mkdir(parents=True, exist_ok=True)
            pg = await b.new_page(viewport={'width': 1000, 'height': 1300})
            await pg.goto((here / 'tile.html').as_uri()); await pg.wait_for_function('window.done === true'); await pg.wait_for_timeout(300)
            await pg.locator('#tile').screenshot(path=str(lobby_art / 'tile.png'))
            await pg.locator('#promo').screenshot(path='/tmp/cf_promo.png')
            await pg.close()
            Image.open(lobby_art / 'tile.png').convert('RGB').resize((432, 580), Image.LANCZOS).save(lobby_art / 'thumb.jpg', quality=90)
            Image.open('/tmp/cf_promo.png').convert('RGB').save(lobby_art / 'promo.jpg', quality=90)
        await b.close()
    print('done', what)

asyncio.run(main())
