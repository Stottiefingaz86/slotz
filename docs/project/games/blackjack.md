# Blackjack (Slotzi Originals) · first playable 15 Dec 2026

Chris: "our biggest game which will make the most money… clean, sleek, next-level animations (Rainbet's dealt cards), Rainbet/Chicken colours, orbs and glows like the Crash flame."
Reference study: `research/rainbet-blackjack-teardown.md`.

## Rules and maths
- 8 decks, freshly shuffled every hand (provably fair).
- Dealer stands on all 17s and peeks for blackjack.
- Blackjack pays 3:2; insurance pays 2:1.
- Double on any two cards, also after a split.
- One split; split aces take one card each. No surrender.
- **RTP 99.51%** with basic strategy (3bn simulated hands).
- Side bets:
  - Perfect Pairs 25/12/6: **95.90%**
  - 21+3 100/40/30/10/5: **96.30%**
  - Each is capped at the main bet.
- Max 135× the main bet in one round.
- PAR sheet: `tools/math/blackjack/PAR.md` in the repo.

## Platform
- Calls: `bjStart`, `bjAct`, `bjState`. Doubles, the split and insurance are debited as they are taken.
- Rounds keep a shoe fingerprint and the action letters, so `verify` can reshuffle and replay a hand.

## Client design decisions (Chris)
- **Cards:** one big bold rank and its suit, no pip layouts, no court art, no frames ("just show number and suit… better than Rainbet"). Ranks are Outfit at weight 800; the earlier Fraunces serif was replaced on 18 Dec (Chris: "looks like Times Roman, I want a bolder font").
- **Card back:** graphite with a silver Slotzi S. No navy, no yellow logo.
- **Table:** grey felt ("classy"). The chrome matches Chicken's layout in neutral grey.
- **Layout:** cards sit side by side and scale down to fit, so a rank is never hidden.
- **Deal motion:** Rainbet's hooked motion path, plus a light trail, a touch-down glow and a settle.
- **Effects:** an ember orb under the hand in play; orb bursts and blooms on wins; a gold sweep on blackjack.
- **Other features:** best-move hint, fast deal, keyboard shortcuts, provably fair panel, resume of an open hand.

## Next
- Chris to play and give feedback on feel and speed.
- Sound (card, flip, chip): not built yet.
- Autoplay? Probably not for blackjack.
