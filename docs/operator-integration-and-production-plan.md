# Slot maker — operator integration, originals and production plan (5 Dec 2026)

Goal: top-tier slots for **crypto and offshore operators**, which any operator can switch on in days, with exclusives and branded originals as a commercial lever, built by a **fully AI production pipeline** that makes new slots fast.

Constraints:
- **Markets: crypto and offshore.** Provably fair is a first-class feature, not an add-on; crypto currencies and fine-grained amounts throughout
- **No Figma anywhere in the slot pipeline**
- **No human artists, animators or composers.** AI tools produce the whole game
- **Chris directs only through the Claude chat.** No apps or design tools for him to operate: options arrive in chat as images, short clips and playable preview links; he replies with picks and notes. His selections, rejections and modifications are logged per game (the creative record that makes the output protectable)

---

## 1. What the market does (evidence)

**Integration standard.** Every provider and aggregator uses the same pattern: a *launch API* (operator asks for a game URL with a session token) plus a *seamless wallet* (provider calls the operator's wallet for balance / bet / win / rollback, signed, idempotent, retried). Pragmatic's spec has Seamless Wallet, Balance Transfer and Game History APIs; PG Soft adds transaction-status checks; aggregators sign with HMAC-SHA256 and IP allow-lists.

**Stake Engine (public RGS for third-party studios).**
- RGS API: `/wallet/authenticate` (session → balance, game config, jurisdiction), `/wallet/balance`, `/wallet/play` (start round + debit), `/wallet/end-round` (complete + pay), `/bet/event` (in-round actions), `/bet/replay/{game}/{version}/{mode}/{event}`
- Error codes: `ERR_VAL, ERR_IPB` (insufficient balance), `ERR_IS` (invalid session), `ERR_ATE, ERR_GLE` (gambling limits), `ERR_LOC` (location), `ERR_GEN, ERR_MAINTENANCE`
- Amounts in minor units with 6 decimals (1,000,000 = $1.00), which suits crypto
- **No live maths on the RGS.** Games are static, pre-simulated "books" (JSONL event streams) + lookup tables (sim id → payout multiplier, weight), weights tuned so RTP hits target; Python Math SDK; front end on PixiJS/Svelte
- Commercial model: 10% GGR royalty to the studio

**Rainbet (crypto operator, Anjouan licence).** Third-party slots, live, sportsbook, and in-house **Originals** (Cluster, Plinko, Mines, Dice, Limbo, Tower, Keno, Hilo, Blackjack, Baccarat, Roulette, Coinflip, Chicken Cross…) on a published provably fair system. Also an **"Engine" slots row**: indie studios (Valkyrie, Donut Gaming, Paperclip, Black Coffee Studios, Meta Gaming, Butter, Due Slots, Junkie Studios, One Tick, Elevation, Spinify…). Launch: `cdn.launcher.a8r.games` → `<studio>.live.engine.io/<game>/v14/?sessionID&rgs_url=rgsd.engine.io&currency&device&social&demo`, the same parameter set as Stake Engine. Each game page shows bet count, max RTP, a big-wins / lucky-wins feed and "other games by this studio". Streamer-led growth (official sponsor of Kick's Slots category).

**Provider-run promotions.** Pragmatic Drops & Wins: provider-funded tournaments and prize drops, opt-in for operators, "almost all the integration is managed by Pragmatic", no extra development for operators already in. Tournaments rank by best single-spin win relative to bet. €95M+ paid since 2020.

**Round protocols (our 5 teardowns).** Push: two-phase action (create → complete) + saved client state. Pragmatic: `na` next-action steps + `doCollect`. Habanero: final grid + virtual reels + typed `featuresList`. All: server-side outcome, virtual reels, replays.

---

## 2. Our operator platform (the product operators integrate)

### 2.1 Launch API (operator → us)
`POST /v1/sessions` → `{ launchUrl, sessionId, expiresAt }`
- In: `operatorId, playerId (opaque), gameId, mode: real|demo|social|fun, currency (crypto + fiat), lang, country, jurisdiction, device, rtpVariant?, lobbyUrl, depositUrl, brandSkin?, freeRoundsCampaignId?, clientSeed?`
- Single-use launch token, short TTL (Push and Stake both do this)
- Also: `GET /v1/games` catalogue (ids, RTP variants, volatility, max win, thumbnails at all sizes, features, release date, exclusivity window), so operator lobbies can build pages like Rainbet's

### 2.2 Wallet (us → operator), seamless by default, transfer optional
`authenticate · balance · bet (debit) · win (credit) · rollback · txStatus`
- Signed (HMAC-SHA256 header) + IP allow-list
- `transactionId` stable across retries; `requestId` per attempt; operator must be idempotent
- Every call carries `roundId, gameId, sessionId, currency, amount (minor units, 6dp+, per-currency precision for BTC/ETH/USDT…), type (bet|win|jackpot|promo|freeRound), timestamp`
- Retry policy: win/rollback retried with backoff until acknowledged; bet timeout → automatic rollback
- Error contract modelled on Stake's codes (`INSUFFICIENT_FUNDS, INVALID_SESSION, LIMIT_EXCEEDED, LOCATION_BLOCKED, MAINTENANCE…`)
- A **wallet test harness** operators run against their own endpoint before go-live (cuts integration from weeks to days)

### 2.3 Rounds and recovery (client ↔ RGS)
- Push-style two-phase: `play` (debit, outcome fixed) → client presents → `end-round` (credit, close)
- `nextActions` drive the client state machine (Push/Pragmatic)
- Saved client state (`roundId, step, presentationIndex`) → resume exactly mid-animation after a disconnect
- Unfinished rounds auto-complete after a configured timeout
- Deterministic replay URL per round (operator support and dispute handling), plus the provably fair verification data

### 2.4 Free rounds / bonus API
Create campaign (games, bet level, count, expiry) → assign players → status → cancel. Wins credited as `type=freeRound` with the campaign id. Operators need this on day one for CRM.

### 2.5 Jackpots
- Types: in-game fixed (Push's Mini/Minor/Major/Mega), local progressive (per operator), network progressive (across operators), and **operator-branded must-drop jackpots**
- Contribution % per bet held in a jackpot ledger; seed and reseed rules; jackpot wins as a separate wallet `type=jackpot`
- Live jackpot-values feed (WebSocket + REST) for operator lobby tickers

### 2.6 Tournaments and promotions (our "Drops & Wins")
- Leaderboards ranked by **win multiple of bet** (fair across stake sizes), prize drops at random, mission/streak challenges
- Operator-only or network-wide; provider-funded or operator-funded
- Opt-in flag per operator, zero extra development; in-game overlay shows rank and prizes; prizes paid via wallet `type=promo`
- Operator admin: create, schedule, pick games, set prizes and currencies

### 2.7 Reporting and back office
- Round history API + player-level game history (operator support view)
- Daily and monthly GGR / turnover / RTP-realised by operator × game × currency; reconciliation exports (CSV/S3) + webhooks
- Real-time event stream (big wins, jackpot hits, tournament updates), which feeds operator "big wins / lucky wins" widgets like Rainbet's
- Operator console: keys, IP allow-list, enabled games, RTP variant per market, limits, promos, jackpots, exclusivity

### 2.8 Sessions, responsible gambling, market config
- Per-market game config (offshore licences such as Curaçao and Anjouan; exact requirements to confirm per licence): RTP variants, max bet, autoplay / turbo / bonus-buy settings, reality checks, session timer + net position (Hacksaw shows both)
- Geo-blocking hook (`LOCATION_BLOCKED`) and operator limit callbacks (`LIMIT_EXCEEDED`) respected mid-session
- Max-win display + odds (Hacksaw overlays both)

### 2.9 Distribution
- Direct integration with crypto / offshore operators
- **Aggregator-ready**: the same API shape the big aggregators expect, so one aggregator deal puts us in hundreds of lobbies
- Optional: publish selected titles on Stake Engine-style platforms (static-books maths makes this cheap)

---

## 3. Maths and fairness: books architecture
Copy the Stake Engine pattern: **pre-simulated outcome books + weighted lookup tables**, no live maths.
- Generator simulates millions of rounds → books (event streams) + lookup table (id, payout ×, weight) → optimiser tunes weights to each RTP variant (96 / 94 / 92…)
- Static, hashable files; replays are trivial (book id); behaviour is identical on every server
- **Provably fair as the default:** `HMAC_SHA256(serverSeed, clientSeed:nonce)` → uniform float → weighted pick from the lookup table. Hashed server seed shown before play, revealed on rotation; players verify every round. Same UX as Rainbet/Stake Originals, but for full slots
- Certified-RNG mode available if a licence or operator requires lab certification: same books, RNG picks the index

---

## 4. Branding, exclusives and originals
- **Brand skin layer** (config, not code): operator logo, colour tokens, loading screen, win-tier titles, optional mascot or symbol swaps, branded jackpot names. With AI art, a full operator reskin is a regeneration job, not a redraw
- **Exclusivity windows** in the catalogue: `exclusiveTo: operatorId, until: date`. A launch partner gets first run, then wider release
- **Originals line for operators**: provably fair crash / plinko / mines-style games plus full slots on the same engine, skinned with the operator's own design tokens so they feel native to each site
- Streamer and creator features (Rainbet's Kick strategy): bonus-buy tiers, max-win replays, shareable big-win clips

---

## 5. Fully AI production pipeline (directed from chat)

Principle: without artists and animators, quality has to come from **(a) strict constraints on what AI generates, (b) far more animation done in code, and (c) an automated AI critic that rejects weak output before Chris sees it.**

### 5.1 Game spec (single source of truth)
`game.json`: theme, grid, mechanic modules, symbols (role: low/high/wild/scatter/special), features, maths targets (RTP variants, volatility, max win), speed presets, win tiers, audio cues, brand-skin slots. The generator reads it for **maths sim + client config + asset prompts + QA checklist**.

### 5.2 How direction works (chat only)
Claude runs the whole toolchain (generation, critic, rigging, engine builds) in its workspace. At each **decision gate** Chris gets, in chat:
- a compact board of numbered options (images, or short clips for motion/audio), already filtered by the AI critic
- a playable preview link for anything interactive (the running game with forced outcomes: big win, bonus trigger, max win)
- one clear question ("pick a direction", "approve the symbol set or note changes")

Chris replies in plain words ("2, but warmer gold and a meaner shark"; "approve"). Claude applies the notes, regenerates and logs the decision. No other tools for Chris.

Decision gates per game:
1. Theme and mechanic pitch (3 concepts with one-line maths summary)
2. Visual direction (3–5 style boards) → style locked
3. Hero character / key art
4. Symbol set (shown on a reel at real phone size)
5. Motion and feel (preview link: spins, wins, bonus)
6. Audio (music and key SFX clips)
7. Final sign-off on the playable game

Internal "Slot Studio" = Claude's toolkit (not an app for Chris): asset generation, AI critic, layout in the real engine, forced-outcome builds, preview links, decision log.

### 5.3 Art (AI only)
- **Style bible per game**: palette, lighting, line weight, materials, plus 4–8 locked reference images. Every generation uses them
- **Nano Banana Pro** (Gemini 3 Pro Image, by API) for hero character, key art, symbols and backgrounds; **Nano Banana 2** for fast variant passes
- **Generate parts first, not flat images**: prompt for deconstructed sprite sheets (character split into head/torso/arms/props on a plain background), then auto-segment. Fallback: AI layer-splitting (e.g. Qwen-Image-Layered, Layer.ai "Split into Layers", OpenArt Extract Layers) plus AI inpainting to fill hidden areas
- Automatic background removal, edge cleanup, upscaling, and export to common + HD tiers in KTX2/Basis + AVIF/WebP

### 5.4 AI critic: automated QA instead of an art team
A vision-model reviewer scores every asset before Chris sees it, and regenerates failures:
- **Readability at 150px** (symbols must be recognisable on a phone reel)
- **Set consistency** (same style, lighting and outline across all symbols; highs clearly richer than lows)
- **Distinctiveness** (no two symbols confusable; colour-blind check)
- **Originality** (flags anything that looks like a known game, character or brand)
- **Technical** (clean alpha, no artefacts, safe areas, texture budget)
- Benchmark mode: side-by-side screenshots against reference games, to track the gap to Hacksaw/Push level

### 5.5 Animation (AI and code only)
With no animators, the engine carries far more of the motion:
1. **Procedural animation in code (~85%)**: reel spin, stop and bounce, anticipation; symbol land / win / remove / transform built from **parts + code** (squash and stretch, mesh wobble, rotations, shine sweeps, glow pulses, dissolves, shader effects), particles, count-ups, screen shake, transitions. A library of motion presets applied automatically by symbol role
2. **Auto-generated Spine rigs (~10%)** for characters: our own generator builds Spine 4.2 JSON from the part sheets (parts positioned by feature matching, standard bone hierarchy, preset animations), the same approach as open-source tools like Genielabs' spine-animation skill. **Keyframe.it** as a second option (AI rigging from an image, AI animation from text, one-click slot-symbol packs: idle / win / drop / destroy, Spine export). Fixed animation-name contract: `idle, land, anticipation, win, bigWin, remove, transform`
3. **AI video (~5%)**: Veo / Kling for intro cinematic or splash loop only (heavy, not interactive)
- Shared VFX library (coins, sparkles, explosions, glows, transitions) across every game
- Validator: rejects rigs missing contract animations or over the texture budget

### 5.6 Audio (AI only)
- **ElevenLabs Music API** (trained on licensed music, cleared for commercial use, stems available) for base-game, free-spins and big-win tracks
- **ElevenLabs Sound Effects (SFX v3)** for reel stops, wins, anticipation, coins, transitions
- Packed into audio sprites (a few bundles); standard cue names linked to bus events (`reelStop, symbolWin, bigWinStart…`)

### 5.7 Generator flow
Brief in chat → `game.json` → maths sim and tuning → **gate 1–2 (concept, style)** → style bible locked → **gate 3 (hero)** → part-sheet generation → segmentation and cleanup → AI critic loop → **gate 4 (symbols)** → auto-rig + procedural motion presets → **gate 5 (motion preview link)** → music and SFX → **gate 6 (audio)** → QA (perf budget, RTP check, market config) → **gate 7 (final sign-off)** → release with exclusivity window.

### 5.8 Honest quality expectation
- Out of the box: solid upper-mid-market slots
- Closing the gap to Hacksaw/Push level depends on: the strength of the style bible, the procedural motion library (built once, improves every game), and the AI critic's benchmark loop
- Weakest area without humans: expressive hero-character animation. Mitigation: design themes around objects, creatures and effects that animate well procedurally, and keep characters to a few strong poses

---

## 6. Build order
1. **Maths SDK** (books + lookup + optimiser + provably fair) and **RGS core** (sessions, wallet adapter, two-phase rounds, replay)
2. **Engine** (TS + PixiJS v8 + Spine + GSAP, React shell) with the **procedural animation system** + first vertical-slice game
3. **AI pilot**: one full game made AI-only through the chat gates, benchmarked against a Hacksaw game
4. **Internal toolkit** (generation, AI critic, forced-outcome builds, preview links, decision log)
5. **Operator API v1** (launch, catalogue, seamless wallet, history) + wallet test harness + first operator integration
6. Free rounds → jackpots → tournaments and drops
7. Brand-skin layer + exclusivity + aggregator packaging → release cadence

## Accounts and keys needed
Google Gemini API (Nano Banana Pro / 2), ElevenLabs (Music + SFX), optional: Layer.ai or OpenArt (layer splitting), Keyframe.it, Veo / Kling (video). Keys are stored as workspace secrets, never pasted into chat.

## Open questions
- Licences to target (Curaçao, Anjouan…) and whether any operator requires lab-certified RNG on top of provably fair
- Launch partner operator(s) for exclusives
- Hosting and engineering capacity for the RGS / wallet / operator API in production
