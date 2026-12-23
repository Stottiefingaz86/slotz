# Raw Casino / Raw Studio: handover for Claude

> The full, current architecture and operations documentation is in [`docs/architecture/`](architecture/README.md)
> (written from the code on 23 Dec 2026). Where this page and that folder disagree, the folder is current.

Read this first. It holds the rules, the decisions and the working steps from the build chats, so a new session (or a new account) can carry on without them.

Owner: Chris, who directs only through chat. There are no human artists, animators or sound designers: all art, animation and audio are made with AI tools and code.

## What this is
A white-label casino platform: web slots, lobby, back office, RGS (remote game server) and a slot generator. The old name **Slotzi is retired: never show it** (17 Dec). It only survives in repo paths, the Vercel address, localStorage keys and the operator SDK package names.
- **The site:** Raw Casino.
- **The games:** credited "by Raw Studio"; studios in game data are `Raw Studio` (slots) and `Raw Originals` (Originals and scratch cards). Raw Casino is the default brand in code (`DEFAULT_BRAND`), so sign-in, back office and game boot screens show it even before a brand is saved.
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
- The demo artifact is at its 512-file cap (511 used): drop stale hashed assets in the same update when adding files.

## Design rules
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

  Use it on promo cards, but subtly: Chris called heavy use "super overkill". Popups use the Raw sheet style (game art on pack foil, holo sticker, purple action, grey secondary), never a plain navy confirm box.
- **Logged-out players** keep demo (fun) play. A FUN tag shows on the balance in every game in fun play.
- **The scratch-card phone frame** is for the mini player only, never the full desktop player.
- **The first-time game tour** covers the player bar only (your view, demo/balance, close). No in-game tour and no Fairness button on the bar.

