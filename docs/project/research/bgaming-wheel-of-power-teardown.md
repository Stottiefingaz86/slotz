# BGaming: Wheel of Power (teardown, 6 Dec 2026)

Played on BGaming's public demo (play money). The link Chris shared opens it through "hyperhive", their launch route. Rules version 1.0 is dated September 2026.

## The game in one line
A 3×3, 14-line Zeus slot where everything builds towards one **multi-tier prize wheel**. Bolts lock and respin to climb Super → Mega → Ultra, the wheel's prizes upgrade with the level, and the whole screen choreographs around that climb.

## Maths and features (from the rules)
- **Grid:** 3×3, 14 fixed paylines, 3 of a kind pays.
  - Highs pay 6×, 4× and 3× (Zeus, helmet, harp). Gems are the lows.
- **RTP and max win:** RTP 96.13% (variant "96"); max win 3,000×, and the round ends when it's reached.
- **Bolt respin:**
  - It always starts on 3+ Bolts, and can start at random on 1–2.
  - Bolts lock in place; any new Bolt resets the respin. Cells that miss show an X.
  - The respin ends when a spin lands no new Bolt.
- **Power Wheel by Bolt count:**
  - 3–5 Bolts, Super: 5×, 10×, 15×, 20×, 25×
  - 6–8 Bolts, Mega: 50×, 100×, 150×, 250×
  - 9 Bolts, Ultra: 250× up to 3,000×
- **Power Coins:**
  - A full grid of premium symbols turns every cell into a coin.
  - Coin values: 1×, 2×, 3×, 5×, 10×, 20×, 25×, 50×, 100×, 200×, 500×, 1,000× and 3,000×. All are summed, capped at 3,000×.
  - Line wins aren't paid when it triggers.
- **Max Power Wheel:** two outcomes, 3,000× or nothing. A random giant "Mega Zeus" triggers it, or it can be bought.
  - At 625× for a 3,000× prize, a ~96% RTP means a hit chance of about 20%.
- **Boost (ante):** 3× bet for a higher respin chance.
- **Buys:**
  - Power Coins 16×
  - Power Wheel 50×
  - Charged Power Wheel 100× (better odds of Mega and Ultra)
  - Max Power Wheel 625×
  - Buys are *activated* as a mode that repeats on every spin, not as one-off purchases.

## Protocol (what their server sends)
- **Transport:** JSON-RPC on `POST /api`. Init returns:
  - currency with subunits;
  - config: RTP, displayed RTP, bet limits in minor units, purchasable features, autospin values;
  - balance;
  - history URL;
  - `state_lock`.
