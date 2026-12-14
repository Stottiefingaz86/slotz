import '@fontsource-variable/outfit';
import './admin.css';
import { connect, type PlatformClient } from '../../../packages/platform/src/client.js';
import type { Agg, SafeUser, Summary } from '../../../packages/platform/src/platform.js';
import type { AuditEntry, DailyStat, GameEntry, Operator, Player, Role, Round, Settings, Tx } from '../../../packages/platform/src/types.js';
import { barChart, C, lineChart } from './charts.js';
import { $, $$, ago, dateTime, download, errMsg, esc, modal, money, mult, num, pct, shortDay, toast, usd } from './ui.js';

const M = 1_000_000;
const DAY = 86_400_000;
const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * DAY).toISOString().slice(0, 10);

let api: PlatformClient;
let me: SafeUser;
let games: GameEntry[] = [];
let operators: Operator[] = [];

const filters = { range: '30', from: daysAgo(29), to: today(), operatorId: '', gameId: '' };
const RANGES: [string, string][] = [
  ['1', 'Today'],
  ['7', '7 days'],
  ['30', '30 days'],
  ['90', '90 days'],
];

const PERMS: Record<Role, string[]> = {
  owner: ['operators:write', 'games:write', 'players:write', 'wallet:adjust', 'admins:write', 'settings:write'],
  admin: ['operators:write', 'games:write', 'players:write', 'wallet:adjust', 'settings:write'],
  finance: ['wallet:adjust'],
  support: ['players:write'],
  viewer: [],
};
const can = (p: string) => PERMS[me.role].includes(p);

const ss = {
  get: (k: string) => {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string | null) => {
    try {
      if (v === null) sessionStorage.removeItem(k);
      else sessionStorage.setItem(k, v);
    } catch {
      /* storage blocked */
    }
  },
};

const call = <T = any>(method: string, args: Record<string, unknown> = {}) => api.call<T>('admin', method, args);
const gameName = (id: string) => games.find((g) => g.id === id)?.name ?? id;
const opName = (id: string) => operators.find((o) => o.id === id)?.name ?? id;
const rtpOf = (a: Pick<Agg, 'stake' | 'win'>) => (a.stake ? a.win / a.stake : 0);
const theoOf = (a: Pick<Agg, 'stake' | 'expected'>) => (a.stake ? a.expected / a.stake : 0);
const statusPill = (s: string) => `<span class="pill s-${esc(s)}">${esc(s === 'debited' ? 'win pending' : s)}</span>`;

const ICON: Record<string, string> = {
  dashboard: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z"/>',
  games: '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M8 10v4M6 12h4M15 11h.01M17.5 13h.01"/>',
  operators: '<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/>',
  players: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  rounds: '<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.6"/><path d="M4 4v4.6h4.6M12 8v4l3 2"/>',
  reports: '<path d="M5 20V10M10 20V4M15 20v-7M20 20v-11"/>',
  audit: '<path d="M7 4h10l3 3v13H4V4z"/><path d="M8 11h8M8 15h6"/>',
  team: '<circle cx="9" cy="9" r="3.5"/><path d="M2.5 19c1-3 3.5-4.5 6.5-4.5S14.5 16 15.5 19"/><path d="M16 5.5a3 3 0 010 6M18 14.5c2 .7 3.2 2.2 3.8 4.5"/>',
  logout: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
  lobby: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};
const ic = (k: string) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k] ?? ''}</svg>`;

const NAV: [string, string, string][] = [
  ['dashboard', 'Dashboard', 'dashboard'],
  ['games', 'Games', 'games'],
  ['operators', 'Operators', 'operators'],
  ['players', 'Players', 'players'],
  ['rounds', 'Rounds', 'rounds'],
  ['reports', 'Reports', 'reports'],
  ['audit', 'Audit log', 'audit'],
  ['team', 'Team & settings', 'team'],
];

// ------------------------------------------------------------------ login

function loginView(err = '') {
  const demo = api.kind === 'browser';
  $('#app').innerHTML = `<div class="login">
    <form class="login-card" data-login>
      <div class="brand"><img class="logo" src="../brand/slotzi-120.png" alt="Slotzi"><span class="muted">back office</span></div>
      <h1>Sign in</h1>
      <label>Email<input name="email" type="email" autocomplete="username" required value="${demo ? 'owner@slotzi.dev' : ''}"></label>
      <label>Password<input name="password" type="password" autocomplete="current-password" required value="${demo ? 'demo' : ''}"></label>
      ${err ? `<div class="err">${esc(err)}</div>` : ''}
      <button class="btn gold" type="submit">Sign in</button>
      ${demo ? `<p class="muted small">Demo accounts (password <b>demo</b>): owner@, finance@, support@, viewer@slotzi.dev. Each role sees what it's allowed to change.</p>` : ''}
    </form></div>`;
  $('[data-login]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    try {
      const r = await api.call<{ token: string; user: SafeUser }>('admin', 'login', { email: f.get('email'), password: f.get('password') });
      api.token = r.token;
      ss.set('sm.adm', r.token);
      me = r.user;
      await start();
    } catch (er) {
      loginView(errMsg(er) === 'UNAUTHORIZED' ? 'Wrong email or password' : errMsg(er));
    }
  });
}

// ------------------------------------------------------------------ layout + router

function layout() {
  $('#app').innerHTML = `
  <aside class="nav">
    <div class="brand"><img class="logo" src="../brand/slotzi-120.png" alt="Slotzi"></div>
    <nav>${NAV.map(([id, label, i]) => `<a href="#/${id}" data-nav="${id}">${ic(i)}<span>${label}</span></a>`).join('')}</nav>
    <div class="nav-foot">
      <a href="../" class="navlink">${ic('lobby')}<span>Open lobby</span></a>
      <div class="me"><span class="av">${esc(me.name.slice(0, 1))}</span><span><b>${esc(me.name)}</b><small>${esc(me.role)}</small></span><button data-logout aria-label="Sign out" title="Sign out">${ic('logout')}</button></div>
    </div>
  </aside>
  <div class="body">
    <header class="bar">
      <button class="menu-btn" data-menu aria-label="Menu">${ic('menu')}</button>
      <h1 data-title></h1>
      ${api.kind === 'browser' ? '<span class="demo-flag" title="Seeded demo activity, stored in this browser">Demo data · in-browser RGS</span>' : '<span class="demo-flag live">Live · RGS server</span>'}
    </header>
    <div class="filters" data-filters></div>
    <main class="page" data-page></main>
  </div>`;
  $('[data-logout]').addEventListener('click', async () => {
    await call('logout').catch(() => undefined);
    ss.set('sm.adm', null);
    api.token = undefined;
    loginView();
  });
  $('[data-menu]').addEventListener('click', () => document.body.classList.toggle('nav-open'));
}

function filterBar(show: { ops?: boolean; games?: boolean }) {
  const host = $('[data-filters]');
  host.innerHTML = `
    <div class="seg">${RANGES.map(([k, l]) => `<button data-range="${k}" class="${filters.range === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${show.ops ? `<select data-f="operatorId" aria-label="Operator"><option value="">All operators</option>${operators.map((o) => `<option value="${esc(o.id)}" ${filters.operatorId === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>` : ''}
    ${show.games ? `<select data-f="gameId" aria-label="Game"><option value="">All games</option>${games.map((g) => `<option value="${esc(g.id)}" ${filters.gameId === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>` : ''}
    <span class="range-label muted">${shortDay(filters.from)} – ${shortDay(filters.to)}</span>`;
  host.style.display = '';
  host.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-range]');
    if (!b) return;
    filters.range = b.dataset.range!;
    filters.from = daysAgo(Number(filters.range) - 1);
    filters.to = today();
    void route();
  };
  host.onchange = (e) => {
    const s = e.target as HTMLSelectElement;
    (filters as Record<string, string>)[s.dataset.f!] = s.value;
    void route();
  };
}

async function route() {
  const [path, query] = (location.hash.slice(2) || 'dashboard').split('?');
  const [page, id] = path!.split('/');
  const q = new URLSearchParams(query);
  document.body.classList.remove('nav-open');
  $$('.modal').forEach((m) => m.remove());
  $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === page));
  $('[data-filters]').style.display = 'none';
  const host = $('[data-page]');
  host.classList.add('loading');
  try {
    if (page === 'dashboard') await dashboard();
    else if (page === 'games') await gamesPage();
    else if (page === 'operators') await (id ? operatorPage(id) : operatorsPage());
    else if (page === 'players') await (id ? playerPage(decodeURIComponent(id)) : playersPage(q));
    else if (page === 'rounds') await roundsPage(q);
    else if (page === 'reports') await reportsPage();
    else if (page === 'audit') await auditPage();
    else if (page === 'team') await teamPage();
    else await dashboard();
  } catch (e) {
    host.innerHTML = `<div class="card empty">Could not load: ${esc(errMsg(e))}</div>`;
  } finally {
    host.classList.remove('loading');
  }
}

