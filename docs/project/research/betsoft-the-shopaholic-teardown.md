# Teardown: Betsoft — The Shopaholic (demo, 5 Dec 2026)

Front-end only, public demo. Session IDs left out.

## Game
5×4 grid, money/collect symbols with values, wilds, BOOST / MULTI / DOUBLE modifiers (increase values / random multipliers / double reels), Grand/Major/Minor/Mini jackpots, buy bonus, max win 10,000x.

## Delivery
- `betsoft.com/play-demo?id=<id>` → iframe `democasino.betsoftgaming.com/cwguestlogin.do?bankId&gameId=1035` → `…/free/base/template.jsp?gameId&GAMESERVERURL=games-gp3demo.betsoftgaming.com`
- Game code at `cdn-cloudflare.betsoftgaming.com/html5/u_rd_2_theshopaholic/_current_version/src/js/src.js`
- Shared libs at `/common/html5/crossgame_shared_storage/…`

## Engine stack
- **Own in-house engine**: one 3.6 MB bundle (`src.js`), closure-style output with `exi_*` globals; no PixiJS, no GSAP
- Own WebGL2 renderer, WebAudio
- **Official Spine runtime** (spine-webgl **4.1.55**, 196 KB), shared across games from `crossgame_shared_storage`
- Spine in **binary `.skel`** (9 skeletons) with `.atlas`
- Images: **AVIF** (9), PNG (98), JPG (25). Audio: MP4/AAC (62 files). Config: XML (11) + JSON (19). Fonts: TTF (3)
- Canvas **1921×2048**: high-res internal canvas, portrait-first like Hacksaw
- Sizes hidden (the CDN gives no Timing-Allow-Origin)

## Spin protocol (shape)
`POST games-gp3demo.betsoftgaming.com/<GameName>.game`, form-encoded:
- Request: `SID, CMD=PLACEBET, TIME, BET=4|25|1, AUTOPLAYSPIN, BUY, TURBO_RUN, CREQUESTID`
- Response, plain `key=value&…`: `RESULT=OK, BALANCE, COMPLEXWIN, STOPREEL=<reel|reel|…>` (symbol ids per reel, values attached as `id-value`, e.g. `10-25`), `STATE=MAIN, TOTALPAYOUT, GID, TIME, END`
- An older, compact text protocol, not JSON. Works, but it's harder to extend and less generator-friendly than Habanero's typed feature list

## Takeaways
1. A third approach: in-house renderer, using only the official Spine runtime
2. AVIF for images is a cheap, modern win
3. Binary `.skel` Spine exports are smaller and faster to load than JSON
4. Request IDs (`CREQUESTID`) and a per-request client timestamp help with retries and audit
