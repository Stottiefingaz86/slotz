import '@fontsource-variable/montserrat';
import './partners.css';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import { $, $$, ago, errMsg, esc, modal, num, toast } from './ui.js';

/**
 * The partner area: affiliates sign in here (not the lobby, not the back office) to see their link, their players
 * (no names or contact details), what they've earned, our banners, and to keep their business and payout details up to date.
 */
type Aff = {
  code: string; name: string; email?: string; deal: 'revshare' | 'cpa' | 'hybrid'; revsharePct: number; cpaUsd: number; cpaMinUsd: number;
  contact?: string; company?: string; website?: string; country?: string; regNo?: string; taxId?: string; address?: string;
  media?: { label: string; url: string }[]; payout?: { method: 'crypto' | 'bank'; currency: string; details: string };
};
type Portal = {
  affiliate: Aff; days: number;
  stats: { clicks: number; signups: number; ftds: number; cpaFtds: number; depositsUsd: number; ngrUsd: number; commissionUsd: number; players: number };
  players: { ref: string; joined: number; country: string | null; deposited: boolean; lastSeen: number | null; ngrUsd: number }[];
  kit: { logo: string | null; mark: string | null; banners: { title: string; image: string }[] };
};

const KEY = 'slotzi.aff';
let api: PlatformClient;
let token = localStorage.getItem(KEY) ?? '';
let days = 30;
let tab: 'overview' | 'players' | 'banners' | 'profile' = 'overview';
const app = $('#app');
const logo = () => (window as { __brand?: { logo?: string } }).__brand?.logo ?? '../brand/raw-casino-logo.png';
const $u = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const flag = (c: string) => String.fromCodePoint(...[...c].map((ch) => 127397 + ch.charCodeAt(0)));
const cName = (c?: string | null) => {
  if (!c) return 'Not known';
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(c) ?? c;
  } catch {
    return c;
  }
};
const site = () => new URL('../', location.href).href.replace(/\/$/, '');
const call = <T>(method: string, args: Record<string, unknown> = {}) => api.call<T>('lobby', method, { ...args, affToken: token });

