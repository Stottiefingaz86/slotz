# Build status — 5 Dec 2026

Repo: `slotmaker` (TypeScript monorepo, npm workspaces) in Claude's workspace. Preview: "Slot maker prototype" artifact (v2: standard GUI shell + responsive). Add `#review` to the link for forced-outcome review mode.

## Done
**Maths SDK (`packages/math`)**
- Scatter-pays tumble mechanic (6×5, 8+ anywhere, tumbles, free spins with summing multipliers, retriggers, max-win cap, bonus buy)
- Simulator → books (gzipped JSONL event streams) + lookup tables (CSV) + index
- RTP optimiser: power-tilt weights `(1+payout)^λ` solved by bisection, integer weights, several RTP variants from one set of books, importance-sampled subsets
- Stats report (RTP, hit rate, volatility, max-win odds, feature odds, distribution); player-facing game info for paytable and rules
- Provably fair: HMAC-SHA256(serverSeed, clientSeed:nonce:cursor), unbiased 48-bit rejection sampling, commit/reveal, verification (Node + identical WebCrypto client)
- 14 tests
- Prototype maths: base RTP 96.00% (natural 90.9%, λ = 0.027), hit rate 43%, free spins 1 in 325, bonus buy 96.20% at 100×

**Engine (`packages/engine`)**, PixiJS 8.23 + GSAP 3.15
- Typed event bus; speed presets and win tiers as data
- Physics board (gravity stacks, spring squash, bounce, dust), layered bursts, physics coins
- Camera rig (push / punch / trauma shake, calm mode for reduced motion)
- Anticipation (streaming queued columns, spotlights, slow-mo land, scatter beams), cluster win presentation with fly-to-counter
- **Responsive scenes**: portrait 1080×1920 and landscape 1920×1080 (logo on the frame, win counter at the side), chosen by screen shape; the game fits exactly between the GUI bars on any screen
- Browser stand-in RGS with fair picks from an RTP-exact preview pack

**Standard GUI shell (`packages/shell`)**: identical in every game, themed only by CSS tokens (`--sm-accent`, `--sm-accent-2`, fonts, radius)
- Top bar: home (operator lobby URL), menu, sound; balance pill
- Bottom bar: buy-bonus pill, bet pill (bet picker sheet), turbo (3 levels), spin, autoplay (rounds, single-win stop, loss limit, stop on feature, countdown on the spin button)
- Menu: Paytable (generated from the maths, values at current bet), Rules (generated: RTP, max win, volatility, feature odds, mechanics), Settings (sound, music, reduced motion, left-handed, space-to-spin; remembered per device), History (session rounds), Provably fair (seed hash, client seed, reveal and verify)
- Phones: two-row bar + bottom sheets; landscape/desktop: single row + side panel. Safe areas, 44px+ targets, reduced-motion support
- Review mode hidden from players (only with `#review`)
- Tested at 390×844, 844×390, 820×1180, 1440×900; 10-round autoplay test passes

## Next
1. First real theme through the chat gates: AI art (Nano Banana Pro) for background, logo and symbols
2. Spine runtime + auto-rig pipeline for characters
3. Audio bus (cues already emitted as events; sound toggles already in the shell)
4. RGS service + operator API v1 (launch, seamless wallet, history, replay)
5. Second mechanic module (paylines / ways with sticky wilds)
