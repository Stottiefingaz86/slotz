# Lantern Lode (gem-mine cluster slot), started 15 Dec 2026

Chris: "a different type of slot, something like Jammin' Jars but designed way better". He picked the **Gem Mine** theme with a **collector meter**. Reference teardown: research/push-gaming-jammin-jars-teardown.md. Art direction and prompts: art/lantern-lode-prompts.md.

## Rules (maths `packages/math/src/mechanics/clusterLanterns.ts`, spec `games/lantern-lode/spec.ts`)
- **Grid and gems**: 8×8. 7 gems:
  - lows: citrine, topaz, aquamarine
  - highs: emerald, sapphire, ruby, diamond
- **Clusters**: 5+ of one gem touching side to side. Pays by size brackets 5, 6, 7, 8, 9, 10, 12, 15, 20, 25+; the diamond pays 1.6× for 5 up to 160× for 25+.
- **Cascades**: winning gems clear and new ones fall in. Lanterns don't fall; gems fall around them.
- **Lantern wild**: wild for every gem.
  - A cluster pays × the **sum** of its lanterns' multipliers (1 if none).
  - Every lantern that helps a win gains +1 and hops to a cleared neighbouring cell.
  - In the base game, lanterns stay until the cascade sequence ends.
- **Giant gem burst**: a losing first look has a 6% chance to drop a 3×3 (or 4×4) giant gem, a guaranteed win.
- **Free spins**: 3+ lanterns on the grid at once give 6 spins, and the lanterns carry over with their multipliers.
  - Lanterns never leave and gain +1 once per spin they help win.
  - Each new lantern adds +1 spin; at most 8 lanterns.
- **Collector**: gold nuggets are collected as they land into a persistent mine cart (15).
  - Pacing decided by Chris on 15 Dec: **keep it rare and big**. About 1 nugget in 122 spins, so a full cart about every 1,800 spins.
- **Mother Lode = Gold Rush** (changed 15 Dec; Chris: "all it does is unlock free spins?"). A full cart tips over the board, Hold & Win style:
  - 6–10 nugget coins land and stick, worth 1× to 500× (weights favour 1–5×).
  - 3 respins; each empty cell gains a coin with probability 0.0125, and a new coin resets the respins to 3.
  - Every coin pays at the end; a full board (64) also pays a 2,000× jackpot.
  - Averages 77.18× (most land around 60×; the top 1% pay over 300×).
  - Events: goldRushStart, goldRushSpin, goldRushEnd.
- **Max win**: 20,000×.

## Maths
- RTP **96.00%** total: base books 91.71% + collector 4.29%.
  - The build simulates the Gold Rush first, then aims the base books at 96% minus what the nuggets are worth.
  - The demo pack's Gold Rush sample is tilted to the bonus's exact average, so the playable demo is exactly 96%.
- Hit rate 1 in 2.34. Free spins 1 in 325.
- Volatility high (std dev 12.6×). Natural RTP 93.1% → tilt λ −0.006 (tiny).
- Tests: books add up; grids stay full; lanterns never share a cell; nugget counts match; every Gold Rush pays exactly its coins (+ jackpot); coins never share a cell; respins reset correctly.

## Platform (built 15 Dec)
- The cart is stored on the player record (`carts[gameId]`), so it survives sessions.
- After a paying base round, the nuggets in its book's tags go into the cart. A full cart plays a `motherLode` round straight away: stake 0, no debit, the win credited. Clients can never request that mode themselves.
- The lobby catalogue shows the total RTP (96%) for collector games.
- Tests: `packages/platform/test/collector.test.ts`.

## Client (`games/lantern-lode/client`: board.ts, main.ts, ambient.ts)
- **Board**: no frame; gems float over a soft feathered shadow. A feathered clip makes new gems appear right at the top row.
  - The sign (logo) hangs in front of the board on chains that run up off the top of the screen, and swings with them.
- **Motion** (Jammin' Jars 2 style):
  - Gravity drops with squash-and-stretch landings.
  - Cluster wins: the other gems darken (not see-through); each winning gem glows from behind in its colour; a soft bloom and fizzing sparkles; one pop per gem.
  - Pays count up in crisp gold, float up and drift into one **win bubble**. The bubble swells mid-board, rests on the board's top edge, grows with each pay and floats away at the end.
  - Gems burst into chips of themselves.
  - Lanterns crouch, show "+1", hop with an ember trail.
  - Each tumble in a chain hits a little harder, with a lantern flare across the mine.
  - Rays, box outlines and hard rings were tried and rejected as cheap.
- **Nugget speed ramp**: in every mode, turbo and autoplay included, a nugget slows time and the camera pushes in while the board darkens.
  - The flight to the cart and the chalk mark always play at normal speed; then play returns to the player's speed.
- **Ambient**: glows on the painted lanterns, crystal pulses, bokeh (some in front) and dust.
- **Grounding**: Digby and the cart are relit to the mine (`tools/art/grade_scene.py`) and stand in the foreground, tucked into a dark band, flickering with the lantern light.
  - Desktop: the background is anchored to the bottom; the painted cart was painted out and the game's cart stands on that floor at every screen shape.
- **The cart is the meter**:
  - The gold level rises in its front opening, and the last five nuggets heap over the rim.
  - Chalk tally marks on the lower plank: bundles of five, the strokes still to come shown faintly.
  - A riveted socket plate and a gradient bar were rejected as cheap.
- **Gold Rush on screen**:
  - Digby pushes and tips the cart; the gems fall away to a board of dark sockets; nuggets arc out with their prizes.
  - Respins sweep and slam new nuggets down, with a "Respins 3" plate.
  - The collect flies each prize into the win bubble; then a big win or the total plaque, and the gems come back.
- **Win screens and panels**: one look — a riveted timber plaque with an iron and gold frame, characters leaning over its top edge, a gold title and a turning sunburst.
- **Menus**: Power Monger's exact markup (feature cards, symbol pay cards, fact tiles), tinted to the mine (dark timber, lantern amber; no blue).
  - Same header as every game (home, menu, sound).
  - **Settings → Review**: play the Gold Rush, free spins, a giant gem or a nugget now. Not a real round (no stake, no win, cart untouched); shown as REVIEW in History. To gate off for real operators before go-live.
- Sound removed for now (the switches will drive recorded sound later). Reduced motion turns off the shake and the camera push.

## Next
- **Gems are being replaced** (Chris hates the current set): **glowing crystal shards**, one silhouette each:
  - citrine: single point
  - topaz: V pair
  - aquamarine: fan of three
  - emerald: cluster on rock
  - sapphire: round geode
  - ruby: wide crown
  - diamond: double point
  - Prompts were sent in chat on 15 Dec (1:1, magenta, no halo). Waiting on Chris's images.
- Optional painted brass gauge for the cart (prompts sent 15 Dec), painted BIG / MEGA / EPIC word art, lobby tile, recorded sound, PAR sheet entry.
- Gate the Review buttons to demo only before any real-money operator.
