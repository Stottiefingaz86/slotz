/**
 * Account security in the lobby (real accounts): passkeys (sign in and manage), password change, where the account is
 * signed in (sign a device out, or every other one), recent security events, and the robot check on sign-in/up.
 * Every change asks for the password again (and the 2-step code when it's on): a stolen session can't lock the owner out.
 */
import type { PlatformClient } from '../../../packages/platform/src/client.js';
import { setHumanToken } from '../../../packages/platform/src/client.js';

type Session = { id: string; device: string; ip: string; country?: string; createdAt: number; lastAt: number; via: string; current: boolean };
type Passkey = { id: string; name: string; createdAt: number; lastUsedAt?: number };
type Alert = { id: string; at: number; kind: string; text: string };
export type SecurityInfo = { sessions: Session[]; passkeys: Passkey[]; tfa: boolean; alerts: Alert[]; pwBreached: boolean; passwordChangedAt: number | null };

export interface SecCtx {
  api: () => PlatformClient;
  player: () => string;
  esc: (s: string) => string;
  svg: (k: string, cls?: string) => string;
  toast: (msg: string, kind?: 'ok' | 'err' | 'info' | 'warn' | 'pending' | 'user', o?: { title?: string; ms?: number; action?: { label: string; run: () => void } }) => { close: () => void };
  modal: (html: string, o?: { sheet?: boolean }) => { panel: HTMLElement; close: () => void };
  errMsg: (e: unknown) => string;
  /** re-render the page after a change */
  refresh: () => void;
}
let ctx: SecCtx;
export const initSecurity = (c: SecCtx) => (ctx = c);

export let secInfo: SecurityInfo | null = null;
export async function loadSecurity() {
  try {
    secInfo = await ctx.api().call<SecurityInfo>('lobby', 'security', { playerId: ctx.player() });
  } catch {
    secInfo = null;
  }
  return secInfo;
}

/**
 * Passkeys work here: the browser has them, and the page may use them. A page shown inside another site's frame
 * (an embed, a preview) is only allowed when that site says so; browsers that can't tell us are treated as not allowed.
 */
export const passkeysSupported = () => {
  if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) return false;
  const policy = (document as { permissionsPolicy?: { allowsFeature(f: string): boolean }; featurePolicy?: { allowsFeature(f: string): boolean } }).permissionsPolicy ?? (document as { featurePolicy?: { allowsFeature(f: string): boolean } }).featurePolicy;
  if (policy?.allowsFeature) return policy.allowsFeature('publickey-credentials-get') && policy.allowsFeature('publickey-credentials-create');
  let framed = false;
  try {
    framed = window.top !== window.self && window.top!.location.origin !== location.origin;
  } catch {
    framed = true;
  }
  return !framed;
};
/** what to tell someone whose passkey didn't go through */
export const passkeyError = (er: unknown, fallback: string) => {
  const n = (er as Error)?.name;
  if (n === 'NotAllowedError') return 'No passkey was used. Not added one yet? Sign in with your password, then add a passkey in Settings → Security.';
  if (n === 'SecurityError') return 'Passkeys can’t be used on this address. Open the casino’s own site to use one.';
  return (er as Error)?.message || fallback;
};

/** sign in with a passkey (Face ID, fingerprint, device PIN): the browser asks, the platform checks */
export async function passkeySignIn() {
  const { startAuthentication } = await import('@simplewebauthn/browser');
  const optionsJSON = await ctx.api().call<Parameters<typeof startAuthentication>[0]['optionsJSON']>('lobby', 'passkeyLoginOptions', {});
  const response = await startAuthentication({ optionsJSON });
  return ctx.api().call<{ playerId: string; name: string; verified: boolean; playerToken: string }>('lobby', 'passkeyLogin', { response });
}