## Business decisions
- **Offshore, crypto-first.** No player-set limits (deposit, loss, session) and no payments approval queue. A payment stops only when KYC is needed (staff mark a player "KYC required" in Player 360).
- **Deposits are pending until confirmed** (`packages/platform/src/payments.ts`): crypto waits for its network's confirmations (Tron 20, Ethereum 12, Bitcoin 1 …), a card for the bank's approval; only then is the balance credited (and the welcome spins granted). Test deposits play this out on a timer; a real cashier/provider calls `confirmPayment`. The wallet shows deposits on their way; the wallet button spins while one is pending; "Deposit confirmed" when it lands (no "ready to play" popup).
- **VIP:** one level per tier by lifetime wager: Bronze $1k, Silver $20k, Gold $100k, Platinum $500k, Diamond $3M, Black $10M, Obsidian $25M. Each tier pays its rank-up cash once (editable in Promotions & VIP). Originals count double.
- **Rewards drawer:** rakeback always in the top card; free spins to play next (with Play); buttons are purple only when there's something to claim (Refer friends stays active); everything else is grey.
- **Free spins play one set at a time per game:** a set already under way finishes first; otherwise the set the player pressed Play on plays; when a set ends the next one starts by itself. In game, the Free Spins pill has an ON/OFF switch; off plays with the balance and keeps the spins saved.
- **Booster pack prizes** stay in Your prizes until every spin is played (shows what's left; Sell only before the first spin).
- **Rain** (per the Onsite Chat PRD): joining never pays. When the timer ends, random winners (provably fair) share the pot equally, paid by the `rain` job. Free house rain every 15 min (60 s to join, up to 40 winners). **Rain Pot** hourly: $1 entry, the casino seeds $100, entries grow the pot, 1 in 5 entrants win. Eligibility: a real-money bet in the last 24 h and a confirmed email; accounts tagged `shared-device` are left out until staff check them. Staff can start a rain (back office → Marketing → Chat rain).
- **Popups:** one at a time, ever.
- **Security** (17 Dec, `docs/security.md`): passkeys for players and staff; passwords 10+ characters, common and breached ones refused (HIBP); sessions per device with new-device alerts; step-up for password and 2-step changes; staff must have a second factor and are signed out after 1 hour idle; admin IP allowlist; Turnstile human check; CSP on every page (games run without eval); CI with npm audit, Dependabot, security.txt. Render settings to switch on: `TURNSTILE_SECRET`/`TURNSTILE_SITE_KEY`, `WEBAUTHN_RP_ID`/`WEBAUTHN_ORIGINS`, `ADMIN_IP_ALLOW`, `PROXY_HOPS`.
- **Chat safety** (`packages/platform/src/chat.ts`, server `chatPost`): links, contact details, wallet addresses, scam lines, hate and threats blocked; swearing bleeped; one message per 2 s, 6 per 20 s, no repeats; two strikes in a day mute for 1 min → 5 min → 1 h → 24 h; player reports; staff mute in Player 360; Players → Chat safety holds rules, staff word lists, reports, blocked messages and mutes.
- **All bonuses are cash.** No bonus balance, no wagering requirement.
- **Weekly and monthly rewards** are a % of the period's wager, with a cap.
- **The CRM layer** is events → profile → segments → triggers → cash bonus, with Optimove plugged in later. See `docs/project/plans/crm-and-bonus-engine.md`.
- **Build our own, plug into existing tools.** Every core part sits behind an adapter so it can connect to the company's existing tools: **Iris** (customer management: block users, player history), **Bocato** (bonus tool), **Optimove** (CRM campaigns), **Voltron** (casino manager). Vercel, Render and Supabase are pilot hosting only; the architects will likely pick the real hosting and databases, so keep storage behind the Store interface.

## Repo map
- `packages/math`: slot maths SDK (simulator, books, RTP optimiser, provably fair).
- `packages/engine`: PixiJS 8 + GSAP game engine.
- `packages/shell`: the standard in-game GUI, the same in every game.
- `packages/platform`: wallet, accounts, loyalty/VIP, promos (`promos.ts`), lobby CMS (`content.ts`), security (`security.ts`: password rules, breach check, sessions, passkeys, 2FA, lockout), chat safety (`chat.ts`), Player 360, rain, and `dispatch.ts` (the API). It runs in the browser (IndexedDB) for the demo and the browser Beta, or on the server.
- `apps/web`: the lobby (`src/lobby.ts`, `lobby.css`, `panel.ts`, `acctsec.ts`) and the back office (`src/admin.ts`, `admin.css`). Built output in `apps/web/dist` is what Vercel serves.
- `apps/server`: Node server (SQLite locally, Postgres in production), plus `render.yaml`, `Dockerfile` and `vercel.json` at the root.
- `games/<id>/client`: each game's front end.
- `tools/`: art generation (`tools/art/gen.py`, Gemini), keying, maths, audio, and `tools/platform/csp.ts`.
- `sdk/`: operator integration (OpenAPI, PHP, TypeScript).
- `docs/`: the RGS and platform docs, and `docs/security.md`.
- `docs/project/`: a mirror of every doc in the claude.ai "Slot maker" project (plans, game specs, art and sound prompts, research teardowns, hosting).

## Site modes
- **Real Site / Beta (the default):** uses the shared server if `/api/health` answers, otherwise runs in the browser. localStorage prefix `smr.`.
- **Demo:** the full seeded demo, always in the browser, never calls the server. Prefix `sm.`. To get it, set `localStorage slotzi.site='demo'`.
- **Back office demo login:** `owner@slotzi.dev` / `demo`. This works only in the browser demo; a real server needs `ADMIN_EMAIL` and `ADMIN_PASSWORD` (set in Render's environment), and the owner then has to add a passkey or authenticator app on first sign-in. The sign-in page has a "Back to the casino" link.

## Commands
- **Tests:** `npx vitest run` (191 passing on 17 Dec).
- **Typecheck:**
  ```
  npx tsc -p apps/web/tsconfig.json --noEmit 2>&1 | grep -v TS2882
  npx tsc -p packages/platform --noEmit
  npx tsc -p apps/server --noEmit
  ```
  Old errors in some platform tests are known and harmless.
- **Build the lobby and back office into `apps/web/dist`:**
  ```
  rm -rf /tmp/webout && VITE_CONFIG_NATIVE_IGNORE_WARNING=true npx vite build --config apps/web/vite.config.ts --logLevel error --outDir /tmp/webout --emptyOutDir
  rm -f apps/web/dist/assets/admin-* apps/web/dist/assets/lobby-* apps/web/dist/assets/ui-* apps/web/dist/assets/browser-* apps/web/dist/assets/client-*
  cp /tmp/webout/index.html apps/web/dist/; cp /tmp/webout/admin/index.html apps/web/dist/admin/; cp -r /tmp/webout/assets/. apps/web/dist/assets/
  ```
- **Build the games.** Needed when the engine, the shell, `packages/platform/src/client.ts`, the platform store, or a game changes:
  ```
  for g in thunder-wheel lantern-lode blackjack chicken crash plinko wheel emerald-fortune gold-bullion tycoon-street; do (cd games/$g/client && npx vite build --logLevel error >/dev/null 2>&1 || echo "FAILED $g"); d=games/$g/client/dist; [ -d $d/assets ] && rm -rf apps/web/dist/games/$g/assets; cp -r $d/. apps/web/dist/games/$g/; done
  ```
- **After any build:** `npx tsx tools/platform/csp.ts` (writes the Content-Security-Policy into every page; `build.sh` does it on Vercel).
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
3. Chris tests, then runs:
   ```
   cd ~/Downloads/slotz-push && git pull --ff-only ~/Downloads/slotzi-update.bundle master && git push origin main
   ```
4. Vercel deploys from `main`.

## Back office (built)
- Organised in **areas** (rail on the left, short menu per area): Home, Players, Marketing, Site, Games, Partners, System. New pages go in the area for the team that uses them (segments and triggers → Marketing).
- Players, with **Player 360**: KPIs, behaviour profile, bets, transactions, bonuses, activity (events), notes, history, KYC, support actions, mute in chat.
- **Player events:** the CRM event stream (`packages/platform/src/crm.ts`): sign-ups, sign-ins, deposits, games opened, rounds, big wins, free spins, packs, rewards, missions, rain joined/won, referrals, VIP level-ups, security events, and lobby page views and clicks. Each player has a profile kept from it (USD). Events go out on the operator webhook too; kept 90 days (the `events` job).
- **Chat safety** (Players): rules, staff word lists, reports, blocked messages, mutes.
- **Promotions & VIP:** welcome offer, rewards, tiers, race, rain, Rain Pot, referral, Originals multiplier.
- **Chat rain** (Marketing): every draw with entrants, winners, payouts and fair seeds; start a rain now.
- **Lobby content:** Casino carousels, plus Home and Casino banners.
- Free spins grants, audit log, team with 2FA and passkeys, settings. Staff without a second factor see "Secure your sign-in" until they add one.

## Roadmap (agreed order)
1. Bonus actions with caps and budgets, then segments and triggers (built on the event stream and profiles, done 17 Dec).
2. KYC hold on withdrawals once a cashier is connected.
3. Live chat server (moderation rules are built; Make it rain becomes a community rain then).
5. Reports: GGR, NGR, bonus cost, funnel.
6. Configurable missions; challenges and tournaments.
7. Connectors: Optimove, Iris, Bocato, Voltron.

## Hosting still to do (Chris)
1. Agree the real hosting and databases with the architects (Vercel + Render + Supabase is the pilot).
2. For the pilot: create the Supabase project (Session pooler string, Data API off) and the Render Blueprint from `render.yaml`.
3. Send the Render address, if it isn't `raw-casino-server.onrender.com`.
4. Switch on the security settings listed under "Security" above; put Cloudflare (or similar) in front for DDoS and bot management.

Before real money: email service, payments provider, KYC, country blocking, licence, a pen test.

## Phone layout (lobby)
- Dock: left pill Home / Casino; right pill Rewards, My account, Search, Menu. Signed in, the Chat / For You drawer button sits top right in the header.
- In a game: a slim top bar (close, name, balance + deposit or "Play for real", live stats, game info sheet). No game tile in it.
- Sheets scroll to their buttons; popups open above the chat drawer; carousels swipe (no arrows); pages opened from menus get a back button by the title.

## Known small issues
- Signed out, the home "Rewards we give you" race line can show $25k until it re-renders.
- Daily missions aren't configurable yet.
- The rain alert can cover the in-game balance while a game is open.
- The back office API & SDKs page and the operator SDKs still use Slotzi names (`SlotziClient`, `X-Slotzi-Event`).
- The deck's game slide still shows the old tiles; rebuild it from `apps/web/public/art/*/tile.png`.
- The overview deck (`Raw-Casino-Overview.pdf`) is built as one flat image per slide: Chrome's vector PDF showed black boxes in some viewers.
- Terms of Service and Privacy Policy are placeholder guides until legal writes them (Site → SEO & guides).

## Addresses and SEO (built 17 Dec)
- Every page has an address: `casino`, `casino/slots`, `casino/originals`, `casino/scratch-cards`, `casino/trending`, `casino/games/<game-name>` (`?mode=demo`, `?t=<tournament>`), `promotions`, `vip-club`, `booster-packs`, `guides/<slug>` … (table in `packages/platform/src/seo.ts`). Old `#play/` links still open. The page sets `<base>` from its address, so resolve asset URLs against `document.baseURI`, never `location.href`.
- Above the footer on every page: a copy block with See more (per page, staff override the launch copy). Guides are pages with Back, last updated and share buttons. Provably Fair is a page, not a popup. Carousel headings link to their page.
- `tools/platform/seo.ts` (after `csp.ts` in `build.sh`) writes a real HTML page per address with its title, description, canonical link and share card, plus `sitemap.xml` and `robots.txt`. `SITE_URL` sets the public address. Back office edits show in the lobby at once and in the built pages at the next deploy (Sanity later: publish webhook → rebuild).
- Back office: Site → SEO & guides (page copy, guides, public address, social links).
- Game tiles: Raw Studio lockup top left; scratch tiles carry the Raw Studio mark on the cards instead; Wheel shows the RS mark.
- Trending leads with the Game of the Week (from the game or its banner badge), then most played, mixing kinds; the Originals row and page show only the Originals; "0 playing" is hidden.

## Queued requests (17 Dec)
1. **Deck:** add a design system sheet, a framework/tech-stack page and a one-page brand cheat sheet. Games slide: "Ten, and more coming", one new game every week (to confirm with Chris), and how they're made: teardowns of the best games, Nano Banana 2.0 for art, ElevenLabs for sound, a slot design expert putting it together. Replace any Slotzi art in the deck.
