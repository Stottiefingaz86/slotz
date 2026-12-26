import { skel } from './skel.js';
/**
 * Missions and VIP in the lobby: the Missions card at the top of the side nav, the weekly
 * missions calendar (one mission a day, Sunday's chest), and the VIP Club (levels, progress,
 * what each tier opens). The rules live on the server (packages/platform/src/loyalty.ts).
 */
import './loyalty.css';
import { $, $$, errMsg, esc, modal, toast } from './ui.js';
import { sfx } from '../../../packages/shell/src/sfx.js';

type Level = { index: number; tier: string; sub: number; name: string; min: number };
export type Vip = {
  level: Level;
  next: Level | null;
  wageredUsd: number;
  /** what was actually wagered (wageredUsd is progress: Originals count double) */
  plainWageredUsd?: number;
  originalsX?: number;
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
  /** post a level-up in the chat */
  shareLevel: (name: string, tier: string) => void;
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
  /** a game's portrait tile (title baked in) */
  tile: (gameId: string) => string | undefined;
  /** the level changed: redraw what shows it */
  changed: () => void;
  /** the account on screen */
  who: () => string;
}
let ctx: Ctx;
/** whose VIP level `vip` is: signing in swaps a guest's (or another account's) level for yours, which is not a level up */
let vipWho = '';
/** the Missions and VIP Club screens stay hidden until their painted art is in (?missions previews them) */
export const LOYALTY_UI = true;
export let missions: Missions | null = null;
export let vip: Vip | null = null;

export function initLoyalty(c: Ctx) {
  ctx = c;
  // VIP page: one question open at a time; a band follows the row under the pointer in the tier table
  document.addEventListener('click', (e) => {
    // phones: perks by tier, one tier at a time
    const vt = (e.target as HTMLElement).closest<HTMLElement>('[data-vtm-tier]');
    if (vt) {
      const box = vt.closest('[data-vtm]')!;
      box.querySelectorAll<HTMLElement>('[data-vtm-tier]').forEach((b) => b.classList.toggle('on', b === vt));
      box.querySelectorAll<HTMLElement>('[data-vtm-card]').forEach((c) => (c.hidden = c.dataset.vtmCard !== vt.dataset.vtmTier));
      vt.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      return;
    }
    const q = (e.target as HTMLElement).closest<HTMLElement>('[data-faq]');
    if (!q) return;
    const item = q.parentElement!;
    const was = item.classList.contains('open');
    item.parentElement!.querySelectorAll('.fq.open').forEach((x) => { x.classList.remove('open'); x.querySelector('[data-faq]')?.setAttribute('aria-expanded', 'false'); });
    if (!was) { item.classList.add('open'); q.setAttribute('aria-expanded', 'true'); }
  });
  document.addEventListener('pointerover', (e) => {
    const el = e.target as HTMLElement;
    const t = el.closest<HTMLElement>('.vt');
    if (!t) return;
    const r = el.closest<HTMLElement>('[data-r]')?.dataset.r;
    t.classList.toggle('band', r != null);
    if (r != null) t.style.setProperty('--hy', r);
  });
  // foil cards: the light follows the pointer and the card tilts towards it, like the gold scratch ticket
  document.addEventListener('pointermove', (e) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('.foil');
    if (!c) return;
    const r = c.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const k = r.width > 500 ? 4 : 10;
    c.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    c.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    c.style.setProperty('--ry', `${((x - 0.5) * k).toFixed(2)}deg`);
    c.style.setProperty('--rx', `${((0.5 - y) * k).toFixed(2)}deg`);
  });
  document.addEventListener('pointerout', (e) => {
    const f = (e.target as HTMLElement).closest<HTMLElement>('.foil');
    if (f && !f.contains(e.relatedTarget as Node)) for (const v of ['--rx', '--ry', '--mx', '--my']) f.style.removeProperty(v);
  });
  document.addEventListener('pointerout', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('.vt');
    if (t && !t.contains(e.relatedTarget as Node)) t.classList.remove('band');
  });
}

