# Crash — Slotmaker Original (spec, 14 Dec 2026)

First Slotmaker Original. Modelled on Stake's Crash (the category leader); Rainbet has no Crash, but its originals use the same screen layout, which we copy for consistency. Chris's direction: more visual than Rainbet — a plane, high-quality blurs and animations, an amazing animated background.

## What the market does (researched 14 Dec 2026)
- **Stake Crash**: 99% RTP / 1% house edge, max 1,000,000×, cash out from 1.01×, ~5 s betting window between rounds, shared real-time multiplayer rounds, Manual + Auto bet (number of bets, stop on profit / loss), keyboard shortcuts. Provably fair via a pre-committed chain of 10M SHA-256 hashes salted with a future Bitcoin block hash; crash point keeps a 1% edge with a floor of 1.00×. Survival: P(crash ≥ x) = 0.99 / x. (Stake blocks Spain; layout read from the page structure, not played.)
- **Screen (Stake)**: left panel: Manual | Auto, Bet Amount (½, 2×), Cashout At, Profit on Win, "Bet (Next Round)". Right: strip of recent crash points, graph with big multiplier, live players count + total wagered, Network Status, Fairness.
- **Rainbet originals (Limbo, Dice…)**: same left panel (Manual | Auto, Bet Amount ½ 2×, one big action button), slim game bar (info, game name, Fair Play), demo mode. No Crash in its originals list.

## Our version (v1, built 14 Dec 2026, commit a172a8b)
- **Maths**: crash = max(1, floor(100 × 0.99 × 2³² / (n + 1)) / 100), n = first 32 bits of HMAC-SHA256(serverSeed, clientSeed:nonce); capped at 1,000,000×. RTP 99% at any target (tested). Same formula as Stake's Limbo. Code: `packages/platform/src/crash.ts`.
- **Fairness**: the player's own seed pair — hashed server seed shown before play, editable client seed, nonce per round, rotate to reveal (refused while a round is in flight, so a reveal can never leak a live crash point), every past round re-computed in the browser; back-office verify handles crash rounds.
- **Round loop**: betting window 5 s → multiplier m(t) = e^(0.00007·t ms) (2× ≈ 9.9 s, 10× ≈ 33 s) → crash → 3 s result → next. Rounds run continuously whether or not the player bets.
- **Settlement on the platform**: `crashNext / crashBet / crashCancel / crashCashout / crashResult` game API. Bet debited before take-off; manual cash out checked against the platform clock and the hidden crash point; auto cash out paid at its exact target; losses closed at the crash. Same wallet calls, round records, reporting and history as the slots. 6 tests.
- **Controls**: Manual (bet, ½, 2×, cash out at, profit on win + win chance, Bet / Cancel / Cash Out with live amount / Bet next round) and Auto (number of bets, on win / on loss reset or increase by %, stop on profit, stop on loss). Space bets or cashes out, A halves, S doubles.
- **Stage (all drawn in code)**: sky that climbs with the multiplier — dusk with a setting sun and a parallax city skyline at take-off, three cloud layers with depth blur streaming past, night and stars, a nebula past ~50×; vector jet with engine flame, contrail and banking wobble; glowing curve (bloom + core); cash-out marker; crash = flash, fireball, smoke, sparks, screen shake and the jet tumbling out of the sky. Frosted-glass top bar with the recent-results strip (grey < 2×, green ≥ 2×, gold ≥ 10×). Respects reduced motion.
- **Lobby**: catalogue takes originals without books (`meta.json` → `original`), tile / thumb / promo art rendered from the game's own renderer. Crash is the New Release banner and first in Slotmaker Originals.
- **Not in v1**: real multiplayer (needs the live server; no invented players are shown), sound, second simultaneous bet.

## Painted-art upgrade (optional, through the chat gates)
The renderer is ready to swap code-drawn layers for painted ones. Prompts (Nano Banana Pro; transparent PNG where noted):
1. **Jet** (transparent PNG, 1600×700, side view, nose right): "Sleek futuristic private jet, side profile facing right, glossy pearl-white body with violet-to-pink livery stripe, glowing cyan cockpit glass, soft studio rim light, stylised premium game art, clean edges, no background."
2. **Sky backdrop** (2560×1440): "Panoramic dusk sky over a futuristic city skyline, violet and magenta clouds, warm setting sun on the horizon, dreamy cinematic lighting, stylised premium game art, no text."
3. **Cloud layer** (transparent PNG, 2048×600): "Soft fluffy violet-tinted clouds strip, painterly, transparent background, for parallax."
4. **Space backdrop** (2560×1440): "Deep space with violet and pink nebula and scattered stars, stylised premium game art, no planets, no text."