- **A spin returns the whole round at once:** `round.grid`, `win`, `winLines`, `generations[]` (each respin step's grid), `jackpot` ("50x"), `wheelType` ("mega"), `outcome` ("dead_spin", "mega_jackpot_wheel"…), `buyId`.
- This is the same model as our books: the outcome is fixed up front and the client only presents it. Our RGS can serve this shape directly.

## Why it looks expensive (and what it's actually made of)
**No skeletal animation and no 3D.** PixiJS v8 (WebGPU-capable), a Svelte UI, and WebP sprite atlases. Every effect is a **flipbook**: a sequence of pre-rendered frames in an atlas, played back on top of tweened sprites. Inventory:
- **Effects (2×4K atlases):**
  - bolt strike 21f, collect bolt 10f, collect hit 21f, collect loop 18f;
  - wheel active loop 15f, wheel start 32f, wheel upgrade 40f;
  - jackpot line 30f, meter pulse 21f, "spinification" (symbol → coin) 35f;
  - win line start / loop / burst / end 10 / 11 / 23 / 15f.
- **Big win:** a 49-frame Zeus light-burst flipbook ("bw_fx"), plus win-tier coins in bronze, silver and gold, 10f each.
- **Symbols:** only 3–4 frames per symbol (a short shine or pulse). Zeus in the frame is 3 static layers (body, glowing eyes, portrait).
- **Background:** a 7-frame lightning flipbook and a 7-frame light flipbook, over static painted art.
- **Machine:** frame and meter variants per level (super / mega / ultra lit), swapped as you climb.
- **Glows:** 11 soft additive sprites (wheel glow, wheel dimming, win shine…).

The quality comes from three things, not from the artwork alone:
1. **Choreography.**
   - When the respin starts, the machine slides across and the level meter slides out.
   - The background switches to a storm red, and the wheel re-skins (blue → purple) as the level climbs.
   - Locked Bolts fire energy arcs into the wheel, then the camera dims the grid and pushes in on the wheel.
2. **Pacing.**
   - Each respin cell is its own mini-reel and stops one by one; misses get an X.
   - The last open cell spins long when a level-up is possible.
   - The wheel decelerates slowly past the big segment before landing.
   - In Power Coins, each coin is a mini-reel cycling through metal tiers before it lands.
3. **A consistent illustrated style.**
   - Clean outlines, flat-shaded painting and a saturated, limited palette.
   - This style is much easier to keep consistent with AI image generation than the semi-realistic look we've been pushing for Thunder Herd.

## Frame-by-frame study of the buys (6 Dec, play money)
Each buy was recorded frame by frame in the demo: Power Coins, Power Wheel, Charged Power Wheel (landed 500×), Max Power Wheel, plus a portrait round.
- **Layout:**
  - Landscape:
    - The square reel frame sits near the centre, with Zeus peering over its top edge.
    - The wheel is about the height of the reels, and roughly a third of it shows past the frame's right edge. It sits behind the frame and idles; the pointer is a gold crest on the outside right, flanked by two small bolts.
    - The logo, the Boost scroll and BUY sit on the left, with the "Win up to 3000× in Power Wheel" ribbon across the bottom of the frame.
  - Portrait:
    - The top half of the wheel rises above the reels, its hub behind that ribbon, with the pointer at the top.
    - Boost and BUY sit below the reels, with a big Zeus in the background.
- **Base spin:**
  - The reels run with heavy vertical motion blur.
  - A column that could trigger gets electric sparks crawling up its edge.
- **Line wins:** symbols glow, and an electric arc joins them along the line and on into the pointer.
- **Trigger, ~1.5 s:**
  - Each bolt gets an electric aura and arcs into the pointer, which bursts.
  - An arc then runs left to where the meter forms: a white silhouette that cools into the meter (vertical in landscape, a horizontal bar under the reels in portrait).
  - The logo and buy panel vanish, the background goes to a red storm, and the machine grows about 10%.
- **Respins:**
  - Open cells become golden blurred mini reels that stop one by one; misses show a carved stone X.
  - New bolts link to their neighbours with gold beams along the grid lines.
- **Tier-up:**
  - The last bolt slams in, Zeus's eyes flare and lightning hits the sky.
  - The wheel becomes a white silhouette, pops, and fades into its new colour.
  - The frame trim, cell lines and grid backing re-tint (teal → purple → red).
- **Wheel spin, ~8–10 s:**
  - Gold beams cross the whole grid.
  - Then a slow camera zoom on reels and wheel together: about 1.15× in landscape, much more in portrait, where the wheel fills the top.
  - The grid dims to about 50%.
- **Landing:**
  - The winning number detaches, enlarges and flies left across the grid, then a flash.
  - The camera zooms back out, and the wheel keeps its tier colour until the next spin.
- **Big win, ~26 s:**
  - Full-screen Zeus art with a fountain of coins and gems.
  - The count-up steps up through Big → Super → Mega → Perfect Win.
- **Max Power Wheel:**
  - A giant Zeus mega symbol covers the whole grid.
  - The wheel goes white and then to red with skulls and 3,000×, with the same zoom and spin.

## How we replicate it (our engine + AI pipeline)
| Their piece | Our version |
|---|---|
| Bolt respin with per-cell mini-reels, X on misses, long last cell | New `collectRespin` mechanic (maths SDK) + per-cell reels in the engine (extends the Hold & Win respin we have) |
| Multi-tier prize wheel that re-skins per level, camera push, slow tease landing | New engine `PrizeWheel` component: segments from the maths spec, tier skins, physics-style decel with a scripted near miss |
| Level meter (Super / Mega / Ultra) | Engine `LevelMeter` (tiers, fill pulses, lit states) |
| Power Coins: symbols turn to coins, coins spin to reveal values, summed | Reuse our coin system plus a "coin mini-reel" reveal |
| All-or-nothing max wheel | Two-segment wheel mode (trivial maths: P = RTP × cost / prize) |
| Boost / ante, repeatable buy modes | Platform already prices modes; add "activated" buy modes in the shell |
| Flipbook FX | **New FX pipeline:** effects rendered as frames, by AI video on black (Veo or Kling) or offline from our own particle system, then packed into WebP atlases and played additively. Lets us ship bolt strikes, energy arcs, upgrade bursts and the big-win burst at this quality without animators |
| Full-round response with `generations[]` | Our books already do this; the RGS returns it as-is |

## Proposed game: working title "Thunder Wheel"
- **Format and theme:** a 3×3 lightning game in the Thunder Herd universe (storm sky, gold, electric blue). This keeps the art direction we've built and adds the wheel loop.
- **Order of work:**
  1. Maths spec and simulation.
  2. Wheel, meter and per-cell respin in the engine.
  3. The flipbook FX pipeline, with first effects: bolt strike, energy arc, wheel upgrade and big-win burst.
  4. Art prompts in a cleaner illustrated style.
- **Release path:** it slots straight into the platform (lobby, back office, operator API).
- **Status:** built, with the layout and choreography above matched on 6 Dec (see games/thunder-wheel.md).
