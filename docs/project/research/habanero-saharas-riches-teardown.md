# Teardown: Habanero — Sahara's Riches (demo, 5 Dec 2026)

Front-end only, observed in the browser on the public fun-mode demo. Session IDs and tokens left out on purpose.

## Game
5×3, 243 ways (25 coins), per-symbol multipliers shown in a top bar (all start at x1), "Super Bet" ante toggle, Jackpot Race, wild symbols.

## Delivery
- Launch: `habanerosystems.com/Games/PrePlayApp?keyname=<GameKey>` → `app-test.insvr.com/games/?brandid=…&keyname=SGSaharasRiches&mode=fun&locale=en`
- Versioned build path: `/gc/<client version>/` (1.1.26042.98) with a cache-bust id per build
- Game server: `gs-test.insvr.com`

## Engine stack
- **PixiJS 7.4.3** (WebGL) + **pixi-spine** (`PIXI.spine`) + **GSAP** (TweenLite/TweenMax) + Pixi particles (`ParticlesV2Pixi2D`)
- **FlumpRig-Common** (315 KB): Flump rig runtime for animations exported from Flash/Animate, used alongside Spine
- Shared layers: `PIXI7` (238 KB), `CommonExterns` (421 KB), `FlumpRig-Common` (315 KB), **`Slots-Common` (1.6 MB, the shared slot engine)**, a history widget (125 KB)
- **The per-game script is only 468 KB** (`SGSaharasRiches-UNIVERSAL/js/script0`). One "UNIVERSAL" build covers desktop and mobile
- Canvas 662×706, sized to the viewport (no fixed high-res internal canvas like Hacksaw's 1080×1412)

## Payload (first load and one spin): about 7.3 MB
- JS 3.2 MB · CSS/fonts 1.1 MB (fonts as CSS-embedded webfonts: HBUI, HBNumerals, Poppins etc., plus 2 game fonts) · audio 2.8 MB as **OGG audio-sprite bundles (13 files)** · Spine data in hashed bundles (`spines_b_<hash>.json`, 166 KB biggest) · asset index JSON 34 KB
- Texture delivery wasn't identified in the resource log; needs a deeper look
- About 4× lighter than Hacksaw's Le Gift Grabber (28 MB)

## Spin protocol (shape only)
Single endpoint: `POST gs-test.insvr.com/pf?client=<version>`

Request:
```
{ game: { action: "game", sessionid, brandgameid, kn: <gameKey> },
  portmessage: "<JSON string> { coinValue, betLevel, numLines, gameMode: 'base', pssid }",
  header: { player: { ssotoken, funmode, brandid, lc, mobile }, version },
  grid }
```
Response:
```
{ header: { st (server time), timing (ms, 44 here), player: { displaybalance, realbalance, guest, curexp, gamesymbol } },
  game: { action, gameid, friendlyid, dts, sessionid, brandgameid },
  portmessage: {
    isgamedone, nextgamestate: "MAIN", nextgamestatetype: "spin",
    reels: [[{symbolid}×3]×5],            // final visible grid
    virtualreels: [[7 ids]×5],            // grid padded with off-screen symbols above and below for the stop animation
    linewinscash, scatterwinscash, totalwincash, wincash, totalwinfreegames,
    featuresList: [ { type: "setvirtualreels", reels }, { type: "saharasRiches_smt", mulListBefore: {symbol: mult}, mulListAfter: {…} } ],
    gssid, pssid },
  jackpotlist: [] }
```
**Pattern:** the server returns the *final outcome plus an ordered list of typed feature events*; the client only animates them. Game-specific features are namespaced types (`saharasRiches_smt`) on a shared envelope. The `nextgamestate` / `isgamedone` fields drive the state machine (base ↔ free games).

## Takeaways
1. A major provider ships on PixiJS + Spine + GSAP, so that stack is proven at top-tier scale
2. Thin per-game code (468 KB) on a large shared slot library: the same model as Hacksaw
3. Audio sprites in a few OGG bundles beat 127 single files for request count
4. The server response as a "final state + typed feature event list" is a clean, generator-friendly protocol, and the one to copy as a pattern
5. Virtual reels from the server: the client never makes up symbols around the stop position, which makes replays deterministic