// ------------------------------------------------------------------ signed out
function authCard(inner: string) {
  app.innerHTML = `<main class="pa-auth"><section class="pa-card"><img class="pa-logo" src="${esc(logo())}" alt="Raw Casino"><span class="pa-tag">Partner area</span>${inner}</section></main>`;
}
function signInView(msg = '') {
  authCard(`<h1>Sign in</h1><p class="pa-sub">Your links, players, earnings and banners.</p>
    <form class="pa-form" data-in>
      <input type="email" name="email" required placeholder="Email" autocomplete="username">
      <input type="password" name="password" required placeholder="Password" autocomplete="current-password">
      <button type="button" class="pa-forgot" data-forgot>Forgot password?</button>
      <p class="pa-err" data-err ${msg ? '' : 'hidden'}>${esc(msg)}</p>
      <button class="pa-go">Sign in</button>
    </form>
    <p class="pa-foot">Not a partner yet? Ask your account manager for an invite.</p>`);
  $('[data-forgot]').addEventListener('click', () => forgotView(($('[name=email]') as HTMLInputElement).value));
  $<HTMLFormElement>('[data-in]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    try {
      const r = await api.call<{ affToken: string }>('lobby', 'affLogin', { email: f.get('email'), password: f.get('password') });
      setToken(r.affToken);
      void home();
    } catch (er) {
      showErr(errMsg(er));
    }
  });
}
function showErr(text: string) {
  const el = document.querySelector<HTMLElement>('[data-err]');
  if (!el) return toast(text, 'err');
  el.textContent = text;
  el.hidden = !text;
}
function inviteView(invite: string) {
  authCard(`<h1>Welcome aboard</h1><p class="pa-sub">Set a password for your partner area. You’ll sign in with the email we have for you.</p>
    <form class="pa-form" data-inv>
      <input type="password" name="password" required minlength="10" placeholder="Password (10 characters or more)" autocomplete="new-password">
      <input type="password" name="again" required minlength="10" placeholder="Password again" autocomplete="new-password">
      <p class="pa-err" data-err hidden></p>
      <button class="pa-go">Set password and open</button>
    </form>`);
  $<HTMLFormElement>('[data-inv]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    if (f.get('password') !== f.get('again')) return showErr('The two passwords don’t match.');
    try {
      const r = await api.call<{ affToken: string }>('lobby', 'affAcceptInvite', { token: invite, password: f.get('password') });
      history.replaceState(null, '', location.pathname);
      setToken(r.affToken);
      void home();
    } catch (er) {
      showErr(errMsg(er));
    }
  });
}
function forgotView(email0 = '') {
  let email = email0;
  authCard(`<h1>Reset your password</h1><p class="pa-sub" data-msg>Enter your email and we’ll send you a 6-digit code.</p>
    <form class="pa-form" data-f1><input type="email" name="email" required placeholder="Email" value="${esc(email0)}"><p class="pa-err" data-err hidden></p><button class="pa-go">Send code</button></form>
    <form class="pa-form" data-f2 hidden>
      <input name="code" required inputmode="numeric" maxlength="6" placeholder="6-digit code" class="pa-code" autocomplete="one-time-code">
      <input type="password" name="next" required minlength="10" placeholder="New password" autocomplete="new-password">
      <input type="password" name="again" required minlength="10" placeholder="New password again" autocomplete="new-password">
      <p class="pa-err" data-err2 hidden></p><button class="pa-go">Save password</button>
    </form>
    <button type="button" class="pa-forgot pa-back" data-back>Back to sign in</button>`);
  $('[data-back]').addEventListener('click', () => signInView());
  $<HTMLFormElement>('[data-f1]').addEventListener('submit', async (e) => {
    e.preventDefault();
    email = String(new FormData(e.target as HTMLFormElement).get('email') ?? '').trim();
    try {
      const r = await api.call<{ testCode?: string }>('lobby', 'affRequestReset', { email });
      $('[data-msg]').innerHTML = `If <b>${esc(email)}</b> has a partner account, a code is on its way. It works for 15 minutes.${r.testCode ? `<span class="pa-test">Test site: your code is <b>${esc(r.testCode)}</b></span>` : ''}`;
      $('[data-f1]').hidden = true;
      $('[data-f2]').hidden = false;
    } catch (er) {
      showErr(errMsg(er));
    }
  });
  $<HTMLFormElement>('[data-f2]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const err = $('[data-err2]');
    if (f.get('next') !== f.get('again')) return void ((err.textContent = 'The two passwords don’t match.'), (err.hidden = false));
    try {
      await api.call('lobby', 'affResetWithCode', { email, code: f.get('code'), next: f.get('next') });
      toast('Password saved. Sign in with your new password.', 'ok');
      signInView();
    } catch (er) {
      err.textContent = errMsg(er);
      err.hidden = false;
    }
  });
}
function setToken(t: string) {
  token = t;
  if (t) localStorage.setItem(KEY, t);
  else localStorage.removeItem(KEY);
}

