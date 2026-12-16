/**
 * Missions and VIP in the lobby: the Missions card at the top of the side nav, the weekly
 * missions calendar (one mission a day, Sunday's chest), and the VIP Club (levels, progress,
 * what each tier opens). The rules live on the server (packages/platform/src/loyalty.ts).
 */
import './loyalty.css';
import { $, $$, errMsg, esc, modal, toast } from './ui.js';

type Level = { index: number; tier: string; sub: number; name: string; min: number };
export type Vip = {
  level: Level;
  next: Level | null;
  wageredUsd: number;
  progress: number;
  rakeback: number;
  levelUpOwedUsd: number;
  tiers: { id: string; name: string; min: number; rakeback: number; levelUp: number }[];
  perks: { name: string; from: string }[];
};
type Reward = { type: 'cash'; amount: number; usd: number } | { type: 'spins'; count: number; gameId: string; gameName: string; bet: number; betUsd: number };
type Day = {
  day: number;
  date: number;
  title: string;
  gameId?: string;
  gameName?: string;
  have: number;
  need: number;
  unit: 'usd' | 'count';
  state: 'claimed' | 'ready' | 'missed' | 'active' | 'locked';
  reward: Reward;
};
export type Missions = { week: number; startsAt: number; endsAt: number; today: number; tier: { id: string; name: string }; done: number; vip: Vip; days: Day[] };

interface Ctx {
  call: <T>(method: string, args: Record<string, unknown>) => Promise<T>;
  svg: (k: string, cls?: string) => string;
  /** a micros amount in the player's currency, as the lobby shows money */
  cash: (micros: number) => string;
  launch: (gameId: string) => void;
  setBalance: (micros: number) => void;
  confetti: (from: HTMLElement) => void;
  /** demo play (logged out): missions are shown but play doesn't count */
  demo: () => boolean;
  /** open a lobby view */
  go: (view: string) => void;
  /** a game's promo art (landscape, character on the right) */
  art: (gameId: string) => string | undefined;
  /** the level changed: redraw what shows it */
  changed: () => void;
}
let ctx: Ctx;
/** the Missions and VIP Club screens stay hidden until their painted art is in (?missions previews them) */
export const LOYALTY_UI = true;
export let missions: Missions | null = null;
export let vip: Vip | null = null;

export function initLoyalty(c: Ctx) {
  ctx = c;
}

export async function loadLoyalty() {
  try {
    missions = await ctx.call<Missions>('missions', {});
    vip = missions.vip;
  } catch {
    /* keep the last */
  }
  renderCard();
  if (open?.isConnected) renderMissions(open);
  ctx.changed();
}

