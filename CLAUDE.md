# Raw Casino / Slotzi: handover for Claude

Read this first. It holds the rules, the decisions and the working steps from the build chats, so a new session (or a new account) can carry on without them.

Owner: Chris, who directs only through chat. There are no human artists, animators or sound designers: all art, animation and audio are made with AI tools and code.

## What this is
**Slotzi** is a white-label casino platform: web slots, lobby, back office, RGS (remote game server) and a slot generator.
- **The site:** Raw Casino.
- **The games:** credited "by Raw Studio".
- **Live games:**
  - slots: Power Monger (folder `games/thunder-wheel`), Lantern Lode;
  - Originals: Crash, Plinko, Wheel, Chicken, Blackjack;
  - scratch cards: Emerald Fortune, Tycoon Street, Gold Bullion.
- **Benchmarks:** Stake, Rainbet, Winna, Whale.io. Study the reference game or site before building a feature (teardowns in `docs/project/research/`).
- **Live site:** Vercel at `slotzi.vercel.app`. The server is planned for Render + Supabase (see `docs/project/build/hosting.md`).

## Hard rules
- Never push to GitHub or open a PR. Commit locally only; Chris tests, approves and pushes himself (see "Deploy" below).
- Never put secrets in the repo or in chat: database address, owner password, API keys, tokens. Hosting secrets live only in Render's environment settings.
- The Gemini API key (AI art) lives in `~/.config/slotmaker/gemini.env` on the machine. Never print, commit or copy it.
- Don't probe credentials or handle GitHub tokens.
- No Figma.
- Don't copy other casinos' VIP badge art or branded assets. Make our own.
- Say "updated", not "published", for the demo page.

## Design rules
**Before any UI work, read [`docs/design/README.md`](docs/design/README.md)** and build from the reference it names (the Log out pop-up, the My Bets ticket, the banner foil, the holo sticker, the silver foil plate, the booster packs). Before showing Chris, run the `design-reviewer` agent (`.claude/agents/design-reviewer.md`) on the change. Add any new design feedback to that guide.

- **Purple** only for real calls to action.
- **No yellow or gold** in the UI.
- **Grey, not navy.** Flat, no bevels.
- **Dollars only** ("just show $"): no crypto wallet or coin names in the UI.
- **The game never scrolls**, on any screen.
- **Scratch cards** always come last in every row.
- **New pages** open at the top.
- **Brand look:**
  - the Refer-a-Friend card's silver foil ("this is clean");
  - the holo price sticker from the rain card;
  - booster-pack foil.

  Use it on promo cards, but subtly: Chris called heavy use "super overkill".
- **Logged-out players** keep demo (fun) play. A FUN tag shows on the balance in every game in fun play.
- **The scratch-card phone frame** is for the mini player only, never the full desktop player.
- **The first-time game tour** covers the player bar only (your view, demo/balance, close). No in-game tour and no Fairness button on the bar.

## Business decisions
- **Offshore, crypto-first.** No player-set limits (deposit, loss, session) and no payments approval queue. A payment stops only when KYC is needed (staff mark a player "KYC required" in Player 360).
- **Deposits are pending until confirmed** (`packages/platform/src/payments.ts`): crypto waits for its network's confirmations (Tron 20, Ethereum 12, Bitcoin 1 …), a card for the bank's approval; only then is the balance credited (and the welcome spins granted). Test deposits play this out on a timer; a real cashier/provider calls `confirmPayment`. The wallet shows deposits on their way; the wallet button spins while one is pending; "Deposit confirmed" when it lands (no "ready to play" popup).
- **VIP:** one level per tier by lifetime wager: Bronze $1k, Silver $20k, Gold $100k, Platinum $500k, Diamond $3M, Black $10M, Obsidian $25M. Each tier pays its rank-up cash once (editable in Promotions & VIP). Originals count double.
- **Rewards drawer:** rakeback always first (top card, its only place), then free spins to play (with Play); buttons are purple only when there's something to claim (Refer friends stays active); everything else is grey.
- **One popup at a time, ever:** opening a popup closes the one that's open (and any drawer or dropdown); opening a drawer (Rewards, account, notifications) closes any popup. Built into `modal()` in `apps/web/src/ui.ts`.
- **Free spins awarded** get a notification that plays them.
- **Free spins in game:** the Free Spins pill has an ON/OFF switch; off plays with the balance and keeps the spins saved.
- **All bonuses are cash.** No bonus balance, no wagering requirement.
- **Weekly and monthly rewards** are a % of the period's wager, with a cap.
- **The CRM layer** is events → profile → segments → triggers → cash bonus, with Optimove plugged in later. See `docs/project/plans/crm-and-bonus-engine.md`.

