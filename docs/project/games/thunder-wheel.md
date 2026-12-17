# Thunder Wheel (6 Dec 2026)

**What it is.** Our own 3×3 side-wheel game in the Thunder Herd storm world. It's inspired by the genre format we tore down (BGaming's Wheel of Power). The name, maths, wheel design, tier names, rules text and art are all ours; none of their assets or branding are used.

## Maths (games/thunder-wheel/spec.ts, `wheelRespin` mechanic)
- **Lines:** 3×3, 14 lines, 3 of a kind pays.
  - Buffalo 8×, eagle 5×, wolf 3×.
  - A / K / Q stones 1.6×, 1× and 0.6×.
- **Bolt respin:**
  - Starts on 3+ bolts; 1 or 2 bolts start it at random 2% or 10% of the time.
  - Bolts lock, open cells respin, and any new bolt continues it.
- **Wheel tiers** (Lightning was called Thunder until 6 Dec, renamed so it doesn't clash with the game name):
  - Storm (3–5 bolts): 5–25×
  - Lightning (6–8 bolts): 50–250×
  - Tempest (9 bolts): 250–5,000×
- **Gold Rush:** a full grid of animals turns into coins worth 1–5,000×.
- **Storm Surge:** a rare all-or-nothing wheel, 5,000× or nothing.
- **Buy:** a bolt respin with 3 bolts for 30×.
- **Results:**
  - RTP 96.00% base, 96.20% buy; max win 5,000×.
  - Respin about 1 in 82 spins; Lightning wheel about 1 in 420.

## Layout (matched to the genre leader, 6 Dec)
- **Landscape:**
  - Square reels slightly left of centre, title column on the left.
  - The wheel is the size of the reels and sits half-tucked behind their right edge, idling slowly; the pointer is on the outside right.
  - The win ribbon crosses the bottom of the frame.
  - In the feature, the meter replaces the title on the left.
- **Portrait:**
  - The top half of the wheel rises above the reels, its hub behind the win ribbon, with the pointer at the top.
  - The meter is a horizontal bar under the reels.
  - No title.
- **The wheel never leaves its slot.** For the spin, the camera creeps in on reels and wheel together while the reels dim.

## Choreography
- **Trigger:**
  - Bolts crackle arcs into the pointer, and the pointer flares.
  - One arc runs out to where the meter materialises from a white silhouette.
  - The title fades and the background turns to a storm.
- **Respins:**
  - Each cell is a motion-blurred mini reel, and misses get a carved stone ✕.
  - A new bolt beams gold along the grid lines to its neighbours and arcs into the pointer.
  - Lightning crawls along the frame edge.
- **Tier-up:**
  - A sky strike.
  - The wheel blows out to a white silhouette, pops, and cools into its new skin.
  - The frame trim and gridlines take the tier colour.
- **Spin:**
  - The bolts light up as a lattice and fire into the pointer.
  - The reels dim and the camera pushes in (about 1.15× in landscape, 1.24× in portrait) and keeps creeping for the ~7 s spin.
  - The numbers smear at speed.
- **Landing:**
  - The winning slice glows and rays burst.
  - The value lifts off, swells and flies to the win plate.
  - Then everything eases back and the big-win scene plays.
- **Surge:**
  - Three strikes, then a giant bolt covers the reels.
  - The wheel turns black and gold, with the same push and spin.

## Engine pieces (reusable for any wheel game)
- `wheel.ts`:
  - Prize wheel drawn in code, with tier skins and a winged pointer crest with flanking bolts.
  - Rim bulbs, idle drift, tick sparks, tier pop and value lift-off.
- `meter.ts`: vertical or horizontal level meter with laurel ends, tier tabs and a materialise entrance.
- `arcs.ts`: crackling electric arcs (re-randomised a dozen times a second, with forks), frame crawls and straight energy beams.
- `board.respinCells`: per-cell mini reels with vertical blur, stone ✕, and a tense last cell.
- `wheelFeature.ts`: all of the above choreography, plus Gold Rush and Surge.
- `localRgs` force option `surge`, for reviewing the surge wheel.

## Status
- Live in the Slotmaker Platform lobby, and plays through the platform wallet.
- **Lobby art:** a tile composed from game art by tools/platform/tiles.py (no screenshots).
- **Missing art:**
  - a Thunder Wheel logo (the title is text for now);
  - painted wheel rim, hub and pointer;
  - a proper bolt symbol;
  - a character for the big-win scene (the reference uses a full-screen hero).
- **Sound** is off by Chris's choice.
