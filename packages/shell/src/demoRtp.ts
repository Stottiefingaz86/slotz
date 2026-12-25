/**
 * When the casino sets an Original's demo play to pay a different RTP from real money, the game says so, always:
 * a small note at the top of the game ("Demo pays 99% · real money 96%"). Players then know what demo shows them and
 * what real money pays. Shown only in demo, only when the two differ.
 */
export function demoRtpNote(demo: number, real: number) {
  if (!(demo > 0) || !(real > 0) || Math.abs(demo - real) < 1e-9) return;
  if (document.querySelector('.demo-rtp-note')) return;
  const p = (v: number) => `${Math.round(v * 1000) / 10}%`;
  const style = document.createElement('style');
  style.textContent = `.demo-rtp-note{position:fixed;top:calc(12px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:60;display:flex;align-items:center;gap:6px;max-width:calc(100vw - 180px);height:28px;padding:0 12px;border-radius:999px;background:rgba(20,24,28,.88);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);color:#b1bad3;font:600 12px/1 Montserrat,system-ui,sans-serif;white-space:nowrap;pointer-events:none;backdrop-filter:blur(6px)}.demo-rtp-note b{color:#f0f2f4;font-weight:800}@media (max-width:420px){.demo-rtp-note{top:calc(58px + env(safe-area-inset-top));max-width:calc(100vw - 24px)}}`;
  document.head.append(style);
  const el = document.createElement('div');
  el.className = 'demo-rtp-note';
  el.setAttribute('role', 'note');
  el.innerHTML = `Demo pays <b>${p(demo)}</b> · real money <b>${p(real)}</b>`;
  document.body.append(el);
}
