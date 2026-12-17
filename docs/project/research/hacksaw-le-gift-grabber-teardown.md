# Teardown: Hacksaw — Le Gift Grabber (demo, 5 Dec 2026)

Front-end only: observed in the browser on the public demo, then the shipped `main.js` (2.7 MB) analysed statically with REA 7.0.0 plus targeted search. No maths or RNG lives on the client.

## Published game data (from hacksawgaming.com)
- Volatility 3/5 · Max win 15,000x · Cluster pays · RTP variants 96 / 94 / 92 / 86% · released 26 Nov 2026
- Features: Golden Squares (win positions turn gold and reveal Coins / Clovers / Santa Sacks / Global Santa Sacks), Epic Rainbow (reveals across the whole grid), 3 bonus games triggered by 3/4/5 FS symbols (the 5-FS one is a "hidden epic bonus"), bonus buy, and an ante-style "bet more for a 5x bonus chance" toggle

## Architecture
- Client: static build at `static-live.hacksawgaming.com/<gameId>/<version>/` (game 2811, v1.23.2-rc.0, built 30 Nov 2026), loaded in an iframe from the lobby
- Server: an RGS at `rgs-demo.hacksawgaming.com/api` — `play/partnerSettings`, `play/authenticate`, `meta/gameInfo?gameId&currency&rm=96&jurisdiction=curacao&partner`
- RTP variant (`rm=96`) and jurisdiction are server parameters, so one client serves every RTP and market
- Three JS layers:
  - `casino/hacksaw-casino.min.js` (472 KB): the casino shell. It owns the RGS connection and wallet
  - `ui/hacksaw-ui.min.js` (676 KB): the shared HTML UI chrome
  - `main.js` (2.7 MB): game plus engine. **It never calls the server itself**; it publishes and receives messages on an event bus, and the shell handles the network

## Engine stack (from REA plus the class registry in main.js)
- Written in **Haxe**, compiled to JS. 1,127 classes, with original class names preserved in the build
- **Heaps** engine (h2d/h3d, hxsl shaders), **gasm** entity-component framework, **spine-hx** runtime, **tweenx** for tweening, **hex.di** for dependency injection, tink/thx utilities
- Three layers of packages:
  - `hacksaw.core`: the engine (h3d particles with 39 behaviour modules, shaders, sound, config, data)
  - `hacksaw.slotcommon`: the shared slot layer (reel models, spin API, symbol presentation messages)
  - `hacksaw.games.legiftgrabber`: game-specific code only (states, characters, custom shaders: FlameWobble, Rainbow, SpineHalfMask)
- WebGL renderer with KTX2 / Basis textures, transcoded in a Web Worker pool with WASM

## State machine (game states)
Init → Splash → Idle → Reveal → React → Result → FeatureEnter → (FreespinReveal → FreespinReact → FreespinResult)* → FeatureExit → Idle

## Reel-motion modules (slotcommon)
Spin, Drop, Collapse, Twist/Retwist, Rotate, Resize, plus ColossalSymbol. A game picks the motion types it needs from this set.

## Event bus (30 messages)
spin, startReels, reelSlowed, reelStopped, reelsEnd, reelBounceStart, reelAttentionStart/End/Canceled, symbolLanded, symbolLandedAttention, symbolLandedInitial, symbolWin, symbolStick, symbolRemove, symbolDropStart, symCollapseEnd, reelCollapseStart/End, dropGridInitialLanded/Remove/Replace, replaceReelEnd, scatterStopped, scatterComplete, lineWin, showLine, showResult, betDeclined, orientationChange

## Reel timing presets (SpinConfig → SpinValues)
| | normal | turbo | super turbo |
|---|---|---|---|
| startDuration (s) | 0.4 | 0.2 | 1 |
| stopDuration | 0 | 0.2 | 0 |
| speed | 18 | 1 | 85 |
| startCurve (bezier) | 0 → −0.25 → 0.5 → 1 (wind-up dip before launch) | same | near-flat |
| reelDelay between reels (s) | 0.16 | 0.01 | 0 |
| attentionSpeed | 20 | 0.6 | 0 |
| stopSpeed | 15 | 15 | 0 |
| attentionStopSpeed | 5 | 0 | 0 |
| attentionStopDuration (s) | 0.8 | 0 | 0 |
| settle | Elastic(0.93, 0.1) | Elastic(0.93, 0.05) | none |
| attention settle | Elastic(0.93, 0.2) | none | none |

Also: `alignReelsBeforeStop = true`; `presentAfterSettle` is true in normal and turbo.

## Win tiers (TierDef: win as multiple of bet, label, count-up duration)
| ≥ x bet | tier | count-up |
|---|---|---|
| 0 / 1.01 / 2 | small | instant |
| 5 | — | 0.6 s |
| 10 | BIG WIN | 1.8 s |
| 50 | MEGA WIN | 3.6 s |
| 100 | SUPER MEGA WIN | 3.6 s |
| 250 | EPIC WIN | 7.0 s |

The big-win threshold can shift via `winFactorTierOffset`. A count-up that crosses tiers mid-count steps up the presentation.

## Rendering and performance
- Canvas 1080×1412 internal, portrait-first, CSS-scaled
- About 28 MB loaded after the first spins: KTX2 textures 16 MB (36 files), MP4/AAC audio 11 MB (127 files), JS about 1 MB transferred, JSON 199 KB
- Asset layout: `assets/default/common/atlas/*` (background and reel frame per mode: base, fs_1, fs_2_epic; digit fonts bronze/silver/gold/diamond/clover/countup) and `assets/default/{common,hd}/spine/*`
- Common vs HD asset tiers per device

## Shared UI shell (index.html)
Turbo and super turbo, each toggled separately for base game and bonus · bet history (all bets / biggest wins all games / biggest wins this game) · bonus buy with confirm, skip-confirm toggle and Shift+Enter · autoplay with stop-on-feature, loss limit and win limit (incl. jackpot) · session timer and net position · Spelpaus (SE) and Coljuegos (CO) widgets · RTP, max win **and max-win odds** overlays · build info · replay frame

## Takeaways for our engine
1. Thin client and server-authoritative maths. Keep the casino shell (network and wallet) separate from game code, talking over an event bus
2. Three layers: core engine → slot-common (reels, motion modules, win presentation) → per-game code (states, characters, shaders). A new game should mostly be config and assets
3. A standard state machine for every game: Init/Splash/Idle/Reveal/React/Result/Feature*
4. Speed presets are just data: normal, turbo and super turbo are three value sets, not three code paths
5. The wind-up bezier on reel start and the elastic settle give reels their weight. Design our own curves, but keep that structure
6. Win tiers are data too: thresholds as multiples of bet with count-up durations
7. KTX2 + Basis transcoded in a worker pool; common/HD asset tiers

## REA notes
- `rea analyze-javascript-application` parsed main.js but couldn't do full semantic analysis on a 2.7 MB single-file bundle (alias-state limit). Static extraction plus REA's class registry gave the results above
- REA is installed in the Slot maker cloud workspace; its network allowlist blocks the vendor hosts, so files are brought in by hand

## Library agent notes
- Vendor game pages carry structured data (volatility, max win, win type, RTPs, release, features)
- Fetching them quickly triggered Cloudflare (HTTP 429 plus a challenge). Any crawler must be slow and polite and respect site terms, or use a licensed data source
- The Claude browser blocks several automatic downloads in a row: download one file at a time
- Use Playwright `recordVideo` for gameplay captures