/** "confirm it's you": the password, and the 2-step code when it's on. Resolves null if they cancel */
export function confirmIt(title: string, why: string): Promise<{ password: string; code?: string } | null> {
  return new Promise((done) => {
    let out: { password: string; code?: string } | null = null;
    const tfa = !!secInfo?.tfa;
    const { panel, close } = ctx.modal(
      `<form class="lo sec-confirm" data-sec-confirm><span class="lo-ic">${ctx.svg('shield')}</span><h2>${ctx.esc(title)}</h2><p>${ctx.esc(why)}</p>
        <input class="sec-in" name="password" type="password" required autocomplete="current-password" placeholder="Your password">
        ${tfa ? '<input class="sec-in" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required placeholder="6-digit code from your authenticator app">' : ''}
        <div class="lo-btns"><button type="button" class="lo-cancel" data-no>Cancel</button><button class="lo-go sec-go">Confirm</button></div></form>`,
      { sheet: true },
    );
    panel.classList.add('lo-panel');
    const f = panel.querySelector<HTMLFormElement>('[data-sec-confirm]')!;
    setTimeout(() => f.querySelector<HTMLInputElement>('input')?.focus(), 60);
    panel.querySelector('[data-no]')!.addEventListener('click', () => close());
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = new FormData(f);
      out = { password: String(d.get('password') ?? ''), ...(tfa ? { code: String(d.get('code') ?? '').replace(/\D/g, '') } : {}) };
      close();
    });
    const obs = new MutationObserver(() => {
      if (!document.body.contains(panel)) {
        obs.disconnect();
        done(out);
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });
}

const when = (t: number) => {
  const s = (Date.now() - t) / 1000;
  if (s < 300) return 'Now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

/** the Security page cards for a real account */
export function securityCards(card: (title: string, body: string, foot?: string, chip?: string) => string, pw: (name: string, label: string, ac?: string) => string) {
  const i = secInfo;
  if (!i) return card('Security', '<p class="st-p">Loading…</p>');
  const e = ctx.esc;
  const breach = i.pwBreached
    ? `<div class="st-warn">${ctx.svg('shield')}<span><b>Your password has appeared in a data breach</b><small>It was found in a leak from another site, so attackers may try it here. Change it now.</small></span></div>`
    : '';
  const keys = i.passkeys.length
    ? `<div class="sec-list">${i.passkeys.map((k) => `<div class="sec-row"><span class="sec-ic">${ctx.svg('shield')}</span><span class="sec-t"><b>${e(k.name)}</b><small>Added ${new Date(k.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}${k.lastUsedAt ? ` · used ${when(k.lastUsedAt)}` : ''}</small></span><button class="st-ghost sm" data-pk-remove="${e(k.id)}">Remove</button></div>`).join('')}</div>`
    : '<p class="st-p">Sign in with Face ID, your fingerprint or your device PIN. There’s no password to steal, and it only works on this site, so it can’t be phished.</p>';
  const sess = `<div class="st-tbl sec-sess"><div class="st-tr st-th"><span>Device</span><span>Where</span><span>Last used</span><span></span></div>${i.sessions
    .map((s) => `<div class="st-tr"><span>${e(s.device)}${s.via === 'passkey' ? ' <em class="st-chip ok">Passkey</em>' : ''}</span><span>${e([s.country, s.ip].filter(Boolean).join(' · ') || '—')}</span><span>${s.current ? 'Now' : when(s.lastAt)}</span><span>${s.current ? '<span class="st-cur">This device</span>' : `<button class="st-ghost sm" data-sess-out="${e(s.id)}">Sign out</button>`}</span></div>`)
    .join('')}</div>`;
  const alerts = i.alerts.length
    ? `<div class="sec-list">${[...i.alerts].reverse().slice(0, 8).map((a) => `<div class="sec-row"><span class="sec-ic">${ctx.svg('bell')}</span><span class="sec-t"><b>${e(a.text)}</b><small>${new Date(a.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></span></div>`).join('')}</div><p class="st-p sm">Not you? Change your password and sign out every other device.</p>`
    : '<p class="st-p">Sign-ins from new devices and changes to your security show here.</p>';
  return (
    card('Password', `${breach}<form class="st-form st-pwf" data-sec-pw>${pw('old', 'Current password', 'current-password')}${pw('new', 'New password (10+ characters)', 'new-password')}${pw('again', 'Confirm new password', 'new-password')}${i.tfa ? '<label class="st-f"><small>Code from your authenticator app <i>*</i></small><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123 456" required></label>' : ''}</form>`, '<span class="st-note">Changing it signs every other device out.</span><button class="st-save" data-sec-pw-go>Change password</button>', i.pwBreached ? '<em class="st-chip bad">Change it</em>' : '') +
    card('Passkeys', keys, passkeysSupported() ? '<button class="st-save" data-pk-add>Add a passkey</button>' : '<span class="st-note">This browser doesn’t support passkeys.</span>', i.passkeys.length ? `<em class="st-chip ok">${i.passkeys.length} added</em>` : '<em class="st-chip">Recommended</em>') +
    card('Where you’re signed in', sess, i.sessions.length > 1 ? '<button class="st-ghost" data-sess-others>Sign out every other device</button>' : '') +
    card('Security activity', alerts)
  );
}

/** clicks on the Security page; true when handled */
export async function securityClick(t: HTMLElement): Promise<boolean> {
  const api = ctx.api();
  const me = ctx.player();
  const fail = (er: unknown, title = 'Couldn’t do that') => ctx.toast(ctx.errMsg(er), 'err', { title });
  if (t.closest('[data-pk-add]')) {
    const who = await confirmIt('Add a passkey', 'Confirm it’s you first. Then your device asks for Face ID, your fingerprint or its PIN.');
    if (!who) return true;
    try {
      const { startRegistration } = await import('@simplewebauthn/browser');
      const optionsJSON = await api.call<Parameters<typeof startRegistration>[0]['optionsJSON']>('lobby', 'passkeyOptions', { playerId: me, ...who });
      const response = await startRegistration({ optionsJSON });
      const r = await api.call<{ name: string }>('lobby', 'passkeyAdd', { playerId: me, response });
      ctx.toast(`${r.name}. Next time, sign in with it: no password needed.`, 'ok', { title: 'Passkey added' });
    } catch (er) {
      if ((er as Error)?.name === 'NotAllowedError') ctx.toast('The passkey wasn’t created (cancelled or timed out).', 'info', { title: 'Passkey' });
      else fail(er, 'Passkey not added');
    }
    await loadSecurity();
    ctx.refresh();
    return true;
  }
  const rm = t.closest<HTMLElement>('[data-pk-remove]');
  if (rm) {
    const who = await confirmIt('Remove this passkey?', 'You won’t be able to sign in with it any more.');
    if (!who) return true;
    await api.call('lobby', 'passkeyRemove', { playerId: me, id: rm.dataset.pkRemove, ...who }).then(() => ctx.toast('It no longer signs in to your account.', 'info', { title: 'Passkey removed' })).catch((er) => fail(er));
    await loadSecurity();
    ctx.refresh();
    return true;
  }
  const out = t.closest<HTMLElement>('[data-sess-out]');
  if (out) {
    await api.call('lobby', 'revokeSession', { playerId: me, sessionId: out.dataset.sessOut }).then(() => ctx.toast('That device has been signed out.', 'ok', { title: 'Signed out' })).catch((er) => fail(er));
    await loadSecurity();
    ctx.refresh();
    return true;
  }
  if (t.closest('[data-sess-others]')) {
    const who = await confirmIt('Sign out every other device?', 'Every browser and phone except this one will need to sign in again.');
    if (!who) return true;
    await api.call('lobby', 'signOutOthers', { playerId: me, ...who }).then(() => ctx.toast('Only this device is signed in now.', 'ok', { title: 'Other devices signed out' })).catch((er) => fail(er));
    await loadSecurity();
    ctx.refresh();
    return true;
  }
  if (t.closest('[data-sec-pw-go]')) {
    const f = document.querySelector<HTMLFormElement>('[data-sec-pw]');
    if (!f || !f.reportValidity()) return true;
    const d = new FormData(f);
    const v = (k: string) => String(d.get(k) ?? '');
    if (v('new') !== v('again')) return void ctx.toast('The two new passwords don’t match.', 'warn', { title: 'Check your password' }), true;
    try {
      await api.call('lobby', 'changePassword', { playerId: me, password: v('old'), next: v('new'), ...(d.has('code') ? { code: v('code').replace(/\D/g, '') } : {}) });
      f.reset();
      ctx.toast('Use it next time you sign in. Every other device has been signed out.', 'ok', { title: 'Password changed' });
      await loadSecurity();
      ctx.refresh();
    } catch (er) {
      fail(er, 'Password not changed');
    }
    return true;
  }
  return false;
}

// ------------------------------------------------------------------ the robot check (Cloudflare Turnstile), when the server has it on
let siteKey: string | null | undefined;
declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void };
  }
}
/** the widget's public key from the server (null: the check is off) */
export async function turnstileKey(base = './') {
  if (siteKey !== undefined) return siteKey;
  siteKey = await fetch(`${base}api/config`).then((r) => (r.ok ? r.json() : null)).then((c) => c?.turnstileSiteKey ?? null).catch(() => null);
  return siteKey;
}
/** put the robot check in a form (when it's on): the token it gives goes with the next sign-in or sign-up call */
export async function mountHumanCheck(host: HTMLElement | null, base = './') {
  if (!host) return;
  const key = await turnstileKey(base);
  if (!key) return;
  if (!window.turnstile)
    await new Promise<void>((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.onload = () => res();
      s.onerror = () => rej(new Error('robot check unavailable'));
      document.head.appendChild(s);
    }).catch(() => undefined);
  if (!window.turnstile) return;
  host.hidden = false;
  window.turnstile.render(host, { sitekey: key, theme: 'dark', callback: (t: string) => setHumanToken(t), 'expired-callback': () => setHumanToken(null) });
}