const TICK = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const usd = (n: number) => `$${n.toLocaleString('en', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: n < 100 ? 2 : 0 })}`;
const usdShort = (n: number) => (n >= 1_000_000 ? `$${+(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `$${+(n / 1_000).toFixed(1)}K` : usd(n));
const left = (t: number) => {
  const s = Math.max(0, Math.round((t - Date.now()) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
};
const rewardText = (r: Reward) => (r.type === 'cash' ? ctx.cash(r.amount) : `${r.count} free spins`);
const rewardSub = (r: Reward) => (r.type === 'cash' ? 'Cash' : `on ${r.gameName}`);
const progressText = (d: Day) => (d.unit === 'usd' ? `${usd(d.have)} of ${usd(d.need)}` : `${d.have} of ${d.need}`);
const ready = () => missions?.days.filter((d) => d.state === 'ready').length ?? 0;

/** the tier's mark: the brand monogram in the tier's colours (painted badges can replace it later) */
export const badge = (tier: string, size: 'sm' | 'md' | 'lg' = 'md') => `<i class="tier-mark t-${esc(tier)} ${size}" aria-hidden="true"></i>`;

/** the player's level in one line: mark, name, progress to the next (account menu, side nav) */
export function levelLine(kind: 'menu' | 'nav') {
  const v = vip;
  if (!v || !LOYALTY_UI) return '';
  const to = v.next ? `${usdShort(Math.max(0, v.next.min - v.wageredUsd))} to ${esc(v.next.name)}` : 'Top level';
  if (kind === 'nav')
    return `<button class="sn-mission sn-vipw t-${esc(v.level.tier)}" data-view="vip" data-tip="VIP Club · ${esc(v.level.name)}" aria-label="VIP Club, ${esc(v.level.name)}">
      <span class="snm-ic">${badge(v.level.tier, 'sm')}</span>
      <span class="snm-t"><b>VIP Club</b><small>${esc(v.level.name)} · ${to}</small><i class="sn-vbar"><i style="width:${(v.progress * 100).toFixed(1)}%"></i></i></span>
    </button>`;
  return `<button class="hp-vip" data-view="vip">${badge(v.level.tier, 'md')}<span class="hv-t"><b>${esc(v.level.name)}</b><span class="bar sm"><i style="width:${(v.progress * 100).toFixed(1)}%"></i></span><small>${to}</small></span>${ctx.svg('chev', 'ic hv-chev')}</button>`;
}

/** the VIP Club page: where you are, the ladder, what each tier opens, and how it works */
export function vipPage() {
  const v = vip;
  if (!v) return `<section class="vp"><div class="ms-load">Loading the VIP Club…</div></section>`;
  const at = v.tiers.findIndex((t) => t.id === v.level.tier);
  const cols = v.tiers.filter((t) => t.id !== 'none');
  const ti = (id: string) => v.tiers.findIndex((t) => t.id === id);
  const cur = (id: string) => (ti(id) === at ? ' cur' : '');
  const cell = (id: string, html: string) => `<td class="t-${esc(id)}${cur(id)}">${html}</td>`;
  const perks = v.perks.map((p) => `<tr><th>${esc(p.name)}</th>${cols.map((t) => cell(t.id, ti(t.id) >= ti(p.from) ? `<span class="yes">${TICK}</span>` : '<span class="no">—</span>')).join('')}</tr>`).join('');
  const faq: [string, string][] = [
    ['How do I level up?', 'Every bet on every game counts towards your level, win or lose. Your level goes by the total you have wagered, and it never goes down.'],
    ['What do I get for levelling up?', 'Each of the 30 levels pays a cash bonus the moment you reach it. Find it waiting in Rewards. Your rakeback also rises with each tier.'],
    ['What is rakeback?', 'A share of every bet you place comes back to you. Claim it whenever you like from Rewards; the share grows as you climb.'],
    ['When do VIP hosts and events start?', 'From Platinum you get a personal VIP host and reloads; from Diamond, invitations to exclusive events.'],
  ];
  const benefits: [string, string, string][] = [
    ['holdwin', 'Rakeback on every bet', `Up to ${(v.tiers[v.tiers.length - 1]!.rakeback * 100).toFixed(1)}% of every bet back, claim any time.`],
    ['trophy', 'A bonus every level', 'Thirty levels, each one pays out the moment you reach it.'],
    ['calendar', 'Daily missions', 'A mission a day and a chest on Sunday, bigger as you climb.'],
    ['user', 'Your own VIP host', 'From Platinum: a personal host, reloads and bespoke offers.'],
  ];
  return `<section class="vp">
    <div class="vp-banner t-${esc(v.level.tier)}">
      <i class="tier-mark vp-ghost" aria-hidden="true"></i>
      <div class="vp-intro">
        <span class="vp-kicker">${badge(v.level.tier, 'sm')}VIP Club</span>
        <h1>Play more.<br>Get more back.</h1>
        <p>Six tiers and thirty levels. Every bet you place moves you up, and every step up pays.</p>
      </div>
      <div class="vp-me">
        <div class="vm-head">${badge(v.level.tier, 'lg')}<div class="vm-t"><small>Your level</small><b>${esc(v.level.name)}</b></div></div>
        <span class="bar"><i style="width:${(v.progress * 100).toFixed(1)}%"></i></span>
        <div class="vm-sub"><span>${usdShort(v.wageredUsd)} wagered</span><span>${v.next ? `${usdShort(Math.max(0, v.next.min - v.wageredUsd))} to ${esc(v.next.name)}` : 'Top level reached'}</span></div>
        <div class="vm-stats">
          <div><small>Rakeback</small><b>${(v.rakeback * 100).toFixed(1)}%</b></div>
          <div><small>Next level pays</small><b>${v.next ? usd(v.tiers.find((t) => t.id === v.next!.tier)!.levelUp) : '—'}</b></div>
        </div>
        ${v.levelUpOwedUsd ? `<button class="vm-claim" data-rewards>Claim ${usd(v.levelUpOwedUsd)} level-up bonus</button>` : ''}
      </div>
    </div>

    <div class="vp-perks">${benefits.map(([ic, t, d]) => `<div class="vpk"><span class="vpk-ic">${ctx.svg(ic)}</span><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div>

    <h2 class="vp-h2">Climb the ranks</h2>
    <div class="vp-ladder">${cols
      .map((t, i) => {
        const reached = ti(t.id) <= at;
        return `<div class="vl t-${esc(t.id)}${cur(t.id)}${reached ? ' got' : ''}">${badge(t.id, 'lg')}<b>${esc(t.name)}</b><span>${usdShort(t.min)}+</span>${ti(t.id) === at ? '<em>You are here</em>' : i === at ? '<em>Next tier</em>' : ''}</div>`;
      })
      .join('')}</div>

    <h2 class="vp-h2">What each tier gets</h2>
    <div class="vp-scroll"><table class="vp-t">
      <thead><tr><th></th>${cols.map((t) => `<th class="t-${esc(t.id)}${cur(t.id)}">${badge(t.id, 'sm')}<b>${esc(t.name)}</b><span>${usdShort(t.min)}</span></th>`).join('')}</tr></thead>
      <tbody>
        <tr><th>Rakeback</th>${cols.map((t) => cell(t.id, `${(t.rakeback * 100).toFixed(1)}%`)).join('')}</tr>
        <tr><th>Bonus per level</th>${cols.map((t) => cell(t.id, usd(t.levelUp))).join('')}</tr>
        ${perks}
      </tbody>
    </table></div>

    <h2 class="vp-h2">Questions</h2>
    <div class="vp-faq">${faq.map(([q, a]) => `<details><summary>${esc(q)}${ctx.svg('chev', 'ic')}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  </section>`;
}

// ------------------------------------------------------------------ side nav card

/** the card that sits at the top of the side nav: today's mission at a glance */
export function cardHtml() {
  // the Missions widget waits for its own art (?missions previews it)
  if (!LOYALTY_UI) return '';
  const m = missions;
  const n = ready();
  const today = m?.days[m.today];
  const sub = !m ? 'A reward every day' : n ? `${n} reward${n > 1 ? 's' : ''} ready to claim` : today?.state === 'claimed' ? 'Done today · back tomorrow' : `Today: ${today?.reward ? rewardText(today.reward) : ''}`;
  const pips = (m?.days ?? Array.from({ length: 7 }, () => ({ state: 'locked' }))).map((d, i) => `<i class="p-${d.state}${m && i === m.today ? ' now' : ''}"></i>`).join('');
  return `<button class="sn-mission" data-missions data-tip="Daily Missions" aria-label="Daily Missions">
    <span class="snm-ic">${ctx.svg('calendar')}${n ? `<b class="snm-dot">${n}</b>` : ''}</span>
    <span class="snm-t"><b>Daily Missions</b><small>${esc(sub)}</small><span class="snm-pips">${pips}</span></span>
  </button>`;
}
function renderCard() {
  const el = document.querySelector<HTMLElement>('.sn-mission');
  if (el) el.outerHTML = cardHtml();
}

// ------------------------------------------------------------------ missions calendar
let open: HTMLElement | null = null;

export async function openMissions() {
  const m = modal('<div class="ms" data-ms><div class="ms-load">Loading missions…</div></div>', { wide: true, sheet: true, onClose: () => (open = null) });
  m.panel.classList.add('ms-panel');
  open = m.panel;
  m.panel.addEventListener('click', (e) => void onClick(e));
  await loadLoyalty();
  if (!missions) $('[data-ms]', m.panel).innerHTML = '<div class="ms-load">Missions are unavailable right now.</div>';
}


const LOCK = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

/** a day as a foil card, the booster packs' foil, no art: day, reward, the job, and its one action */
function card(d: Day) {
  const date = new Date(d.date).getUTCDate();
  const big = d.day === 6;
  const pct = Math.min(100, (d.have / d.need) * 100);
  const reward = d.reward.type === 'cash' ? ctx.cash(d.reward.amount) : `${d.reward.count} spins`;
  const rewardSub = d.reward.type === 'cash' ? '' : `on ${d.reward.gameName}`;
  const ahead = d.day - (missions?.today ?? 0);
  const foil = d.state !== 'missed' ? '<i class="pk-foil"></i><i class="pk-holo"></i><i class="pk-gloss"></i>' : '';
  const prog = d.unit === 'usd' ? `${usd(d.have)} / ${usd(d.need)}` : `${d.have} / ${d.need}`;
  const foot =
    d.state === 'ready' ? `<button class="mc-btn claim" data-ms-claim="${d.day}">Claim</button>`
    : d.state === 'active' ? `<span class="mc-bar"><i style="width:${pct.toFixed(1)}%"></i></span><span class="mc-prog">${esc(prog)}</span>${d.gameId ? `<button class="mc-btn" data-ms-play="${esc(d.gameId)}">Play</button>` : ''}`
    : d.state === 'claimed' ? `<span class="mc-state">${TICK}Claimed</span>`
    : d.state === 'missed' ? '<span class="mc-state">Missed</span>'
    : big ? `<span class="mc-bar"><i style="width:${pct.toFixed(1)}%"></i></span><span class="mc-prog">${d.have} / ${d.need} missions</span>`
    : `<span class="mc-state">${LOCK}${ahead === 1 ? 'Opens tomorrow' : `Opens in ${ahead} days`}</span>`;
  // a ticket: the day on the stub, torn off along the perforation; the prize and the job on the ticket
  return `<div class="mc s-${d.state}${big ? ' big' : ''}" data-mc>
    ${foil}<i class="mc-sweep"></i>
    <div class="mc-stub"><span class="mc-dow">${big ? 'Sun' : DOW[d.day]}</span><span class="mc-date">${date}</span></div>
    <div class="mc-main">
      ${big ? '<span class="mc-kick">Weekly chest</span>' : ''}
      <div class="mc-rw"><b>${esc(reward)}</b>${rewardSub ? `<small>${esc(rewardSub)}</small>` : ''}</div>
      <p class="mc-task">${esc(big ? 'Finish 4 of this week’s missions' : d.title)}</p>
      <div class="mc-foot">${foot}</div>
    </div>
  </div>`;
}

function renderMissions(panel: HTMLElement) {
  const m = missions;
  const root = panel.querySelector<HTMLElement>('[data-ms]');
  if (!m || !root) return;
  const v = m.vip;
  root.innerHTML = `<header class="ms-head">
      <div><h2>Daily Missions</h2><p>A new mission every day and a chest on Sunday. Resets in ${left(m.endsAt)}.</p></div>
      <button class="ms-lv" data-vip>${badge(v.level.tier, 'sm')}<span><b>${esc(v.level.name)}</b><small>${v.next ? `${usdShort(Math.max(0, v.next.min - v.wageredUsd))} to ${esc(v.next.name)}` : 'Top level'}</small></span><i class="ms-lvbar"><i style="width:${(v.progress * 100).toFixed(1)}%"></i></i></button>
    </header>
    <div class="mc-row" data-mc-row>${m.days.map(card).join('')}</div>
    <p class="ms-note">${ctx.demo() ? 'Demo play doesn’t count. Sign in to play missions.' : 'Bigger missions and rewards as your VIP level rises. Days reset at 00:00 UTC.'}</p>`;
  // the foil catches the light under the pointer, as on the packs
  root.querySelectorAll<HTMLElement>('[data-mc]').forEach((c) => {
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      c.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      // tilt towards the pointer, gently (a tall ticket tilts less)
      const k = c.classList.contains('big') ? 6 : 9;
      c.style.setProperty('--ry', `${((x - 0.5) * k).toFixed(2)}deg`);
      c.style.setProperty('--rx', `${((0.5 - y) * k).toFixed(2)}deg`);
    });
    c.addEventListener('pointerleave', () => {
      c.style.setProperty('--rx', '0deg');
      c.style.setProperty('--ry', '0deg');
    });
  });
  // phones: today's card in view
  const row = root.querySelector<HTMLElement>('[data-mc-row]');
  const now = row?.children[m.today] as HTMLElement | undefined;
  if (row && now && row.scrollWidth > row.clientWidth) row.scrollLeft = now.offsetLeft - (row.clientWidth - now.offsetWidth) / 2;
}

async function onClick(e: Event) {
  const t = e.target as HTMLElement;
  const play = t.closest<HTMLElement>('[data-ms-play]');
  if (play) {
    $$('.modal').forEach((m) => m.querySelector('.modal-x')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    return ctx.launch(play.dataset.msPlay!);
  }
  if (t.closest('[data-vip]')) {
    $$('.modal').forEach((m) => m.querySelector('.modal-x')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    return ctx.go('vip');
  }
  const cl = t.closest<HTMLButtonElement>('[data-ms-claim]');
  if (cl) {
    cl.disabled = true;
    try {
      const r = await ctx.call<{ balance?: number; gameId?: string; reward: Reward }>('claimMission', { day: Number(cl.dataset.msClaim) });
      if (r.balance !== undefined) ctx.setBalance(r.balance);
      ctx.confetti(cl);
      toast(r.reward.type === 'cash' ? `${rewardText(r.reward)} added to your balance` : `${r.reward.count} free spins added on ${r.reward.gameName}`, 'ok');
      await loadLoyalty();
    } catch (err) {
      cl.disabled = false;
      toast(errMsg(err), 'err');
    }
  }
}