/** what decides the VIP card's layout: while it holds, a new wager only moves the bars and numbers in place */
export const vipKey = () => (vip ? `${vip.level.tier}|${vip.level.name}|${vip.next?.name ?? ''}|${vip.levelUpOwedUsd ?? 0}` : '');
/** slide every VIP progress bar and its numbers to the latest, without redrawing anything */
export function syncVip() {
  const v = vip;
  if (!v) return;
  const pct = `${(v.progress * 100).toFixed(1)}%`;
  const to = v.next ? `${usdShort(Math.max(0, v.next.min - v.wageredUsd))} to ${esc(v.next.name)}` : 'Top level';
  document.querySelectorAll<HTMLElement>('[data-vbar]').forEach((b) => {
    if (b.style.width !== pct) b.style.width = pct;
  });
  document.querySelectorAll<HTMLElement>('[data-vto]').forEach((t) => {
    const s = t.closest('.vm-sub') && !v.next ? 'Top level reached' : to;
    if (t.innerHTML !== s) t.innerHTML = s;
  });
  document.querySelectorAll<HTMLElement>('[data-vwag]').forEach((t) => {
    const s = `${usdShort(v.plainWageredUsd ?? v.wageredUsd)} wagered`;
    if (t.textContent !== s) t.textContent = s;
  });
}
// once the landing fill has played, the bar is left to its transition so later wagers slide it
if (typeof document !== 'undefined')
  document.addEventListener('animationend', (e) => {
    const t = e.target as HTMLElement;
    if (t.classList?.contains('vbar-in')) t.classList.remove('vbar-in');
  });
// a VIP bar waits at empty until you can see it, then fills up to your level
if (typeof window !== 'undefined' && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((list) => {
    for (const e of list) {
      if (!e.isIntersecting) continue;
      const b = e.target as HTMLElement;
      io.unobserve(b);
      // a beat after it comes into view, so the eye is on it
      setTimeout(() => b.classList.remove('vbar-wait'), 180);
    }
  }, { threshold: 0.9 });
  const watch = (root: ParentNode) =>
    root.querySelectorAll<HTMLElement>('.vbar-in:not([data-vw])').forEach((b) => {
      b.dataset.vw = '1';
      b.classList.add('vbar-wait');
      io.observe(b);
    });
  new MutationObserver((muts) => {
    for (const m of muts) m.addedNodes.forEach((n) => n instanceof Element && (n.matches('.vbar-in') ? watch(n.parentElement ?? n) : watch(n)));
  }).observe(document.documentElement, { childList: true, subtree: true });
}
export async function loadLoyalty() {
  const who = ctx.who();
  const same = vipWho === who;
  const before = same ? vip : null;
  const was = same ? missions : null;
  try {
    missions = await ctx.call<Missions>('missions', {});
    vip = missions.vip;
    vipWho = who;
  } catch (er) {
    // keep the last; say why, so a missing VIP card can be traced from the console
    console.warn('[loyalty] missions failed to load; the side nav shows the plain VIP Club row until it does', er);
  }
  // a mission finished since we last looked (today's, or the Sunday chest): say so once the round has played out
  if (was && missions && was !== missions && was.week === missions.week && !ctx.demo()) {
    for (const d of missions.days) {
      const prev = was.days.find((x) => x.day === d.day);
      if (d.state === 'ready' && prev && prev.state !== 'ready' && prev.state !== 'claimed') {
        const chest = d.day === 6;
        whenIdle(() => {
          sfx.play('prize_epic', { gain: 0.5 });
          toast(`${chest ? 'Sunday chest' : d.title} · ${rewardText(d.reward)} ready to claim`, 'ok', { title: chest ? 'Chest unlocked' : 'Mission complete', ms: 8000, action: { label: 'Claim', run: () => void openMissions() } });
        });
      }
    }
  }
  // a level gained since we last looked: the level-up moment, once the game has finished its round
  if (before && vip && vip.level.index > before.level.index && !ctx.demo()) {
    const from = before.level, fromV = before;
    whenIdle(() => levelUp(from, fromV));
  }
  renderCard();
  if (open?.isConnected) renderMissions(open);
  syncVip();
  ctx.changed();
}

