# Chicken (Slotzi Originals)

Chicken Road / Rainbet Chicken Cross–style original. Live in the platform artifact since 2026-12-14.

## Maths (packages/platform/src/chicken.ts)
- 25 slots; difficulty hides M cars: Easy 1, Medium 3, Hard 5, Daredevil 10 → lanes = 25 − M (24/22/20/15).
- Multiplier after k lanes = floor(0.99 / survival(k) × 100) / 100, so every cash-out point is 99% RTP.
- Top prizes: Easy 24.75×, Medium 2,277×, Hard 52,598.7×, Daredevil 3,236,072.4× (maxWinX 3,236,072).
- Cars are fixed before the crossing: HMAC(serverSeed, `clientSeed:nonce:cursor`) 48-bit chunks with rejection, picks without replacement. Verify recomputes the mask.
- Stateful session (`Session.chicken`): chickenStart / chickenStep / chickenCashout / chickenState; no seed rotation mid-crossing; cash-out needs ≥ 1 lane; the last lane pays automatically.

## Look and layout (Chris's direction)
- Rainbet layout, **no side panel**. Title bar (info · Chicken · Slotzi mark · balance · Provably fair), a full-width road, and a control bar underneath: bet · big **Cross** button with next-lane value + **Cash out** · difficulty dropdown · Manual/Auto.
- One accent: electric blue CTA (#2f7bff), white Cash out. No amber+green pairing ("Jamaican flag").
- Night tonal road (#1a1f27), quiet dashed lanes, start pavement with slabs, lamps, grates, bench and tree.
- Covers are raised manholes. The next lane gets an animated ring: two comet arcs and a breathing blue halo. Shadows are soft, never harsh.
- A crossed cover turns into a gold coin with an embossed Slotzi S.
- Concrete barriers with an engraved Slotzi wordmark fall like a stone (gravity drop, slam, settle, dust smoke, small shake).
- Cars stop in front of the barrier (not under it) and black out when parked. On a new bet they light up and pull away.
- Chicken art by Chris (idle / hop / KO). The jump has a crouch, a stretch, a landing squash and dust; idle blinks.
- The camera follows the chicken across the road (Chris likes this).

## Lobby art
- Tile, thumb and promo are rendered from the real road renderer via the /tmp/ctile harness (Playwright + esbuild).

## Open
- Chris's "feature burst is a bit glitchy" note is unresolved: we still need to know which game/effect he means.
