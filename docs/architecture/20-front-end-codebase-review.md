# 20. Front-end codebase: what we use, and the work it needs

[Front end](18-front-end.md) describes how the site is built and served. This page is a review of the front-end
code itself, measured on 24 December 2026, and the plan to bring it to the standard of a component library with
organised design tokens (the shadcn/ui model).

**Summary:** the site works and looks right, but the styling has grown by layering fixes on top of each other. There
is no component library and no single set of design tokens. Colours, sizes and shadows are typed by hand in thousands
of places, and many rules exist several times with later ones overriding earlier ones. That makes every change slower
and riskier than it should be, and it makes the CSS and JavaScript much bigger than they need to be.

## What we use today

| Part | What it is |
|---|---|
| Framework | **None.** Plain TypeScript and the DOM. Screens are HTML built in template strings and written with `innerHTML` (239 places), with event handlers attached by `data-` attributes |
| Component library | **None.** No shadcn/ui, Radix, Tailwind, React or similar. Each screen has its own markup and its own CSS classes |
| Shared helpers | `apps/web/src/ui.ts`: escaping, `$`/`$$` selectors, money and number formatting, toast, modal and bottom sheet (`modal`, `dragToClose`), busy states. The only shared "components" |
| Design tokens | CSS custom properties, but defined **in six places with different values** (below) |
| Styles | 9 hand-written CSS files, **14,645 lines, 1.3 MB** of source |
| Icons | Material Symbols Rounded, generated into `icons.gen.ts` by `tools/platform/icons.py`, plus our own SVGs; Phosphor is installed as a dev dependency |
| Fonts | Montserrat (lobby), Geist and Geist Mono (back office, numbers), Unbounded (display headings). `base.css` still names Outfit, which nothing uses |
| Build | Vite 8 (Rolldown) |
| Games | Separate: PixiJS 8 + GSAP for slots, canvas for the Originals, `packages/shell` for the shared in-game bar. Not part of this review |

## Measurements

### CSS

| File | Lines | Size | `!important` | `@media` blocks |
|---|---|---|---|---|
| `lobby.css` | 7,063 | 643 KB | 775 | 331 |
| `sports.css` | 3,101 | 268 KB | 180 | 59 |
| `admin.css` | 2,250 | 194 KB | 85 | 48 |
| `loyalty.css` | 1,008 | 91 KB | 71 | 29 |
| `raffle.css` | 513 | 44 KB | 59 | 22 |
| `packs.css` | 468 | 40 KB | 8 | 4 |
| `partners.css`, `replay.css`, `base.css` | 242 | 20 KB | — | — |
| **Total** | **14,645** | **1.3 MB** | **1,178** | **493** |

Across all files:

| Hand-typed value | Distinct values | A token system would have |
|---|---|---|
| Hex colours | **703** (66 shades of purple, 161 near-greys) | ~25–30 colour tokens |
| Font sizes | **54** | ~8–10 steps |
| Border radii | **25** | 4–5 |
| Box shadows | **374** | 3–4 (and the design rules say "no heavy shadows") |

- **Overrides on overrides:** in `lobby.css`, 410 selectors are defined three or more times and 106 five or more times,
  each later copy patching the one before. `@media (max-width: 767px)` appears as 121 separate blocks.
- **1,178 `!important`** declarations, mostly to win against an earlier copy of the same rule.

### Waste in the CSS (measured)

Measured with a CSS parser over all nine files. Unused classes were checked by searching the whole codebase (a sample
of the flagged ones appears nowhere at all).

| Kind | Amount | Share of 1.3 MB |
|---|---|---|
| **Rules for classes no screen uses any more** (old versions such as `lp-vip2`, removed features, renamed classes): 1,348 of 11,838 rules; 415 of 3,492 class names | 124 KB | 9.5% |
| **Declarations written again later** with the same selector, property and screen size, so the earlier one never applies | 2,629 declarations, 63 KB | 4.8% |
| Comments (removed by the build, so not shipped) | 96 KB | 7.4% |
| Images embedded as text (`data:` SVGs) | 18 KB | 1.4% |
| **Total that can simply be deleted** | **~300 KB** | **~23%** |

That is the safe, mechanical part. The larger waste can't be measured exactly: patches that override earlier rules
through a different selector (`body.lobby .x` over `.x`), the 121 separate phone blocks, the 1,178 `!important`, and
one-off values where a token would do. Rebuilt on tokens and shared components, the same screens would likely need
roughly a third of today's CSS (an estimate, not a measurement).

### Tokens defined in six places

| Where | Values |
|---|---|
| `base.css` `:root` | the original navy and gold theme (`--bg: #0a1020`, `--gold`), which the design rules have since banned ("grey, not navy", "no yellow or gold") |
| `lobby.css` `:root` (line 5) | the grey theme (`--bg: #0e1318`) |
| `lobby.css` (line 330) | the grey theme again, with different values (`--bg: #13171b`) |
| `admin.css` (lines 8 and 996) | two back office themes (`#07070b`, then `#0f1114`) |
| `partners.css` | its own palette and names (`--card`, `--field`, `--btn`, `--hi`) |
| `replay.css` | its own purple accent (`--acc: #8b6cff`) |

The names differ between files too (`--panel` / `--card` / `--s2`; `--acc` / `--purple`), so the same colour has
several names and the same name several colours.

### What a visitor downloads (the lobby, first load)