## Repo map
- `packages/math`: slot maths SDK (simulator, books, RTP optimiser, provably fair).
- `packages/engine`: PixiJS 8 + GSAP game engine.
- `packages/shell`: the standard in-game GUI, the same in every game.
- `packages/platform`: wallet, accounts, loyalty/VIP, promos (`promos.ts`), lobby CMS (`content.ts`), security (sessions, 2FA, lockout), Player 360, and `dispatch.ts` (the API). It runs in the browser (IndexedDB) for the demo and the browser Beta, or on the server.
- `apps/web`: the lobby (`src/lobby.ts`, `lobby.css`, `panel.ts`) and the back office (`src/admin.ts`, `admin.css`). Built output in `apps/web/dist` is what Vercel serves.
- `apps/server`: Node server (SQLite locally, Postgres in production), plus `render.yaml`, `Dockerfile` and `vercel.json` at the root.
- `games/<id>/client`: each game's front end.
- `tools/`: art generation (`tools/art/gen.py`, Gemini), keying, maths and audio.
- `sdk/`: operator integration (OpenAPI, PHP, TypeScript).
- `docs/`: the RGS and platform docs.
- `docs/project/`: a mirror of every doc in the claude.ai "Slot maker" project (plans, game specs, art and sound prompts, research teardowns, hosting).

