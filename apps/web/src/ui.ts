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

export type ToastKind = 'ok' | 'err' | 'info' | 'warn' | 'pending' | 'user';
export type ToastOpts = { title?: string; ms?: number; action?: { label: string; run: () => void } };
const T_TITLE: Record<ToastKind, string> = { ok: 'Success', err: 'Something went wrong', info: 'Notice', warn: 'Heads up', pending: 'Pending', user: 'Welcome' };
const T_ICON: Record<ToastKind, string> = {
  ok: '<path fill="currentColor" d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm4.2 7.4-5 5a1 1 0 0 1-1.4 0l-2.2-2.2a1 1 0 1 1 1.4-1.4l1.5 1.5 4.3-4.3a1 1 0 1 1 1.4 1.4Z"/>',
  err: '<path fill="currentColor" d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm0 5a1 1 0 0 1 1 1v4.2a1 1 0 1 1-2 0V8.5a1 1 0 0 1 1-1Zm0 9.4a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4Z"/>',
  warn: '<path fill="currentColor" d="M10.3 3.6a2 2 0 0 1 3.4 0l8 13.6a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3l8-13.6ZM12 8.6a1 1 0 0 0-1 1v3.8a1 1 0 1 0 2 0V9.6a1 1 0 0 0-1-1Zm0 8.8a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4Z"/>',
  info: '<path fill="currentColor" d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm0 4.6a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Zm1 9.9a1 1 0 1 1-2 0v-4.6a1 1 0 1 1 2 0V17Z"/>',
  pending: '',
  user: '<circle fill="currentColor" cx="12" cy="7.8" r="4"/><path fill="currentColor" d="M4.5 19.2c0-3.6 3.4-6.4 7.5-6.4s7.5 2.8 7.5 6.4c0 .7-.5 1.3-1.2 1.3H5.7c-.7 0-1.2-.6-1.2-1.3Z"/>',
};
if (typeof document !== 'undefined')
  document.addEventListener('fullscreenchange', () => {
    const stack = document.querySelector<HTMLElement>('.toasts');
    const host = document.fullscreenElement ?? document.body;
    if (stack && stack.parentElement !== host) host.appendChild(stack);
  });
/** Toasts: a card per message (icon panel, title, line, close, a bar that runs down). Several can stack. */
export function toast(msg: string, kind: ToastKind = 'info', opts: ToastOpts = {}) {
  let stack = document.querySelector<HTMLElement>('.toasts');
  if (!stack) {
    stack = document.createElement('div');
    stack.className = 'toasts';
    stack.setAttribute('role', 'status');
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
  }
  // a game in full screen hides everything outside it: the stack goes inside, and back after
  const host = document.fullscreenElement ?? document.body;
  if (stack.parentElement !== host) host.appendChild(stack);
  // the same message again just restarts its card
  for (const old of stack.querySelectorAll<HTMLElement>('.tst')) if (old.dataset.msg === msg) old.remove();
  const el = document.createElement('div');
  el.className = 'tst';
  el.dataset.kind = kind;
  el.dataset.msg = msg;
  const ms = opts.ms ?? (kind === 'pending' ? 0 : kind === 'err' ? 6000 : 4500);
  el.innerHTML = `<span class="tst-ic">${kind === 'pending' ? '<i class="tst-spin"></i>' : `<svg viewBox="0 0 24 24" aria-hidden="true">${T_ICON[kind]}</svg>`}</span>
    <span class="tst-t"><b></b><span></span>${opts.action ? '<button class="tst-act"></button>' : ''}</span>
    <button class="tst-x" aria-label="Dismiss"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.3 6.3a1 1 0 0 1 1.4 0L12 10.6l4.3-4.3a1 1 0 1 1 1.4 1.4L13.4 12l4.3 4.3a1 1 0 0 1-1.4 1.4L12 13.4l-4.3 4.3a1 1 0 0 1-1.4-1.4l4.3-4.3-4.3-4.3a1 1 0 0 1 0-1.4Z"/></svg></button>
    ${ms ? `<i class="tst-bar" style="animation-duration:${ms}ms"></i>` : ''}`;
  el.querySelector('b')!.textContent = opts.title ?? T_TITLE[kind];
  el.querySelector('.tst-t > span')!.textContent = msg;
  const close = () => {
    if (el.classList.contains('out')) return;
    el.classList.add('out');
    setTimeout(() => el.remove(), 260);
  };
  if (opts.action) {
    const a = el.querySelector<HTMLButtonElement>('.tst-act')!;
    a.textContent = opts.action.label;
    a.addEventListener('click', () => {
      opts.action!.run();
      close();
    });
  }
  el.querySelector('.tst-x')!.addEventListener('click', close);
  el.querySelector('.tst-bar')?.addEventListener('animationend', close);
  stack.prepend(el);
  while (stack.children.length > 4) stack.lastElementChild!.remove();
  requestAnimationFrame(() => el.classList.add('in'));
  return {
    close,
    /** turn a pending card into its result */
    update(m: string, k: ToastKind, o: ToastOpts = {}) {
      close();
      return toast(m, k, o);
    },
  };
}

