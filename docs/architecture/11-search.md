# 11. Search

Search runs **entirely in the browser**. There is no search endpoint, index or search service on the server.

## Site search (the overlay)

Opened from the search box or **Cmd/Ctrl + K** (`openSearch` in `apps/web/src/lobby.ts`). Placeholder: "Search Games,
Sports, Teams, Promotions".

| Section | What it searches | Source |
|---|---|---|
| Casino games | name, tags and kind of every live game | the game list the lobby already loaded (`state.games`, from `lobby.games`) |
| Promotions and pages | 16 site pages, each with search words (Weekly Raffle, Races, Tournaments, Booster Packs, VIP Club, Rewards, Missions, Refer-A-Friend, Promotions, My Bets, Wallet, Transactions, Favourites, Chat, Settings, Live Support), and the promotions | `SX_PAGES` and `PROMOS` in `lobby.ts` |
| Sports | live and upcoming games (by either team, the league or the sport: "lakers", "arsenal chelsea", "chiefs v bills", "nfl"), teams with a game this week, leagues, futures and the players or teams in them ("super bowl", "mahomes") | the sports board already in the browser (`sportsSearch` in `apps/web/src/sports.ts`); loaded on first use |

- Matching is lower case with accents removed ("Atletico" finds "Atlético"). Pages and promotions match when every
  typed word starts a word in their text ("ref" finds Refer-A-Friend); games when the name or a tag contains the text.
- Results are grouped, and the group that matches best comes first (a page whose name starts with the word, a game
  whose name does, then sports).
- Prices in sports results can be tapped straight into the betslip.
- With an empty box: "games for you" (recently played and favourites, topped up with the newest), trending games
  (a daily order), and when sports are open, what's live and trending.

## Other searches

| Where | What | How |
|---|---|---|
| Lobby game grid | filter by name or tag | in the browser |
| Sportsbook pages | the board's own filters (sport, league, live) | in the browser over the board |
| Chat @mentions (sending) | the named player | server: `players` where `nameKey` matches (inside the JSON, no index) |
| Tips, @mentions picker | find a player by username | server: `lobby.findPlayers` reads every player into a name list kept in memory for 30 s, then filters it |
| Back office: Players | by id, email, username, name or tag | server: `admin.players` / `playersBoard` read **every** player record, then filter in memory |
| Back office: Bets, Activity, Audit log | by player, game, type, date | server, with filters on indexed columns |

## Why this is fine today and what changes at scale

The catalogue is 16 games and the sports board a few thousand fixtures, so searching in the browser is instant and
costs the server nothing. If the game catalogue grows to thousands of titles (third-party studios) or the back office
needs to search many players, add a server search: Postgres full-text (`tsvector`) or trigram indexes on games and
players, or a search service (OpenSearch, Meilisearch, Typesense).

**The player searches are the urgent part.** The back office's player search and the tip/mention name finder load the
whole `players` table and filter it in the server's memory. That is fine at a few thousand accounts and becomes slow
and memory-heavy at hundreds of thousands. Fix: query with `ILIKE` on expression indexes (trigram) over
`doc->>'email'`, `doc->>'name'`, `doc->>'nameKey'`, with paging in SQL ([Scaling](17-scaling-and-internal-services.md#4-whole-table-reads)).
