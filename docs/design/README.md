# Raw Casino design guide

The rules and the reference designs every new screen, card, pop-up and effect must match. **Before designing anything,
open the reference it should look like, in the code and on the running site, and build from it.** New work copies an
approved design; it never invents a new style.

This file is used by the `raw-casino-design` skill and the `design-reviewer` agent (`.claude/agents/design-reviewer.md`).
When Chris gives design feedback, add it here so it is never needed twice.

## The references (open these first)

| When you're making… | It must look like | Where it lives |
|---|---|---|
| **Any pop-up or confirm** | the **Log out pop-up**: round icon (56 px, `#2c343c`), centred title, one line of text, two equal buttons (grey "cancel" `#232a31`, light "go" `#e8ecf0`); a bottom sheet with a grip on phones | `logout()` in `apps/web/src/lobby.ts` (~line 876), `.lo`, `.lo-ic`, `.lo-btns`, `.lo-cancel`, `.lo-go` in `lobby.css` (~line 1513); open it with `modal(html, { sheet: true })` from `ui.ts` |
| **A ticket, bet card, receipt or pick** | the **My Bets ticket**: grey card, foil on hover, a real perforation with two bites | the ticket `.wp` in `sports.css` (~line 2590, `#1c2126`); `betCard()` in `apps/web/src/sports.ts` (~line 3551); the Bet Stacks card (~line 2864, `.sw-card`); the slip receipt `.tk4` (`sports.css` ~line 1850, `#20262c`). Dark grey, never white or blue |
| **A banner or promo card** | the **lobby banners**: tag at the top, name under it, action or timer at the bottom; foil only as a hover sheen | `.gbn-card` in `lobby.ts` (~line 2632), the foil `.gbn-holo` + `.gbn-glare` in `lobby.css` (~line 4949): rainbow holo lit round the pointer, `opacity .12` at rest, `.22` on hover, a slow light sweep for phones |
| **A tag, timer or sticker** | the **holo price sticker** from the rain card | `.gbn-badge` in `lobby.css` (~line 3636), rain card (~line 2250); dark ink, heavy caps, holo texture under a pale wash |
| **A premium block (VIP, race, Refer-A-Friend)** | the **silver foil plate** of Refer-A-Friend: dark panels, one silver foil element, purple only on actions | `lobby.css` ~lines 3189 (pattern), 3244 (VIP), 3265 (race), 3399 (promotions hero) |
| **A reveal or celebration** | the **booster packs**: anticipation, transitions, foil, confetti and sound | `apps/web/src/packs.ts`, `packs.css` (`--pk-holo`) |
| **A theme or category card** | the **theme cards**: grey `#181c21`, `#1e2429` on hover, holo only on hover, no sweep | `.lp-th` in `lobby.css` (~lines 2671, 7003) |
| **An odds or price button** | the **sportsbook odds button**: grey, price visible, purple only when picked | `.sb-o` in `sports.css` (~line 211) |
| **A tab bar or toggle in the back office** | the **compact pill group** (the campaign type picker) | `.seg` in `admin.css` (~lines 101, 1801) |
| **A toast** | the site's toast | `.tst` in `lobby.css` (~line 1460), `toast()` in `ui.ts` |
| **A back button** | the round (circle) back button | used on game pages and sheets; never square |

Look at each reference **on the running site** too (the local preview, desktop and phone width) and keep a screenshot of
it next to your new work to compare.

## Colours and tokens

The live lobby tokens (`body.lobby` in `lobby.css`):

| Token | Value | Use |
|---|---|---|
| `--bg` | `#0e1318` | page |
| `--s1`, `--s2`, `--s3` | `#191f24`, `#222a31`, `#344048` | cards, controls, raised |
| `--line`, `--line-2` | `rgba(240,242,244,.06)`, `.1` | dividers: faint and blended |
| `--text`, `--text-2`, `--muted` | `#f0f2f4`, `#abbdcb`, `#7a8f9e` | text, secondary, labels |
| `--acc` | `#7b5cff` (brand purple) | **real calls to action only** |
| `--win` | `#43e07f` | wins, success |

