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
export const LOYALTY_UI = new URLSearchParams(location.search).has('missions');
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
    return `<button class="sn-row sn-vip" data-view="vip" data-tip="VIP Club · ${esc(v.level.name)}">${badge(v.level.tier, 'sm')}<span class="sn-t">VIP Club</span><span class="sn-lv t-${esc(v.level.tier)}">${esc(v.level.name)}</span><i class="sn-vbar"><i style="width:${(v.progress * 100).toFixed(1)}%"></i></i></button>`;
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
    <img class="snm-art" src="./packs/mega-bonus.jpg" alt="" draggable="false">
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
let picked = -1;

export async function openMissions() {
  const m = modal('<div class="ms" data-ms><div class="ms-load">Loading missions…</div></div>', { wide: true, sheet: true, onClose: () => (open = null) });
  m.panel.classList.add('ms-panel');
  open = m.panel;
  picked = -1;
  m.panel.addEventListener('click', (e) => void onClick(e));
  await loadLoyalty();
  if (!missions) $('[data-ms]', m.panel).innerHTML = '<div class="ms-load">Missions are unavailable right now.</div>';
}

function vipStrip(v: Vip, compact = false) {
  const next = v.next;
  return `<div class="vip-strip${compact ? ' compact' : ''}">
    ${badge(v.level.tier, 'lg')}
    <div class="vs-t">
      <div class="vs-top"><b>${esc(v.level.name)}</b><span>${next ? `${usdShort(Math.max(0, next.min - v.wageredUsd))} to ${esc(next.name)}` : 'Top level'}</span></div>
      <div class="bar"><i style="width:${(v.progress * 100).toFixed(1)}%"></i></div>
      <div class="vs-sub"><span>${usdShort(v.wageredUsd)} wagered</span><span>${(v.rakeback * 100).toFixed(1)}% rakeback</span></div>
    </div>
    ${compact ? '' : `<button class="vs-btn" data-vip>VIP Club</button>`}
  </div>`;
}

/** the art behind a day: its game's promo art, or a pack for missions on any game */
const PACK_ART = ['./packs/starter.jpg', './packs/bonus-buy.jpg', './packs/power-monger.jpg', './packs/lantern-lode.jpg'];
const artOf = (d: Day) => (d.day === 6 ? './packs/mega-bonus.jpg' : (d.gameId && ctx.art(d.gameId)) || PACK_ART[d.day % PACK_ART.length]!);
const LOCK = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

function tile(d: Day, _m: Missions) {
  const date = new Date(d.date).getUTCDate();
  const chip = { claimed: 'Claimed', ready: 'Claim', missed: 'Missed', active: 'Today', locked: '' }[d.state];
  const big = d.day === 6;
  const pct = Math.min(100, (d.have / d.need) * 100);
  const art = artOf(d);
  const pack = art.includes('/packs/');
  return `<button class="ms-tile s-${d.state}${big ? ' big' : ''}${pack ? ' pack' : ''}${picked === d.day ? ' on' : ''}" data-ms-day="${d.day}" aria-label="${DOW[d.day]} ${date}: ${esc(d.title)}">
    <img class="mt-art" src="${esc(art)}" alt="" draggable="false" loading="lazy">
    <span class="mt-top"><span class="mt-day">${big ? 'Sunday' : DOW[d.day]} ${date}</span>${chip ? `<span class="mt-chip">${chip}</span>` : ''}</span>
    ${d.state === 'locked' ? `<span class="mt-lock">${LOCK}</span>` : d.state === 'claimed' ? `<span class="mt-lock done">${TICK}</span>` : ''}
    <span class="mt-foot">
      ${big ? '<span class="mt-kicker">Weekly chest</span>' : ''}
      <span class="mt-reward">${esc(rewardText(d.reward))}</span>
      <span class="mt-title">${esc(d.reward.type === 'spins' ? `${d.title} · on ${d.reward.gameName}` : d.title)}</span>
      ${d.state === 'active' || (big && d.state !== 'claimed' && d.state !== 'ready') ? `<span class="bar sm"><i style="width:${pct.toFixed(1)}%"></i></span>` : ''}
    </span>
  </button>`;
}

function detail(d: Day) {
  const pct = Math.min(100, (d.have / d.need) * 100);
  const when = d.state === 'locked' ? (d.day === 6 ? 'Opens on Sunday' : `Unlocks on ${DOW[d.day]}`) : d.state === 'missed' ? 'Missed: this day has passed' : d.state === 'claimed' ? 'Claimed' : d.state === 'ready' ? 'Done: claim your reward' : `Ends in ${left(d.date + 86_400_000)}`;
  const btn =
    d.state === 'ready'
      ? `<button class="ms-cta" data-ms-claim="${d.day}">Claim ${esc(rewardText(d.reward))}</button>`
      : d.state === 'active' && d.gameId
        ? `<button class="ms-cta alt" data-ms-play="${esc(d.gameId)}">Play ${esc(d.gameName ?? 'now')}</button>`
        : d.state === 'claimed' && d.reward.type === 'spins'
          ? `<button class="ms-cta alt" data-ms-play="${esc(d.reward.gameId)}">Play your spins</button>`
          : '';
  return `<div class="ms-detail">
    <div class="md-l">
      <small>${d.day === 6 ? 'Sunday · Weekly chest' : `${DOW[d.day]} ${new Date(d.date).getUTCDate()}`} · ${esc(when)}</small>
      <h3>${esc(d.title)}</h3>
      ${d.state === 'missed' ? '' : `<div class="md-prog"><span class="bar"><i style="width:${pct.toFixed(1)}%"></i></span><b>${esc(progressText(d))}</b></div>`}
    </div>
    <div class="md-r">
      <div class="md-reward"><small>Reward</small><b>${esc(rewardText(d.reward))}</b><span>${esc(rewardSub(d.reward))}${d.reward.type === 'spins' ? ` · ${usd(d.reward.betUsd)} each` : ''}</span></div>
      ${btn}
    </div>
  </div>`;
}

function renderMissions(panel: HTMLElement) {
  const m = missions;
  const root = panel.querySelector<HTMLElement>('[data-ms]');
  if (!m || !root) return;
  if (picked < 0) picked = m.days.find((d) => d.state === 'ready')?.day ?? m.today;
  const d = m.days[picked]!;
  const v = m.vip;
  root.innerHTML = `<header class="ms-head">
      <div><h2>Daily Missions</h2><p>One mission a day, the chest on Sunday. New week in ${left(m.endsAt)}.</p></div>
      <button class="ms-lv" data-vip>${badge(v.level.tier, 'sm')}<span><b>${esc(v.level.name)}</b><small>${v.next ? `${usdShort(Math.max(0, v.next.min - v.wageredUsd))} to ${esc(v.next.name)}` : 'Top level'}</small></span><i class="ms-lvbar"><i style="width:${(v.progress * 100).toFixed(1)}%"></i></i></button>
    </header>
    <div class="ms-grid">${m.days.map((x) => tile(x, m)).join('')}</div>
    ${detail(d)}
    ${ctx.demo() ? '<p class="ms-note">Demo play doesn’t count. Sign in to play missions.</p>' : '<p class="ms-note">Higher VIP levels get bigger missions and bigger rewards. Days run on UTC; a finished mission can be claimed until the week ends.</p>'}`;
}

async function onClick(e: Event) {
  const t = e.target as HTMLElement;
  const day = t.closest<HTMLElement>('[data-ms-day]');
  if (day) {
    picked = Number(day.dataset.msDay);
    return renderMissions(open!);
  }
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