const title = (t: string) => ($('[data-title]').textContent = t);
const page = (html: string) => ($('[data-page]').innerHTML = html);

// ------------------------------------------------------------------ dashboard

function delta(cur: number, prev: number, goodUp = true) {
  if (!prev) return '<span class="delta muted">no prior data</span>';
  const d = (cur - prev) / Math.abs(prev);
  const up = d >= 0;
  const good = up === goodUp;
  return `<span class="delta ${good ? 'good' : 'bad'}">${up ? '▲' : '▼'} ${Math.abs(d * 100).toFixed(1)}%<small> vs prior</small></span>`;
}

async function dashboard() {
  title('Dashboard');
  filterBar({ ops: true, games: true });
  const d = await call<{ summary: Summary; previous: Agg; games: GameEntry[]; recent: Round[]; bigWins: Round[]; issues: Round[]; settings: Settings }>('dashboard', { from: filters.from, to: filters.to, operatorId: filters.operatorId || undefined, gameId: filters.gameId || undefined });
  const t = d.summary.totals;
  const p = d.previous;
  const rtp = rtpOf(t);
  const theo = theoOf(t);
  page(`
    ${d.issues.length ? `<div class="alert"><b>${d.issues.length} round${d.issues.length > 1 ? 's' : ''} need attention</b><span>Wins waiting on an operator wallet. They retry automatically every 15 s.</span><a href="#/rounds?status=debited" class="btn sm ghost">Review</a>${can('wallet:adjust') ? '<button class="btn sm gold" data-retry>Retry now</button>' : ''}</div>` : ''}
    <section class="kpis">
      <div class="kpi hero-kpi"><span>GGR</span><b>${usd(t.ggr, true)}</b>${delta(t.ggr, p.ggr)}<small class="muted">Stakes minus wins, USD-equivalent</small></div>
      <div class="kpi"><span>Turnover</span><b>${usd(t.stake, true)}</b>${delta(t.stake, p.stake)}</div>
      <div class="kpi"><span>Rounds</span><b>${num(t.rounds, true)}</b>${delta(t.rounds, p.rounds)}</div>
      <div class="kpi"><span>Active players</span><b>${num(t.players)}</b>${delta(t.players, p.players)}</div>
      <div class="kpi"><span>Realised RTP</span><b>${pct(rtp)}</b><span class="delta ${Math.abs(rtp - theo) < 0.02 ? 'muted' : rtp > theo ? 'bad' : 'good'}">theoretical ${pct(theo)}</span></div>
      <div class="kpi"><span>Big wins</span><b>${num(t.bigWins)}</b><span class="delta muted">≥ ${d.settings.bigWinX}× bet</span></div>
    </section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>GGR by day</h2><span class="legend"><i style="background:${C.pos}"></i>Operator profit<i style="background:${C.neg}"></i>Player profit</span></div><div class="chart" data-ggr></div></div>
      <div class="card"><div class="card-h"><h2>RTP by day</h2><span class="legend"><i class="ln" style="border-color:${C.pos}"></i>Realised<i class="ln dash" style="border-color:${C.ref}"></i>Theoretical</span></div><div class="chart" data-rtp></div></div>
    </section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>By game</h2><a href="#/reports" class="muted small">Full report →</a></div>${aggTable(d.summary.byGame.map((g) => ({ ...g, name: gameName(g.gameId), href: `#/games` })), t.stake)}</div>
      <div class="card"><div class="card-h"><h2>By operator</h2><a href="#/operators" class="muted small">Operators →</a></div>${aggTable(d.summary.byOperator.map((o) => ({ ...o, name: opName(o.operatorId), href: `#/operators/${o.operatorId}` })), t.stake)}</div>
    </section>
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Live rounds</h2><a href="#/rounds" class="muted small">All rounds →</a></div>${roundsTable(d.recent.slice(0, 10), true)}</div>
      <div class="card"><div class="card-h"><h2>Big wins</h2><span class="muted small">latest</span></div>${d.bigWins.length ? roundsTable(d.bigWins.slice(0, 10), true) : '<div class="empty small">No big wins in recent rounds.</div>'}</div>
    </section>`);
  const fx = (v: number) => usd(v, true);
  barChart($('[data-ggr]'), d.summary.byDay.map((x) => ({ label: shortDay(x.day), value: x.ggr, sub: `${num(x.rounds)} rounds · turnover ${usd(x.stake, true)}` })), { fmt: (v) => usd(v), axisFmt: fx, name: 'GGR' });
  lineChart(
    $('[data-rtp]'),
    d.summary.byDay.map((x) => shortDay(x.day)),
    [
      { name: 'Realised', values: d.summary.byDay.map((x) => (x.stake ? (x.win / x.stake) * 100 : null)), color: C.pos },
      { name: 'Theoretical', values: d.summary.byDay.map((x) => (x.stake ? (x.expected / x.stake) * 100 : null)), color: C.ref, dashed: true },
    ],
    { fmt: (v) => `${v.toFixed(1)}%`, name: 'RTP by day', pad: 2 },
  );
  $('[data-retry]')?.addEventListener('click', async () => {
    const r = await call<{ paid: number; pending: number }>('retryPending');
    toast(r.paid ? `Paid ${r.paid} of ${r.pending}` : 'Wallet still not answering. Will keep retrying.', r.paid ? 'ok' : 'info');
    void route();
  });
  bindRoundClicks();
}

function aggTable(rows: (Agg & { name: string; href: string })[], totalStake: number) {
  if (!rows.length) return '<div class="empty small">No activity in this range.</div>';
  return `<table class="tbl"><thead><tr><th>Name</th><th class="r">Turnover</th><th class="r">GGR</th><th class="r">RTP</th><th class="r">Rounds</th></tr></thead><tbody>
    ${rows
      .map(
        (r) => `<tr><td><a href="${r.href}" class="lnk">${esc(r.name)}</a><div class="share"><i style="width:${totalStake ? Math.max(2, (r.stake / totalStake) * 100) : 0}%"></i></div></td>
        <td class="r num">${usd(r.stake, true)}</td><td class="r num ${r.ggr < 0 ? 'neg' : ''}">${usd(r.ggr, true)}</td><td class="r num">${pct(rtpOf(r))}</td><td class="r num">${num(r.rounds, true)}</td></tr>`,
      )
      .join('')}</tbody></table>`;
}

function roundsTable(rows: Round[], compact = false) {
  if (!rows.length) return '<div class="empty small">No rounds.</div>';
  return `<table class="tbl click"><thead><tr><th>Time</th>${compact ? '' : '<th>Round</th><th>Operator</th>'}<th>Game</th><th>Player</th><th class="r">Bet</th><th class="r">Win</th><th class="r">×</th>${compact ? '' : '<th>Status</th>'}</tr></thead><tbody>
    ${rows
      .map(
        (r) => `<tr data-round="${esc(r.id)}"><td class="muted nowrap">${compact ? ago(r.createdAt) : dateTime(r.createdAt)}</td>${compact ? '' : `<td class="mono">${esc(r.id.slice(0, 14))}…</td><td>${esc(opName(r.operatorId))}</td>`}
        <td>${esc(gameName(r.gameId))}${r.mode !== 'base' ? ' <span class="pill buy">buy</span>' : ''}</td><td class="mono small">${esc(r.playerId.split(':')[1] ?? r.playerId)}</td>
        <td class="r num">${money(r.stake, r.currency)}</td><td class="r num ${r.win > r.stake ? 'pos' : ''}">${money(r.win, r.currency)}</td><td class="r num">${mult(r.payoutX)}</td>${compact ? '' : `<td>${statusPill(r.status)}</td>`}</tr>`,
      )
      .join('')}</tbody></table>`;
}

function bindRoundClicks() {
  $('[data-page]').onclick = (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>('[data-round]');
    if (tr && !(e.target as HTMLElement).closest('a')) void roundModal(tr.dataset.round!);
  };
}

// ------------------------------------------------------------------ round detail

async function roundModal(id: string) {
  const { round: r, txs } = await call<{ round: Round; txs: Tx[] }>('round', { id });
  const { panel } = modal(
    `<span class="kicker">Round</span><h2 class="mono">${esc(r.id)}</h2>
    <dl class="dl">
      ${[
        ['Game', `${esc(gameName(r.gameId))} · ${r.mode === 'base' ? 'Base' : r.mode === 'bonusBuy' ? 'Bonus buy' : `Buy · ${r.mode}`}`],
        ['Operator', esc(opName(r.operatorId))],
        ['Player', `<a class="lnk" href="#/players/${encodeURIComponent(r.playerId)}">${esc(r.playerId)}</a>`],
        ['Status', statusPill(r.status) + (r.error ? ` <span class="muted small">${esc(r.error)}</span>` : '')],
        ['Time', dateTime(r.createdAt)],
        ['Bet', money(r.bet, r.currency)],
        ['Stake', money(r.stake, r.currency)],
        ['Win', `${money(r.win, r.currency)} · ${mult(r.payoutX)}`],
        ['Book', `#${r.bookId} · RTP variant ${esc(r.rtpVariant)}`],
        ['Server seed hash', `<code>${esc(r.serverSeedHash)}</code>`],
        ['Client seed · nonce', `<code>${esc(r.clientSeed)}</code> · ${r.nonce}`],
        ['Ticket', `<code>${r.ticket}</code>`],
      ]
        .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
        .join('')}
    </dl>
    <h3>Wallet transactions</h3>
    <table class="tbl"><thead><tr><th>Tx</th><th>Type</th><th class="r">Amount</th><th>Status</th></tr></thead><tbody>
    ${txs.map((t) => `<tr><td class="mono small">${esc(t.id)}</td><td>${esc(t.type)}</td><td class="r num">${money(t.amount, t.currency)}</td><td>${statusPill(t.status)}${t.error ? ` <span class="muted small">${esc(t.error)}</span>` : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No transactions (fun mode)</td></tr>'}
    </tbody></table>
    <div class="row-btns"><button class="btn gold sm" data-replay>Replay round</button><button class="btn ghost sm" data-verify>Verify fairness</button></div>
    <div data-vres></div>`,
    { wide: true },
  );
  panel.querySelector('[data-replay]')!.addEventListener('click', async () => {
    const { launchUrl } = await call<{ launchUrl: string }>('replayUrl', { id });
    window.open(launchUrl, '_blank');
  });
  panel.querySelector('[data-verify]')!.addEventListener('click', async () => {
    const v = await call<{ ok: boolean; reason?: string; ticket?: number; bookId?: number; revealed: boolean; serverSeed?: string }>('verifyRound', { id });
    panel.querySelector('[data-vres]')!.innerHTML = v.ok
      ? `<div class="vres ok"><b>✓ Verified.</b> Recomputed ticket ${v.ticket} selects book #${v.bookId}, the one that was paid. ${v.revealed ? `Seed was revealed to the player: <code>${esc(v.serverSeed)}</code>` : 'Checked against the active server seed (not revealed to the player yet).'}</div>`
      : `<div class="vres bad"><b>✗ ${esc(v.reason ?? 'Mismatch')}</b></div>`;
  });
}

// ------------------------------------------------------------------ games

async function gamesPage() {
  title('Games');
  const s = await call<Summary>('summary', { from: daysAgo(29), to: today() });
  games = await call<GameEntry[]>('games');
  const by = new Map(s.byGame.map((g) => [g.gameId, g]));
  page(`<div class="game-list">${games
    .map((g) => {
      const a = by.get(g.id);
      return `<div class="card game-row">
        <div class="g-art">${g.thumb ? `<img src="../${esc(g.thumb)}" alt="">` : `<div class="g-gen">${esc(g.name)}</div>`}</div>
        <div class="g-main">
          <div class="g-title"><h2>${esc(g.name)}</h2>${statusPill(g.status)}</div>
          <p class="muted">${esc(g.description)}</p>
          <div class="facts">
            <span><small>RTP</small>${Object.entries(g.rtpVariants).map(([k, v]) => `${pct(v)}<em>${esc(k)}</em>`).join(' ')}</span>
            <span><small>Volatility</small>${esc(g.volatility)}</span><span><small>Max win</small>${mult(g.maxWinX)}</span>
            <span><small>Grid</small>${esc(g.grid)}</span><span><small>Bonus buy</small>${g.bonusBuyCost ? g.bonusBuyCost + '×' : '—'}</span><span><small>Released</small>${esc(g.releasedAt)}</span>
          </div>
        </div>
        <div class="g-stats">
          <div><small>Turnover 30d</small><b>${usd(a?.stake ?? 0, true)}</b></div>
          <div><small>GGR 30d</small><b class="${(a?.ggr ?? 0) < 0 ? 'neg' : ''}">${usd(a?.ggr ?? 0, true)}</b></div>
          <div><small>Realised RTP</small><b>${a ? pct(rtpOf(a)) : '—'}</b></div>
          <div><small>Rounds</small><b>${num(a?.rounds ?? 0, true)}</b></div>
          ${can('games:write') ? `<label class="g-status">Status<select data-gstatus="${esc(g.id)}">${['live', 'development', 'disabled'].map((x) => `<option ${x === g.status ? 'selected' : ''}>${x}</option>`).join('')}</select></label>` : ''}
          <a class="btn ghost sm" href="../${esc(g.url)}" target="_blank">Open demo</a>
        </div>
      </div>`;
    })
    .join('')}</div>
    <p class="muted small">Disabling a game stops new sessions and spins for every operator straight away. Per-operator switches are on each operator's page.</p>`);
  $$<HTMLSelectElement>('[data-gstatus]').forEach((sel) =>
    sel.addEventListener('change', async () => {
      try {
        await call('updateGame', { id: sel.dataset.gstatus, patch: { status: sel.value } });
        toast(`${gameName(sel.dataset.gstatus!)} is now ${sel.value}`, 'ok');
        void gamesPage();
      } catch (e) {
        toast(errMsg(e), 'err');
      }
    }),
  );
}

// ------------------------------------------------------------------ operators

async function operatorsPage() {
  title('Operators');
  operators = await call<Operator[]>('operators');
  const s = await call<Summary>('summary', { from: daysAgo(29), to: today() });
  const by = new Map(s.byOperator.map((o) => [o.operatorId, o]));
  page(`
    <div class="page-h"><p class="muted">Casinos integrated with the RGS. Each gets API credentials, a wallet connection, limits and its own game settings.</p>${can('operators:write') ? '<button class="btn gold sm" data-new-op>New operator</button>' : ''}</div>
    <div class="card"><table class="tbl click"><thead><tr><th>Operator</th><th>Wallet</th><th>Currencies</th><th>Status</th><th class="r">Turnover 30d</th><th class="r">GGR 30d</th><th class="r">Players 30d</th></tr></thead><tbody>
    ${operators
      .map((o) => {
        const a = by.get(o.id);
        return `<tr data-href="#/operators/${esc(o.id)}"><td><b>${esc(o.name)}</b><div class="mono small muted">${esc(o.id)}</div></td><td>${o.walletMode === 'seamless' ? 'Seamless' : 'Internal ledger'}</td><td>${o.currencies.map((c) => `<span class="pill">${esc(c)}</span>`).join(' ')}</td><td>${statusPill(o.status)}</td>
        <td class="r num">${usd(a?.stake ?? 0, true)}</td><td class="r num ${(a?.ggr ?? 0) < 0 ? 'neg' : ''}">${usd(a?.ggr ?? 0, true)}</td><td class="r num">${num(a?.players ?? 0)}</td></tr>`;
      })
      .join('')}</tbody></table></div>`);
  $('[data-page]').onclick = (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>('[data-href]');
    if (tr) location.hash = tr.dataset.href!;
  };
  $('[data-new-op]')?.addEventListener('click', newOperator);
}

function newOperator() {
  const { panel, close } = modal(`<span class="kicker">New operator</span><h2>Add a casino</h2>
    <form class="form" data-f>
      <label>Name<input name="name" required placeholder="Northstar Casino"></label>
      <label>Operator id<input name="id" required pattern="[a-z0-9-]{2,32}" placeholder="northstar"><small>Lowercase, used in API calls</small></label>
      <label>Wallet<select name="walletMode"><option value="seamless">Seamless (operator holds funds)</option><option value="internal">Internal ledger (we hold balances)</option></select></label>
      <label>Wallet URL<input name="walletUrl" placeholder="https://wallet.casino.example/slotzi"></label>
      <label>Currencies<input name="currencies" value="USDT, BTC"></label>
      <button class="btn gold" type="submit">Create</button>
    </form>`);
  panel.querySelector('[data-f]')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    try {
      const op = await call<Operator>('createOperator', {
        input: { id: String(f.get('id')), name: String(f.get('name')), walletMode: f.get('walletMode'), walletUrl: String(f.get('walletUrl') || '') || undefined, currencies: String(f.get('currencies')).split(',').map((c) => c.trim().toUpperCase()).filter(Boolean) },
      });
      close();
      secretModal(op, true);
      location.hash = `#/operators/${op.id}`;
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

function secretModal(op: Operator, created = false) {
  modal(`<span class="kicker">${created ? 'Operator created' : 'Secret rotated'}</span><h2>API credentials</h2>
    <p>Copy the secret now: it is shown once. The operator signs every request with it (HMAC-SHA256), and we sign our wallet calls to them with it.</p>
    <dl class="dl"><dt>Operator id</dt><dd><code>${esc(op.id)}</code></dd><dt>API key</dt><dd><code>${esc(op.apiKey)}</code></dd><dt>Secret</dt><dd><code class="secret">${esc(op.secret)}</code></dd></dl>`);
}

async function operatorPage(id: string) {
  const op = await call<Operator>('operator', { id });
  games = await call<GameEntry[]>('games');
  title(op.name);
  const w = can('operators:write');
  const dis = w ? '' : 'disabled';
  const s = await call<Summary>('summary', { from: daysAgo(29), to: today(), operatorId: id });
  page(`
    <a href="#/operators" class="back muted">← Operators</a>
    <section class="kpis four">
      <div class="kpi"><span>GGR 30d</span><b>${usd(s.totals.ggr, true)}</b></div>
      <div class="kpi"><span>Turnover 30d</span><b>${usd(s.totals.stake, true)}</b></div>
      <div class="kpi"><span>Realised RTP</span><b>${pct(rtpOf(s.totals))}</b></div>
      <div class="kpi"><span>Players 30d</span><b>${num(s.totals.players)}</b></div>
    </section>
    <section class="cols2">
      <form class="card form" data-opf>
        <div class="card-h"><h2>Settings</h2>${statusPill(op.status)}</div>
        <label>Name<input name="name" value="${esc(op.name)}" ${dis}></label>
        <label>Status<select name="status" ${dis}><option value="active" ${op.status === 'active' ? 'selected' : ''}>Active</option><option value="suspended" ${op.status === 'suspended' ? 'selected' : ''}>Suspended (no new spins)</option></select></label>
        <label>Wallet<select name="walletMode" ${dis}><option value="seamless" ${op.walletMode === 'seamless' ? 'selected' : ''}>Seamless</option><option value="internal" ${op.walletMode === 'internal' ? 'selected' : ''}>Internal ledger</option></select></label>
        <label>Wallet URL<input name="walletUrl" value="${esc(op.walletUrl ?? '')}" ${dis}></label>
        <label>Currencies<input name="currencies" value="${esc(op.currencies.join(', '))}" ${dis}></label>
        <label>IP allow-list<input name="ipAllow" value="${esc(op.ipAllow.join(', '))}" placeholder="any" ${dis}><small>Operator API calls from other addresses are refused</small></label>
        <div class="trio">
          <label>Min bet (USD)<input name="minBet" type="number" step="0.01" value="${op.limits.minBet / M}" ${dis}></label>
          <label>Max bet (USD)<input name="maxBet" type="number" step="0.01" value="${op.limits.maxBet / M}" ${dis}></label>
          <label>Max win ×<input name="maxWinX" type="number" step="1" value="${op.limits.maxWinX}" ${dis}><small>0 = game maximum</small></label>
          <label>Max win per round (USD)<input name="maxWin" type="number" step="1" value="${(op.limits.maxWin ?? 0) / M}" ${dis}><small>Largest payout of any one round, any game. 0 = no cap</small></label>
        </div>
        ${w ? '<button class="btn gold sm" type="submit">Save changes</button>' : ''}
      </form>
      <div class="stack">
        <div class="card">
          <div class="card-h"><h2>API credentials</h2>${w ? '<button class="btn ghost sm" data-rotate>Rotate secret</button>' : ''}</div>
          <dl class="dl"><dt>Operator id</dt><dd><code>${esc(op.id)}</code></dd><dt>API key</dt><dd><code>${esc(op.apiKey)}</code></dd><dt>Secret</dt><dd><code>${esc(op.secret.slice(0, 6))}…${esc(op.secret.slice(-4))}</code></dd></dl>
        </div>
        <div class="card">
          <div class="card-h"><h2>Integration</h2><span class="muted small">launch a game</span></div>
          <pre class="code">POST /v1/sessions
X-Operator-Id: ${esc(op.id)}
X-Timestamp: &lt;ms&gt;
X-Signature: hex(HMAC_SHA256(secret, ts + "." + body))

{ "playerId": "p-123", "gameId": "thunder-herd",
  "currency": "${esc(op.currencies[0] ?? 'USDT')}", "lobbyUrl": "https://…" }
→ { "launchUrl": "…/games/thunder-herd/?session=…" }</pre>
          <p class="muted small">Wallet: we POST <code>balance · debit · credit · rollback</code> to <code>${esc(op.walletUrl ?? 'the wallet URL')}</code>, signed the same way; the tx id is stable across retries.</p>
        </div>
        ${w ? `<form class="card form wc" data-wc>
          <div class="card-h"><h2>Wallet check</h2><span class="muted small">run before go-live</span></div>
          <p class="muted small">Runs our go-live tests against the operator's wallet with their secret: signatures, replay protection, idempotent bets, wins and rollbacks, insufficient funds, precision and speed. Moves 0.01 amounts on a test player and reverses them.</p>
          <label>Wallet URL<input name="wcUrl" value="${esc(op.walletUrl ?? '')}" placeholder="https://wallet.casino.example/slotzi"><small>Try <code>sandbox://reference</code> (correct) or <code>sandbox://naive</code> (common mistakes)</small></label>
          <div class="duo">
            <label>Test player<input name="wcPlayer" value="test-player-1"></label>
            <label>Currency<select name="wcCur">${op.currencies.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label>
          </div>
          <button class="btn gold sm" type="submit" data-wc-go>Run wallet check</button>
          <div class="wc-out" data-wc-out></div>
        </form>` : ''}
      </div>
    </section>
    <div class="card"><div class="card-h"><h2>Games for ${esc(op.name)}</h2><span class="muted small">changes apply to new spins immediately</span></div>
      <table class="tbl"><thead><tr><th>Game</th><th>Enabled</th><th>RTP variant</th><th>Bonus buy</th></tr></thead><tbody>
      ${games
        .map((g) => {
          const cfg = op.games[g.id] ?? { enabled: true, rtpVariant: Object.keys(g.rtpVariants)[0], bonusBuy: true };
          return `<tr><td><b>${esc(g.name)}</b> ${g.status !== 'live' ? statusPill(g.status) : ''}</td>
          <td><label class="sw"><input type="checkbox" data-og="${esc(g.id)}" data-k="enabled" ${cfg.enabled ? 'checked' : ''} ${dis}><i></i></label></td>
          <td><select data-og="${esc(g.id)}" data-k="rtpVariant" ${dis}>${Object.entries(g.rtpVariants).map(([k, v]) => `<option value="${esc(k)}" ${k === cfg.rtpVariant ? 'selected' : ''}>${pct(v)}</option>`).join('')}</select></td>
          <td>${g.bonusBuyCost ? `<label class="sw"><input type="checkbox" data-og="${esc(g.id)}" data-k="bonusBuy" ${cfg.bonusBuy ? 'checked' : ''} ${dis}><i></i></label>` : '<span class="muted">—</span>'}</td></tr>`;
        })
        .join('')}</tbody></table></div>`);
  $('[data-opf]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const list = (k: string) => String(f.get(k) ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    try {
      await call('updateOperator', {
        id,
        patch: {
          name: f.get('name'),
          status: f.get('status'),
          walletMode: f.get('walletMode'),
          walletUrl: String(f.get('walletUrl') || '') || undefined,
          currencies: list('currencies').map((c) => c.toUpperCase()),
          ipAllow: list('ipAllow'),
          limits: { minBet: Math.round(Number(f.get('minBet')) * M), maxBet: Math.round(Number(f.get('maxBet')) * M), maxWinX: Number(f.get('maxWinX')), maxWin: Math.round(Number(f.get('maxWin') || 0) * M) },
        },
      });
      toast('Saved', 'ok');
      operators = await call<Operator[]>('operators');
      void operatorPage(id);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
  document.querySelector('[data-wc]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const out = $('[data-wc-out]');
    const btn = $<HTMLButtonElement>('[data-wc-go]');
    btn.disabled = true;
    out.innerHTML = '<p class="muted small">Running…</p>';
    try {
      const r = await call<{ ok: boolean; passed: number; warned: number; failed: number; ms: number; results: { id: string; name: string; status: 'pass' | 'warn' | 'fail'; detail: string; ms?: number }[] }>('walletCheck', {
        id, walletUrl: String(f.get('wcUrl') || ''), playerId: String(f.get('wcPlayer') || ''), currency: String(f.get('wcCur') || ''),
      });
      out.innerHTML = `<div class="wc-sum ${r.ok ? 'ok' : 'bad'}"><b>${r.ok ? 'Ready' : 'Not ready'}</b><span>${r.passed} passed · ${r.warned} warnings · ${r.failed} failed</span></div>
        <ul class="wc-list">${r.results.map((x) => `<li class="${x.status}"><i>${x.status === 'pass' ? '✓' : x.status === 'warn' ? '!' : '✗'}</i><div><b>${esc(x.name)}</b><small>${esc(x.detail)}</small></div></li>`).join('')}</ul>`;
    } catch (er) {
      out.innerHTML = `<p class="small" style="color:var(--bad,#ff6b6b)">${esc(errMsg(er))}</p>`;
    } finally {
      btn.disabled = false;
    }
  });
  $$<HTMLInputElement | HTMLSelectElement>('[data-og]').forEach((inp) =>
    inp.addEventListener('change', async () => {
      const v = inp instanceof HTMLInputElement && inp.type === 'checkbox' ? inp.checked : inp.value;
      try {
        await call('setOperatorGame', { id, gameId: inp.dataset.og, cfg: { [inp.dataset.k!]: v } });
        toast(`${gameName(inp.dataset.og!)}: ${inp.dataset.k} updated`, 'ok');
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    }),
  );
  $('[data-rotate]')?.addEventListener('click', async () => {
    if (!confirm('Rotate the API secret? The operator must switch to the new secret; requests signed with the old one stop working.')) return;
    secretModal(await call<Operator>('rotateSecret', { id }));
  });
}

// ------------------------------------------------------------------ players

async function playersPage(q: URLSearchParams) {
  title('Players');
  const search = q.get('q') ?? '';
  const op = q.get('op') ?? '';
  const off = Number(q.get('o') ?? 0);
  const r = await call<{ total: number; rows: Player[] }>('players', { q: search || undefined, operatorId: op || undefined, limit: 50, offset: off });
  page(`
    <form class="toolbar" data-ps>
      <input name="q" placeholder="Search player id" value="${esc(search)}">
      <select name="op"><option value="">All operators</option>${operators.map((o) => `<option value="${esc(o.id)}" ${o.id === op ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>
      <button class="btn ghost sm">Search</button><span class="muted small">${num(r.total)} players</span>
    </form>
    <div class="card"><table class="tbl click"><thead><tr><th>Player</th><th>Operator</th><th>Currency</th><th>Country</th><th>First seen</th><th>Last seen</th><th>Status</th></tr></thead><tbody>
    ${r.rows.map((p) => `<tr data-href="#/players/${encodeURIComponent(p.id)}"><td class="mono">${esc(p.externalId)}</td><td>${esc(opName(p.operatorId))}</td><td>${esc(p.currency)}</td><td>${esc(p.country ?? '—')}</td><td class="muted">${new Date(p.createdAt).toLocaleDateString('en-GB')}</td><td class="muted">${ago(p.lastSeenAt)}</td><td>${p.blocked ? statusPill('blocked') : statusPill('active')}</td></tr>`).join('')}
    </tbody></table>
    ${pager(r.total, off, (o) => `#/players?q=${encodeURIComponent(search)}&op=${op}&o=${o}`)}</div>`);
  $('[data-ps]').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    location.hash = `#/players?q=${encodeURIComponent(String(f.get('q')))}&op=${f.get('op')}`;
  });
  $('[data-page]').onclick = (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>('[data-href]');
    if (tr) location.hash = tr.dataset.href!;
  };
}

function pager(total: number, off: number, href: (o: number) => string, size = 50) {
  if (total <= size) return '';
  return `<div class="pager">${off > 0 ? `<a class="btn ghost sm" href="${href(Math.max(0, off - size))}">← Newer</a>` : ''}<span class="muted small">${off + 1}–${Math.min(total, off + size)} of ${num(total)}</span>${off + size < total ? `<a class="btn ghost sm" href="${href(off + size)}">Older →</a>` : ''}</div>`;
}

async function playerPage(id: string) {
  const d = await call<{ player: Player; walletMode: string; balance: number | null; stats: { rounds: number; stake: number; win: number; net: number; best: number }; rounds: Round[] }>('player', { id });
  const p = d.player;
  title(p.externalId);
  page(`
    <a href="#/players" class="back muted">← Players</a>
    <section class="kpis five">
      <div class="kpi"><span>Balance</span><b>${d.balance == null ? '—' : money(d.balance, p.currency)}</b><span class="delta muted">${d.walletMode === 'seamless' ? 'held by operator' : 'internal ledger'}</span></div>
      <div class="kpi"><span>Rounds (recent)</span><b>${num(d.stats.rounds)}</b></div>
      <div class="kpi"><span>Staked</span><b>${money(d.stats.stake, p.currency)}</b></div>
      <div class="kpi"><span>Net for player</span><b class="${d.stats.net < 0 ? 'neg' : 'pos'}">${money(d.stats.net, p.currency)}</b></div>
      <div class="kpi"><span>Best win</span><b>${mult(d.stats.best)}</b></div>
    </section>
    <div class="card">
      <div class="card-h"><h2>Profile</h2><div class="row-btns">
        ${can('wallet:adjust') && d.walletMode === 'internal' ? '<button class="btn ghost sm" data-adjust>Adjust balance</button>' : ''}
        ${can('players:write') ? `<button class="btn sm ${p.blocked ? 'gold' : 'danger'}" data-block>${p.blocked ? 'Unblock player' : 'Block player'}</button>` : ''}
      </div></div>
      <dl class="dl cols"><dt>Player id</dt><dd class="mono">${esc(p.id)}</dd><dt>Operator</dt><dd>${esc(opName(p.operatorId))}</dd><dt>Currency</dt><dd>${esc(p.currency)}</dd><dt>Country</dt><dd>${esc(p.country ?? '—')}</dd><dt>First seen</dt><dd>${dateTime(p.createdAt)}</dd><dt>Last seen</dt><dd>${dateTime(p.lastSeenAt)}</dd><dt>Status</dt><dd>${p.blocked ? statusPill('blocked') : statusPill('active')}</dd></dl>
    </div>
    <div class="card"><div class="card-h"><h2>Rounds</h2><span class="muted small">latest ${d.rounds.length}</span></div>${roundsTable(d.rounds)}</div>`);
  bindRoundClicks();
  $('[data-block]')?.addEventListener('click', async () => {
    await call('setPlayerBlocked', { id, blocked: !p.blocked });
    toast(p.blocked ? 'Player unblocked' : 'Player blocked: no further real-money spins', 'ok');
    void playerPage(id);
  });
  $('[data-adjust]')?.addEventListener('click', () => {
    const { panel, close } = modal(`<span class="kicker">Wallet</span><h2>Adjust balance</h2>
      <form class="form" data-adj><label>Amount (${esc(p.currency)})<input name="amount" type="number" step="0.01" required placeholder="50 or -20"></label>
      <label>Reason<input name="reason" required placeholder="Goodwill credit, ticket #123"></label><button class="btn gold">Apply</button></form>`);
    panel.querySelector('[data-adj]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      try {
        await call('adjustBalance', { id, currency: p.currency, amount: Math.round(Number(f.get('amount')) * M), reason: f.get('reason') });
        close();
        toast('Balance adjusted and logged', 'ok');
        void playerPage(id);
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
}

// ------------------------------------------------------------------ rounds

async function roundsPage(q: URLSearchParams) {
  title('Rounds');
  const args = { id: q.get('id') || undefined, operatorId: q.get('op') || undefined, gameId: q.get('game') || undefined, status: q.get('status') || undefined, minX: q.get('minx') ? Number(q.get('minx')) : undefined, offset: Number(q.get('o') ?? 0), limit: 50 };
  const r = await call<{ total: number; rows: Round[] }>('rounds', args);
  const qs = (o: number) => `#/rounds?id=${q.get('id') ?? ''}&op=${q.get('op') ?? ''}&game=${q.get('game') ?? ''}&status=${q.get('status') ?? ''}&minx=${q.get('minx') ?? ''}&o=${o}`;
  page(`
    <form class="toolbar" data-rs>
      <input name="id" placeholder="Round id" value="${esc(q.get('id') ?? '')}">
      <select name="op"><option value="">All operators</option>${operators.map((o) => `<option value="${esc(o.id)}" ${o.id === q.get('op') ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>
      <select name="game"><option value="">All games</option>${games.map((g) => `<option value="${esc(g.id)}" ${g.id === q.get('game') ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
      <select name="status"><option value="">Any status</option>${['closed', 'debited', 'rolledBack', 'failed'].map((s) => `<option value="${s}" ${s === q.get('status') ? 'selected' : ''}>${s === 'debited' ? 'win pending' : s}</option>`).join('')}</select>
      <input name="minx" type="number" min="0" step="1" placeholder="Min ×" value="${esc(q.get('minx') ?? '')}" style="width:90px">
      <button class="btn ghost sm">Filter</button><span class="muted small">${num(r.total)} rounds</span>
    </form>
    <div class="card">${roundsTable(r.rows)}${pager(r.total, args.offset, qs)}</div>`);
  $('[data-rs]').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    location.hash = `#/rounds?id=${encodeURIComponent(String(f.get('id')).trim())}&op=${f.get('op')}&game=${f.get('game')}&status=${f.get('status')}&minx=${f.get('minx')}`;
  });
  bindRoundClicks();
}

// ------------------------------------------------------------------ reports

async function reportsPage() {
  title('Reports');
  filterBar({ ops: true, games: true });
  const rows = await call<DailyStat[]>('dailyRows', { from: filters.from, to: filters.to, operatorId: filters.operatorId || undefined, gameId: filters.gameId || undefined });
  const set = await call<Settings>('settings');
  const fx = (c: string) => set.fxToUsd[c] ?? 1;
  rows.sort((a, b) => b.day.localeCompare(a.day) || a.operatorId.localeCompare(b.operatorId));
  const tot = rows.reduce((t, r) => ({ rounds: t.rounds + r.rounds, stake: t.stake + r.stake * fx(r.currency), win: t.win + r.win * fx(r.currency) }), { rounds: 0, stake: 0, win: 0 });
  page(`
    <div class="page-h"><p class="muted">Daily rows per operator × game × currency. Amounts in each row's own currency; totals in USD-equivalent at the reporting rates in settings.</p><button class="btn ghost sm" data-csv>Export CSV</button></div>
    <section class="kpis four"><div class="kpi"><span>Turnover</span><b>${usd(tot.stake, true)}</b></div><div class="kpi"><span>Wins</span><b>${usd(tot.win, true)}</b></div><div class="kpi"><span>GGR</span><b>${usd(tot.stake - tot.win, true)}</b></div><div class="kpi"><span>RTP</span><b>${pct(tot.stake ? tot.win / tot.stake : 0)}</b></div></section>
    <div class="card"><table class="tbl"><thead><tr><th>Day</th><th>Operator</th><th>Game</th><th>Cur.</th><th class="r">Rounds</th><th class="r">Turnover</th><th class="r">Wins</th><th class="r">GGR</th><th class="r">RTP</th><th class="r">GGR (USD)</th></tr></thead><tbody>
    ${rows
      .slice(0, 400)
      .map((r) => `<tr><td class="nowrap">${shortDay(r.day)}</td><td>${esc(opName(r.operatorId))}</td><td>${esc(gameName(r.gameId))}</td><td>${esc(r.currency)}</td><td class="r num">${num(r.rounds)}</td><td class="r num">${money(r.stake, r.currency)}</td><td class="r num">${money(r.win, r.currency)}</td><td class="r num ${r.stake - r.win < 0 ? 'neg' : ''}">${money(r.stake - r.win, r.currency)}</td><td class="r num">${pct(r.stake ? r.win / r.stake : 0)}</td><td class="r num">${usd((r.stake - r.win) * fx(r.currency))}</td></tr>`)
      .join('') || '<tr><td colspan="10" class="muted">No activity in this range.</td></tr>'}
    </tbody></table>${rows.length > 400 ? '<p class="muted small">Showing 400 rows; the CSV has all of them.</p>' : ''}</div>`);
  $('[data-csv]').addEventListener('click', () => {
    const head = 'day,operator,game,currency,rounds,turnover,wins,ggr,rtp,ggr_usd,players,features,bonus_buys,big_wins';
    const lines = rows.map((r) => [r.day, r.operatorId, r.gameId, r.currency, r.rounds, r.stake / M, r.win / M, (r.stake - r.win) / M, r.stake ? (r.win / r.stake).toFixed(6) : '', (((r.stake - r.win) * fx(r.currency)) / M).toFixed(2), r.players.length, r.features, r.bonusBuys, r.bigWins].join(','));
    download(`ggr-${filters.from}-to-${filters.to}.csv`, [head, ...lines].join('\n'));
  });
}

// ------------------------------------------------------------------ audit

async function auditPage() {
  title('Audit log');
  const rows = await call<AuditEntry[]>('audit', { limit: 300 });
  page(`<p class="muted">Every change made in the back office or by the system, newest first. Entries can't be edited.</p>
    <div class="card"><table class="tbl"><thead><tr><th>Time</th><th>Who</th><th>Action</th><th>Target</th><th>Detail</th></tr></thead><tbody>
    ${rows.map((a) => `<tr><td class="nowrap muted">${dateTime(a.at)}</td><td>${esc(a.actor)}</td><td><span class="pill">${esc(a.action)}</span></td><td class="mono small">${esc(a.target)}</td><td class="mono small detail">${a.detail ? esc(JSON.stringify(a.detail)) : ''}</td></tr>`).join('')}
    </tbody></table></div>`);
}

// ------------------------------------------------------------------ team & settings

async function teamPage() {
  title('Team & settings');
  const [admins, set] = await Promise.all([call<SafeUser[]>('admins'), call<Settings>('settings')]);
  const roles: Role[] = ['owner', 'admin', 'finance', 'support', 'viewer'];
  page(`
    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Team</h2>${can('admins:write') ? '<button class="btn gold sm" data-add>Add member</button>' : ''}</div>
        <table class="tbl"><thead><tr><th>Name</th><th>Role</th><th>Last sign-in</th><th></th></tr></thead><tbody>
        ${admins
          .map(
            (u) => `<tr><td><b>${esc(u.name)}</b><div class="muted small">${esc(u.email)}</div></td>
            <td>${can('admins:write') && u.id !== me.id ? `<select data-role="${esc(u.id)}">${roles.map((r) => `<option ${r === u.role ? 'selected' : ''}>${r}</option>`).join('')}</select>` : `<span class="pill">${esc(u.role)}</span>`}</td>
            <td class="muted">${u.lastLoginAt ? ago(u.lastLoginAt) : 'never'}</td>
            <td>${can('admins:write') && u.id !== me.id ? `<button class="btn ghost sm" data-dis="${esc(u.id)}" data-v="${u.disabled ? '0' : '1'}">${u.disabled ? 'Enable' : 'Disable'}</button>` : ''}</td></tr>`,
          )
          .join('')}</tbody></table>
        <div class="roles muted small"><b>owner</b> everything · <b>admin</b> everything except team · <b>finance</b> reports and balance adjustments · <b>support</b> players and rounds · <b>viewer</b> read only</div>
      </div>
      <form class="card form" data-set>
        <div class="card-h"><h2>Platform settings</h2></div>
        <label>Studio name<input name="studioName" value="${esc(set.studioName)}" ${can('settings:write') ? '' : 'disabled'}></label>
        <label>Big win threshold (× bet)<input name="bigWinX" type="number" min="1" value="${set.bigWinX}" ${can('settings:write') ? '' : 'disabled'}></label>
        <fieldset><legend>Reporting rates to USD</legend><div class="fx">${Object.entries(set.fxToUsd).map(([c, v]) => `<label>${esc(c)}<input name="fx_${esc(c)}" type="number" step="any" value="${v}" ${can('settings:write') ? '' : 'disabled'}></label>`).join('')}</div>
        <small class="muted">Fixed rates used to total multi-currency reports. Bet limits per operator are also in USD at these rates.</small></fieldset>
        ${can('settings:write') ? '<button class="btn gold sm">Save settings</button>' : ''}
      </form>
    </section>`);
  $('[data-add]')?.addEventListener('click', () => {
    const { panel, close } = modal(`<span class="kicker">Team</span><h2>Add member</h2><form class="form" data-nu>
      <label>Name<input name="name" required></label><label>Email<input name="email" type="email" required></label>
      <label>Role<select name="role">${roles.map((r) => `<option ${r === 'viewer' ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
      <label>Temporary password<input name="password" required minlength="8"></label><button class="btn gold">Add</button></form>`);
    panel.querySelector('[data-nu]')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      try {
        await call('createAdmin', { input: { name: f.get('name'), email: f.get('email'), role: f.get('role'), password: f.get('password') } });
        close();
        toast('Member added', 'ok');
        void teamPage();
      } catch (er) {
        toast(errMsg(er), 'err');
      }
    });
  });
  $$<HTMLSelectElement>('[data-role]').forEach((s) => s.addEventListener('change', async () => {
    await call('updateAdmin', { id: s.dataset.role, patch: { role: s.value } }).then(() => toast('Role updated', 'ok'), (e) => toast(errMsg(e), 'err'));
  }));
  $$('[data-dis]').forEach((b) => b.addEventListener('click', async () => {
    await call('updateAdmin', { id: b.dataset.dis, patch: { disabled: b.dataset.v === '1' } });
    void teamPage();
  }));
  $('[data-set]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const fxToUsd: Record<string, number> = {};
    for (const [k, v] of f.entries()) if (k.startsWith('fx_')) fxToUsd[k.slice(3)] = Number(v);
    try {
      await call('updateSettings', { patch: { studioName: f.get('studioName'), bigWinX: Number(f.get('bigWinX')), fxToUsd } });
      toast('Settings saved', 'ok');
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

// ------------------------------------------------------------------ boot

async function start() {
  [games, operators] = await Promise.all([call<GameEntry[]>('games'), call<Operator[]>('operators')]);
  layout();
  window.onhashchange = () => void route();
  await route();
}

async function boot() {
  api = await connect('../');
  const tok = ss.get('sm.adm');
  if (tok) {
    api.token = tok;
    try {
      me = await call<SafeUser>('me');
      return await start();
    } catch {
      api.token = undefined;
    }
  }
  loginView();
}

boot().catch((e) => ($('#app').innerHTML = `<div class="boot">Could not start: ${esc(errMsg(e))}</div>`));
