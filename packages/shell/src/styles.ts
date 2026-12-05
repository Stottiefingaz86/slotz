/**
 * Shell styles. Every game shares this exact GUI; games and operators only
 * override the tokens in :root (accent colours, fonts, radius).
 * Orientation follows the engine: landscape when width/height > 1.1.
 */
export const css = /* css */ `
:root {
  --sm-accent: #ff6a1a; --sm-accent-2: #ff9248; --sm-accent-ink: #fff;
  --sm-surface: rgba(14, 9, 26, .58); --sm-surface-solid: #120b20; --sm-raise: rgba(255,255,255,.06);
  --sm-stroke: rgba(255,255,255,.12); --sm-text: #fff; --sm-muted: rgba(255,255,255,.62);
  --sm-good: #4ade80; --sm-bad: #ff5a5a; --sm-radius: 22px;
  --sm-font: Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
  --sm-top: env(safe-area-inset-top, 0px); --sm-bottom: env(safe-area-inset-bottom, 0px);
}
.sm, .sm * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.sm { font-family: var(--sm-font); color: var(--sm-text); }
:where(.sm) button { font: inherit; color: inherit; cursor: pointer; border: 0; background: none; padding: 0; }
.sm button:focus-visible, .sm input:focus-visible { outline: 2px solid var(--sm-accent-2); outline-offset: 2px; }
.sm-num { font-variant-numeric: tabular-nums; white-space: nowrap; }
.sm-num small { font-size: .58em; font-weight: 700; color: var(--sm-muted); margin-left: .35em; letter-spacing: .04em; }

/* ---------- top bar */
.sm-top { position: fixed; left: 0; right: 0; top: 0; z-index: 5; display: flex; align-items: center; justify-content: space-between;
  padding: calc(10px + var(--sm-top)) 14px 10px; pointer-events: none; }
.sm-top > * { pointer-events: auto; }
.sm-icons { display: flex; gap: 4px; }
.sm-ib { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 14px; color: rgba(255,255,255,.9); transition: background .15s, transform .1s; filter: drop-shadow(0 1px 3px rgba(0,0,0,.55)); }
.sm-ib:hover { background: rgba(255,255,255,.1); }
.sm-ib:active { transform: scale(.9); }
.sm-balance { display: flex; flex-direction: column; align-items: flex-end; padding: 7px 16px 8px; border-radius: 999px; background: var(--sm-surface);
  border: 1px solid var(--sm-stroke); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); }
.sm-label { font-size: 10.5px; letter-spacing: .12em; text-transform: uppercase; color: var(--sm-muted); font-weight: 600; }
.sm-balance b { font-size: 17px; font-weight: 800; line-height: 1.15; }

/* ---------- bottom bar */
.sm-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 5; padding: 18px 14px calc(14px + var(--sm-bottom));
  background: linear-gradient(180deg, rgba(5,3,12,0), rgba(5,3,12,.78) 34%, rgba(5,3,12,.95)); }
.sm-bar-in { max-width: 1100px; margin: 0 auto; display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); }
.sm-pills, .sm-ctrls { min-width: 0; }
.sm-pills { display: flex; justify-content: space-between; gap: 10px; }
.sm-pills .sm-pill { flex: 1 1 0; justify-content: space-between; }
.sm-pill b { overflow: hidden; text-overflow: ellipsis; }
.sm-ctrls { display: flex; align-items: center; justify-content: center; gap: 22px; }
.sm-pill { display: flex; align-items: center; gap: 12px; height: 58px; padding: 0 8px 0 18px; border-radius: 999px; min-width: 0;
  background: var(--sm-surface); border: 1px solid var(--sm-stroke); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); text-align: left; transition: transform .1s, border-color .2s; }
.sm-pill:active { transform: scale(.96); }
.sm-pill:hover { border-color: rgba(255,255,255,.24); }
.sm-pill .t { display: flex; flex-direction: column; min-width: 0; }
.sm-pill b { font-size: 18px; font-weight: 800; line-height: 1.1; }
.sm-pill .ic { width: 42px; height: 42px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--sm-raise); border: 1px solid var(--sm-stroke); }
.sm-pill.buy .ic { color: var(--sm-accent-2); }
.sm-round { width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center; background: var(--sm-surface); border: 1px solid var(--sm-stroke);
  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); color: rgba(255,255,255,.85); position: relative; transition: transform .1s, color .2s, border-color .2s; }
.sm-round:active { transform: scale(.9); }
.sm-round.on { color: var(--sm-accent-2); border-color: color-mix(in srgb, var(--sm-accent) 60%, transparent); }
.sm-round .badge { position: absolute; top: -4px; right: -4px; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 11px; background: var(--sm-accent); color: var(--sm-accent-ink);
  font-size: 11px; font-weight: 800; display: grid; place-items: center; }
.sm-round .lvl { position: absolute; bottom: 6px; display: flex; gap: 3px; }
.sm-round .lvl i { width: 5px; height: 5px; border-radius: 50%; background: rgba(255,255,255,.25); }
.sm-round .lvl i.f { background: var(--sm-accent-2); }
.sm-spin { width: 96px; height: 96px; border-radius: 50%; display: grid; place-items: center; color: var(--sm-accent-ink);
  background: radial-gradient(circle at 50% 35%, var(--sm-accent-2), var(--sm-accent) 62%);
  box-shadow: 0 0 0 6px color-mix(in srgb, var(--sm-accent) 18%, transparent), 0 10px 32px color-mix(in srgb, var(--sm-accent) 45%, transparent);
  transition: transform .12s, box-shadow .2s, filter .2s; }
.sm-spin svg { width: 46px; height: 46px; transition: transform .45s cubic-bezier(.2,.9,.3,1); }
.sm-spin:hover svg { transform: rotate(90deg); }
.sm-spin:active { transform: scale(.93); }
.sm-spin.busy svg { animation: sm-rot .7s linear infinite; }
.sm-spin.auto { background: radial-gradient(circle at 50% 35%, #ff7a7a, #d62f2f 62%); }
.sm-spin .count { position: absolute; font-size: 12px; font-weight: 800; transform: translateY(30px); }
.sm button:disabled { opacity: .4; pointer-events: none; }
@keyframes sm-rot { to { transform: rotate(360deg); } }

@media (min-aspect-ratio: 11/10) {
  .sm-bar { padding: 14px 24px calc(14px + var(--sm-bottom)); background: linear-gradient(180deg, rgba(5,3,12,0), rgba(5,3,12,.86) 40%); }
  .sm-bar-in { grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; }
  .sm-pills { justify-content: flex-end; gap: 12px; }
  .sm-pills .sm-pill { flex: none; width: 230px; }
  .sm-ctrls { gap: 18px; }
  .sm-top { padding: calc(14px + var(--sm-top)) 24px 14px; }
}
@media (max-width: 430px) {
  .sm-pill { height: 54px; padding-left: 16px; gap: 8px; }
  .sm-pill .ic { width: 38px; height: 38px; }
}
@media (max-width: 380px) {
  .sm-pill { height: 52px; padding-left: 14px; gap: 8px; } .sm-pill b { font-size: 16px; } .sm-pill .ic { width: 38px; height: 38px; }
  .sm-spin { width: 86px; height: 86px; }
}
.sm.left .sm-ctrls { flex-direction: row-reverse; }

/* ---------- sheets */
.sm-scrim { position: fixed; inset: 0; z-index: 20; background: rgba(3,1,10,.55); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); opacity: 0; pointer-events: none; transition: opacity .25s; }
.sm-scrim.open { opacity: 1; pointer-events: auto; }
.sm-sheet { position: fixed; z-index: 21; left: 0; right: 0; bottom: 0; max-height: 88vh; display: flex; flex-direction: column;
  background: var(--sm-surface-solid); border: 1px solid var(--sm-stroke); border-bottom: 0; border-radius: 26px 26px 0 0;
  transform: translateY(105%); transition: transform .34s cubic-bezier(.2,.9,.25,1); box-shadow: 0 -20px 60px rgba(0,0,0,.5); padding-bottom: var(--sm-bottom); }
.sm-sheet.open { transform: none; }
.sm-sheet .grab { width: 44px; height: 5px; border-radius: 3px; background: rgba(255,255,255,.22); margin: 10px auto 2px; flex: none; }
.sm-sheet header { display: flex; align-items: center; justify-content: space-between; padding: 8px 18px 10px; flex: none; }
.sm-sheet h2 { margin: 0; font-size: 19px; font-weight: 800; }
.sm-body { overflow-y: auto; padding: 4px 18px 22px; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
@media (min-aspect-ratio: 11/10) {
  .sm-sheet { left: auto; top: 0; width: min(440px, 92vw); max-height: none; border-radius: 26px 0 0 26px; border: 1px solid var(--sm-stroke); border-right: 0;
    transform: translateX(105%); padding-top: var(--sm-top); }
  .sm-sheet .grab { display: none; }
  .sm-sheet.small { top: auto; bottom: 0; height: auto; border-radius: 26px 0 0 0; }
}
.sm-tabs { display: flex; gap: 6px; overflow-x: auto; padding: 0 18px 12px; flex: none; scrollbar-width: none; }
.sm-tabs::-webkit-scrollbar { display: none; }
.sm-tab { height: 38px; padding: 0 14px; border-radius: 999px; background: var(--sm-raise); border: 1px solid var(--sm-stroke) ; font-size: 13.5px; font-weight: 700; white-space: nowrap; color: var(--sm-muted) ; }
.sm-tab.on { background: var(--sm-accent); color: var(--sm-accent-ink) ; border-color: transparent ; }
.sm h3 { font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: var(--sm-muted); margin: 18px 0 10px; font-weight: 700; }
.sm p { margin: 0 0 10px; line-height: 1.55; color: rgba(255,255,255,.86); font-size: 14.5px; }

/* paytable */
.sm-pay { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.sm-sym { display: flex; gap: 10px; align-items: center; padding: 10px; border-radius: 16px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); }
.sm-sym img { width: 54px; height: 54px; flex: none; object-fit: contain; }
.sm-sym table { border-collapse: collapse; font-size: 13px; width: 100%; }
.sm-sym td { padding: 1px 0; }
.sm-sym td:first-child { color: var(--sm-muted); padding-right: 8px; white-space: nowrap; }
.sm-sym td:last-child { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sm-feature { display: flex; gap: 12px; align-items: center; padding: 12px; border-radius: 16px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); margin-bottom: 10px; }
.sm-feature img { width: 64px; height: 64px; flex: none; }
.sm-feature p { margin: 0; font-size: 13.5px; }
.sm-facts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 6px; }
.sm-fact { padding: 10px 12px; border-radius: 14px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); }
.sm-fact b { display: block; font-size: 17px; margin-top: 2px; }

/* settings */
.sm-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--sm-stroke); }
.sm-row span small { display: block; color: var(--sm-muted); font-size: 12.5px; margin-top: 2px; }
.sm-sw { width: 50px; height: 30px; border-radius: 15px; background: rgba(255,255,255,.16); position: relative; flex: none; transition: background .2s; }
.sm-sw::after { content: ''; position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%; background: #fff; transition: transform .2s; }
.sm-sw[aria-checked=true] { background: var(--sm-accent); }
.sm-sw[aria-checked=true]::after { transform: translateX(20px); }

/* chips (bet, autoplay) */
.sm-chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 8px; }
.sm-chip { height: 48px; border-radius: 14px; background: var(--sm-raise); border: 1px solid var(--sm-stroke) ; font-weight: 800; font-size: 15px; }
.sm-chip.on { background: var(--sm-accent); color: var(--sm-accent-ink); border-color: transparent ; }
.sm-cta { width: 100%; height: 54px; border-radius: 16px; background: var(--sm-accent) ; color: var(--sm-accent-ink) ; font-weight: 800 ; font-size: 16px; margin-top: 18px; }
.sm-ghost { width: 100%; height: 48px; border-radius: 14px; background: var(--sm-raise) ; border: 1px solid var(--sm-stroke) ; font-weight: 700 ; margin-top: 10px; }

/* history */
.sm-hist { display: grid; gap: 8px; }
.sm-h { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; padding: 10px 12px; border-radius: 14px; background: var(--sm-raise); border: 1px solid var(--sm-stroke); font-size: 13.5px; }
.sm-h .w { font-weight: 800; text-align: right; }
.sm-h .w.pos { color: var(--sm-good); }
.sm-h .meta { color: var(--sm-muted); font-size: 12px; }
.sm-tag { display: inline-block; padding: 1px 7px; border-radius: 6px; font-size: 10.5px; font-weight: 800; letter-spacing: .05em; margin-left: 6px; background: var(--sm-raise); }
.sm-tag.buy { background: color-mix(in srgb, var(--sm-accent) 30%, transparent); }
.sm-empty { color: var(--sm-muted); text-align: center; padding: 30px 0; }

/* fairness */
.sm code { display: block; word-break: break-all; font-size: 11.5px; padding: 9px 10px; border-radius: 10px; background: rgba(0,0,0,.35); border: 1px solid var(--sm-stroke); margin: 6px 0 12px; user-select: text; }
.sm input[type=text] { width: 100%; height: 44px; border-radius: 12px; border: 1px solid var(--sm-stroke); background: rgba(0,0,0,.3); color: #fff; padding: 0 12px; font: inherit; font-size: 16px; margin: 6px 0 12px; }
.sm .ok { color: var(--sm-good); } .sm .bad { color: var(--sm-bad); }

/* toast + review pill */
.sm-toast { position: fixed; left: 50%; top: calc(76px + var(--sm-top)); transform: translate(-50%, -20px); opacity: 0; z-index: 30; padding: 10px 16px; border-radius: 999px;
  background: var(--sm-surface-solid); border: 1px solid var(--sm-stroke); font-weight: 700; font-size: 14px; transition: all .25s; pointer-events: none; }
.sm-toast.show { opacity: 1; transform: translate(-50%, 0); }
.sm-review { position: fixed; top: calc(14px + var(--sm-top)); left: 50%; transform: translateX(-50%); z-index: 6; height: 34px; padding: 0 10px; border-radius: 999px;
  background: rgba(255,80,80,.18); border: 1px dashed rgba(255,120,120,.6); color: #ffd0d0; font: 700 12px var(--sm-font); }
@media (prefers-reduced-motion: reduce) { .sm *, .sm *::before, .sm *::after { transition: none ; animation: none ; } }
`;
