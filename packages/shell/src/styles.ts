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
  --sm-grad: linear-gradient(135deg, var(--sm-accent) 0%, var(--sm-accent-2) 100%);
}
.sm, .sm * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.sm { font-family: var(--sm-font); color: var(--sm-text); -webkit-font-smoothing: antialiased; }
:where(.sm) button { font: inherit; color: inherit; cursor: pointer; border: 0; background: none; padding: 0; }
.sm button:focus-visible, .sm input:focus-visible { outline: 2px solid var(--sm-accent-2); outline-offset: 2px; }
.sm svg { display: block; }
.sm-num { font-variant-numeric: tabular-nums; white-space: nowrap; }
.sm-num small { font-size: .62em; font-weight: 600; color: var(--sm-muted); margin-left: .3em; letter-spacing: .02em; }
.sm-label { display: block; font-size: 10px; line-height: 1; letter-spacing: .14em; text-transform: uppercase; color: var(--sm-muted); font-weight: 600; }
.sm-glass { background: var(--sm-glass); border: 1px solid var(--sm-stroke); backdrop-filter: blur(18px) saturate(140%); -webkit-backdrop-filter: blur(18px) saturate(140%);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.06), 0 6px 20px rgba(0,0,0,.25); }

/* ---------- top bar */
.sm-top { position: fixed; left: 0; right: 0; top: 0; z-index: 5; display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: calc(12px + var(--sm-top)) 14px 8px; pointer-events: none; }
.sm-top > * { pointer-events: auto; }
.sm-group { display: flex; align-items: center; height: var(--sm-h); padding: 0 5px; border-radius: 18px; }
.sm-top .sm-glass { background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.12); box-shadow: inset 0 1px 0 rgba(255,255,255,.08); }
.sm-group .sep { width: 1px; height: 20px; background: var(--sm-stroke); }
.sm-ib { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 13px; color: rgba(255,255,255,.88); transition: background .15s, transform .1s, color .15s; }
.sm-ib svg { width: 21px; height: 21px; }
.sm-ib:hover { background: rgba(255,255,255,.08); color: #fff; }
.sm-ib:active { transform: scale(.9); }
.sm-balance { height: var(--sm-h); display: flex; align-items: center; gap: 10px; padding: 0 20px 0 11px; border-radius: 18px; transition: border-color .3s, box-shadow .3s; }
.sm-balance .coin { width: 28px; height: 28px; flex: none; filter: drop-shadow(0 2px 4px rgba(0,0,0,.35)); }
.sm-balance .coin svg { width: 28px; height: 28px; }
.sm-balance b { font-size: 18px; font-weight: 600; line-height: 1; letter-spacing: -.01em; transition: color .3s; }
.sm-balance.up { animation: sm-up 1.1s ease-out; }
.sm-balance.up b { animation: sm-up-t 1.1s ease-out; }
@keyframes sm-up { 0%, 40% { border-color: rgba(74,222,128,.7); box-shadow: inset 0 1px 0 rgba(255,255,255,.06), 0 0 18px rgba(74,222,128,.35); } }
@keyframes sm-up-t { 0%, 40% { color: #7dffae; } }

/* ---------- bottom bar: flat frosted glass, one bright spin button */
.sm-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 5; padding: 26px 14px calc(14px + var(--sm-bottom));
  background: linear-gradient(180deg, rgba(6,4,16,0), rgba(6,4,16,.45) 40%, rgba(6,4,16,.7)); }
.sm-bar-in { max-width: 1120px; margin: 0 auto; display: grid; gap: 12px 10px; align-items: center;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: "buy bet" "ctrl ctrl"; }
.sm-bar-in > .buy { grid-area: buy; } .sm-bar-in > .bet { grid-area: bet; } .sm-ctrls { grid-area: ctrl; }
.sm-bar-in.nobuy { grid-template-areas: "bet bet" "ctrl ctrl"; }
.sm-bar .sm-glass { background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.12); box-shadow: inset 0 1px 0 rgba(255,255,255,.08);
  backdrop-filter: blur(22px) saturate(160%); -webkit-backdrop-filter: blur(22px) saturate(160%); }
.sm-pill { display: flex; align-items: center; gap: 12px; height: var(--sm-h); border-radius: 18px; min-width: 0; text-align: left; transition: transform .1s, background .2s, border-color .2s; }
.sm-pill:active { transform: scale(.98); }
.sm-pill .t { display: flex; flex-direction: column; gap: 6px; min-width: 0; flex: 1; }
.sm-pill b { font-size: 17px; font-weight: 600; line-height: 1; letter-spacing: -.01em; overflow: hidden; text-overflow: ellipsis; }
.sm-bar .sm-label { font-size: 10px; letter-spacing: .16em; font-weight: 500; color: rgba(240,234,255,.55); }
.sm-buy { padding: 0 18px 0 6px; }
.sm-buy .ic { width: 42px; height: 42px; flex: none; display: grid; place-items: center; border-radius: 13px; color: #fff; background: var(--sm-grad); }
.sm-buy .ic svg { width: 20px; height: 20px; }
.sm-buy:hover { background: rgba(255,255,255,.1); }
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
.sm-round.on { color: #fff; border-color: transparent; background: var(--sm-grad); }
.sm-round .badge { position: absolute; top: -3px; right: -3px; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 10px; background: var(--sm-grad); color: #fff;
  font-size: 11px; font-weight: 700; display: grid; place-items: center; }
.sm-round .lvl { position: absolute; bottom: 6px; display: flex; gap: 3px; }
.sm-round .lvl i { width: 4px; height: 4px; border-radius: 50%; background: rgba(255,255,255,.22); }
.sm-round .lvl i.f { background: var(--sm-accent-2); }
.sm-spin { position: relative; width: 84px; height: 84px; border-radius: 50%; display: grid; place-items: center; isolation: isolate; color: #fff;
  background: var(--sm-grad);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.35), 0 10px 30px color-mix(in srgb, var(--sm-accent-2) 40%, transparent);
  transition: transform .12s, box-shadow .25s, filter .2s; }
/* thin glass halo around the button */
.sm-spin::before { content: ''; position: absolute; inset: -7px; border-radius: 50%; z-index: -1; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.12);
  backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
.sm-spin::after { content: ''; position: absolute; inset: 0; border-radius: 50%; z-index: 1; pointer-events: none;
  background: radial-gradient(90% 50% at 50% 0%, rgba(255,255,255,.2), rgba(255,255,255,0) 60%); }
.sm-spin svg { width: 38px; height: 38px; position: relative; z-index: 2; transition: transform .5s cubic-bezier(.2,.9,.3,1); }
.sm-spin:hover { filter: brightness(1.08); box-shadow: inset 0 1px 0 rgba(255,255,255,.4), inset 0 -10px 20px rgba(60,0,80,.25), 0 12px 40px color-mix(in srgb, var(--sm-accent-2) 55%, transparent); }
.sm-spin:hover svg { transform: rotate(180deg); }
.sm-spin:active { transform: scale(.94); }
.sm-spin.busy svg { animation: sm-rot .7s linear infinite; }
.sm-spin.busy { filter: saturate(.85) brightness(.95); }
.sm-spin.auto { background: linear-gradient(135deg, #fb7185, #e11d48); }
.sm-spin .count { position: absolute; bottom: 14px; z-index: 2; font-size: 12px; font-weight: 700; color: #fff; }
.sm-spin.auto svg { width: 26px; height: 26px; margin-top: -8px; }
.sm button:disabled { opacity: .4; pointer-events: none; }
@keyframes sm-rot { to { transform: rotate(360deg); } }

@media (min-aspect-ratio: 11/10) {
  .sm-bar { padding: 16px 24px calc(14px + var(--sm-bottom)); background: linear-gradient(180deg, rgba(5,3,12,0), rgba(5,3,12,.85) 45%); }
  .sm-bar-in { grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); grid-template-areas: "buy ctrl bet"; }
  .sm-bar-in.nobuy { grid-template-areas: ". ctrl bet"; }
  .sm-bar-in > .buy { justify-self: end; width: min(240px, 100%); }
  .sm-bar-in > .bet { justify-self: start; width: min(260px, 100%); }
  .sm-ctrls { gap: 20px; padding: 0 8px; }
  .sm-top { padding: calc(14px + var(--sm-top)) 24px 10px; }
}
@media (max-width: 380px) {
  :root { --sm-h: 50px; }
  .sm-pill b { font-size: 15.5px; } .sm-buy .ic, .sm-step { width: 38px; height: 38px; }
  .sm-spin { width: 76px; height: 76px; } .sm-ctrls { gap: 18px; }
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
  background: linear-gradient(180deg, var(--sm-surface-2), var(--sm-surface-solid) 140px); border: 1px solid var(--sm-stroke); border-bottom: 0; border-radius: 28px 28px 0 0;
  transform: translateY(105%); transition: transform .36s cubic-bezier(.2,.9,.25,1); box-shadow: 0 -24px 60px rgba(0,0,0,.5); padding-bottom: var(--sm-bottom); }
.sm-sheet.open { transform: none; }
.sm-sheet .grab { width: 40px; height: 4px; border-radius: 2px; background: rgba(255,255,255,.2); margin: 10px auto 0; flex: none; }
.sm-sheet header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 14px 14px 22px; flex: none; }
.sm-sheet h2 { margin: 0; font-size: 21px; font-weight: 700; letter-spacing: -.01em; }
.sm-sheet header .sub { margin-top: 4px; font-size: 13px; color: var(--sm-muted); }
.sm-sheet header .sm-ib { background: var(--sm-raise); border: 1px solid var(--sm-stroke); width: 40px; height: 40px; flex: none; }
.sm-sheet header .sm-ib svg { width: 18px; height: 18px; }
.sm-body { overflow-y: auto; padding: 4px 22px 26px; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
@media (min-aspect-ratio: 11/10) {
  .sm-sheet { left: auto; top: 0; width: min(460px, 92vw); max-height: none; border-radius: 28px 0 0 28px; border: 1px solid var(--sm-stroke); border-right: 0;
    transform: translateX(105%); padding-top: var(--sm-top); }
  .sm-sheet .grab { display: none; }
  .sm-sheet header { padding-top: 20px; }
  .sm-sheet.small { top: auto; bottom: 0; border-radius: 28px 0 0 0; }
}

/* segmented tabs */
.sm-seg { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; margin: 0 14px 14px; padding: 4px; border-radius: 18px; background: rgba(0,0,0,.28); border: 1px solid var(--sm-stroke); flex: none; }
.sm-tab { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; height: 58px; border-radius: 14px; color: var(--sm-muted); font-size: 11.5px; font-weight: 600; transition: background .2s, color .2s; min-width: 0; }
.sm-tab svg { width: 20px; height: 20px; }
.sm-tab span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.sm-tab:hover { color: #fff; }
.sm-tab.on { background: rgba(255,255,255,.09); color: #fff; box-shadow: inset 0 1px 0 rgba(255,255,255,.08); }
.sm-tab.on svg { color: var(--sm-accent-2); }
.sm h3 { font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--sm-muted); margin: 22px 0 10px; font-weight: 600; }
.sm-body > h3:first-child { margin-top: 6px; }
.sm p { margin: 0 0 10px; line-height: 1.55; color: rgba(255,255,255,.82); font-size: 14.5px; }
.sm p b { color: #fff; font-weight: 600; }
.sm .lead { color: var(--sm-muted); font-size: 13.5px; }

/* paytable */
.sm-pay { display: grid; grid-template-columns: repeat(auto-fill, minmax(155px, 1fr)); gap: 10px; }
.sm-sym { display: grid; grid-template-columns: 48px 1fr; gap: 10px; align-items: center; padding: 12px 14px 12px 10px; border-radius: 18px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); }
.sm-sym img { width: 48px; height: 48px; object-fit: contain; }
.sm-sym ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 5px; }
.sm-sym li { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
.sm-sym li span { white-space: nowrap; font-size: 11px; font-weight: 600; color: var(--sm-muted); }
.sm-feature { display: grid; grid-template-columns: 60px 1fr; gap: 14px; align-items: center; padding: 14px; border-radius: 18px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); margin-bottom: 10px; }
.sm-feature img { width: 60px; height: 60px; }
.sm-feature p { margin: 0; font-size: 13.5px; }
.sm-feature b { display: block; font-size: 15px; margin-bottom: 3px; }
.sm-facts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.sm-fact { padding: 14px; border-radius: 16px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); }
.sm-fact b { display: block; font-size: 20px; font-weight: 700; margin-top: 8px; }

/* settings */
.sm-list { border-radius: 18px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); overflow: hidden; }
.sm-row { display: flex; align-items: center; gap: 14px; padding: 13px 14px; }
.sm-row + .sm-row { border-top: 1px solid var(--sm-stroke); }
.sm-row .ico { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; background: rgba(255,255,255,.06); flex: none; color: rgba(255,255,255,.85); }
.sm-row .ico svg { width: 18px; height: 18px; }
.sm-row .txt { flex: 1; min-width: 0; font-size: 15px; font-weight: 600; }
.sm-row .txt small { display: block; color: var(--sm-muted); font-size: 12.5px; font-weight: 400; margin-top: 2px; }
.sm-sw { width: 48px; height: 28px; border-radius: 14px; background: rgba(255,255,255,.14); position: relative; flex: none; transition: background .2s; }
.sm-sw::after { content: ''; position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; transition: transform .22s cubic-bezier(.3,1.4,.5,1); box-shadow: 0 2px 6px rgba(0,0,0,.3); }
.sm-sw[aria-checked=true] { background: var(--sm-accent); }
.sm-sw[aria-checked=true]::after { transform: translateX(20px); }

/* chips (bet, autoplay) */
.sm-chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(86px, 1fr)); gap: 8px; }
.sm-chip { height: 48px; border-radius: 14px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); font-weight: 600; font-size: 15px; font-variant-numeric: tabular-nums; transition: background .15s, border-color .15s; }
.sm-chip:hover { border-color: var(--sm-stroke-2); }
.sm-chip.on { background: var(--sm-tint); border-color: var(--sm-accent); color: #fff; box-shadow: inset 0 0 0 1px var(--sm-accent); }
.sm-betnow { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px; border-radius: 20px; background: rgba(0,0,0,.28); border: 1px solid var(--sm-stroke); margin-bottom: 16px; }
.sm-betnow .v { text-align: center; }
.sm-betnow .v b { display: block; font-size: 30px; font-weight: 700; margin-top: 6px; }
.sm-betnow .sm-step { width: 52px; height: 52px; }
.sm-cta { width: 100%; height: 56px; border-radius: 18px; background: linear-gradient(180deg, var(--sm-accent-2), var(--sm-accent)); color: var(--sm-accent-ink); font-weight: 700; font-size: 16px; margin-top: 20px;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.25), 0 8px 24px color-mix(in srgb, var(--sm-accent) 35%, transparent); transition: transform .1s; }
.sm-cta:active { transform: scale(.98); }
.sm-ghost { width: 100%; height: 50px; border-radius: 16px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); font-weight: 600; margin-top: 10px; }
.sm-buys { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
@media (min-width: 900px) { .sm-sheet[data-sheet=buy] { width: min(860px, 96vw); } .sm-buys { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.sm-buyopt { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 16px 12px 14px; border-radius: 16px; background: linear-gradient(180deg, #24406e, #13213f); border: 2px solid #c9902a; box-shadow: inset 0 1px 0 rgba(255,255,255,.18), 0 8px 20px rgba(0,0,0,.35); }
.sm-buyopt.k1 { background: linear-gradient(180deg, #4a2a8e, #24124a); }
.sm-buyopt.k2 { background: linear-gradient(180deg, #7a5a12, #3a2606); }
.sm-buyopt.k3 { background: linear-gradient(180deg, #2a2a34, #0c0c12); border-color: #ffd36e; }
.sm-buyopt.pending { box-shadow: 0 0 0 3px #ffd36e, 0 8px 30px rgba(255, 200, 80, .35); }
.sm-buyopt .art { position: relative; width: 74px; height: 74px; display: grid; place-items: center; margin-bottom: 8px; }
.sm-buyopt .art img { width: 74px; height: 74px; filter: drop-shadow(0 6px 10px rgba(0,0,0,.5)); }
.sm-buyopt .plus { position: absolute; right: -6px; top: -4px; width: 26px; height: 26px; border-radius: 50%; background: #ffd36e; color: #2a1400; font-weight: 900; display: grid; place-items: center; font-size: 18px; }
.sm-buyart { width: 70px; height: 70px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 40% 35%, #ffe9a0, #c8820e 60%, #5a3400); box-shadow: 0 0 0 4px #1a1a24, 0 0 0 6px #ffd36e; }
.sm-buyart svg { width: 38px; height: 38px; color: #1a1a24; fill: #1a1a24; }
.sm-buyopt .name { font-size: 15px; font-weight: 800; text-transform: uppercase; letter-spacing: .02em; color: #fff1c0; }
.sm-buyopt p { margin: 6px 0 10px; font-size: 12px; line-height: 1.35; color: rgba(255,255,255,.72); flex: 1; }
.sm-buyopt .price { font-size: 19px; font-weight: 800; margin-bottom: 10px; }
.sm-buybtn { width: 100%; height: 38px; border-radius: 10px; background: linear-gradient(180deg, #ffe08a, #f0a81e); color: #2a1400; font-weight: 800; font-size: 14px; text-transform: uppercase; letter-spacing: .04em; }
.sm-buyopt.pending .sm-buybtn { background: linear-gradient(180deg, #ff8a7a, #e0402e); color: #fff; }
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
  background: radial-gradient(120% 80% at 50% 20%, rgba(10,20,45,.55), rgba(2,4,10,.92)); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
  opacity: 0; transition: opacity .4s; overflow-y: auto; }
.sm-intro.show { opacity: 1; }
.sm-intro .in { width: min(980px, 100%); display: flex; flex-direction: column; align-items: center; text-align: center; transform: translateY(14px); transition: transform .5s cubic-bezier(.2,.9,.25,1); }
.sm-intro.show .in { transform: none; }
.sm-intro .brand { font-size: clamp(38px, 9vw, 76px); font-weight: 800; letter-spacing: .02em; line-height: 1; text-transform: uppercase;
  background: linear-gradient(180deg, #fff6d0, var(--sm-accent-2) 45%, var(--sm-accent)); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 4px 18px color-mix(in srgb, var(--sm-accent) 45%, transparent)); }
.sm-intro .logo { width: min(560px, 86vw); max-height: 30vh; object-fit: contain; filter: drop-shadow(0 10px 30px rgba(0,0,0,.5)); }
.sm-intro .tag { margin-top: 12px; font-size: 13px; letter-spacing: .18em; text-transform: uppercase; color: var(--sm-muted); font-weight: 600; }
.sm-intro .cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin: 30px 0 26px; width: 100%; }
.sm-intro .card { padding: 22px 18px 20px; border-radius: 24px; background: linear-gradient(180deg, rgba(255,255,255,.08), rgba(255,255,255,.02)); border: 1px solid var(--sm-stroke);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.08); display: flex; flex-direction: column; align-items: center; gap: 14px; }
.sm-intro .card .art { display: flex; justify-content: center; height: 96px; align-items: center; }
.sm-intro .card .art img:not([src]) { visibility: hidden; }
.sm-intro .card .art img { width: 92px; height: 92px; margin: 0 -14px; filter: drop-shadow(0 8px 16px rgba(0,0,0,.45)); }
.sm-intro .card .art img:nth-child(2) { transform: translateY(-8px) scale(1.08); z-index: 1; }
.sm-intro .card b { display: block; font-size: 19px; font-weight: 700; }
.sm-intro .card p { margin: 6px 0 0; font-size: 14px; color: rgba(255,255,255,.75); line-height: 1.45; }
.sm-intro .play { width: min(320px, 100%); height: 60px; font-size: 18px; letter-spacing: .06em; text-transform: uppercase; margin: 0; }
.sm-intro .skip { margin-top: 16px; font-size: 13px; color: var(--sm-muted); display: flex; gap: 8px; align-items: center; cursor: pointer; }
.sm-intro .skip input { accent-color: var(--sm-accent); width: 16px; height: 16px; }
@media (max-width: 640px) {
  .sm-intro .cards { grid-template-columns: 1fr; gap: 10px; margin: 22px 0 20px; }
  .sm-intro .card { flex-direction: row; text-align: left; padding: 14px 16px; gap: 14px; }
  .sm-intro .card .art { height: 64px; width: 104px; flex: none; }
  .sm-intro .card .art img { width: 62px; height: 62px; margin: 0 -12px; }
  .sm-intro .card b { font-size: 17px; } .sm-intro .card p { font-size: 13.5px; margin-top: 3px; }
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
  .sm-sheet[data-sheet=buy] { left: 50%; right: auto; top: 50%; bottom: auto; width: min(900px, 94vw); border-radius: 24px; border: 2px solid rgba(242, 193, 90, .55);
    transform: translate(-50%, -44%) scale(.96); opacity: 0; pointer-events: none; transition: transform .3s cubic-bezier(.2,.9,.25,1), opacity .2s; padding-top: 0; }
  .sm-sheet[data-sheet=buy].open { transform: translate(-50%, -50%); opacity: 1; pointer-events: auto; }
  .sm-sheet[data-sheet=buy] header { justify-content: center; text-align: center; position: relative; }
  .sm-sheet[data-sheet=buy] header .sm-ib { position: absolute; right: 14px; top: 14px; }
}
`;
