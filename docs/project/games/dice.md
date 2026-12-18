# Dice (Raw Originals) · built 18 Dec 2026

Chris: "I want Dice", with advanced auto settings. References: Rainbet Dice (layout, maths, Advanced auto) and Winna Dice (the Range type picker: Chris "loves the range section, not so much the lines").

## Rules and maths (`packages/platform/src/dice.ts`)
- **Roll:** HMAC-SHA256(server seed, `client seed:nonce`), first 32 bits → n; roll = ⌊n × 10000 ÷ 2³²⌋ ÷ 100, so 0.00–99.99, all 10,000 values equally likely.
- **Range types** (every window is half-open, so the win chance is exactly the green share of the bar):
  - Roll under t: roll < t
  - Roll over t: roll ≥ t
  - Between a–b: a ≤ roll < b
  - Outside a–b: roll < a or roll ≥ b
  - Two windows a–b, c–d: inside either (b ≤ c)
- **Multiplier** = 99 ÷ win chance, rounded down to 4 decimals, so every choice returns 99% (never more).
- **Win chance** 0.01%–98%, so 1.0102×–9,900×. The operator's max win per round still caps the payout.
- **Settlement:** `diceBet` (one call: debit, credit, close) through `instantRound`, like Wheel and Plinko. Tags `dice`, `mode:<type>`, `pts:<hundredths joined by ->`. Verify and the back-office replay rebuild the roll from the seeds.
- Plain `{ target, over }` requests still work (they become under/over).
- Tests: `packages/platform/test/dice.test.ts` (exact chance over all 10,000 rolls for every type, RTP ≤ 99%, validation, settlement, verify, replay).

## Client (`games/dice/client`)
- Originals layout: side panel (Manual / Auto, bet, payout on win, Range type), stage, Your bets.
- **Range type**: five pictured buttons (Winna-style). No "Lines".
- **Bar**: deep frame, glossy red rail with the winning windows green, fine ticks with the 0–100 scale under it. One white grip handle per point (three ridges, the drag texture), value bubble above each. Drag a handle or tap the rail (nearest handle moves); arrow keys nudge 0.01 (Shift: 1). A handle stops at the nearest spot that keeps the chance in range.
- **Multiplier / Range / Win chance** fields stay in sync. A typed chance resizes the range around where it sits. The swap button flips under ↔ over (same chance) and between ↔ outside (same handles); off for Two windows.
- **No die in the game** (Chris: "others don't, we just have it for the tile"). The result is Stake's style (Chris, 18 Dec: the pill, beam and sparks were too busy): a white hexagon block with the roll inside slides along the bar to the result (0.52 s, ease-out) while the number counts, pops slightly on landing, and the number turns green or red. A win pulses its green window; a soft wash of the result colour crosses the stage; from 10× a win card. The last roll shows huge and faint behind the bar. Auto plays a shorter version.
- Handle values show only while hovering or dragging; the fields below carry the numbers. Range type selection is subtle: a lighter tile and a lit icon, no border or glow.
- **Auto**: Number of Bets (empty = infinite) and an **Advanced** switch revealing On Win / On Loss (Reset or Increase by %), Stop on Profit / Stop on Loss, and Current Profit / Last Game Profit.
- **Sound**, all reused: Blackjack chip (bet, range type), Blackjack chips stack (roll), Lantern Lode gem clack (landing), Blackjack win / blackjack sting (win, 10×+), Blackjack lose, Wheel clicker (dragging). Packed in `public/sfx/pack.mp3` from `sfx-src/`.
- Palette: graphite, green for winning, coral for losing, green Bet button (no purple, per the originals rule).

## Look (refined 18 Dec)
- Chris: "Winna looks cleaner… heavy shadows, brash glows, doesn't look refined". Flat now: a plain dark track with a hairline, flat red and green rail, five scale marks, a small white grip handle with a light shadow, a soft flat result block, flat result chips, no glow on the Bet button, no texture, no stage wash, no big faint number.
- Your bets are no longer in the game: every game's bets show in the lobby's game page, in a My Bets tab (first tab, before Game Statistics), so the game has the full height.

## Lobby
- `games/dice/meta.json` (mechanic `dice`, 99% RTP, max 9,900×). Dice is on `BOOKLESS_MECHANICS`, the tournaments' originals list, the back office and media lists.
- Tile: orange (Chris: so it stands out), Chris's two white dice (Gemini, keyed from green: `art-src/dice/dice.png`) with a motion-blur trail (`art-src/dice/dice_motion.png`), flat white title, Raw Studio lockup, white sparkles. Rendered from `tools/art/dice/tile.html` (tile, thumb, promo).
