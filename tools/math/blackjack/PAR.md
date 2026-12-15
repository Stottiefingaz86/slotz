# Blackjack: PAR sheet (Slotzi Originals) · 15 Dec 2026

## Rules
| | |
|---|---|
| Decks | 8, freshly shuffled for every hand (provably fair Fisher–Yates of 416 cards) |
| Dealer | Stands on all 17s; peeks for blackjack with an ace or a ten showing |
| Blackjack | Pays 3:2 |
| Insurance | Offered on a dealer ace, costs half the bet, pays 2:1 |
| Double | Any first two cards, also after a split |
| Split | Once (two hands), by value; split aces take one card each; 21 after a split is not a blackjack |
| Surrender | No |
| Side bets | Perfect Pairs, 21+3 (each up to the main bet) |

## Main game (basic strategy)
Simulated with `sim.c` over 3,000,000,000 hands (two seeds of 1.5bn), then cross-checked against the TypeScript rules engine over 2m hands (99.58% ± 0.08).

| Measure | Value |
|---|---|
| **Return to player (per initial bet)** | **99.51%** (± 0.002%) |
| House edge | 0.49% |
| Return per unit staked (doubles and splits included) | 99.57% |
| Average total stake per hand | 1.128 × bet |
| Standard deviation per hand | 1.147 |
| Hands won / lost / pushed | 43.32% / 47.87% / 8.80% |
| Player blackjack | 4.53% |
| Dealer blackjack (peeked) | 4.53% |
| Split taken | 2.50% |
| Hands doubled | 10.27% |
| Player busts | 16.08% |
| Dealer busts (when it plays) | 23.15% |
| Max return, main bet | 8× (split, both hands doubled, both win) |

Real players lose more than the strategy figure. Industry estimates put average play at about 1–2% edge, which is why blackjack carries volume.

## Perfect Pairs (player's first two cards), 8 decks, exact
| Hand | Pays | Probability |
|---|---|---|
| Perfect pair (same rank and suit) | 25:1 | 1.6867% |
| Coloured pair (same rank and colour) | 12:1 | 1.9277% |
| Mixed pair (same rank, other colour) | 6:1 | 3.8554% |
| **RTP** | | **95.90%** |

## 21+3 (player's two cards + dealer's up card), 8 decks, exact
| Hand | Pays | Probability |
|---|---|---|
| Suited trips | 100:1 | 0.0244% |
| Straight flush | 40:1 | 0.2063% |
| Three of a kind | 30:1 | 0.5169% |
| Straight (A-2-3 and Q-K-A count) | 10:1 | 3.0947% |
| Flush | 5:1 | 5.8841% |
| **RTP** | | **96.30%** |

## Insurance
Pays 2:1 when the hole card is a ten: about 3 × 128/415 ≈ 92.5% return. It is never part of basic strategy.

## Max win and limits
- Max return in one round: **135× the main bet** (8× main, 26× Perfect Pairs, 101× 21+3, each side bet at the main bet). This is the catalogue `maxWinX`.
- A hand is refused at the start if that worst case would exceed the operator's max win for the bet.
- Side bets are capped at the main bet and must sit within the operator's bet limits.

## Provably fair
- Shoe for round *n*: the cards 0…415 in deck order, shuffled from the last position down. Each swap index is a 48-bit chunk of `HMAC_SHA256(serverSeed, "clientSeed:nonce:cursor")`, with rejection so every index is uniform.
- Deal order: player, dealer, player, dealer (hole), then in order as played.
- The round keeps a 32-bit fingerprint of the shoe and the actions taken (`a:` tag, one letter per action). `verify` reshuffles from the revealed seed, replays the actions and checks the payout.
