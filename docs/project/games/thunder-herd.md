# Thunder Herd — game brief

Status (5 Dec 2026): maths done and tested; playable preview (artifact "Thunder Herd") with a storm scene, jackpot plaques, intro splash and bevelled reel frame. Symbols and logo are still placeholders. AI art blocked until `generativelanguage.googleapis.com` is allowed for the workspace.

## Why this theme
Buffalo is a proven genre (Aristocrat original; Pragmatic Buffalo King Megaways; Booming, Rival, Octoplay Hold & Win versions). Hold & Win / coin-collect is the dominant bonus in 2026 top lists. Most buffalo games look alike (orange fire, sunset, bull head), so the hook is a cool storm palette.

## Reference teardown (Booming Buffalo Hold and Win Extreme, Buffalo Smash: Supercharged)
- Jackpot plaques always visible above the reels (done)
- Intro splash that sells the features with a big Play button (done, generated from maths info for every game)
- Coin values as multiples of the bet (done)
- A second bonus next to Hold & Win: Booming's Buffalo Bonus wheel (all coins ×2–×4, Mini/Major bonus, upgrade to Extreme). Planned as the "Thunder Wheel".
- Framed reels inside a painted landscape (frame done; painted landscape waits for AI art)

## Look
- Storm-lit prairie at night; buffalo with crackling electric-blue lightning in the horns; gold coins against blue.
- Palette: deep storm blue backgrounds, electric blue (#4cc9ff) for wild/collector/feature, gold (#ffd166 / #f59e0b) for coins, logo and the spin button.
- Scene (procedural for now): storm sky, drifting cloud banks, mesa silhouettes, lightning strikes that light the sky; strikes come faster during Hold & Win and on wilds and Grand.
- Wildlife, storms and frontier only. No tribal or sacred Native American motifs.
- Own IP (not operator-branded) unless decided otherwise.

## Symbols
- High: Thunder Buffalo (H1), Storm Eagle (H2), Prairie Wolf (H3), Elk (H4)
- Low: L1–L5 (themed lows, style TBD at the art gate)
- Wild: Thunder Buffalo wild, reels 2–4, expands to fill the reel
- Coins: cash coin (live × label), Mini / Minor / Major jackpot coins, Stampede collector coin (electric blue)

## Art slots
The engine takes painted art by URL with no code changes: `art.symbols` (H1–H4, L1–L5, W, C, C:mini, C:minor, C:major, K), `art.logo`, `art.background`. Coin values stay live labels drawn over the coin art.

## Maths (games/thunder-herd/spec.ts)
- 5×4, 1,024 ways, pays per way, left to right
- Hold & Win: 6+ coins, 3 respins reset on every landing, landing chance damped as the board fills
- Stampede coin (respins only) collects every other coin's value
- Jackpots (fixed, x bet): Mini 20, Minor 50, Major 500, Grand 5,000 (full board)
- Base RTP 96.00%, high volatility, hit rate ~48%, Hold & Win 1 in 242
- Bonus buy 75× (starts with 6 coins), RTP 96.20%
- Max win 10,000×; Grand about 1 in 3,600 buys

## Next
1. Art gate: logo, background, 4 highs, 5 lows, wild, coins, collector (Nano Banana Pro once reachable)
2. Thunder Wheel second bonus (maths + presentation)
3. Name check before launch ("Thunder Herd" is a working title)
4. Sound pass
