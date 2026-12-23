# 6. Casino and the game server (RGS)

The remote game server (RGS) is the part of the platform that runs rounds and talks to wallets. It is described in
depth in [`docs/rgs.md`](../rgs.md) (sessions, the round lifecycle diagram, settlement cases, interrupted sessions,
reconciliation, free spins, the operator API). This page covers what that document doesn't: the games, how their
maths is built and checked, and where each piece lives.

## Games

| Id | Name | Kind | Status | RTP | Max win |
|---|---|---|---|---|---|
| `thunder-wheel` | Power Monger | slot (wheel + respins) | live | 96% | 5,000× |
| `lantern-lode` | Lantern Lode | slot (cluster lanterns) | live | 96% | 20,000× |
| `thunder-herd` | Thunder Herd | slot (ways, hold and win) | off | 96% | 10,000× |
| `proto` | Prototype | slot (scatter pays, tumbles) | off | 96% | 10,000× |
| `emerald-fortune`, `gold-bullion`, `tycoon-street` | scratch cards | scratch | live | 92% | 10,000× |
| `crash` | Crash | Original, shared rounds | live | 99% | 1,000,000× |
| `dice` | Dice | Original | live | 99% | 9,900× |
| `plinko` | Plinko | Original | live | 98.99% | 1,000× |
| `wheel` | Wheel | Original | live | 99% | 49.5× |
| `coinflip` | Coin Flip | Original | live | 99% | 1,038,090× |
| `chicken` | Chicken | Original, several calls | live | 99% | 3,236,072× |
| `blackjack` | Blackjack | Original, several calls | live | 99.51% | 135× |
| `roulette` | Roulette | Original | live | 97.3% | 36× |
| `craps` | Craps | Original | live | 98.59% | 31× |
| `sports` | Raw Sports | sportsbook (see [Sportsbook](07-sportsbook.md)) | live | — | — |

The list comes from `apps/web/public/catalogue.json`, made by `tools/platform/catalogue.ts` from each game's
`games/<id>/meta.json`. On every start the server adds new games and updates existing ones, keeping back-office edits
(status, tags, description). The Originals' RTP can be lowered by the casino (`originalRtp.ts`; 99% by default); a
change applies from the next round.

## Where a game lives

```
games/<id>/
  meta.json        name, studio, mechanic, tags, RTP variants, max win, release date
  spec.ts          slots only: the maths spec (reels, symbols, pays, features)
  build/           slots only: certified books and lookup tables with their SHA-256 (built in Docker, not in git)
  client/          the game's front end (Vite): index.html, main.ts, art and sound in public/
packages/platform/src/<game>.ts   Originals: the maths, shared by the server and the client
packages/engine                   the slot engine (PixiJS 8 + GSAP): reels, features, animation
packages/shell                    the in-game interface every game uses: bet bar, balance, free spins/bets, sound, history
packages/math                     slot maths SDK: simulator, book builder, RTP optimiser, provably fair
```

A game client runs in an iframe from `/games/<id>/?session=…` and talks to the server only through the `game` API
with its session id.

## How an outcome is chosen (provably fair)

Each player has a seed pair per operator (`seeds`): a secret server seed (its SHA-256 is shown before play), the
player's own client seed (they can change it), and a nonce that goes up by one each round.

| Game | Outcome |
|---|---|
| Slots, scratch cards | `HMAC_SHA256(serverSeed, clientSeed:nonce)` picks a row of the certified lookup table, weighted by its probability; the row points to a pre-computed book (the full outcome, every reel stop and feature) |
| Dice, Plinko, Wheel, Coin Flip, Roulette, Craps | the same HMAC gives the random numbers the game's maths file turns into a result |
| Chicken, Blackjack | the HMAC shuffles the lanes / the deck at the start; later moves use the same round |
| Crash | one shared round for everyone: the round's own seed is committed by its SHA-256 when betting opens and revealed after it crashes; crash point = `max(1, floor(100 × RTP × 2³² / (n + 1)) / 100)` where `n` is the first 32 bits of `HMAC_SHA256(roundSeed, "raw-crash:<round no>")` |

Rotating a seed (`rotateSeed`) reveals the old server seed, so every round played on it can be checked. `game.replay`
replays a round in its game; `Platform.verify` recomputes a round from its seeds (back office `verifyRound`, operator
`GET /v1/rounds/{id}`); the game clients re-check rounds in the browser after a reveal using the shared maths files.

**Where secrets are kept:** unrevealed server seeds are in `seeds`; the next crash round's seed and crash point are in
the `settings` record with id `crash`. Anyone with read access to the database can see them before they're used, so
database access must be limited to the server (it is: row-level security with no policies).

## Slot maths: from spec to production

1. `games/<id>/spec.ts` describes the game. `packages/math` simulates it and an optimiser tunes the weights to the target
   RTP.
2. `npx tsx packages/math/src/cli/build.ts games/<id>` writes the books (every distinct outcome) and the lookup table
   (each book's weight), with SHA-256 hashes and a PAR sheet (RTP, hit rate, volatility, feature frequency).
3. The seeds are fixed, so the same spec always builds identical tables: the Docker build runs step 2 for every game
   (the tables are large and not kept in git) and gets the certified files back byte for byte. Note: `docs/rgs.md`
   says books are never regenerated on deploy; since the move to Docker they are rebuilt, deterministically, at image
   build time.
4. The server refuses to load a lookup table whose SHA-256 doesn't match (`apps/server/src/books.ts`).
5. PAR sheets ship with the site (`par/par.json`) and are served to operators (`/v1/par`) and in Games → PAR sheets.

## Bet checks on every round

Operator active; game live; player not blocked, not on a break and inside their play limits (house players);
currency enabled; stake within the operator's min and max (USD-equivalent: house $0.10–$1,000); win capped by the
operator's max win (house $250,000) and the game's max multiple. Games with several calls check every move (a
blackjack action allowed now, a chicken lane in order, a crash cash-out before the crash).

## Free rounds

Free spins and free bets are records in `freeRounds` with a fixed bet, a count and an expiry. They come from
operators (`/v1/freerounds`), from rewards (missions, packs, VIP, campaigns, the welcome offer) and from staff gifts.
One is used before the outcome is drawn; a voided round gives it back. Wins are credited like any win, tagged with the
grant so they count as bonus cost. In the game, `packages/shell` shows the free-spins or free-bets bar with a toggle
when the player has some.

## Interrupted and stuck rounds

Handled by the `recovery` job every 30 s with the policy in `settings.rgs` (defaults: repair after 120 s, complete
unfinished multi-call games after 1,440 minutes, retry wins with gaps up to 1 hour, flag for review after 12
attempts). Staff can complete or void any unfinished round in Player 360 → Bets with a reason. Full table in
[`docs/rgs.md`](../rgs.md#interrupted-sessions).

## Game launches

A game set live for the first time is announced once by the `reminders` job (`gameLaunches`): a bell note and pop-up,
"New" in the Welcome back check-in, an email to players who take Tips and news, and a back-office alert
`game.launched`. Recorded in `heads` record `launches` so a restart never announces it again.

## Known issue

When a debit's outcome is unknown (`WALLET_ERROR`: a timeout or a database error), the platform sends a rollback to be
safe. That is right for an operator's wallet, which ignores a rollback of a debit it never made. The internal wallet
doesn't check that the debit happened before crediting the rollback, so a database error during a house player's
debit could return a stake that was never taken. Rare (it needs a database error at that moment), but it should be
fixed when the balance update becomes one SQL statement ([Security](16-security.md), finding M-2).