`base.css` still holds an old navy-and-gold palette: never copy from it. The token clean-up plan is in
[`docs/architecture/20-front-end-codebase-review.md`](../architecture/20-front-end-codebase-review.md).

## The rules

**Colour and surfaces**
- Purple only for real calls to action. Picked states may use it (a picked odds button); decoration never does.
- Grey, never navy or blue-tinted: cards, tickets, pop-ups, receipts, in-game cards.
- No yellow or gold in the UI. Top-three metals are silver-white, steel and soft bronze-grey.
- Dividers and seams faint and blended into the card; never a hard line across a card.

**Foil and effects**
- Foil is the brand's premium finish: the banner hover holo, the holo price sticker, the silver foil plate, the booster
  pack foil. Use it on stickers, tags and small accents, or as a hover sheen. **Never as a strong always-on shimmer
  or over a whole card** ("super overkill").
- Sports boosts and tags are **holographic foil**, never the orange rakeback fire look.
- Effects feel premium: vibrant colour, foil, real-looking lightning (Power Monger's tapering forked bolts), confetti and
  sound on claims. Dull or flat reads as bad; so does cheap code-drawn scribble.
- No heavy drop shadows, no brash glows, no shaking or jolting cards.

**Components**
- Every pop-up is the Log out pop-up style. One pop-up at a time (`modal()` closes the last one).
- Tickets look like real tickets: the My Bets ticket shape, perforation and bites, foil shine; text clear of edges.
- Banners share one layout: tag top, name, action or timer bottom. Lobby text minimal: just the essentials (the X2 and
  a timer), no explanatory lines.
- Multipliers read **X2**: full-size X, same size as the number, upright.
- Badges overlap their button's edge like a small chip and never hide existing badges (such as the notification count).
- Back buttons are round. Back-office tabs and toggles are the compact pill group.
- Reveals and draws are built to the booster packs' standard from the first attempt: never a small generic modal.

**Type and copy**
- Title Case for headings. Montserrat in the lobby; Geist in the back office; numbers tabular.
- Row labels lighter than card titles.
- Dollars only: no coin or wallet names in the UI. Players by username, never account id.
- Offers must make sense for that player (no first-deposit banner after a deposit; free bets, not spins, on non-slots).

**Layout and performance**
- Mobile first: works on a phone from the first build. Mobile-only fixes never change desktop.
- Games never scroll. New pages open at the top. Scratch cards come last in every row.
- Performance first: no heavy filters or animations running when off screen; respect `prefers-reduced-motion`.
- When asked to keep an element "as the original", keep it and only add what was asked.

## The steps, every time

1. **Find the reference** in the table above for what you're making. If nothing fits, ask before inventing a style.
2. **Open it** in the code (the class and file listed) and on the running site at desktop and phone width; screenshot it.
3. **Build from it**: reuse its classes or copy its exact values (colours, radii, foil layers). No new colours,
   shadows or radii outside the tokens.
4. **Check** your screenshot side by side with the reference, desktop and phone, hover and rest states. Then run the
   checklist below, or hand it to the `design-reviewer` agent.

## Checklist before showing Chris

- [ ] Built from a named reference; side-by-side screenshots taken
- [ ] Grey surfaces, no navy or blue tint, no gold
- [ ] Purple only on the real action
- [ ] Foil only as sticker, accent or hover sheen; no strong shimmer; boosts holographic, not orange
- [ ] Pop-ups in the Log out style; tickets in the My Bets style
- [ ] Dividers faint; no heavy shadows or glows; nothing shakes
- [ ] Title Case headings; minimal copy; X2 format; usernames not ids; dollars only
- [ ] Works on a phone; desktop unchanged by phone fixes
- [ ] Smooth: no jank, nothing heavy animating off screen
