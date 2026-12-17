# Teardown: Rainbet Blackjack (Originals), 15 Dec 2026

Front end only, logged-out public page. We read the page's own stylesheet and game code in the browser; we copy none of its assets.

## Why it matters
- The page shows **252.7M bets** placed. Single bets of $300K–$385K appear in Big Wins. Blackjack is the volume game.
- Advertised max RTP is **99.60%**. Bets run $0.10–$100,000; side bets are capped at $1,000.

## Rules
- 8 decks, with a fresh shuffle every hand (`drawMany(416)`).
- Dealer stands on all 17s. Blackjack pays 3:2; insurance pays 2:1 and is offered on an ace up.
- The dealer peeks: a dealer blackjack ends the hand at once, before any split or double.
- Moves: Hit, Stand, Double, Split.
- **Side bets**
  - Perfect Pairs: mixed, coloured or perfect pair.
  - 21+3: flush, straight, three of a kind, straight flush, suited trips.
- Provably fair: server seed hash, client seed, nonce.

## Tech
- **DOM and CSS cards**, no canvas or WebGL. GSAP 3.15 with **MotionPathPlugin** handles motion; Next.js/React handles the UI.
- Each card is a 3D flip box (`transform-style: preserve-3d`, `perspective: 1000px`). The back face is an image. The front is a white face with a 6px white border, a serif rank (Literata) and a big suit icon. It flips with `rotationY: 180`.
- The shoe is a stack of 4 card backs turned 90°, half off the table's right edge, with a "slider" sheen.

## Deal motion (the part Chris likes)
- Each card starts at the shoe, turned **+90° (player) or −90° (dealer)**.
- It flies a **3-point motion path**: shoe → a point 10% short of the target, 20px below it (player) or above it (dealer) → target. The result is a short hooked arc into the slot. **0.32s, power1.inOut.**
- The rotation back to 0° starts about 35% before the last leg of the path, so the card straightens as it hooks in.
- Then a **rotationY flip of 0.45s, power2.inOut**.
- Cards are **0.25s apart**. The dealer's hole card flips in 0.42s.
- Clearing the table: cards fade and slide 0.1s away from the centre (dealer up, player down), staggered 0.05s.
- Sounds: `draw`, `flip`, `chip`.

## Feedback
- **Hand total pill** above or below each hand. Colours:
  - neutral: navy
  - win / blackjack: green, with a 0.3s "quickBump" (scale 1.1, up 4px)
  - lose: charcoal
  - push: yellow
- A message slides out beside the total.
- **Card outline:** each card gets a coloured 4px ring for its result.
- **Active hand** (splits): a teal line (#40eec0) with a blurred radial glow under the hand.
- **Table:** a rounded-rectangle outline. The centre ribbon reads "BLACKJACK PAYS 3 TO 2 / INSURANCE PAYS 2 TO 1" and swaps for the logo during play. On a blackjack the outline turns green and a 3s masked sheen sweeps the felt.
- **Insurance:** a full-stage panel with "Yes / No" buttons and the cost (half the bet).
- **Controls:**
  - chips 1/5/10/25/100/500
  - bet field with ½ and 2×
  - Double / Hit / Stand / Split buttons, each with a coloured icon
  - side-bet circles at the left (Perfect Pair) and right (21+3)

## What we do better
- The same hooked deal, but each card carries a soft light trail, lands with a little settle and casts a contact shadow.
- Orb and glow presentation, in the spirit of the Crash flame: an ember orb on the active hand, a burst and bloom on blackjack, a glowing total.
- A cleaner card face in our own type, a branded Slotzi card back, and a felt with real depth instead of a flat outline.
- Phone-first layout, one-hand reachable actions, keyboard shortcuts (H/S/D/P).