// ------------------------------------------------------------------ signed in
async function home() {
  let d: Portal;
  try {
    d = await call<Portal>('affPortal', { days });
  } catch (er) {
    setToken('');
    return signInView(errMsg(er));
  }
  const a = d.affiliate;
  const link = `${site()}/?a=${a.code}`;
  const deal = a.deal === 'cpa' ? `$${a.cpaUsd} per first deposit of $${a.cpaMinUsd}+` : a.deal === 'hybrid' ? `${a.revsharePct}% revenue share + $${a.cpaUsd} per first deposit` : `${a.revsharePct}% revenue share`;
  const tabs: [typeof tab, string][] = [['overview', 'Overview'], ['players', 'Players'], ['banners', 'Banners'], ['profile', 'Your details']];
  app.innerHTML = `<header class="pa-top"><img src="${esc(logo())}" alt="Raw Casino"><span class="pa-tag">Partner area</span><span class="pa-me">${esc(a.name)}<small>ID ${esc(a.code)}</small></span><button class="pa-out" data-out>Sign out</button></header>
    <nav class="pa-tabs">${tabs.map(([id, l]) => `<button data-tab="${id}" class="${tab === id ? 'on' : ''}">${l}</button>`).join('')}</nav>
    <main class="pa-main" data-body></main>`;
  $('[data-out]').addEventListener('click', () => (setToken(''), signInView()));
  $$('[data-tab]').forEach((b) => b.addEventListener('click', () => ((tab = b.dataset.tab as typeof tab), void home())));
  const body = $('[data-body]');
  const s = d.stats;
  if (tab === 'overview') {
    body.innerHTML = `<section class="pa-link"><div><small>Your link</small><code>${esc(link)}</code></div><button class="pa-go sm" data-copy="${esc(link)}">Copy link</button></section>
      <div class="pa-range">${[7, 30, 90].map((x) => `<button data-days="${x}" class="${days === x ? 'on' : ''}">${x} days</button>`).join('')}</div>
      <section class="pa-kpis">
        ${[['Clicks', num(a ? s.clicks : 0), 'all time, once per browser'], ['Sign-ups', num(s.signups), `last ${d.days} days`], ['First deposits', num(s.ftds), `${num(s.cpaFtds)} count for CPA`], ['Their NGR', $u(s.ngrUsd), 'after bonuses'], ['You earned', $u(s.commissionUsd), deal]].map(([k, v, h]) => `<div class="pa-kpi"><span>${k}</span><b>${v}</b><small>${esc(h)}</small></div>`).join('')}
      </section>
      <section class="pa-card2"><h2>How you earn</h2><p>${esc(deal)}. Revenue share is worked out on what your players make after bonuses; a losing month isn’t carried over against you.</p><p class="pa-muted">${num(s.players)} players have signed up through you in total.</p></section>`;
    $$('[data-days]').forEach((b) => b.addEventListener('click', () => ((days = Number(b.dataset.days)), void home())));
  } else if (tab === 'players') {
    body.innerHTML = d.players.length
      ? `<section class="pa-card2"><h2>Your players</h2><p class="pa-muted">No names or contact details: each player has a reference only.</p>
        <table class="pa-tbl"><thead><tr><th>Player</th><th>Joined</th><th>Country</th><th>Deposited</th><th>Last seen</th><th class="r">NGR</th></tr></thead><tbody>${d.players
          .map((p) => `<tr><td class="mono">${esc(p.ref)}</td><td>${new Date(p.joined).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>${p.country ? `${flag(p.country)} ${esc(cName(p.country))}` : '—'}</td><td>${p.deposited ? '<span class="pa-yes">Yes</span>' : '<span class="pa-muted">Not yet</span>'}</td><td>${p.lastSeen ? ago(p.lastSeen) : '—'}</td><td class="r ${p.ngrUsd < 0 ? 'neg' : ''}">${$u(p.ngrUsd)}</td></tr>`)
          .join('')}</tbody></table></section>`
      : `<section class="pa-card2 pa-empty"><h2>No players yet</h2><p>Share your link: everyone who signs up through it shows here.</p><button class="pa-go sm" data-copy="${esc(link)}">Copy your link</button></section>`;
  } else if (tab === 'banners') {
    const assets = [...(d.kit.logo ? [{ title: 'Logo', image: d.kit.logo }] : []), ...(d.kit.mark ? [{ title: 'Logo mark', image: d.kit.mark }] : []), ...d.kit.banners];
    body.innerHTML = `<section class="pa-card2"><h2>Banners and logos</h2><p class="pa-muted">Use these with your link. Please don’t change the logos.</p>
      <div class="pa-kit">${assets.map((x) => `<figure><div class="pa-img"><img src="${esc(new URL('../' + x.image.replace(/^\.?\//, ''), location.href).href)}" alt="" loading="lazy"></div><figcaption><span>${esc(x.title)}</span><a href="${esc(new URL('../' + x.image.replace(/^\.?\//, ''), location.href).href)}" download>Download</a></figcaption></figure>`).join('')}</div></section>`;
  } else {
    const media = a.media?.length ? a.media : [{ label: '', url: '' }];
    const mrow = (m: { label: string; url: string }) => `<div class="pa-m"><input name="mlabel" placeholder="Twitch, YouTube, site…" maxlength="40" value="${esc(m.label)}"><input name="murl" placeholder="https://…" value="${esc(m.url)}"><button type="button" data-mx aria-label="Remove">×</button></div>`;
    body.innerHTML = `<form class="pa-card2 pa-prof" data-prof>
        <h2>Your details</h2><p class="pa-muted">Your deal and email are set by your account manager. Everything else here is yours to keep up to date.</p>
        <h3>Business</h3>
        <div class="pa-two"><label>Contact person<input name="contact" value="${esc(a.contact ?? '')}"></label><label>Company<input name="company" value="${esc(a.company ?? '')}"></label></div>
        <div class="pa-two"><label>Website<input name="website" value="${esc(a.website ?? '')}" placeholder="https://"></label><label>Country (2 letters)<input name="country" value="${esc(a.country ?? '')}" maxlength="2" placeholder="GB"></label></div>
        <div class="pa-two"><label>Registration number<input name="regNo" value="${esc(a.regNo ?? '')}"></label><label>VAT / tax ID<input name="taxId" value="${esc(a.taxId ?? '')}"></label></div>
        <label>Address<input name="address" value="${esc(a.address ?? '')}"></label>
        <h3>Where you promote us</h3>
        <div class="pa-ms" data-ms>${media.map(mrow).join('')}</div>
        <button type="button" class="pa-ghost" data-madd>Add a link</button>
        <h3>How you’re paid</h3>
        <div class="pa-two"><label>Method<select name="pmethod"><option value="crypto" ${a.payout?.method !== 'bank' ? 'selected' : ''}>Crypto</option><option value="bank" ${a.payout?.method === 'bank' ? 'selected' : ''}>Bank transfer</option></select></label><label>Currency<input name="pcur" value="${esc(a.payout?.currency ?? 'USDT')}" maxlength="12"></label></div>
        <label>Wallet address or bank details<input name="pdetails" value="${esc(a.payout?.details ?? '')}" maxlength="300"></label>
        <button class="pa-go">Save details</button>
      </form>`;
    const box = $('[data-ms]');
    $('[data-madd]').addEventListener('click', () => box.querySelectorAll('.pa-m').length < 12 && box.insertAdjacentHTML('beforeend', mrow({ label: '', url: '' })));
    box.addEventListener('click', (e) => {
      const x = (e.target as HTMLElement).closest('[data-mx]');
      if (x) box.querySelectorAll('.pa-m').length > 1 ? x.parentElement!.remove() : x.parentElement!.querySelectorAll('input').forEach((i) => (i.value = ''));
    });
    $<HTMLFormElement>('[data-prof]').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      const labels = f.getAll('mlabel').map(String), urls = f.getAll('murl').map(String);
      const g = (k: string) => String(f.get(k) ?? '');
      try {
        await call('affUpdate', { patch: { contact: g('contact'), company: g('company'), website: g('website'), country: g('country'), regNo: g('regNo'), taxId: g('taxId'), address: g('address'), media: urls.map((u, i) => ({ label: labels[i] ?? '', url: u })).filter((m) => m.url.trim()), payout: g('pdetails') ? { method: g('pmethod'), currency: g('pcur'), details: g('pdetails') } : null } });
        toast('Details saved', 'ok');
        void home();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  }
  $$('[data-copy]').forEach((b) => b.addEventListener('click', () => void navigator.clipboard?.writeText(b.dataset.copy!).then(() => toast('Link copied', 'ok'))));
}

void (async () => {
  app.innerHTML = '<div class="pa-boot"></div>';
  try {
    api = await connect('../');
  } catch (er) {
    app.innerHTML = `<main class="pa-auth"><section class="pa-card"><h1>Can’t reach the casino</h1><p class="pa-sub">${esc(errMsg(er))}</p></section></main>`;
    return;
  }
  const invite = new URLSearchParams(location.search).get('invite');
  if (invite) return inviteView(invite);
  if (token) return home();
  signInView();
})();
// keep modal imported for future pop-ups in the partner area (same look as the lobby's)
void modal;