## Site modes
- **Real Site / Beta (the default):** uses the shared server if `/api/health` answers, otherwise runs in the browser. localStorage prefix `smr.`.
- **Demo:** the full seeded demo, always in the browser, never calls the server. Prefix `sm.`. To get it, set `localStorage slotzi.site='demo'`.
- **Back office demo login:** `owner@slotzi.dev` / `demo`. This works only in the browser demo; a real server needs `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

## Commands
- **Tests:** `npx vitest run` (154 passing on 17 Dec).
- **Typecheck:**
  ```
  npx tsc -p apps/web/tsconfig.json --noEmit 2>&1 | grep -v TS2882
  npx tsc -p packages/platform --noEmit
  ```
  Old errors in the blackjack and chicken tests are known and harmless.
- **Build the lobby and back office into `apps/web/dist`:**
  ```
  rm -rf /tmp/webout && VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vite build --config apps/web/vite.config.ts --logLevel error --outDir /tmp/webout --emptyOutDir
  rm -f apps/web/dist/assets/admin-* apps/web/dist/assets/lobby-* apps/web/dist/assets/ui-* apps/web/dist/assets/browser-* apps/web/dist/assets/client-*
  cp /tmp/webout/index.html apps/web/dist/; cp /tmp/webout/admin/index.html apps/web/dist/admin/; cp -r /tmp/webout/assets/. apps/web/dist/assets/
  ```
- **Build the games.** Needed when the engine, the shell, `packages/platform/src/client.ts` or a game changes:
  ```
  for g in thunder-wheel lantern-lode blackjack chicken crash plinko wheel emerald-fortune gold-bullion tycoon-street; do (cd games/$g/client && npx vite build --logLevel error >/dev/null 2>&1 || echo "FAILED $g"); d=games/$g/client/dist; [ -d $d/assets ] && rm -rf apps/web/dist/games/$g/assets; cp -r $d/. apps/web/dist/games/$g/; done
  ```
- **Preview the static site:** `python3 -m http.server 8790 --directory apps/web/dist`.
- **Local real server:**
  ```
  NODE_ENV=production PORT=8091 DATA_DIR=/tmp/rgsdata WEB_DIR=$PWD/apps/web/dist GAMES_DIR=$PWD/games MOCK_OPERATOR=off PUBLIC_URL=http://localhost:8091/ ADMIN_EMAIL=owner@raw.test ADMIN_PASSWORD=<local test password> npx tsx apps/server/src/main.ts
  ```
- **Check visual changes** with Playwright screenshots at desktop (1440×800) and phone (390×844) sizes before calling them done.

## Deploy (Chris's flow)
1. Claude commits locally with the trailer:
   ```
   Co-Authored-By: Claude <noreply@anthropic.com>
   ```
2. Claude makes an update bundle of the new commits, `git bundle create slotzi-update.bundle <last-deployed-commit>..master`, and puts it in Chris's Downloads.
3. Chris previews it on his Mac (pulls the bundle, builds, serves http://localhost:8790):
   ```
   cd ~/Downloads/slotz-push && bash tools/preview.sh ~/Downloads/slotzi-update.bundle
   ```
   Claude-hosted artifact previews aren't possible for this build (675 files), and the GitHub connector isn't available to the org, so localhost is the test step.
4. When he's happy: `git push origin main`. Vercel deploys from `main`.

## Back office (built)
- Organised in **areas** (rail on the left, short menu per area): Home, Players, Marketing, Site, Games, Partners, System. New pages go in the area for the team that uses them (segments and triggers → Marketing).
- Players, with **Player 360**: KPIs, behaviour profile, bets, transactions, bonuses, activity (events), notes, history, KYC, support actions.
- **Player events:** the CRM event stream (`packages/platform/src/crm.ts`): sign-ups, sign-ins, deposits, games opened, rounds, big wins, free spins, packs, rewards, missions, rain, referrals, VIP level-ups, and lobby page views and clicks. Each player has a profile kept from it (USD). Events go out on the operator webhook too; kept 90 days (the `events` job).
- **Promotions & VIP:** welcome offer, rewards, tiers, race, rain, referral, Originals multiplier.
- **Lobby content:** Casino carousels, plus Home and Casino banners.
- Free spins grants, audit log, team with 2FA, settings.

## Roadmap (agreed order)
1. Bonus actions with caps and budgets, then segments and triggers (built on the event stream and profiles, done 17 Dec).
2. KYC hold on withdrawals once a cashier is connected.
3. Chat server with moderation.
5. Reports: GGR, NGR, bonus cost, funnel.
6. Configurable missions; challenges and tournaments.
7. Optimove connector.

## Hosting still to do (Chris)
1. Create the Supabase project (Session pooler string, Data API off).
2. Create the Render Blueprint from `render.yaml`.
3. Send the Render address, if it isn't `raw-casino-server.onrender.com`.
4. Turn on staff 2FA.

Before real money: email service, payments provider, KYC, country blocking, bot protection, licence.

## Phone layout (lobby)
- Dock: left pill Home / Casino; right pill Rewards, My account, Search, Menu. Signed in, the Chat / For You drawer button sits top right in the header.
- In a game: a slim top bar (close, name, balance + deposit or "Play for real", live stats, game info sheet). No game tile in it.
- Sheets scroll to their buttons; popups open above the chat drawer; carousels swipe (no arrows); pages opened from menus get a back button by the title.

## Known small issues
- Signed out, the home "Rewards we give you" race line can show $25k until it re-renders.
- Daily missions aren't configurable yet.
- The rain alert can cover the in-game balance while a game is open.
