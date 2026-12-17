# Emerald Fortune (Slotzi Scratch Card #1)

Built 15 Dec 2026. Folder `games/emerald-fortune`, maths in `packages/platform/src/scratch.ts`. Lobby category: Scratch Cards (tag `scratch`).

## Chris's choices (15 Dec)
- First variant: **Your numbers vs winning numbers** (National Lottery style). Still to come: property board-game theme (Monopoly-like, original names and art only), match-3 cash card, lucky rows.
- **Player picks the stake**; printed prizes scale with it.
- **RTP 92%** (Hacksaw level).

## Maths
- 4 winning numbers and 15 of your numbers (1–40). Match any number to win the prize under it; ★ wins its prize instantly; ◆ wins all 15 prizes.
- The win is drawn first from a fixed series of 10,000,000 cards (exact uniform pick by rejection), then the card is printed to pay exactly that win. Settlement pays `scratchPay(card)`; tests check it always equals the drawn win.
- **RTP 92.00% exactly. 1 in 3.01 cards win. Top prize 10,000× at 1 in 1,000,000.**
- Provably fair: `HMAC-SHA256(serverSeed, clientSeed:nonce:block)`; any card can be printed again from the seeds.
- 7 tests in `packages/platform/test/scratch.test.ts`.

## Reference: Hacksaw scratchcards (studied live, 15 Dec, after Chris confirmed the 18+ gate)
- Flat cartoon art, fixed price, Buy → scratch by hand or "Scratch all", autoplay.
- Rules publish "prizes available per 10,000,000 cards" and RTP (Summer Scratch 70.10%). Losing cards are dressed with near-misses.

## Look (after Chris's feedback)
- Must look like a **real ticket**: perforated top and bottom edges; no stub, no barcode, no stake box (all removed on request).
- **Shiny like a holo Pokémon card**: the card tilts in 3D towards the pointer (gentle sway when idle, follows phone tilt on Android). Scratching is mapped through the exact 3D transform.
- **Latent topographic foil, like banknote security**: two hidden contour patterns in the green board, lit only where the light falls; tilting one way shows one, the other way the second.
- Holographic silver frame, chrome logo face, foil seal.
- **Scratch latex = holographic foil**: silver with a full-spectrum rainbow sheen and a moving reflection. The contour print on it was toned down (Chris: "too strong, looks like a print").
- Foil may use the full rainbow, including reds and violets (Chris: "the foil will have rainbow colours"). The no-purple rule applies to game palettes, not foil.
- Printed inks are **flat spot colours** (Chris: the bevelled gold gradient on "15 chances to win" looked fake).
- Prizes: white amount on a solid green strip (Chris could barely read the earlier version).
- No twinkling glitter or time-driven colour ("flashing way too much").

## GUI
- Uses `packages/shell/src/chrome.ts` (**GameChrome**): the slots' top bar (home, menu, sound, clock, balance) and menu (Paytable, Rules, Settings, History, Fairness), sharing the slots' stored settings.
- Chris (15 Dec): **every game must have the same header as Power Monger.** To do: Crash, Plinko, Wheel and Chicken onto GameChrome. Audio should be consistent across games.
- Review mode: `#preview=<series index>` prints that card on the table and pays nothing.