| File | Raw | Gzip |
|---|---|---|
| Lobby JavaScript | 832 KB | 271 KB |
| Shared chunk (named `montserrat-*.js` by the bundler) | 842 KB | 263 KB |
| Lobby CSS | 851 KB | 162 KB |
| **Total before images and fonts** | **2.5 MB** | **~700 KB** |

**The shared chunk is the whole server logic** (`packages/platform`: ledger, reconciliation, every back-office report),
bundled for the local in-browser demo. A deployed site never runs that demo, but every visitor's browser still
downloads it because the lobby imports it statically (`client.ts` imports `Platform`). That is about a third of the lobby's JavaScript for nothing.
It also hands anyone who opens the browser's tools a readable copy of the business rules (no secrets, but more than
they need).

All CSS for every part of the site (sports, VIP, raffle, packs) also loads on the first page, whether or not the
visitor opens those parts.

## What "organised and optimised" looks like

The shadcn/ui model, which is the target described here:

1. **One token file.** Every colour, radius, font size, spacing step and shadow is a CSS variable with a meaningful
   name, in one place. Screens use only tokens, never raw values. shadcn's naming is a good standard to adopt:
   `--background`, `--foreground`, `--card`, `--popover`, `--primary` (our purple, for real calls to action only),
   `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--radius`, plus our own
   `--success`, `--warning`, `--foil-*` (the holographic finish) and a type scale.
2. **A small set of components**, each with defined variants and states, used everywhere: Button (primary,
   secondary, ghost, destructive; sm, md, lg), Card, Input, Select, Checkbox, Switch, Tabs, Badge, Dialog, Sheet
   (the mobile bottom sheet), Toast, Tooltip, Table, Skeleton, Avatar, plus our domain pieces (game tile, odds button,
   bet slip row, reward card, VIP badge).
3. **Each screen built from those components**, with only layout CSS of its own.
4. **Code loaded per route**: sports code and CSS only when Sports opens; the back office separate (it already is).

## Two ways to get there

### Option A: move to React with shadcn/ui and Tailwind

shadcn/ui is a set of React components (built on Radix for accessibility) styled with Tailwind, copied into the repo
so we own them.

- **For:** a known standard engineers recognise; accessible components (focus, keyboard, screen readers) for free;
  easy to hire for; fits the company's other React work; the back office is tables, forms and dashboards, which is
  exactly what shadcn is best at.
- **Against:** it is a rewrite of about 30,000 lines of screen code. React adds runtime weight to the lobby, where speed
  matters most. The holographic foil, Bet Stacks deck and other hand-tuned effects need porting with care.
- **Way in:** page by page. Start with the back office (self-contained, its own page, least performance-sensitive),
  then the account and wallet screens, then the sportsbook, then the lobby. React and the existing code can live side
  by side during the move.

### Option B: keep plain TypeScript, adopt the shadcn token and component model

Same tokens, same component list and variants, written as small TypeScript functions that return markup, plus one
CSS file per component.

- **For:** no rewrite; the lobby stays as light and fast as possible; can be done in steps without a visible change;
  each step makes the CSS smaller.
- **Against:** we build and maintain our own components (accessibility included); less familiar to new engineers than
  shadcn itself.

### Recommendation

Do the token work first: it is needed for either option and pays off immediately. Then decide per area: the back office
is the strongest case for React and shadcn; the lobby and sportsbook can follow if the team prefers React, or stay on
plain TypeScript with the same tokens and component specs. If the company's own design system is the target, the
token file is where it maps in.

## The work, step by step

| # | Step | What it fixes | Size |
|---|---|---|---|
| 1 | **Stop shipping the server logic to visitors**: load the in-browser demo with a dynamic import only on localhost | ~840 KB raw / 263 KB gzip off every first load | Small |
| 2 | **One token file** (`tokens.css`) with shadcn-style names and today's real values (the grey theme, our purple, our status colours); delete the five other `:root` blocks; alias old names to new ones so nothing breaks | One source of truth | Small |
| 3 | **Replace raw values with tokens**, file by file, with a script that maps each hex colour, size, radius and shadow to its nearest token and lists the ones that need a decision | 703 colours → ~30, 374 shadows → 3–4 | Medium |
| 3b | **Delete the dead CSS** found above (unused classes, overwritten declarations), checked with the screenshot tests | ~190 KB of shipped source | Small |
| 4 | **Fold the overrides**: merge each selector's copies into one rule, merge the media blocks per component, and remove `!important` that only fought an earlier copy | Smaller, predictable CSS | Medium |
| 5 | **Build the core components** (Option A or B) and replace the 14 one-off button classes, the card variants, inputs, tabs, sheets and toasts | Consistent UI, faster changes | Medium–large |
| 6 | **Split CSS and code by route** (sports, VIP, raffle, packs load when opened) | Faster first load | Medium |
| 7 | **Lint for it**: Stylelint rules that refuse raw colours and sizes outside the token file, and a CI check on bundle size | It stays clean | Small |
| 8 | **Visual regression tests** (Playwright screenshots of the main screens on desktop and phone) before steps 3–6 | Proof nothing moved | Small, do first |

Steps 1, 2, 7 and 8 are a few days. Steps 3 and 4 are about two weeks for the lobby and sportsbook. Step 5 depends on
the option chosen. None of it changes how the site looks unless we decide to.