const TICK = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** dollars: cents under $100 (when there are any), whole dollars from $100 */
const usd = (n: number) => {
  const dp = n < 100 && n % 1 ? 2 : 0;
  return `$${n.toLocaleString('en', { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;
};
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
export const badge = (tier: string, size: 'sm' | 'md' | 'lg' = 'md') =>
  `<span class="medal t-${esc(tier)} m-${size}" aria-hidden="true"><i class="tier-mark"></i></span>`;

/** the player's level in one line: mark, name, progress to the next (account menu, side nav) */
export function levelLine(kind: 'menu' | 'nav') {
  const v = vip;
  if (!v || !LOYALTY_UI) return '';
  const to = v.next ? `${usdShort(Math.max(0, v.next.min - v.wageredUsd))} to ${esc(v.next.name)}` : 'Top level';
  if (kind === 'nav')
    return `<button class="sn-mission sn-vipw t-${esc(v.level.tier)}" data-view="vip" data-tip="VIP Club · ${esc(v.level.name)}" aria-label="VIP Club, ${esc(v.level.name)}">
      <span class="snm-ic foil t-${esc(v.level.tier)}"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i>${badge(v.level.tier, 'sm')}</span>
      <span class="snm-t"><b>VIP Club</b><small>${esc(v.level.name)} · <span data-vto>${to}</span></small><i class="sn-vbar"><i data-vbar style="width:${(v.progress * 100).toFixed(1)}%"></i></i></span>
    </button>`;
  return `<button class="hp-vip t-${esc(v.level.tier)}" data-view="vip">${badge(v.level.tier, 'md')}<span class="hv-t"><b>${esc(v.level.name)}</b><span class="bar sm"><i class="vbar-in" data-vbar style="width:${(v.progress * 100).toFixed(1)}%"></i></span><small data-vto>${to}</small></span>${ctx.svg('chev', 'ic hv-chev')}</button>`;
}

/** the VIP Club page: where you are, the ladder, what each tier opens, and how it works */
/** the VIP banner: the pitch on the left, your level card on the right. Signed out (or still loading),
 *  the card is empty and asks you to join. On Home it also links through to the VIP Club. */
export function vipBanner(signedIn: boolean, home = false) {
  const v = vip;
  const intro = `<div class="vp-intro">
        <span class="vp-kicker"><i class="vp-crown" aria-hidden="true"></i>VIP Club</span>
        ${home ? '<h2 class="vp-h">Every wager<br>matters.</h2>' : '<h1>Every wager<br>matters.</h1>'}
        <p>Built for winners. The more you play, the more we pay: rakeback on every bet, cash every time you rank up, bigger missions as you climb. Originals count double.</p>
        ${home && signedIn ? '<button class="lp-btn go vp-go" data-view="vip">See the VIP Club</button>' : ''}
      </div>`;
  if (!signedIn || !v) {
    const first = v?.tiers.find((t) => t.id !== 'none');
    return `<div class="vp-banner t-none${home ? ' vp-home' : ''}">
      <i class="tier-mark vp-ghost" aria-hidden="true"></i>
      ${intro}
      <div class="vp-me foil vm-empty"${home ? ' data-vip-card role="link" tabindex="0" aria-label="Open the VIP Club"' : ''}><i class="fl-holo" aria-hidden="true"></i><i class="fl-topo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i>
        <div class="vm-head">${badge('bronze', 'lg')}<div class="vm-t"><small>Your level</small><b>${signedIn ? 'Loading…' : 'Start your climb'}</b></div></div>
        <span class="bar"><i style="width:0%"></i></span>
        <div class="vm-sub"><span>$0 wagered</span><span>${first ? `${usdShort(first.min)} to ${esc(first.name)}` : 'Bronze from your first bets'}</span></div>
        ${signedIn ? '' : '<div class="vm-cta"><button class="vm-claim" data-signin="up">Sign up</button><button class="vm-login" data-signin="in">Log in</button></div>'}
      </div>
    </div>`;
  }
  return `<div class="vp-banner t-${esc(v.level.tier)}${home ? ' vp-home' : ''}">
      <i class="tier-mark vp-ghost" aria-hidden="true"></i>
      ${intro}
      <div class="vp-me foil"${home ? ' data-vip-card role="link" tabindex="0" aria-label="Open the VIP Club"' : ''}><i class="fl-holo" aria-hidden="true"></i><i class="fl-topo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i>
        <div class="vm-head">${badge(v.level.tier, 'lg')}<div class="vm-t"><small>Your level</small><b>${esc(v.level.name)}</b></div></div>
        <span class="bar"><i class="vbar-in" data-vbar style="width:${(v.progress * 100).toFixed(1)}%"></i></span>
        <div class="vm-sub"><span data-vwag>${usdShort(v.plainWageredUsd ?? v.wageredUsd)} wagered</span><span data-vto>${v.next ? `${usdShort(Math.max(0, v.next.min - v.wageredUsd))} to ${esc(v.next.name)}` : 'Top level reached'}</span></div>
        <div class="vm-stats">
          <div><small>Rakeback</small><b>${(v.rakeback * 100).toFixed(1)}%</b></div>
          <div><small>Next level pays</small><b>${v.next ? usd(v.tiers.find((t) => t.id === v.next!.tier)!.levelUp) : '—'}</b></div>
        </div>
        ${v.levelUpOwedUsd ? `<button class="vm-claim" data-claim="level-up">Claim ${usd(v.levelUpOwedUsd)} level-up bonus</button>` : ''}
      </div>
    </div>`;
}
export function vipPage() {
  const v = vip;
  if (!v) return `<section class="vp">${skel('vip')}</section>`;
  const at = v.tiers.findIndex((t) => t.id === v.level.tier);
  const cols = v.tiers.filter((t) => t.id !== 'none');
  const ti = (id: string) => v.tiers.findIndex((t) => t.id === id);
  const cur = (id: string) => (ti(id) === at ? ' cur' : '');
  type T = (typeof cols)[number];
  const rows: { name: string; cell: (t: T) => string }[] = [
    { name: 'Rakeback', cell: (t) => `<b class="vt-v">${(t.rakeback * 100).toFixed(1)}%</b>` },
    { name: 'Rank-up bonus', cell: (t) => `<b class="vt-v">${usd(t.levelUp)}</b>` },
    ...v.perks.map((p) => ({ name: p.name, cell: (t: T) => (ti(t.id) >= ti(p.from) ? `<span class="yes">${TICK}</span>` : '<span class="no"></span>') })),
  ];
  const theBenefits: [string, string, string][] = [
    ['trophy', 'Rewards that keep up', 'Rakeback, level-up cash and missions all grow with your tier, so the more you play the more comes back.'],
    ['holdwin', 'Claim when you like', 'Rewards wait in your Rewards drawer until you take them. Nothing expires while you are busy playing.'],
    ['user', 'People who know you', 'Round-the-clock support for everyone, and a personal VIP host from Platinum up.'],
  ];
  const faq: [string, string][] = [
    ['What is the VIP Club?', 'Our loyalty programme. Everyone is in it from their first bet: there is nothing to sign up for, and it costs nothing.'],
    ['How do I level up?', 'Every bet on every game counts towards your level, win or lose. Your level goes by the total you have wagered, and it never goes down.'],
    ['What do I get for ranking up?', 'Every tier pays a cash bonus the moment you reach it. Find it waiting in Rewards. Your rakeback rises with every tier too.'],
    ['What is rakeback?', 'A share of every bet you place comes back to you. Claim it whenever you like from Rewards; the share grows as you climb.'],
    ['What are daily missions?', 'A new task every day, from Monday to Saturday, each paying cash or free spins. Finish four in a week to open the Sunday chest. Missions get bigger and pay more as you climb.'],
    ['Can I drop a tier?', 'No. Your level is based on everything you have ever wagered, so once you reach a tier it is yours to keep.'],
    ['When do VIP hosts and events start?', 'From Platinum you get a personal VIP host and reloads; from Diamond, invitations to exclusive events.'],
  ];
  const benefits: [string, string, string][] = [
    ['holdwin', 'Rakeback on every bet', `Up to ${(v.tiers[v.tiers.length - 1]!.rakeback * 100).toFixed(1)}% of every bet back, claim any time.`],
    ['trophy', 'Cash every rank', 'Seven tiers, and each one pays out the moment you reach it.'],
    ['calendar', 'Daily missions', 'A mission a day and a chest on Sunday, bigger as you climb.'],
    ['user', 'Your own VIP host', 'From Platinum: a personal host, reloads and bespoke offers.'],
  ];
  // phones show one tier's perks at a time: yours, or the next one if you haven't reached a tier yet
  const vtmSel = (cols.find((t) => ti(t.id) === at) ?? cols.find((t) => ti(t.id) > at) ?? cols[0])?.id;
  return `<section class="vp">
    ${vipBanner(true)}

    <div class="vp-perks">${benefits.map(([ic, t, d]) => `<div class="vpk"><span class="vpk-ic">${ctx.svg(ic)}</span><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div>

    <h2 class="vp-h2">Climb the ranks</h2>
    <div class="vp-ladder">${cols
      .map((t, i) => {
        const reached = ti(t.id) <= at;
        return `<div class="vl foil t-${esc(t.id)}${cur(t.id)}${reached ? ' got' : ''}"><i class="fl-holo" aria-hidden="true"></i><i class="fl-topo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i>${badge(t.id, 'lg')}<b>${esc(t.name)}</b><span>${usdShort(t.min)}+</span>${ti(t.id) === at ? '<em>You are here</em>' : i === at ? '<em>Next tier</em>' : ''}</div>`;
      })
      .join('')}</div>

    <h2 class="vp-h2">Perks by tier</h2>
    ${''}<div class="vtm" data-vtm>
      <div class="vtm-tabs" role="tablist">${cols.map((t, i) => `<button role="tab" class="vtm-tab t-${esc(t.id)}${t.id === vtmSel ? ' on' : ''}" data-vtm-tier="${esc(t.id)}">${badge(t.id, 'sm')}<span>${esc(t.name)}</span></button>`).join('')}</div>
      ${cols.map((t, i) => `<div class="vtm-card t-${esc(t.id)}" data-vtm-card="${esc(t.id)}" ${t.id === vtmSel ? '' : 'hidden'}>
        <div class="vtm-head">${badge(t.id, 'md')}<div><b>${esc(t.name)}</b><small>From ${usdShort(t.min)} wagered${ti(t.id) === at ? ' · you are here' : ''}</small></div></div>
        ${rows.map((r) => `<div class="vtm-row"><span>${esc(r.name)}</span><span class="vtm-v">${r.cell(t)}</span></div>`).join('')}
      </div>`).join('')}
    </div>
    <div class="vt-scroll"><div class="vt" style="--cols:${cols.length};--rows:${rows.length}">
      <i class="vt-band" aria-hidden="true"></i>
      <div class="vt-col vt-lab"><div class="vt-head"><b>Perks</b></div>${rows.map((r, i) => `<div class="vt-c" data-r="${i}">${esc(r.name)}</div>`).join('')}</div>
      ${cols
        .map(
          (t) => `<div class="vt-col t-${esc(t.id)}${cur(t.id)}">
        <div class="vt-head">${badge(t.id, 'md')}<b>${esc(t.name)}</b><span>${usdShort(t.min)}+</span>${ti(t.id) === at ? '<em>You</em>' : ''}</div>
        ${rows.map((r, i) => `<div class="vt-c" data-r="${i}">${r.cell(t)}</div>`).join('')}
      </div>`,
        )
        .join('')}
    </div></div>

    <h2 class="vp-h2">The benefits</h2>
    <div class="vp-bens">${theBenefits.map(([ic, t, d]) => `<div class="vbn"><span class="vbn-ic">${ctx.svg(ic)}</span><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div>

    <h2 class="vp-h2">Questions</h2>
    <div class="vp-fq">${faq
      .map(
        ([q, a], i) => `<div class="fq${i === 0 ? ' open' : ''}"><button class="fq-q" data-faq aria-expanded="${i === 0}">${esc(q)}<i class="fq-x" aria-hidden="true"></i></button><div class="fq-a"><div><p>${esc(a)}</p></div></div></div>`,
      )
      .join('')}</div>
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
    <span class="snm-icw"><span class="snm-ic foil t-none"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="snm-tix" aria-hidden="true"></i></span>${n ? `<b class="snm-dot">${n}</b>` : ''}</span>
    <span class="snm-t"><b>Daily Missions</b><small>${esc(sub)}</small><span class="snm-pips">${pips}</span></span>
  </button>`;
}
/** the Missions entry at the top of Notifications: today's task, its progress, and anything ready to claim */
export function missionsReady() {
  return ready();
}
export function noteHtml() {
  if (!LOYALTY_UI || !missions) return '';
  const m = missions;
  const n = ready();
  const d = m.days[m.today];
  if (!d) return '';
  const pct = Math.min(100, Math.round((d.have / Math.max(1, d.need)) * 100));
  const head = n ? `${n} mission reward${n > 1 ? 's' : ''} ready to claim` : d.state === 'claimed' ? 'Today’s mission is done' : 'Today’s mission';
  const body = d.state === 'claimed' ? 'Back tomorrow with a new one.' : `${d.title} · ${rewardText(d.reward)}`;
  const foot = n
    ? '<span class="nt-cta">Claim</span>'
    : d.state === 'active'
      ? `<span class="nt-bar"><i style="width:${pct}%"></i></span><span class="nt-pg">${d.unit === 'usd' ? `${ctx.cash(d.have * 1_000_000)} / ${ctx.cash(d.need * 1_000_000)}` : `${d.have} / ${d.need}`}</span>`
      : '';
  return `<button class="nt nt-ms${n ? ' hot' : ''}" data-missions>
    <span class="nt-ic snm-ic foil t-none"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="snm-tix" aria-hidden="true"></i></span>
    <span class="nt-t"><small>Daily Missions</small><b>${esc(head)}</b><em>${esc(body)}</em>${foot ? `<span class="nt-foot">${foot}</span>` : ''}</span>
  </button>`;
}
function renderCard() {
  const el = document.querySelector<HTMLElement>('.sn-mission');
  if (el) el.outerHTML = cardHtml();
}

// ------------------------------------------------------------------ missions calendar
let open: HTMLElement | null = null;

export async function openMissions() {
  const m = modal(`<div class="ms" data-ms>${skel('missions')}</div>`, { wide: true, sheet: true, onClose: () => (open = null) });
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
    : d.state === 'active' ? `<span class="mc-bar"><i style="width:${pct.toFixed(1)}%"></i></span><span class="mc-prog">${esc(prog)}</span>${(d as { goal?: string }).goal === 'mobile' ? `<button class="mc-btn" data-ms-mobile>Add mobile</button>` : isSports(d) ? '<button class="mc-btn" data-ms-sports>Bet now</button>' : d.gameId ? `<button class="mc-btn" data-ms-play="${esc(d.gameId)}">Play</button>` : ''}`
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

/** a sports mission: its button opens Sports, its tile is the sports badge */
const isSports = (d: Day) => ['sbets', 'ssports'].includes((d as { goal?: string }).goal ?? '');
/** a mission as a card in the promo cards' style: the game's tile, the day, the prize, the job and its one action */
const guessGame = (d: Day) => {
  if (d.gameId) return d.gameId;
  const t = d.title.toLowerCase();
  if (t.includes('scratch')) return 'emerald-fortune';
  if (t.includes('crash')) return 'crash';
  if (t.includes('original')) return 'plinko';
  if (t.includes('slot')) return 'lantern-lode';
  return ['thunder-wheel', 'lantern-lode', 'blackjack', 'chicken', 'crash', 'plinko'][d.day % 6]!;
};
function card3(d: Day) {
  const date = new Date(d.date).getUTCDate();
  const big = d.day === 6;
  const pct = Math.min(100, (d.have / d.need) * 100);
  const reward = d.reward.type === 'cash' ? ctx.cash(d.reward.amount) : `${d.reward.count} spins`;
  const rewardSub = d.reward.type === 'cash' ? '' : `on ${d.reward.gameName}`;
  const ahead = d.day - (missions?.today ?? 0);
  const prog = d.unit === 'usd' ? `${usd(d.have)} / ${usd(d.need)}` : `${d.have} / ${d.need}`;
  const chip =
    d.state === 'ready' ? '<em class="mc3-chip go">Ready</em>'
    : d.state === 'active' ? '<em class="mc3-chip now">Today</em>'
    : d.state === 'claimed' ? `<em class="mc3-chip ok">${TICK}Claimed</em>`
    : d.state === 'missed' ? '<em class="mc3-chip">Missed</em>'
    : big ? '<em class="mc3-chip">Sunday</em>'
    : `<em class="mc3-chip">${LOCK}${ahead === 1 ? 'Tomorrow' : `In ${ahead} days`}</em>`;
  const foot =
    d.state === 'ready' ? `<button class="mc3-btn go" data-ms-claim="${d.day}">Claim ${esc(reward)}</button>`
    : d.state === 'active' ? `<span class="mc3-bar"><i style="width:${pct.toFixed(1)}%"></i></span><span class="mc3-prog">${esc(prog)}</span>${(d as { goal?: string }).goal === 'mobile' ? `<button class="mc3-btn" data-ms-mobile>Add mobile</button>` : isSports(d) ? '<button class="mc3-btn" data-ms-sports>Bet now</button>' : d.gameId ? `<button class="mc3-btn" data-ms-play="${esc(d.gameId)}">Play</button>` : ''}`
    : big ? `<span class="mc3-bar"><i style="width:${pct.toFixed(1)}%"></i></span><span class="mc3-prog">${d.have} / ${d.need} missions</span>`
    : '';
  if (big) {
    const fan = ['thunder-wheel', 'lantern-lode', 'emerald-fortune'].map((g, i) => `<img style="--i:${i - 1}" src="${esc(ctx.tile(g) ?? '')}" alt="" loading="lazy">`).join('');
    return `<div class="mc3 big foil t-none foil-keep s-${d.state}" data-mc><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i>
      <span class="mc3-fan">${fan}</span>
      <div class="mc3-b"><span class="mc3-day"><b>Sun</b> ${date}${chip}</span><small class="mc3-k">Weekly chest</small><b class="mc3-rw">${esc(reward)}</b><p class="mc3-task">Finish 4 of this week’s missions</p><div class="mc3-foot">${foot}</div></div>
    </div>`;
  }
  const g = guessGame(d);
  return `<div class="mc3 s-${d.state}" data-mc>
    <span class="mc3-tile${isSports(d) ? ' sp' : ''}">${isSports(d) ? ctx.svg('football') : ctx.tile(g) ? `<img src="${esc(ctx.tile(g)!)}" alt="" loading="lazy">` : ''}</span>
    <div class="mc3-b"><span class="mc3-day"><b>${DOW[d.day]}</b> ${date}${chip}</span>
      <b class="mc3-rw">${esc(reward)}${rewardSub ? `<small>${esc(rewardSub)}</small>` : ''}</b>
      <p class="mc3-task">${esc(d.title)}</p>
      ${foot ? `<div class="mc3-foot">${foot}</div>` : ''}</div>
  </div>`;
}
function renderMissions(panel: HTMLElement) {
  const m = missions;
  const root = panel.querySelector<HTMLElement>('[data-ms]');
  if (!m || !root) return;
  const v = m.vip;
  root.innerHTML = `<header class="ms-head">
      <div><h2>Daily Missions</h2><p>A new mission every day and a chest on Sunday. Resets in ${left(m.endsAt)}.</p></div>
      <button class="ms-lv" data-vip>${badge(v.level.tier, 'sm')}<span><b>${esc(v.level.name)}</b><small>${v.next ? `${usdShort(Math.max(0, v.next.min - v.wageredUsd))} to ${esc(v.next.name)}` : 'Top level'}</small></span><i class="ms-lvbar"><i data-vbar style="width:${(v.progress * 100).toFixed(1)}%"></i></i></button>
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
  if (t.closest('[data-ms-sports]')) {
    $$('.modal').forEach((m) => m.querySelector('.modal-x')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    return ctx.go('sports');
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
  // the "add your mobile" mission: off to the account settings, where the number goes in
  if (t.closest('[data-ms-mobile]')) {
    $$('.modal').forEach((m) => m.querySelector('.modal-x')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    return ctx.go('settings');
  }
  const cl = t.closest<HTMLButtonElement>('[data-ms-claim]');
  if (cl) {
    cl.disabled = true;
    try {
      const r = await ctx.call<{ balance?: number; gameId?: string; reward: Reward }>('claimMission', { day: Number(cl.dataset.msClaim) });
      if (r.balance !== undefined) ctx.setBalance(r.balance);
      ctx.confetti(cl);
      toast(r.reward.type === 'cash' ? `${rewardText(r.reward)} added to your balance.` : `${r.reward.count} free spins on ${r.reward.gameName}: they're waiting in Your prizes.`, 'ok', { title: 'Mission reward claimed' });
      if (r.reward.type === 'spins') dispatchEvent(new Event('slotzi:rewards'));
      await loadLoyalty();
    } catch (err) {
      cl.disabled = false;
      toast(errMsg(err), 'err');
    }
  }
}