/** Modal dialog; returns the panel element and a close function. */
/** one popup at a time, ever: opening one closes the one that's open (and any dropdown or drawer) */
let openPopup: { wrap: HTMLElement; close: () => void } | null = null;
/** close whatever popup is open (a drawer or dropdown about to open calls this) */
export function closePopups() {
  if (openPopup && document.body.contains(openPopup.wrap)) openPopup.close();
  document.querySelectorAll<HTMLElement>('body > .modal').forEach((m) => m.remove());
}
export function modal(html: string, opts: { wide?: boolean; onClose?: () => void; sheet?: boolean } = {}) {
  if (openPopup && document.body.contains(openPopup.wrap)) openPopup.close();
  document.querySelectorAll<HTMLElement>('body > .modal').forEach((m) => m.remove());
  document.querySelectorAll<HTMLElement>('[data-rw-pop], [data-hpop], [data-xpm]').forEach((el) => (el.hidden = true));
  const wrap = document.createElement('div');
  wrap.className = 'modal';
  wrap.innerHTML = `<div class="modal-panel${opts.wide ? ' wide' : ''}" role="dialog" aria-modal="true">${opts.sheet ? GRIP : ''}<button class="modal-x" aria-label="Close">✕</button>${html}</div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('open'));
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    if (openPopup?.wrap === wrap) openPopup = null;
    wrap.classList.remove('open');
    setTimeout(() => wrap.remove(), 200);
    document.removeEventListener('keydown', key);
    opts.onClose?.();
  };
  openPopup = { wrap, close };
  const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
  document.addEventListener('keydown', key);
  // in the back office only the close button (or Esc) closes a pop-up, so selecting text or a stray click never loses
  // what's typed; in the lobby a tap outside closes it too, but only a real tap: a text selection dragged outside doesn't
  const outsideCloses = !document.body.classList.contains('bo');
  let downOnBackdrop = false;
  wrap.addEventListener('pointerdown', (e) => (downOnBackdrop = e.target === wrap));
  wrap.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.modal-x')) return close();
    if (outsideCloses && e.target === wrap && downOnBackdrop && !String(getSelection?.() ?? '')) close();
  });
  const panel = wrap.querySelector<HTMLElement>('.modal-panel')!;
  // back office: a button never silently does nothing because the browser disliked a field (a step, a hidden input);
  // the server checks every value and says plainly what's wrong
  if (!outsideCloses) panel.querySelectorAll('form').forEach((f) => (f.noValidate = true));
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

/** images with a fallback (data-fb): swapped on error without inline handlers, which the Content-Security-Policy blocks */
if (typeof document !== 'undefined')
  document.addEventListener(
    'error',
    (e) => {
      const img = e.target as HTMLImageElement;
      if (img?.tagName !== 'IMG') return;
      if (img.dataset.fb && img.src !== new URL(img.dataset.fb, location.href).href) {
        img.src = img.dataset.fb;
        delete img.dataset.fb;
      } else if (img.hasAttribute('data-hide-broken')) img.style.visibility = 'hidden';
    },
    true,
  );

/**
 * A game's address on the site you're on. The server builds launch links from its PUBLIC_URL; while the casino moves to
 * a new domain (or is open on two), a link to the other address would be refused inside our frame, so the game opens
 * from this site instead (same server, same session).
 */
export function onThisSite(url: string) {
  try {
    const u = new URL(url, location.href);
    if (u.origin !== location.origin && /\/games\//.test(u.pathname)) return location.origin + u.pathname + u.search + u.hash;
  } catch {
    /* not a full address: leave it */
  }
  return url;
}

// ------------------------------------------------------------------ waiting for the server
/**
 * While the server answers, the button you pressed shows a spinner (and can't be pressed twice), and anything slower
 * than a moment shows a thin bar across the top of the page. Every call to the platform goes through `busy`.
 */
let lastPress: HTMLElement | null = null;
let lastPressAt = 0;
/** when the person last did something (background checks that run on their own don't show the bar) */
let lastActAt = 0;
/** presses that change the page or a tab, or open a panel at once: the top bar covers those, not a spinner in the button */
const NOT_ACTION = '[data-no-busy],.hg-btn,.mpill button,[data-rewards],[data-notes],[data-view],[role=tab],[role=radio],[role=switch],[role=menuitem],[data-nav],[data-tab],nav a,nav button,.seg button,.p3-tabs button,a[href^="#/"]';
if (typeof document !== 'undefined') {
  document.addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element | null)?.closest?.<HTMLElement>('button, a.btn, [role=button]');
      lastPress = b && !b.matches(NOT_ACTION) && !b.closest('nav') ? b : null;
      lastPressAt = lastActAt = performance.now();
    },
    true,
  );
  document.addEventListener(
    'submit',
    (e) => {
      const f = e.target as HTMLFormElement;
      lastPress = ((e as SubmitEvent).submitter as HTMLElement | null) ?? f.querySelector<HTMLElement>('button[type=submit], button:not([type])');
      lastPressAt = lastActAt = performance.now();
    },
    true,
  );
  for (const ev of ['popstate', 'hashchange'] as const) window.addEventListener(ev, () => (lastActAt = performance.now()));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') lastActAt = performance.now();
  }, true);
}
let inFlight = 0;
let barTimer = 0;
function topBar(on: boolean) {
  let bar = document.querySelector<HTMLElement>('.net-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'net-bar';
    bar.setAttribute('aria-hidden', 'true');
    document.body.append(bar);
  }
  bar.classList.toggle('on', on);
}
export function busy<T>(p: Promise<T>): Promise<T> {
  if (typeof document === 'undefined') return p;
  // the page-wide bar, once something the person asked for has taken a moment
  const asked = performance.now() - lastActAt < 1500;
  if (asked) {
    inFlight++;
    if (inFlight === 1) barTimer = window.setTimeout(() => topBar(true), 300);
  }
  // the button pressed just now waits with this call
  const b = lastPress && performance.now() - lastPressAt < 400 && lastPress.isConnected ? lastPress : null;
  let spin = 0;
  if (b) {
    b.dataset.busyN = String(Number(b.dataset.busyN ?? 0) + 1);
    spin = window.setTimeout(() => {
      if (!b.isConnected || !b.dataset.busyN) return;
      b.style.setProperty('--busy-ink', getComputedStyle(b).color);
      b.classList.add('is-busy');
      b.setAttribute('aria-busy', 'true');
    }, 120);
  }
  const done = () => {
    if (asked) {
      inFlight = Math.max(0, inFlight - 1);
      if (!inFlight) {
        clearTimeout(barTimer);
        topBar(false);
      }
    }
    if (b) {
      const n = Number(b.dataset.busyN ?? 1) - 1;
      if (n > 0) b.dataset.busyN = String(n);
      else {
        clearTimeout(spin);
        delete b.dataset.busyN;
        b.classList.remove('is-busy');
        b.removeAttribute('aria-busy');
      }
    }
  };
  p.then(done, done);
  return p;
}
/** every platform call shows that it's waiting (see `busy`) */
export function withBusy<C extends { call: (...a: never[]) => Promise<unknown> }>(api: C): C {
  const raw = api.call.bind(api) as (...a: unknown[]) => Promise<unknown>;
  (api as { call: unknown }).call = (...a: unknown[]) => busy(raw(...a));
  return api;
}
