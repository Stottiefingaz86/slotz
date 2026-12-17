# Teardown: Pragmatic Play — Sweet Bonanza Xmas 2500 (demo, 5 Dec 2026)

Front-end only, public demo. Session keys left out.

## Game
6×5 scatter pays (8+ anywhere), tumbles, lollipop scatters (4+ → 10 free spins, 3+ more → +5), multiplier ornaments up to 2,500x in free spins, max 25,000x, medium volatility. Buy Feature (3 options), Special Bets (4 options), turbo spin on Space.

## Delivery
- `pragmaticplay.com/en/games/<slug>/` → iframe `demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs20swbxms2500&jurisdiction=99…` → `html5Game.do?symbol=…`
- Game code at `/gs2c/common/v3/games-html5/games/vs/<symbol>/desktop/` → **separate desktop and mobile builds per game**
- Lobby/meta iframe, Grafana Faro for client telemetry

## Engine stack
- In-house **"UHT"** engine (globals `UHT_CONFIG`, `UHT_DEVICE_TYPE`, `UHT_LOW_END_DEVICE`, `UHTPatch`, `PatchSpinExciter`…)
- On top of **PixiJS 3.0.2**, a long-lived fork of a 2015 release
- Per game: `bootstrap.js` (32 KB) + `build.js` (1.5 MB)
- Canvas 993×1059
- A low-end device flag, a battery saver setting and runtime patch hooks (`UHTPatch`) for fixing games already live

## Assets: ~28 MB total
- **55 JSON "resource" packages (~25 MB)**: `main_resources000…032.json`, each holding inline base64 textures (`data:image/png` and `data:image/compressed`), plus a few `.ktx`
- Resource files carry a content key (`?key=<hash>`) for cache-busting

## Spin protocol (shape)
`POST /gs2c/ge/v4/gameService`, form-encoded. **Server-driven step by step: one request per tumble, then a collect.**
- `action=doSpin&symbol&c (coin)&l (lines)&bl (ante)&index&counter&repeat` → response `key=value`:
  - `s` = 30 symbol ids (the 6×5 grid), `sa` / `sb` = symbols above/below each reel (virtual reels), `sw=6 sh=5 st=rect`
  - `tw` total win, `w` step win, `rs_*` respin/tumble state (`rs_p`, `rs_c`, `rs_m`, `rs_t`, `rs_win`, `rs_iw`), `s_mark=tmb~sym:pos,…` (tumbling positions), `l0=0~win~positions…` (win cluster)
  - `na` = **next action** (`s` spin, `c` continue tumble, collect), `index` / `counter` for sequencing and dedupe, `stime` server time, `reel_set`, `sver`
- `action=doCollect` settles the win to the balance
- Also `saveSettings.do` (player settings persisted server-side, incl. last screen) and `reloadBalance.do`

## Takeaways
1. The market's biggest slot provider runs on a 2015 PixiJS fork, so **engine choice isn't what makes a hit**: maths, art and release cadence are
2. The server-driven `na` (next action) state machine is clean and resumable: a disconnect mid-tumble resumes exactly
3. `index` / `counter` on every call gives idempotent, ordered requests
4. Settings saved server-side, so a player's sound and speed preferences follow them across devices
5. Base64-in-JSON packaging cuts request count but is ~30% bigger than binary. Better to use binary KTX2/AVIF with HTTP/2
