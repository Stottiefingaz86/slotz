# 18. Front end

Plain TypeScript and the DOM, no framework, built with Vite 8. Four kinds of page, all static files on Vercel.
A measured review of the code, and the plan to organise its tokens and components, is in
[Front-end codebase review](20-front-end-codebase-review.md).

| App | Entry | Main code | Lines |
|---|---|---|---|
| Lobby (casino, sportsbook, account, rewards, chat) | `apps/web/index.html` | `lobby.ts`, `sports.ts`, `panel.ts`, `packs.ts`, `loyalty.ts`, `raffle.ts`, `wallet.ts`, `tours.ts`, `checkin.ts`, `raceui.ts`, `acctsec.ts`, … | ~19,000 |
| Back office | `apps/web/admin/index.html` | `admin.ts`, `admin.css` | ~9,300 |
| Partner (affiliate) area | `apps/web/partners/index.html` | `partners.ts` | ~240 |
| Each game | `games/<id>/client/index.html` → `/games/<id>/` | `main.ts` + `packages/engine` (slots) or the Original's own canvas code, `packages/shell` | per game |

## Build (`tools/platform/build.sh`)

1. `catalogue.ts`: the game list from each `games/<id>/meta.json` → `apps/web/public/catalogue.json`.
2. `seed.ts`: the seed for the local in-browser demo.
3. `sdk-pack.ts`: the operator SDK and API docs packed for download.
4. `brand-head.ts`: brand meta tags and icons into the pages.
5. `vite build` of the lobby, back office and partner area → `apps/web/dist`.
6. `vite build` of every game client → `apps/web/dist/games/<id>/`.
7. `csp.ts`: a Content Security Policy meta tag in every HTML file, allowing only our own scripts plus each page's
   inline scripts by their SHA-256 (and Cloudflare Turnstile).
8. `seo.ts`: static pages for search engines (game pages, guides, sitemap).

Output files under `assets/` carry a content hash and are cached for a year.

## Talking to the server

`packages/platform/src/client.ts`:

- `connect(base)` returns a client. On a deployed site it is always the HTTP client; it checks `/api/health` first and,
  while the server is restarting, shows "Connecting to Raw Casino…" for up to about 90 s. On localhost it can run the
  in-browser demo instead.
- `HttpClient.call(scope, method, args)` posts to `/api/{scope}/{method}` and sends `X-Player-Token`, `X-Device`,
  `X-Tz` and, once, `X-Turnstile`.
- Game clients get their session id in the URL and call only the `game` scope.

## Routing

The lobby is one page with its own router over the History API: `/casino`, `/casino/<view>`, `/sports/…`,
`/promotions`, `/vip-club`, `/booster-packs`, `/refer-a-friend`, `/guides`, `/favourites`, `/recent`, `/my-bets`,
`/transactions`, `/settings`. Vercel and the server send all of these to `index.html`. Games open in an iframe; the
back office uses hash routes (`#/players`, `#/alerts`, …).

## What the browser keeps

In `localStorage` (per browser, cleared by the player at will):

| Key | What |
|---|---|
| `slotzi.pt` | the player's session key |
| `slotzi.device` | a random device id (new-device alerts, shared-device checks) |
| `slotzi.site` | Demo or Real (local computers only) |
| `smr.*` (`sm.*` in the local demo), through the `store` helper in `lobby.ts` | signed-in state, current player, favourites, recent games, layout choices |
| `slotzi.ci.<name>:<player>` | Welcome back check-in: when the player was last active and last shown it |
| `smr.sb.*` | sportsbook: betslip, odds format, Bet Stacks state (done, shown, opened) |
| `sm.sound`, `sm.music`, `sm.adm` | sound settings; back office preferences |
| `chatRoom`, `chatViewer` | chat room and viewer id |
| `slotzi.news.seen`, `slotzi.survey`, `slotzi.tourNext`, `slotzi.toured.*` | What's New seen, survey and tour state |
| `slotzi.aff`, `slotzi.landed` | affiliate code and first landing (attribution) |

The back office keeps its staff key in the browser the same way. Nothing secret other than the session keys is kept,
and the server never trusts a stored value for money or identity (see [API](04-api-and-request-flow.md)).

## Polling

| What | Every |
|---|---|
| Chat | 3 s open, 20 s otherwise, paused in a hidden tab |
| The bell (inbox) | 12 s |
| Heartbeat (Live now, time on site) | 15 s |
| Crash live table | while betting is open and in flight |
| Cash request count (back office) | often, with a sound when it rises |

## Shared pieces

- `packages/shell`: the in-game bar (stake, balance, auto play, free spins and free bets with a toggle, sound,
  history, fairness) used by every game, and browser error reporting.
- `apps/web/src/ui.ts`, `icons.gen.ts`, `charts.ts`, `i18n.ts` (English and Spanish strings), `branding.ts`.

## Design rules and reference designs

The design guide, [`docs/design/README.md`](../design/README.md), holds the rules and the reference designs every new
piece of UI must copy: the Log out pop-up for every pop-up, the My Bets ticket for tickets and receipts, the lobby
banners and their hover foil, the holo price sticker, the silver foil plate, the booster packs' reveals, the odds
button and the back office pill group, each with its file and class. It also lists the live colour tokens and a
checklist.

UI changes are checked against it by the `design-reviewer` agent (`.claude/agents/design-reviewer.md`) before they're
shown for review. Design feedback is added to the guide so it's applied every time after.

In short: purple only for real calls to action; grey surfaces, never navy; no gold; foil on stickers, accents and as a
hover sheen, never a strong shimmer; no heavy glows or shadows; Title Case headings; mobile first, and phone fixes never
change desktop; performance first.
