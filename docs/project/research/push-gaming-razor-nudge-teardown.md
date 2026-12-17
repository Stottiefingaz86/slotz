# Teardown: Push Gaming — Razor Nudge (demo, 5 Dec 2026)

Front-end only, public demo. Tokens left out.

## Game
3×3 grid (expands to 3×4 in the feature), Golden Sharks (reveal instant prizes, jackpots or nudge-ups), Collector on the middle reel, Mystery symbols, 4 fixed jackpots (Mega/Major/Minor/Mini), RTP variant in the game id (`razornudge-96`). Follow-up to Razor Shark.

## Delivery
- `pushgaming.com/games/play/<slug>.html` holds the launch URL base64-encoded inline: `player.eu.demo.pushgaming.com/mesh/b2c/igp/pg-com/launch?mode=DEMO&rgsCode=hive&rgsGameId=razornudge-96&…&token=<single-use>`
- **"mesh"** = a thin operator wrapper (81 KB) → same-origin iframe **"hive"** = their RGS and game host: `/hive/b2c/game/razornudge-96/client/index.html`
- Launch tokens are single-use; a reused token bounces to `lobbyUrl`

## Engine stack (the most modern of 5 providers)
- **PixiJS 8.14.3** with the **WebGPU renderer** included (plus WebGL)
- **Spine** (≈300 references in the bundle)
- **React 18.3.1** (UI layer)
- GSAP/TweenMax (legacy API) and CreateJS `LoadQueue` (preloading)
- webpack, chunk name `razor_nudge_client`; main bundle 5.1 MB + 4 small lazy chunks
- KTX/Basis and AVIF/WebP support in the bundle; texture atlases list **both PNG and WebP variants** so the client picks per browser
- Canvas **1841×1963** (high-res, portrait-first)

## Payload: ~19 MB
JS 5.3 MB · atlas JSON 5.4 MB · fonts (WOFF) 0.3 MB · **audio: 141 OGG files (8.7 MB)**

## Spin protocol: REST JSON, two-phase
1. `POST /hive/b2c/game/<gameId>/api/actions-v2` with `{action:"spin", bet:50}` → `actionComplete:false`
2. `POST …/actions-v2/<actionId>` → the same action echoed with `actionComplete:true` (the client confirms after presenting it; the call can be repeated safely)
3. `POST …/api/client-states` with `{clientState:{type, roundOver, spinIndex, actionId}}` saves **where the client is in the presentation**, for resuming exactly mid-animation
4. `POST …/api/player-leaderboard`

Response envelope:
```
actions: [{ timestamp, walletData:{walletBalance, walletFunds:[{balance,type}]},
  availableActions:["spin"], totalBet, actionId, playId, hivePlayId, prevActionId,
  actionName, actionComplete, cumulativeWin, autoCompleted, endOfPlay, jurisdiction,
  data: [{ type:"game-response", endOfRound, nextActions, win, cumulativeWin,
    gameMode:"base-game", nextGameMode, grid:[[…]×3], extendedGrid:[[…]×5],
    mysteryGrid, coinsGrid, pppRevealGrid, winLineWinData, numFreeSpinsCompleted,
    lineTotalWinMoney, instantTotalWinMoney, pppAwarded, pppTotal, pppActive }] }]
```

## Takeaways
1. **A top-tier studio ships on PixiJS v8 + Spine + React**, confirming our proposed stack
2. A two-phase action commit (create → complete) plus server-saved client presentation state: the strongest resume/recovery design of the 5
3. `availableActions` / `nextActions` drive the client state machine (like Pragmatic's `na`)
4. `extendedGrid` = virtual reels (rows above and below), as at Habanero and Pragmatic
5. One typed layer per feature (`mysteryGrid`, `coinsGrid`, …) alongside the base grid: easy for a generator to produce
6. RGS ("hive") separated from the operator wrapper ("mesh"); RTP version baked into the game id
7. Many single OGG files (141): an audio-sprite approach would cut requests
