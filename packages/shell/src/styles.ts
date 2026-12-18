/**
 * Shell styles. Every game shares this exact GUI; games and operators only
 * override the tokens in :root (accent colours, fonts, radius).
 * Orientation follows the engine: landscape when width/height > 1.1.
 */
export const css = /* css */ `
:root {
  --sm-accent: #ff6a1a; --sm-accent-2: #ff9248; --sm-accent-ink: #fff;
  --sm-glass: rgba(15, 9, 28, .62); --sm-surface-solid: #110a1f; --sm-surface-2: #1a1230; --sm-raise: rgba(255,255,255,.055);
  --sm-stroke: rgba(255,255,255,.1); --sm-stroke-2: rgba(255,255,255,.18); --sm-text: #fff; --sm-muted: rgba(235,228,255,.58);
  --sm-good: #4ade80; --sm-bad: #ff5a5a; --sm-h: 54px;
  --sm-font: 'Outfit Variable', Outfit, Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
  --sm-top: env(safe-area-inset-top, 0px); --sm-bottom: env(safe-area-inset-bottom, 0px);
  --sm-tint: color-mix(in srgb, var(--sm-accent) 16%, transparent);
  --sm-grad: var(--sm-accent);
  --sm-buy: #e5243b;
}
.sm, .sm * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.sm-chrome.noaudio [data-c=sound], .sm-chrome.noaudio [data-c=sound] + .sep, .sm-chrome.noaudio .sep:has(+ [data-c=sound]) { display: none; }
.sm { font-family: var(--sm-font); color: var(--sm-text); -webkit-font-smoothing: antialiased; }
:where(.sm) button { font: inherit; color: inherit; cursor: pointer; border: 0; background: none; padding: 0; }
.sm button:focus-visible, .sm input:focus-visible { outline: 2px solid var(--sm-accent-2); outline-offset: 2px; }
.sm svg { display: block; }
.sm-num { font-variant-numeric: tabular-nums; white-space: nowrap; }
.sm-num.bump { animation: sm-bump .32s ease-out; }
@keyframes sm-bump { 40% { transform: scale(1.08); } }
.sm-num small { font-size: .62em; font-weight: 600; color: var(--sm-muted); margin-left: .3em; letter-spacing: .02em; }
.sm-label { display: block; font-size: 10px; line-height: 1; letter-spacing: .14em; text-transform: uppercase; color: var(--sm-muted); font-weight: 600; }
.sm-glass { background: var(--sm-glass); border: 1px solid var(--sm-stroke); backdrop-filter: blur(18px) saturate(140%); -webkit-backdrop-filter: blur(18px) saturate(140%);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.06), 0 6px 20px rgba(0,0,0,.25); }

/* ---------- top bar */
.sm-top { position: fixed; left: 0; right: 0; top: 0; z-index: 5; display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: calc(12px + var(--sm-top)) 14px 8px; pointer-events: none; }
.sm-top > * { pointer-events: auto; }
/* the top bar inside a game's own frame (originals) */
.sm-top.sm-inline { position: relative; inset: auto; z-index: auto; width: 100%; padding: 0 !important; background: none; }
.sm-group { display: flex; align-items: center; height: var(--sm-h); padding: 0 5px; border-radius: 18px; }
.sm-top .sm-glass { background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.12); box-shadow: none; }
.sm-group .sep { width: 1px; height: 20px; background: var(--sm-stroke); }
.sm-ib { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 13px; color: rgba(255,255,255,.88); transition: background .15s, transform .1s, color .15s; }
.sm-ib svg { width: 21px; height: 21px; }
.sm-ib:hover { background: rgba(255,255,255,.08); color: #fff; }
.sm-ib:active { transform: scale(.9); }
.sm-right { display: flex; align-items: center; gap: 12px; }
.sm-clock { font-size: 14px; font-weight: 600; letter-spacing: .02em; color: rgba(255,255,255,.72); text-shadow: 0 1px 3px rgba(0,0,0,.5); }
.sm-balance { height: var(--sm-h); display: flex; align-items: center; gap: 10px; padding: 0 20px; border-radius: 18px; transition: border-color .3s, box-shadow .3s; }
.sm-balance .coin { width: 28px; height: 28px; flex: none; filter: drop-shadow(0 2px 4px rgba(0,0,0,.35)); }
.sm-balance .coin svg { width: 28px; height: 28px; }
.sm-balance.fun::after { content: 'Fun'; padding: 3px 7px; border-radius: 6px; background: var(--sm-accent, #7c3aed); color: #fff; font-size: 10px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; line-height: 1; }
.sm-balance b { font-size: 18px; font-weight: 600; line-height: 1; letter-spacing: -.01em; transition: color .3s; }
.sm-balance.up { animation: sm-up 1.1s ease-out; }
.sm-balance.up b { animation: sm-up-t 1.1s ease-out; }
@keyframes sm-up { 0%, 40% { border-color: rgba(74,222,128,.7); box-shadow: inset 0 1px 0 rgba(255,255,255,.06), 0 0 18px rgba(74,222,128,.35); } }
@keyframes sm-up-t { 0%, 40% { color: #7dffae; } }

/* ---------- bottom bar: flat frosted glass, one bright spin button */
.sm-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 5; padding: 26px 14px calc(14px + var(--sm-bottom));
  background: none; }
.sm-bar-in { max-width: 1120px; margin: 0 auto; display: grid; gap: 12px 10px; align-items: center;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: "buy bet" "ctrl ctrl"; }
.sm-bar-in > .buy { grid-area: buy; } .sm-bar-in > .bet { grid-area: bet; } .sm-ctrls { grid-area: ctrl; }
.sm-bar-in.nobuy { grid-template-areas: "bet bet" "ctrl ctrl"; }
.sm-bar .sm-glass { background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.12); box-shadow: none;
  backdrop-filter: blur(22px) saturate(160%); -webkit-backdrop-filter: blur(22px) saturate(160%); }
.sm-pill { display: flex; align-items: center; gap: 12px; height: var(--sm-h); border-radius: 18px; min-width: 0; text-align: left; transition: transform .1s, background .2s, border-color .2s; }
.sm-pill:active { transform: scale(.98); }
.sm-pill .t { display: flex; flex-direction: column; gap: 6px; min-width: 0; flex: 1; }
.sm-pill b { display: inline-block; font-size: 17px; font-weight: 600; line-height: 1; letter-spacing: -.01em; overflow: hidden; text-overflow: ellipsis; }
.sm-bar .sm-label { font-size: 10px; letter-spacing: .16em; font-weight: 500; color: rgba(240,234,255,.55); }
.sm-bar .sm-buy { height: 44px; padding: 0 16px 0 12px; gap: 8px; border-radius: 12px; background: var(--sm-buy); border: 0; backdrop-filter: none; -webkit-backdrop-filter: none; color: #fff; }
.sm-buy .ic { width: auto; height: auto; flex: none; display: grid; place-items: center; color: #fff; background: none; }
.sm-buy .ic svg { width: 18px; height: 18px; }
.sm-buy .t { flex-direction: row; align-items: center; gap: 10px; }
.sm-bar .sm-buy .sm-label { color: #fff; font-size: 13px; font-weight: 700; letter-spacing: .06em; }
.sm-buy b { font-size: 15px; font-weight: 600; padding-left: 10px; border-left: 1px solid rgba(255,255,255,.35); }
.sm-buy b small { color: rgba(255,255,255,.75); }
.sm-bar .sm-buy:hover { background: color-mix(in srgb, var(--sm-buy) 88%, #fff); }
.sm-bet { padding: 0 6px; justify-content: space-between; }
.sm-bet .t { align-items: center; text-align: center; cursor: pointer; }
.sm-step { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: 12px; color: rgba(255,255,255,.85); background: rgba(255,255,255,.06); transition: background .15s, transform .1s; }
.sm-step svg { width: 18px; height: 18px; }
.sm-step:hover { background: rgba(255,255,255,.12); color: #fff; }
.sm-step:active { transform: scale(.9); }
.sm-ctrls { display: flex; align-items: center; justify-content: center; gap: 22px; min-width: 0; }
.sm-round { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; color: rgba(255,255,255,.82); position: relative; transition: transform .1s, color .2s, background .2s, border-color .2s; }
.sm-round svg { width: 21px; height: 21px; }
.sm-round:hover { color: #fff; background: rgba(255,255,255,.11); }
.sm-round:active { transform: scale(.9); }
.sm-round.on { color: var(--sm-accent); }
.sm-round .badge { position: absolute; top: -3px; right: -3px; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 10px; background: var(--sm-grad); color: #fff;
  font-size: 11px; font-weight: 700; display: grid; place-items: center; }
.sm-round .lvl { position: absolute; bottom: 6px; display: flex; gap: 3px; }
.sm-round .lvl i { width: 4px; height: 4px; border-radius: 50%; background: rgba(255,255,255,.22); }
.sm-round .lvl i.f { background: var(--sm-accent); box-shadow: 0 0 6px var(--sm-accent), 0 0 2px var(--sm-accent); }
/* the dock: one glass panel; controls inside it are flat */
.sm-bar-in { background: rgba(14,10,28,.62); border: 1px solid rgba(255,255,255,.12); border-radius: 22px; padding: 10px;
  backdrop-filter: blur(22px) saturate(160%); -webkit-backdrop-filter: blur(22px) saturate(160%); }
.sm-bar .sm-bar-in .sm-glass:not(.sm-buy) { background: transparent; border-color: transparent; backdrop-filter: none; -webkit-backdrop-filter: none; }
.sm-bar .sm-bar-in .sm-round.sm-glass:hover { background: rgba(255,255,255,.08); }
.sm-bar .sm-bar-in .sm-round.on { background: transparent; }
.sm-bar-in .sm-bet { height: 48px; }
/* the bet gets its own surface inside the dock so it reads as a control */
.sm-bar .sm-bar-in .sm-glass.sm-bet { background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.1); border-radius: 14px; }
.sm-bar-in .sm-bet .sm-step { background: rgba(255,255,255,.08); }
.sm-bar-in .sm-bet b { font-size: 18px; }
.sm-spin { position: relative; width: 80px; height: 80px; border-radius: 50%; display: grid; place-items: center; isolation: isolate; color: #1d0b33;
  background: #fff; box-shadow: 0 6px 18px rgba(0,0,0,.35); transition: transform .12s; }
/* two flat arcs, purple and pink, chasing round the button */
.sm-spin::before { content: ''; position: absolute; inset: -7px; border-radius: 50%; z-index: -1; padding: 3px;
  background: conic-gradient(var(--sm-spin-a, var(--sm-accent)) 0 30%, transparent 30% 50%, var(--sm-spin-b, var(--sm-accent-2)) 50% 80%, transparent 80% 100%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
  animation: sm-rot 2.6s linear infinite; }
.sm-spin svg { width: 34px; height: 34px; position: relative; z-index: 2; transition: transform .5s cubic-bezier(.2,.9,.3,1); }
.sm-spin:hover svg { transform: rotate(180deg); }
.sm-spin:active { transform: scale(.94); }
.sm-spin.busy::before { animation-duration: .8s; }
.sm-spin.busy svg { animation: sm-rot .7s linear infinite; }
.sm-spin.auto { color: #be123c; }
.sm-spin .count { position: absolute; bottom: 14px; z-index: 2; font-size: 12px; font-weight: 700; color: #2a0f4a; }
.sm-spin.auto svg { width: 26px; height: 26px; margin-top: -8px; }
.sm button:disabled { opacity: .4; pointer-events: none; }
@keyframes sm-rot { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .sm-spin::before { animation: none; } }

@media (min-aspect-ratio: 11/10) {
  .sm-bar { padding: 16px 24px calc(14px + var(--sm-bottom)); background: none; }
  /* one dock: buy | turbo · spin · auto | bet, the spin standing proud of the bar */
  .sm-bar-in { display: flex; align-items: center; gap: 0; width: max-content; max-width: 100%; height: 64px; padding: 0 8px; }
  .sm-bar-in > .buy { order: 0; width: auto; }
  .sm-bar-in > .sm-ctrls { order: 1; gap: 14px; padding: 0 14px; margin: 0 10px; border-left: 1px solid rgba(255,255,255,.1); border-right: 1px solid rgba(255,255,255,.1); height: 40px; }
  .sm-bar-in > .bet { order: 2; width: auto; gap: 4px; }
  .sm-bar-in .sm-bet .t { min-width: 76px; }
  .sm-bar-in .sm-bet .sm-step { width: 34px; height: 34px; border-radius: 10px; }
  .sm-bar-in.nobuy > .sm-ctrls { border-left: 0; margin-left: 0; }
  .sm-top { padding: calc(14px + var(--sm-top)) 24px 10px; }
}
@media (max-width: 380px) {
  :root { --sm-h: 50px; }
  .sm-pill b { font-size: 15.5px; } .sm-buy .ic, .sm-step { width: 38px; height: 38px; }
  .sm-spin { width: 72px; height: 72px; } .sm-ctrls { gap: 18px; }
}
@media (min-aspect-ratio: 11/10) and (max-height: 520px) {
  :root { --sm-h: 46px; }
  .sm-bar { padding: 8px 16px calc(8px + var(--sm-bottom)); }
  .sm-top { padding: calc(8px + var(--sm-top)) 16px 6px; }
  .sm-spin { width: 66px; height: 66px; } .sm-spin svg { width: 30px; height: 30px; }
  .sm-round { width: 44px; height: 44px; } .sm-buy .ic, .sm-step { width: 34px; height: 34px; border-radius: 11px; }
  .sm-ib { width: 40px; height: 40px; } .sm-pill b { font-size: 15.5px; }
  .sm-balance .coin, .sm-balance .coin svg { width: 24px; height: 24px; } .sm-balance b { font-size: 17px; }
}
.sm.left .sm-ctrls { flex-direction: row-reverse; }

/* ---------- sheets */
.sm-scrim { position: fixed; inset: 0; z-index: 20; background: rgba(3,1,10,.5); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); opacity: 0; pointer-events: none; transition: opacity .25s; }
.sm-scrim.open { opacity: 1; pointer-events: auto; }
.sm-sheet { position: fixed; z-index: 21; left: 0; right: 0; bottom: 0; max-height: 86vh; display: flex; flex-direction: column;
  background: var(--sm-surface-solid); border: 1px solid var(--sm-stroke); border-bottom: 0; border-radius: 22px 22px 0 0;
  transform: translateY(105%); transition: transform .36s cubic-bezier(.2,.9,.25,1); box-shadow: 0 -20px 50px rgba(0,0,0,.45); padding-bottom: var(--sm-bottom); }
.sm-sheet.open { transform: none; }
.sm-sheet .grab { width: 40px; height: 4px; border-radius: 2px; background: rgba(255,255,255,.2); margin: 10px auto 0; flex: none; }
.sm-sheet header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 18px 16px 14px 22px; flex: none; }
.sm-sheet h2 { margin: 0; font-size: 18px; font-weight: 600; letter-spacing: -.01em; }
.sm-sheet header .sub { margin-top: 4px; font-size: 13px; color: var(--sm-muted); }
.sm-sheet header .sm-ib { background: rgba(255,255,255,.06); border: 0; width: 36px; height: 36px; border-radius: 10px; flex: none; }
.sm-sheet header .sm-ib svg { width: 16px; height: 16px; }
.sm-body { overflow-y: auto; padding: 4px 22px 26px; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
@media (min-aspect-ratio: 11/10) {
  .sm-sheet { left: auto; top: 12px; right: 12px; bottom: 12px; width: min(420px, 92vw); max-height: none; border-radius: 20px; border: 1px solid rgba(255,255,255,.09);
    transform: translateX(calc(100% + 24px)); padding-top: var(--sm-top); }
  .sm-sheet .grab { display: none; }
  .sm-sheet header { padding-top: 20px; }
  .sm-sheet.small { top: auto; bottom: 12px; border-radius: 20px; }
}

/* segmented tabs */
.sm-seg { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 2px; margin: 0 16px 14px; padding: 3px; border-radius: 12px; background: rgba(255,255,255,.04); flex: none; }
.sm-tab { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; height: 52px; border-radius: 10px; color: var(--sm-muted); font-size: 11.5px; font-weight: 600; transition: background .2s, color .2s; min-width: 0; }
.sm-tab svg { width: 18px; height: 18px; }
.sm-tab span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.sm-tab:hover { color: #fff; }
.sm-tab.on { background: rgba(255,255,255,.08); color: #fff; }
.sm-tab.on svg { color: var(--sm-accent-2); }
.sm h3 { font-size: 12.5px; letter-spacing: 0; text-transform: none; color: var(--sm-muted); margin: 20px 0 8px; font-weight: 500; }
.sm-body > h3:first-child { margin-top: 6px; }
.sm p { margin: 0 0 10px; line-height: 1.55; color: rgba(255,255,255,.82); font-size: 14.5px; }
.sm p b { color: #fff; font-weight: 600; }
.sm .lead { color: var(--sm-muted); font-size: 13.5px; }

/* paytable */
.sm-pay { display: grid; grid-template-columns: repeat(auto-fill, minmax(155px, 1fr)); gap: 10px; }
.sm-sym { display: grid; grid-template-columns: 48px 1fr; gap: 10px; align-items: center; padding: 12px 14px 12px 10px; border-radius: 14px; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.06); }
.sm-sym img { width: 48px; height: 48px; object-fit: contain; }
.sm-sym ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 5px; }
.sm-sym li { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
.sm-sym li span { white-space: nowrap; font-size: 11px; font-weight: 600; color: var(--sm-muted); }
.sm-feature { display: grid; grid-template-columns: 60px 1fr; gap: 14px; align-items: center; padding: 14px; border-radius: 14px; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.06); margin-bottom: 8px; }
.sm-feature img { width: 60px; height: 60px; }
.sm-feature p { margin: 0; font-size: 13.5px; }
.sm-feature b { display: block; font-size: 15px; margin-bottom: 3px; }
.sm-facts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.sm-fact { padding: 14px; border-radius: 16px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); }
.sm-fact b { display: block; font-size: 20px; font-weight: 700; margin-top: 8px; }

/* settings */
.sm-list { border-radius: 14px; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.06); overflow: hidden; }
.sm-row { display: flex; align-items: center; gap: 14px; padding: 13px 14px; }
.sm-row + .sm-row { border-top: 1px solid var(--sm-stroke); }
.sm-row .ico { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; background: rgba(255,255,255,.06); flex: none; color: rgba(255,255,255,.85); }
.sm-row .ico svg { width: 18px; height: 18px; }
.sm-row .txt { flex: 1; min-width: 0; font-size: 14px; font-weight: 500; }
.sm-row .txt small { display: block; color: var(--sm-muted); font-size: 12.5px; font-weight: 400; margin-top: 2px; }
.sm-sw { width: 48px; height: 28px; border-radius: 14px; background: rgba(255,255,255,.14); position: relative; flex: none; transition: background .2s; }
.sm-sw::after { content: ''; position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; transition: transform .22s cubic-bezier(.3,1.4,.5,1); box-shadow: 0 2px 6px rgba(0,0,0,.3); }
.sm-sw[aria-checked=true] { background: var(--sm-accent); }
.sm-sw[aria-checked=true]::after { transform: translateX(20px); }

/* chips (bet, autoplay) */
.sm-chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: 6px; }
/* single-row segmented picker */
.sm-chips.seg { display: flex; gap: 2px; padding: 3px; border-radius: 12px; background: rgba(255,255,255,.05); }
.sm-chips.seg .sm-chip { flex: 1; min-width: 0; height: 36px; background: transparent; border-radius: 9px; }
.sm-chip { height: 40px; border-radius: 10px; background: rgba(255,255,255,.05); border: 0; color: rgba(255,255,255,.78); font-weight: 500; font-size: 14px; font-variant-numeric: tabular-nums; transition: background .15s, color .15s; }
.sm-chip:hover { color: #fff; background: rgba(255,255,255,.08); }
.sm-chip.on, .sm-chips.seg .sm-chip.on { background: #fff; color: #111; font-weight: 600; }
.sm-betnow { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px; border-radius: 20px; background: rgba(0,0,0,.28); border: 1px solid var(--sm-stroke); margin-bottom: 16px; }
.sm-betnow .v { text-align: center; }
.sm-betnow .v b { display: block; font-size: 30px; font-weight: 700; margin-top: 6px; }
.sm-betnow .sm-step { width: 52px; height: 52px; }
.sm-cta { width: 100%; height: 46px; border-radius: 12px; background: var(--sm-accent); color: var(--sm-accent-ink); font-weight: 600; font-size: 15px; margin-top: 22px; transition: transform .1s, filter .15s; }
.sm-cta:hover { filter: brightness(1.08); }
.sm-cta:active { transform: scale(.98); }
.sm-ghost { width: 100%; height: 44px; border-radius: 12px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); font-weight: 600; margin-top: 10px; }
.sm-buys { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
@media (min-width: 900px) { .sm-sheet[data-sheet=buy] { width: min(880px, 96vw); } .sm-buys { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
/* buy cards: one quiet surface each; art, name, a line of copy, then price and action on one row */
.sm-buyopt { position: relative; display: flex; flex-direction: column; align-items: flex-start; text-align: left; padding: 16px; border-radius: 16px;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08); transition: background .15s, border-color .15s; }
.sm-buyopt:hover { background: rgba(255,255,255,.06); border-color: rgba(255,255,255,.14); }
.sm-buyopt.pending { border-color: var(--sm-buy); background: color-mix(in srgb, var(--sm-buy) 8%, transparent); }
.sm-buyopt .art { position: relative; width: 56px; height: 56px; display: grid; place-items: center; margin-bottom: 14px; }
.sm-buyopt .art img { width: 56px; height: 56px; object-fit: contain; }
.sm-buyopt .plus { position: absolute; right: -8px; top: -6px; min-width: 22px; height: 20px; padding: 0 6px; border-radius: 10px; background: rgba(255,255,255,.12); color: #fff; font-weight: 700; display: grid; place-items: center; font-size: 11px; }
.sm-buyart { width: 52px; height: 52px; border-radius: 14px; display: grid; place-items: center; background: rgba(255,255,255,.06); color: var(--sm-accent); }
.sm-buyart svg { width: 26px; height: 26px; }
.sm-buyopt .name { font-size: 15px; font-weight: 600; color: #fff; letter-spacing: -.01em; }
.sm-buyopt p { margin: 4px 0 16px; font-size: 12.5px; line-height: 1.45; color: var(--sm-muted); flex: 1; }
.sm-buyopt .foot { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.sm-buyopt .price { font-size: 17px; font-weight: 600; }
.sm-buybtn { height: 34px; padding: 0 16px; border-radius: 10px; background: var(--sm-buy); color: #fff; font-weight: 600; font-size: 13px; transition: filter .15s; }
.sm-buybtn:hover { filter: brightness(1.1); }
.sm-buyopt.pending .sm-buybtn { background: #fff; color: #111; }
small.from { font-size: .7em; opacity: .7; margin-right: 4px; }
.sm-buycard { display: flex; align-items: center; gap: 14px; padding: 16px; border-radius: 20px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); }
.sm-buycard img { width: 64px; height: 64px; flex: none; }
.sm-buycard b { display: block; font-size: 26px; font-weight: 700; margin-top: 6px; }

/* history */
.sm-hist { display: grid; gap: 8px; }
.sm-h { display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; padding: 12px 14px; border-radius: 16px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); font-size: 14px; font-weight: 600; }
.sm-h .w { font-weight: 700; text-align: right; }
.sm-h .w.pos { color: var(--sm-good); }
.sm-h .meta { color: var(--sm-muted); font-size: 12.5px; font-weight: 400; }
.sm-tag { display: inline-block; padding: 2px 7px; border-radius: 6px; font-size: 10px; font-weight: 700; letter-spacing: .08em; margin-left: 8px; background: rgba(255,255,255,.08); vertical-align: 1px; }
.sm-tag.buy { background: var(--sm-tint); color: var(--sm-accent-2); }
.sm-empty { color: var(--sm-muted); text-align: center; padding: 36px 0; }

/* fairness */
.sm code { display: block; word-break: break-all; font: 500 12px ui-monospace, SFMono-Regular, Menlo, monospace; padding: 11px 12px; border-radius: 12px; background: rgba(0,0,0,.32); border: 1px solid var(--sm-stroke); margin: 8px 0 14px; user-select: text; color: rgba(255,255,255,.85); }
.sm input[type=text] { width: 100%; height: 46px; border-radius: 12px; border: 1px solid var(--sm-stroke); background: rgba(0,0,0,.32); color: #fff; padding: 0 12px; font: inherit; font-size: 16px; margin: 8px 0 14px; }
.sm .ok { color: var(--sm-good); } .sm .bad { color: var(--sm-bad); }

/* intro splash */
.sm-intro { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; padding: calc(20px + var(--sm-top)) 18px calc(20px + var(--sm-bottom));
  background: rgba(6,4,16,.82); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(10px);
  opacity: 0; transition: opacity .4s; overflow-y: auto; }
.sm-intro.show { opacity: 1; }
.sm-intro .in { width: min(980px, 100%); display: flex; flex-direction: column; align-items: center; text-align: center; transform: translateY(14px); transition: transform .5s cubic-bezier(.2,.9,.25,1); }
.sm-intro.show .in { transform: none; }
.sm-intro .brand { font-size: clamp(38px, 9vw, 76px); font-weight: 800; letter-spacing: .02em; line-height: 1; text-transform: uppercase;
  color: #fff; }
.sm-intro .logo { width: min(560px, 86vw); max-height: 30vh; object-fit: contain; filter: drop-shadow(0 10px 30px rgba(0,0,0,.5)); }
.sm-intro .tag { margin-top: 12px; font-size: 13px; letter-spacing: .18em; text-transform: uppercase; color: var(--sm-muted); font-weight: 600; }
.sm-intro .cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin: 30px 0 26px; width: 100%; }
.sm-intro .card { padding: 22px 18px 20px; border-radius: 20px; background: rgba(255,255,255,.05); border: 1px solid var(--sm-stroke); display: flex; flex-direction: column; align-items: center; gap: 14px; }
.sm-intro .card .art { display: flex; justify-content: center; height: 96px; align-items: center; }
.sm-intro .card .art img:not([src]) { visibility: hidden; }
.sm-intro .card .art img { width: 92px; height: 92px; margin: 0 -14px; filter: drop-shadow(0 8px 16px rgba(0,0,0,.45)); }
.sm-intro .card .art img:nth-child(2) { transform: translateY(-8px) scale(1.08); z-index: 1; }
.sm-intro .card b { display: block; font-size: 19px; font-weight: 700; }
.sm-intro .card p { margin: 6px 0 0; font-size: 14px; color: rgba(255,255,255,.75); line-height: 1.45; }
.sm-intro .play { width: min(320px, 100%); height: 60px; font-size: 18px; letter-spacing: .06em; text-transform: uppercase; margin: 0; }
.sm-intro .skip { margin-top: 16px; font-size: 13px; color: var(--sm-muted); display: flex; gap: 8px; align-items: center; cursor: pointer; }
.sm-intro .skip input { accent-color: var(--sm-accent); width: 16px; height: 16px; }
/* short screens (a game in a frame on a laptop): the intro shrinks to fit instead of scrolling */
@media (min-width: 641px) and (max-height: 760px) {
  .sm-intro .logo { max-height: 24vh; width: min(460px, 70vw); }
  .sm-intro .tag { margin-top: 8px; font-size: 12px; }
  .sm-intro .cards { margin: 18px 0 16px; gap: 12px; }
  .sm-intro .card { padding: 14px 14px 14px; gap: 8px; border-radius: 16px; }
  .sm-intro .card .art { height: 64px; }
  .sm-intro .card .art img { width: 62px; height: 62px; margin: 0 -10px; }
  .sm-intro .card b { font-size: 16px; }
  .sm-intro .card p { font-size: 13px; }
  .sm-intro .play { height: 48px; font-size: 16px; }
  .sm-intro .skip { margin-top: 10px; }
}
@media (min-width: 641px) and (max-height: 560px) {
  .sm-intro .logo { max-height: 20vh; }
  .sm-intro .card p { display: none; }
  .sm-intro .card .art { height: 48px; }
  .sm-intro .card .art img { width: 46px; height: 46px; }
  .sm-intro .cards { margin: 12px 0 12px; }
}
@media (max-width: 640px) {
  .sm-intro .cards { grid-template-columns: 1fr; gap: 10px; margin: 22px 0 20px; }
  .sm-intro .card { flex-direction: row; text-align: left; padding: 14px 16px; gap: 14px; }
  .sm-intro .card .art { height: 64px; width: 104px; flex: none; }
  .sm-intro .card .art img { width: 62px; height: 62px; margin: 0 -12px; }
  .sm-intro .card b { font-size: 17px; } .sm-intro .card p { font-size: 13.5px; margin-top: 3px; }
}
/* short phones (Safari with its bars showing): everything tightens so Play is always on screen; it scrolls if it must */
.sm-intro { overflow-y: auto; }
@media (max-width: 640px) and (max-height: 760px) {
  .sm-intro { place-items: start center; }
  .sm-intro .in { margin: auto 0; }
  .sm-intro .logo { max-height: 19vh; }
  .sm-intro .tag { margin-top: 6px; font-size: 11.5px; }
  .sm-intro .cards { gap: 8px; margin: 14px 0 14px; }
  .sm-intro .card { padding: 10px 14px; border-radius: 16px; }
  .sm-intro .card .art { height: 52px; width: 92px; }
  .sm-intro .card .art img { width: 52px; height: 52px; }
  .sm-intro .card b { font-size: 15.5px; } .sm-intro .card p { font-size: 12.5px; line-height: 1.38; }
  .sm-intro .play { height: 52px; font-size: 16px; }
  .sm-intro .skip { margin-top: 10px; }
}
@media (min-aspect-ratio: 11/10) and (max-height: 520px) {
  .sm-intro .cards { margin: 16px 0 14px; } .sm-intro .card { padding: 12px; gap: 8px; } .sm-intro .card .art { height: 60px; } .sm-intro .card .art img { width: 58px; height: 58px; }
  .sm-intro .card p { font-size: 12.5px; } .sm-intro .brand { font-size: 40px; } .sm-intro .play { height: 50px; }
}

/* toast + review pill */
.sm-toast { position: fixed; left: 50%; top: calc(80px + var(--sm-top)); transform: translate(-50%, -16px); opacity: 0; z-index: 30; padding: 11px 18px; border-radius: 999px;
  font-weight: 600; font-size: 14px; transition: all .25s; pointer-events: none; white-space: nowrap; }
.sm-toast.show { opacity: 1; transform: translate(-50%, 0); }
.sm-review { position: fixed; top: calc(74px + var(--sm-top)); left: 50%; transform: translateX(-50%); z-index: 6; height: 32px; padding: 0 10px; border-radius: 999px;
  background: rgba(255,80,80,.18); border: 1px dashed rgba(255,120,120,.6); color: #ffd0d0; font: 600 12px var(--sm-font); }
@media (prefers-reduced-motion: reduce) { .sm *, .sm *::before, .sm *::after { transition: none !important; animation: none !important; } }
  .sm-tiers { list-style: none; padding: 0; margin: 4px 0 14px; display: grid; gap: 6px; }
  .sm-tiers li { display: flex; justify-content: space-between; gap: 12px; padding: 10px 12px; border-radius: 12px; background: rgba(255,255,255,.05); font-weight: 600; }
  .sm-tiers small { display: block; opacity: .6; font-weight: 500; }

@media (min-aspect-ratio: 11/10) {
  .sm-sheet[data-sheet=buy] { left: 50%; right: auto; top: 50%; bottom: auto; width: min(880px, 94vw); border-radius: 20px; border: 1px solid rgba(255,255,255,.1);
    transform: translate(-50%, -48%) scale(.98); opacity: 0; pointer-events: none; transition: transform .25s cubic-bezier(.2,.9,.25,1), opacity .2s; padding-top: 0; }
  .sm-sheet[data-sheet=buy].open { transform: translate(-50%, -50%); opacity: 1; pointer-events: auto; }
}

/* inside the casino on a phone the casino's own bar already has the balance and the way out: the game's top controls
   are compact and the balance isn't repeated */
@media (max-width: 767px) {
  html.sm-emb { --sm-h: 40px; }
  html.sm-emb .sm-top { padding: calc(8px + var(--sm-top)) 10px 4px; }
  html.sm-emb .sm-top .sm-balance { display: none; }
  html.sm-emb .sm-group { padding: 0 2px; border-radius: 12px; }
  html.sm-emb .sm-ib { width: 36px; height: 36px; border-radius: 10px; }
  html.sm-emb .sm-ib svg { width: 18px; height: 18px; }
  html.sm-emb .sm-group .sep { height: 16px; }
}
`;
