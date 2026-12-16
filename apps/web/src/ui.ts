/** Small DOM helpers shared by the lobby and the back office. */

export const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
export const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];

const M = 1_000_000;
const DP: Record<string, number> = { BTC: 6, ETH: 5, SOL: 3, LTC: 4 };

/** money from micros */
export const money = (micros: number, currency = 'USDT', dp = DP[currency] ?? 2) =>
  `${(micros / M).toLocaleString('en', { minimumFractionDigits: dp, maximumFractionDigits: dp })} ${currency}`;

/** USD-equivalent, compact for KPIs */
export const usd = (micros: number, compact = false) => {
  const v = micros / M;
  if (compact && Math.abs(v) >= 1000)
    return (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en', { notation: 'compact', maximumFractionDigits: 1 });
  return (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const num = (n: number, compact = false) => (compact && n >= 10_000 ? n.toLocaleString('en', { notation: 'compact', maximumFractionDigits: 1 }) : n.toLocaleString('en'));
export const pct = (x: number, dp = 2) => `${(x * 100).toFixed(dp)}%`;
export const mult = (x: number) => `${x.toLocaleString('en', { maximumFractionDigits: x >= 100 ? 0 : 2 })}×`;

export function ago(t: number) {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const dateTime = (t: number) => new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const shortDay = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

let toastTimer = 0;
export function toast(msg: string, kind: 'ok' | 'err' | 'info' = 'info') {
  let el = document.querySelector<HTMLElement>('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.dataset.kind = kind;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el!.classList.remove('show'), 3200);
}

/** Modal dialog; returns the panel element and a close function. */
export function modal(html: string, opts: { wide?: boolean; onClose?: () => void; sheet?: boolean } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'modal';
  wrap.innerHTML = `<div class="modal-panel${opts.wide ? ' wide' : ''}" role="dialog" aria-modal="true">${opts.sheet ? GRIP : ''}<button class="modal-x" aria-label="Close">✕</button>${html}</div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('open'));
  const close = () => {
    wrap.classList.remove('open');
    setTimeout(() => wrap.remove(), 200);
    document.removeEventListener('keydown', key);
    opts.onClose?.();
  };
  const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
  document.addEventListener('keydown', key);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || (e.target as HTMLElement).closest('.modal-x')) close();
  });
  const panel = wrap.querySelector<HTMLElement>('.modal-panel')!;
  if (opts.sheet) dragToClose(panel, close);
  return { panel, close };
}

export const errMsg = (e: unknown) => {
  const code = (e as { code?: string })?.code;
  const m = (e as Error)?.message;
  return m && m !== code ? m : code ?? 'Something went wrong';
};

export function download(name: string, text: string, type = 'text/csv') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/**
 * Bottom-sheet drag on phones (Instagram-style): drag the grip at the top down to close.
 * A quick flick or a drag past 110 px closes; anything less springs back.
 */
export function dragToClose(panel: HTMLElement, close: () => void, mq = '(max-width: 767px)') {
  let on = false;
  let y0 = 0;
  let dy = 0;
  let t0 = 0;
  const ac = new AbortController();
  panel.addEventListener(
    'pointerdown',
    (e) => {
      if (!matchMedia(mq).matches || !(e.target as HTMLElement).closest('.sheet-grip')) return;
      on = true;
      y0 = e.clientY;
      dy = 0;
      t0 = performance.now();
      panel.style.transition = 'none';
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    },
    { signal: ac.signal },
  );
  panel.addEventListener(
    'pointermove',
    (e) => {
      if (!on) return;
      dy = Math.max(0, e.clientY - y0);
      panel.style.transform = `translateY(${dy}px)`;
    },
    { signal: ac.signal },
  );
  const end = () => {
    if (!on) return;
    on = false;
    const v = dy / Math.max(1, performance.now() - t0);
    panel.style.transition = 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)';
    if (dy > 110 || (v > 0.5 && dy > 30)) {
      panel.style.transform = 'translateY(105%)';
      setTimeout(() => {
        close();
        panel.style.transform = '';
        panel.style.transition = '';
      }, 200);
    } else {
      panel.style.transform = '';
      setTimeout(() => (panel.style.transition = ''), 200);
    }
  };
  panel.addEventListener('pointerup', end, { signal: ac.signal });
  panel.addEventListener('pointercancel', end, { signal: ac.signal });
  return () => ac.abort();
}

/** the grip bar a bottom sheet is dragged by (shown on phones only) */
export const GRIP = '<div class="sheet-grip" aria-hidden="true"><i></i></div>';
