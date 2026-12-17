# Gold Bullion (scratch card, 15 Dec 2026)

- **How it plays**: 9 gold bars, each stamped with a prize. The same prize on 3 bars wins it (one match at most). Then the vault: KEY wins the prize shown, LOCKED wins nothing.
- **Maths** (`packages/platform/src/scratchMatch.ts`): the win (bars + vault) is drawn from a fixed series of 10,000,000 cards, then the card is printed to pay exactly that. 27 winning rows, RTP 92.00% exactly, 1 in 3.30 wins, top prize 10,000× (10 cards in the series). Prize ladder 10000, 1000, 500, 200, 100, 50, 25, 20, 10, 5, 4, 3, 2, 1. 4 tests (every series row pays exactly its draw; rounds settle and verify).
- **Look (Chris)**: "should look like a Paco Rabanne 1 Million look and feel", "full gold foil", "remove the black, should be all gold, like gold leaf", "needs to look prestigious".
  - Whole card is gold leaf with a gold-and-white foil shimmer (no rainbow) and a softened glare.
  - Art Deco: Cinzel serif, debossed bronze ink, sunburst behind the name, cut-corner double hairline frames, diamond ornaments, a ticked medallion for the top prize.
  - The only painted image is the gold bar (Chris: "just use the gold bar… the real images take away realism"). The vault answers in engraved words (KEY / LOCKED), no key or padlock pictures.
  - Foil never runs over the revealed print or the logo ink.
- **Rejected along the way**: code-drawn bars; black-and-gold with cream panels; painted key and padlock; black panels on gold.
- **Art**: painted bar and vault door are kept in `art-src/gold-bullion/`. Assets are generated on solid magenta (#FF00FF), not green, because gold carries green. Key them with `tools/art/key_magenta.py`. The vault door isn't used yet (a candidate for the lobby tile).
- **Lobby**: scratch cards open the mini player in a phone shape (400 px wide, unscaled), so the game uses its mobile layout.
