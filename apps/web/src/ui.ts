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
/** where "You have N notifications" takes you (the lobby sets it: its Notifications panel) */
let openNotes: (() => void) | undefined;
export function setToastOverflow(open: () => void) {
  openNotes = open;
}
/** cards on screen at once: past this, they fold into one "You have N notifications" card */
const TOAST_MAX = 2;
/** the fold-up card, while it's showing, and how many it holds */
let pile: { el: HTMLElement; n: number; close: () => void } | null = null;
/** Toasts: a card per message (icon panel, title, line, close, a bar that runs down). Up to two at once; more than that
 *  and they fold into one card that counts them and opens Notifications. A spinner (pending) always shows on its own. */
export type ToastHandle = { close: () => void; update: (m: string, k: ToastKind, o?: ToastOpts) => ToastHandle };
export function toast(msg: string, kind: ToastKind = 'info', opts: ToastOpts = {}): ToastHandle {
  const live = () => [...document.querySelectorAll<HTMLElement>('.toasts .tst:not(.out):not([data-kind="pending"]):not(.pile)')];
  if (kind !== 'pending' && (pile?.el.isConnected || live().filter((x) => x.dataset.msg !== msg).length >= TOAST_MAX)) {
    // too many at once: these, and the ones still to come, become one card
    const folded = pile?.el.isConnected ? 0 : live().filter((x) => x.dataset.msg !== msg).length;
    for (const x of live()) x.remove();
    const n = (pile?.el.isConnected ? pile.n : folded) + 1;
    pile?.el.remove();
    pile = null;
    const t = toastCard('See them all in Notifications.', 'info', {
      title: `You have ${n} notifications`,
      ms: 7000,
      ...(openNotes ? { action: { label: 'View', run: openNotes } } : {}),
    });
    t.el.classList.add('pile');
    pile = { el: t.el, n, close: t.close };
    return { close: t.close, update: (m: string, k: ToastKind, o: ToastOpts = {}): ToastHandle => toast(m, k, o) };
  }
  const t = toastCard(msg, kind, opts);
  return { close: t.close, update: t.update };
}
function toastCard(msg: string, kind: ToastKind, opts: ToastOpts): ToastHandle & { el: HTMLElement } {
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
  for (const old of stack.querySelectorAll<HTMLElement>('.tst')) if (old.dataset.msg === msg && !old.classList.contains('pile')) old.remove();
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
    el,
    close,
    /** turn a pending card into its result */
    update(m: string, k: ToastKind, o: ToastOpts = {}): ToastHandle {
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

// ------------------------------------------------------------------ show password
const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
const EYE_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M3 3l18 18M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.2 4M6.6 6.7C3.9 8.4 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
/** every password field gets an eye to show what was typed (fields that already have one are left alone) */
function eyeUp(root: ParentNode) {
  root.querySelectorAll<HTMLInputElement>('input[type="password"]:not([data-pw])').forEach((inp) => {
    inp.dataset.pw = '1';
    // already has its own eye (sign-up, settings): an eye button right after it
    const nx = inp.nextElementSibling;
    if (inp.parentElement?.matches('.ob-pw, .st-pw, .pw-eye') || (nx?.tagName === 'BUTTON' && /password/i.test(nx.getAttribute('aria-label') ?? ''))) return;
    const wrap = document.createElement('span');
    wrap.className = 'pw-eye';
    inp.replaceWith(wrap);
    wrap.appendChild(inp);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pw-eye-b';
    b.setAttribute('aria-label', 'Show password');
    b.innerHTML = EYE;
    b.addEventListener('click', () => {
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      b.innerHTML = show ? EYE_OFF : EYE;
      b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      inp.focus({ preventScroll: true });
      const n = inp.value.length;
      try { inp.setSelectionRange(n, n); } catch { /* not a text field */ }
    });
    wrap.appendChild(b);
  });
}
// ------------------------------------------------------------------ form errors in the site's own style
/** a required field left empty (or too short) says so under itself, not in the browser's grey bubble */
function onInvalid(e: Event) {
  const el = e.target as Element;
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) || el.closest('[data-native-errors]')) return;
  const inp = el as HTMLInputElement;
  e.preventDefault();
  const v = inp.validity;
  // the field's name: its label, else its aria-label, else a worded placeholder (not an example like "600 000 000")
  const lab = inp.closest('label')?.querySelector('small, span:not(.pw-eye)')?.textContent ?? '';
  const ph = inp.getAttribute('placeholder') ?? '';
  const label = (lab || inp.getAttribute('aria-label') || (/[a-z]{3}/i.test(ph) && ph.length < 30 ? ph : '')).replace(/\s*\*\s*$/, '').trim();
  const msg = v.valueMissing ? 'Fill this in to continue.'
    : v.tooShort ? `At least ${(inp as HTMLInputElement).minLength} characters.`
      : v.typeMismatch && (inp as HTMLInputElement).type === 'email' ? 'That doesn’t look like an email address.'
        : v.patternMismatch ? (inp.title || 'That isn’t in the right format.')
          : v.rangeUnderflow || v.rangeOverflow ? `Between ${(inp as HTMLInputElement).min || '…'} and ${(inp as HTMLInputElement).max || '…'}.`
            : inp.validationMessage;
  const host = (inp.closest('.pw-eye, .ob-pw, .st-pw') as HTMLElement | null) ?? inp;
  let tip = host.nextElementSibling as HTMLElement | null;
  if (!tip?.classList.contains('f-err')) {
    tip = document.createElement('span');
    tip.className = 'f-err';
    tip.setAttribute('role', 'alert');
    host.after(tip);
  }
  tip.textContent = label && v.valueMissing ? `${label}: fill this in to continue.` : msg;
  inp.classList.add('f-bad');
  inp.setAttribute('aria-invalid', 'true');
  // the first bad field in the form takes focus, once
  const form = inp.form;
  if (form && form.querySelector(':invalid') === inp) inp.focus({ preventScroll: false });
  const clear = () => {
    if (!inp.checkValidity()) return;
    tip?.remove();
    inp.classList.remove('f-bad');
    inp.removeAttribute('aria-invalid');
    inp.removeEventListener('input', clear);
  };
  inp.addEventListener('input', clear);
}
if (typeof document !== 'undefined') {
  const start = () => {
    eyeUp(document);
    new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) if (n instanceof HTMLElement) n.matches('input[type="password"]') ? eyeUp(n.parentElement ?? document) : eyeUp(n);
    }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('invalid', onInvalid, true);
  };
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
}