/** today's mission for the Home dashboard */
export function todayMission() {
  const m = missions;
  const d = m?.days[m.today];
  if (!m || !d) return null;
  return { title: d.title, reward: rewardText(d.reward), state: d.state, pct: Math.min(1, d.need ? d.have / d.need : 0), ready: ready() };
}


// ------------------------------------------------------------------ level up: a big moment
/** run once no game is busy playing a round (the level-up never lands mid-spin) */
function whenIdle(run: () => void) {
  let since = 0;
  const t0 = Date.now();
  const busy = () => {
    const f = document.querySelector<HTMLIFrameElement>('.player:not(.mini) iframe');
    if (!f) return false;
    try {
      const d = f.contentDocument;
      return !!d?.querySelector('.busy, .sm-bar [data-a=bet][disabled], [data-c=bet][disabled]');
    } catch {
      return Date.now() - t0 < 4000;
    }
  };
  const iv = setInterval(() => {
    if (busy()) return void (since = 0);
    if (!since) since = Date.now();
    if (Date.now() - since >= 900 || Date.now() - t0 > 60_000) {
      clearInterval(iv);
      run();
    }
  }, 250);
}
const tierName = (v: Vip, id: string) => v.tiers.find((t) => t.id === id)?.name ?? id;
function luCard(l: Level, v: Vip, pct: number, sub: string) {
  return `<i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i>
    <div class="vm-head">${badge(l.tier, 'lg')}<div class="vm-t"><small>${l.index === 0 ? 'Your level' : `${esc(tierName(v, l.tier))} tier`}</small><b>${esc(l.name)}</b></div></div>
    <span class="bar"><i style="width:${pct}%"></i></span>
    <div class="vm-sub"><span>${sub}</span></div>`;
}
/** the old level's card fills its bar, flips into the new level with a flash, rays and confetti; then the bonus to claim */
export function levelUp(from: Level, fromV: Vip) {
  const v = vip;
  if (!v) return;
  document.querySelector('.lu')?.remove();
  const to = v.level;
  const newTier = to.tier !== from.tier;
  const owed = v.levelUpOwedUsd;
  const el = document.createElement('div');
  el.className = `lu t-${esc(to.tier)}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', `Level up: you reached ${to.name}`);
  el.innerHTML = `<div class="lu-bg" aria-hidden="true"><i class="lu-rays"></i><i class="lu-glow"></i></div>
    <div class="lu-box">
      <button class="lu-x" data-lu-x aria-label="Close">${ctx.svg('close')}</button>
      <p class="lu-k">VIP Club</p>
      <h2 class="lu-h">Level up!</h2>
      <p class="lu-s" data-lu-s>${esc(from.name)} complete</p>
      <div class="lu-stage"><div class="vp-me foil lu-card t-${esc(from.tier)}" data-lu-card>${luCard(from, fromV, Math.round(fromV.progress * 100), 'Filling up…')}</div><i class="lu-flash" aria-hidden="true"></i></div>
      <div class="lu-foot" data-lu-foot>
        ${newTier ? `<span class="lu-chip">New tier · ${esc(tierName(v, to.tier))}</span>` : ''}
        <p class="lu-line">Rakeback <b>${(v.rakeback * 100).toFixed(1)}%</b>${v.next ? ` · next up <b>${esc(v.next.name)}</b>` : ''}</p>
        <div class="lu-acts">
          ${owed ? `<button class="lu-claim" data-lu-claim>Claim ${usd(owed)}</button>` : `<button class="lu-claim" data-lu-x>Keep playing</button>`}
          <button class="lu-share" data-lu-share>${ctx.svg('chat')}Share to chat</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(el);
  document.body.classList.add('lu-open');
  const card = el.querySelector<HTMLElement>('[data-lu-card]')!;
  const close = () => {
    el.classList.add('out');
    document.body.classList.remove('lu-open');
    setTimeout(() => el.remove(), 320);
  };
  requestAnimationFrame(() => el.classList.add('in'));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 1. the old card's bar runs to the end
  const bar = card.querySelector<HTMLElement>('.bar > i')!;
  const stop = reduce ? undefined : sfx.play('count_loop', { gain: 0.45 });
  setTimeout(() => (bar.style.width = '100%'), 350);
  // 2. it flips into the new level: flash, rays, confetti, the big prize sound
  setTimeout(() => {
    stop?.(0.06);
    const swap = () => {
      card.className = `vp-me foil lu-card t-${to.tier}`;
      card.innerHTML = luCard(to, v, Math.round(v.progress * 100), v.next ? `${usdShort(Math.max(0, v.next.min - v.wageredUsd))} to ${esc(v.next.name)}` : 'Top level reached');
      el.querySelector('[data-lu-s]')!.innerHTML = `You reached <b>${esc(to.name)}</b>`;
    };
    if (reduce) {
      swap();
    } else {
      card.animate([{ transform: 'rotateY(0deg) scale(1)' }, { transform: 'rotateY(90deg) scale(1.04)' }], { duration: 260, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)', fill: 'forwards' }).onfinish = () => {
        swap();
        card.animate([{ transform: 'rotateY(-90deg) scale(1.04)' }, { transform: 'rotateY(0deg) scale(1.08)', offset: 0.7 }, { transform: 'rotateY(0deg) scale(1)' }], { duration: 620, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.2)', fill: 'forwards' });
      };
    }
    setTimeout(() => {
      el.classList.add('done');
      sfx.play(newTier ? 'prize_legendary' : 'prize_epic', { gain: 1.2 });
      ctx.confetti(card);
      setTimeout(() => ctx.confetti(card), 260);
    }, reduce ? 0 : 260);
  }, 1500);
  el.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-lu-x]') || t === el.querySelector('.lu-bg')) return close();
    if (t.closest('[data-lu-share]')) {
      close();
      return ctx.shareLevel(to.name, to.tier);
    }
    const b = t.closest<HTMLButtonElement>('[data-lu-claim]');
    if (b && !b.disabled) {
      b.disabled = true;
      try {
        const r = await ctx.call<{ amount: number; balance: number }>('claim', { rewardId: 'level-up' });
        ctx.setBalance(r.balance);
        ctx.confetti(b);
        b.classList.add('ok');
        b.innerHTML = `${TICK}${usd(owed)} added`;
        void loadLoyalty();
        setTimeout(close, 1800);
      } catch (err) {
        b.disabled = false;
        b.textContent = errMsg(err);
      }
    }
  });
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      close();
      document.removeEventListener('keydown', key);
    }
  };
  document.addEventListener('keydown', key);
}
// ?levelup=preview: the level-up moment on demand, from the level below yours to yours
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('levelup') === 'preview') {
  const wait = setInterval(() => {
    const v = vip;
    if (!v || !ctx) return;
    clearInterval(wait);
    // one level per tier: the level below yours is the tier below
    const prevTier = v.tiers[Math.max(0, v.tiers.findIndex((t) => t.id === v.level.tier) - 1)]!;
    const from: Level = v.level.index === 0
      ? { index: 0, tier: 'none', sub: 0, name: 'Unranked', min: 0 }
      : { index: v.level.index - 1, tier: prevTier.id, sub: prevTier.id === 'none' ? 0 : 1, name: prevTier.name, min: 0 };
    const to = v.level.index === 0 ? { index: 1, tier: v.tiers[1]!.id, sub: 1, name: v.tiers[1]!.name, min: v.tiers[1]!.min } : null;
    if (to) vip = { ...v, level: to };
    setTimeout(() => levelUp(from, { ...v, progress: 0.62 }), 1500);
    if (to) setTimeout(() => (vip = v), 2500);
  }, 300);
}
