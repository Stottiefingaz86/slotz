# Wheel (Slotmaker Original #3)

Built 14 Dec 2026. Folder `games/wheel`, maths in `packages/platform/src/wheel.ts`.

## References (14 Dec)
- **Rainbet Wheel**: disabled on their site ("Game has been disabled"); its code isn't served.
- **Winna Wheel** (winna.com/game/originals/wheel; its game iframe is games-prod.winna.com):
  - A flat ring of separate segment blocks with small gaps, an empty centre and a triangle pointer.
  - A Segments slider with −/+, and Low / Medium / High risk.
  - Multiplier chips under the wheel, each with a colour bar.
  - 98% RTP (e.g. Medium 30: 0, 1.48, 1.68, 1.97, 2.96, 3.95). The spin code only loads for signed-in players.
- **Genre standard** (Stake's published spec): risk × 10/20/30/40/50 segments, 99% RTP, High = one segment at 0.99 × N (max 49.5×), result = float × N.

## Maths
- **Result**: first 32 bits of HMAC-SHA256(serverSeed, `clientSeed:nonce`) → n; segment = ⌊n × N / 2³²⌋, clockwise from the top.
- **Our own layouts**, each summing to exactly 0.99 × N:
  - **Low**: per block of 10, three 1.3×, five 1.2× and two 0×.
  - **Medium**: half the wheel 0×; the rest 1.5× / 1.7× / 2× (the most even mix that hits 99%) plus one big segment (3× / 4× / 5× / 6× / 8× for 10–50 segments).
  - **High**: one segment at 9.9× / 19.8× / 29.7× / 39.6× / 49.5×, the rest 0×.
- **Settlement**: `wheelBet` uses the shared `instantRound()` (also used by Plinko) and is settled before the wheel turns. `verify()` handles wheel rounds. 5 tests.

## Design history (Chris's feedback, 14 Dec)
1. **v1**: flat ring, purple rim with bulbs, map-pin pointer. "This design is not looking great."
2. **v2**: painted game-show wheel (Chris's choice), using AI Studio art for the rim, hub, gem pointer and TV stage. "Wheel is too small and I don't like the graphics, looks too corny."
3. **v3 (current)**: Chris asked for "a flat version, clean, blurs and glows… stay away from purple, all our games are purple". Two follow-ups:
   - "Looks good, I just don't like the ticker": the marker was redrawn.
   - "When the wheel stops it moves way too much at the end, like springs way back, needs way more anticipation": the overshoot was removed and the stop became a long crawl.

## Client (v3)
- **Wheel**:
  - It fills the stage (top inset 14 px desktop).
  - One thick ring of flat segments (0.7R–0.965R) with fine gaps. Each paying segment glows softly in its own colour, with no bevel or gloss.
  - The centre is dark ink with a soft glow ring (cyan at rest, the win colour after a stop) and fine ticks.
  - A dark outer track.
- **Palette, no violet**: slate 0×, blue 1.2×, cyan 1.3×, emerald 1.5×, lime 1.7×, amber 2×, orange 3–8×, rose 9.9×+.
- **Background**: ink navy (#0d1726 → #070c15) with slow, soft colour washes (emerald, blue, a little rose). The win colour pools behind the wheel after a stop.
- **Marker**:
  - A rounded white triangle above the ring with its tip just into the segments.
  - It glows in the colour of the segment under it and tips over as each segment edge passes.
- **Spin**:
  - A plain ease-out, 1 − (1 − u)^2.8, over 5.2 s (on autobet: exponent 2.4 over 1.9 s). No overshoot and no spring-back.
  - The last 1.5 s covers about 4 segments, the last second about 1.3, the last half-second about 0.2. The pointer ticks ever slower, then the wheel stops dead.
  - It stops anywhere inside the settled segment except its outer 12%.
  - Lesson: the old overshoot was 1.2% of the whole 4–5-turn travel (≈20°). An overshoot must be sized in segments, not in travel, if it's ever brought back.
- **Result**:
  - The winning segment pulses and brightens while the others dim.
  - The ring and the room light in the win colour.
  - The centre shows the multiplier (glowing) and the win amount.
  - Coins and warm sparkles burst at 2×+.
  - The legend chip bounces.
- **GUI re-themed for Wheel only**: green accent (Stake-like green Bet button with dark text), navy glass panels, green FUN tag, blue-to-green slider. The other originals stay violet.
- **UI otherwise as Crash and Plinko**: Risk chips, Segments slider with −/+, manual and autobet, legend chips with chance/profit tooltips, results column, fairness and rules sheets. One spin at a time.
- **Lobby**: tile, thumb and promo rendered from the wheel landing on 5×.
- The painted game-show pieces (`art/rim.png`, `hub.png`, `pointer.png`, `bg.jpg`) are still in the repo, and `setArt()` still supports them, but they are not loaded.

## Prompt lessons
- AI Studio ignores "2048×2048" unless the aspect ratio is set to 1:1 in its settings.
- A "rim only" prompt still painted scenery outside the ring. Add: "nothing outside the ring, the corners flat pure green".
