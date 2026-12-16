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
}

const TICK = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const usd = (n: number) => `$${n.toLocaleString('en', { maximumFractionDigits: n < 100 ? 2 : 0 })}`;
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

/** the tier's mark: a coloured badge until the painted VIP badges arrive */
export const badge = (tier: string, size: 'sm' | 'md' | 'lg' = 'md') => `<i class="vip-badge t-${esc(tier)} ${size}" aria-hidden="true"></i>`;

// ------------------------------------------------------------------ side nav card

/** the card that sits at the top of the side nav: today's mission at a glance */
export function cardHtml() {
  if (!LOYALTY_UI) return '';
  const m = missions;
  const n = ready();
  const today = m?.days[m.today];
  const sub = !m ? 'Daily rewards all week' : n ? `${n} reward${n > 1 ? 's' : ''} to claim` : today?.state === 'claimed' ? 'Today done · back tomorrow' : `Day ${m.today + 1} of 7 · ${m.done} done`;
  const pips = (m?.days ?? Array.from({ length: 7 }, () => ({ state: 'locked' }))).map((d, i) => `<i class="p-${d.state}${m && i === m.today ? ' now' : ''}"></i>`).join('');
  return `<button class="sn-mission" data-missions data-tip="Missions" aria-label="Missions">
    <span class="snm-ic">${ctx.svg('calendar')}${n ? `<b class="snm-dot">${n}</b>` : ''}</span>
    <span class="snm-t"><b>Missions</b><small>${esc(sub)}</small><span class="snm-pips">${pips}</span></span>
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

function tile(d: Day, m: Missions) {
  const date = new Date(d.date).getUTCDate();
  const chip = { claimed: 'Claimed', ready: 'Claim', missed: 'Missed', active: 'Today', locked: d.day === 6 ? 'Sunday' : DOW[d.day] }[d.state];
  const big = d.day === 6;
  const pct = Math.min(100, (d.have / d.need) * 100);
  return `<button class="ms-tile s-${d.state}${big ? ' big' : ''}${picked === d.day ? ' on' : ''}" data-ms-day="${d.day}" aria-label="${DOW[d.day]} ${date}: ${esc(d.title)}">
    <span class="mt-top"><span class="mt-day">${DOW[d.day]} <b>${date}</b></span><span class="mt-chip">${chip}</span></span>
    ${big ? `<span class="mt-kicker">Weekly chest</span>` : ''}
    <span class="mt-reward">${esc(rewardText(d.reward))}<small>${esc(rewardSub(d.reward))}</small></span>
    ${d.state === 'locked' && !big ? `<span class="mt-lock">${ctx.svg('calendar')}Unlocks ${DOW[d.day]}</span>` : `<span class="mt-title">${esc(d.title)}</span>`}
    ${d.state === 'active' || (big && d.state === 'locked') ? `<span class="bar sm"><i style="width:${pct.toFixed(1)}%"></i></span>` : ''}
    ${d.state === 'claimed' ? `<span class="mt-done">${TICK}</span>` : ''}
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
  root.innerHTML = `<header class="ms-head">
      <div><h2>Missions</h2><p>One mission a day, a chest on Sunday. New missions in ${left(m.endsAt)}.</p></div>
      <span class="ms-tier">${badge(m.tier.id, 'sm')}${esc(m.tier.name)} missions</span>
    </header>
    ${vipStrip(m.vip)}
    <div class="ms-grid">${m.days.map((x) => tile(x, m)).join('')}</div>
    ${detail(d)}
    ${ctx.demo() ? '<p class="ms-note">Demo play doesn’t count. Sign in to play missions.</p>' : '<p class="ms-note">Rewards scale with your VIP level. A day’s mission counts that day’s play (UTC); finished missions can be claimed until the week ends.</p>'}`;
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
  if (t.closest('[data-vip]')) return openVip();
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

// ------------------------------------------------------------------ VIP Club

export async function openVip() {
  if (!vip) await loadLoyalty();
  const v = vip;
  if (!v) return toast('VIP Club is unavailable right now', 'err');
  const at = v.tiers.findIndex((t) => t.id === v.level.tier);
  const cols = v.tiers.filter((t) => t.id !== 'none');
  const tierIdx = (id: string) => v.tiers.findIndex((t) => t.id === id);
  const rows = v.perks
    .map((p) => `<tr><th>${esc(p.name)}</th>${cols.map((t) => `<td class="${tierIdx(t.id) === at ? 'cur' : ''}">${tierIdx(t.id) >= tierIdx(p.from) ? `<span class="yes">${TICK}</span>` : '<span class="no">–</span>'}</td>`).join('')}</tr>`)
    .join('');
  const extra = [
    `<tr><th>Rakeback</th>${cols.map((t) => `<td class="${tierIdx(t.id) === at ? 'cur' : ''}">${(t.rakeback * 100).toFixed(1)}%</td>`).join('')}</tr>`,
    `<tr><th>Level-up bonus</th>${cols.map((t) => `<td class="${tierIdx(t.id) === at ? 'cur' : ''}">${usd(t.levelUp)}</td>`).join('')}</tr>`,
  ].join('');
  modal(
    `<div class="vipc">
      <header class="ms-head"><div><h2>VIP Club</h2><p>Every bet counts. Climb six tiers of five levels; each level pays a bonus and every tier opens more.</p></div></header>
      ${vipStrip(v, true)}
      <div class="vipc-scroll"><table class="vipc-t">
        <thead><tr><th></th>${cols.map((t) => `<th class="${tierIdx(t.id) === at ? 'cur' : ''}">${badge(t.id)}<b>${esc(t.name)}</b><span>${usdShort(t.min)}</span></th>`).join('')}</tr></thead>
        <tbody>${extra}${rows}</tbody>
      </table></div>
      <p class="ms-note">Levels go by total wagered, across every game. Level-up bonuses wait in Rewards.</p>
    </div>`,
    { wide: true, sheet: true },
  ).panel.classList.add('ms-panel');
}
