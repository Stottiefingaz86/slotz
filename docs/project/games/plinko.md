# Plinko (Slotzi Original #2)

Built 14 Dec 2026. Folder `games/plinko`, maths in `packages/platform/src/plinko.ts`.

## Maths
- **Path**: HMAC-SHA256(serverSeed, `clientSeed:nonce`) gives 32 bytes. At row i the ball goes right if byte i ≥ 128, so every bounce is an exact 50/50. The bucket is the number of rights. One nonce per ball.
- **Boards**: risk Low / Medium / High × rows 8–16 = 27 payout tables.
  - Clean multipliers only.
  - Each table's RTP is **98.52–98.99%, never above 99%**. The exact figure shows in the panel and the rules sheet. The footer reads "RTP 98.5–99%".
  - Max 1,000× (High, 16 rows, edges: 1 in 32,768).
  - **Trimmed on 14 Dec 2026**: six boards ran up to 0.014 points over 99%. One symmetric multiplier pair was lowered on each:

    | Board | Change | RTP before → after |
    |---|---|---|
    | low 12 | 6.4 → 6.3 | 99.01% → 98.96% |
    | low 13 | 7.4 → 7.3 | 99.01% → 98.97% |
    | low 14 | 8.2 → 8.1 | 99.00% → 98.98% |
    | low 16 | 7.5 → 7.4 | 99.00% → 98.96% |
    | medium 12 | 44 → 43 | 99.01% → 98.96% |
    | high 12 | 170 → 169 | 99.01% → 98.96% |

    The test now requires every board ≤ 99.00%.
- **Settlement**: one platform call (`plinkoBet`) debits, credits and closes the round before the ball is drawn. `verify()` recomputes it.
- **Verification**: the PAR pack (`tools/maths/par.ts`, the "Slotzi PAR sheets" doc) checks every board exactly and with 400k-drop Monte Carlo per board. All 27 pass.

## Reference: Rainbet Plinko (from its public client code, 14 Dec)
- PixiJS + GSAP scripted moves with no physics engine: pops off peg tops, side glances, and an occasional hop-and-slide.
- 8–9 pegs/s at 16 rows (about 1.9 s per drop).
- Peg ripple (×3 scale, 0.35 s); bucket dips 8 px and springs back.
- No outline and no dropper; red-to-yellow buckets; rows slider; a "Rain" risk mode.
- Stake is region-blocked from Spain. Spribe's free demo has an 18+ gate, which Chris did not confirm.

## Ball animation history (Chris's feedback)
1. **v1**: fixed arcs. "Physics feels off."
2. **v2**: steered physics at Rainbet's pace. "Like zero physics… should slow down and bounce."
3. **v3**: aimed impacts, one per pin. "Still off, doesn't feel natural." It was too regular, metronomic.
4. **v4**: free physics with no steering (restitution 0.48). "Almost, but seems to ping really fast off the studs."
5. **v4.1 (current)**: the same free physics, with softer pins.
   - Constants: gravity 105 u/s², restitution 0.30, surface grip 0.66, air drag 0.9/s, fixed 1/480 s step.
   - Sideways speed: p95 6.8 pin-widths/s (was 11.5); worst ping 15 (was 26).
   - The ball settles on a pin and rolls off rather than ricocheting. Balls never perch on a pin.
   - 16 rows take 2–5 s (about 3.4 s on average).
   - Rejected setting: restitution 0.22 / grip 0.55 / drag 1.3. Balls came to rest balanced on pins.

### How v4 works
- `client/sim.ts` is deterministic: it uses only + − × ÷ and sqrt, so a given start replays identically in every browser.
- At bet time the client tries random starts (x ±0.15, vx ±0.3) until a real drop lands in the bucket the seeds decided. Each try takes about 40 µs; the search is capped at 60 ms.
- `tools/plinko-starts.ts` precomputes 6 real starts per bucket per board (`client/starts.json`) as a backstop. Re-run it whenever the `sim.ts` constants change. The guided flight (`physics.ts`) is only a last resort.
- The bounces shown don't follow the seed's L/R bits, only its bucket. The fairness sheet says so.

## Look
- No outline, no dropper, no stars (Chris).
- **Background**: deep violet gradient with two slow soft colour fields, a warm floor light, a sheen and a vignette. The painted backdrop (`bg.jpg`) replaces it when supplied.
- **Pegs**: soft shadows, flash and ripple when hit.
- **Buckets**: candy-style with a 3D lip, gold to hot pink.
- **Last results**: solid chips beside the board.
- **Layout**: fixed-height Your bets panel (Crash too), so the game doesn't resize when results arrive.
- **Branding**: a quiet Slotzi mark at the bottom of the side panel, and the logo on the loading screen.

## Painted art requested from Chris (AI Studio, green screen)
`bg.jpg` backdrop; `mascot_idle.png` and `mascot_cheer.png`; `launcher.png` (optional).

## Not in v1
Sound, painted art (pending), a live player feed.
