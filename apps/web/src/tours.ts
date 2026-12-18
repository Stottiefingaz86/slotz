/**
 * Tournaments in the lobby: the Tournaments page, a tournament's sheet (leaderboard, prizes, games),
 * and the strip that rides above a game while you play it on tournament credits.
 *
 * Two kinds: cash entry (pay the fee, get a stack of credits) and freerolls (free, same stack).
 * Everyone starts level; whoever has made the most credits when the clock runs out wins.
 * The platform keeps the schedule, the entries and the board, and pays the top 10 at the end.
 */

export type TourRow = { rank: number; name: string; mine: boolean; profit: number; prizeUsd: number };
export type Tour = {
  id: string;
  key: string;
  name: string;
  kind: 'cash' | 'freeroll';
  games: string[];
  entryUsd: number;
  guaranteeUsd: number;
  credits: number;
  art: string;
  startsAt: number;
  endsAt: number;
  regOpensAt: number;
  regClosesAt: number;
  state: 'upcoming' | 'live' | 'finished';
  regOpen: boolean;
  rebuys: number;
  entrants: number;
  poolUsd: number;
  board: TourRow[];
  me: (TourRow & { credits: number; paidUsd: number; settledPrizeUsd?: number; settled: boolean; out?: boolean; rebuys?: number; rebuysLeft?: number; canRebuy?: boolean }) | null;
};
type Game = { id: string; name: string; promo?: string; tile?: string; thumb?: string; kind: string };

export interface TourCtx {
  call<T>(method: string, args?: Record<string, unknown>): Promise<T>;
  esc(s: string): string;
  svg(name: string, cls?: string): string;
  toast(msg: string, kind?: 'ok' | 'err' | 'info' | 'warn' | 'pending', opts?: { title?: string; ms?: number; action?: { label: string; run: () => void } }): { close(): void; update?(m: string, k?: string): void };
  errMsg(e: unknown): string;
  modal(html: string, opts?: { wide?: boolean; onClose?: () => void; sheet?: boolean }): { panel: HTMLElement; close: () => void };
  game(id: string): Game | undefined;
  /** open a game on the tournament's credits */
  play(tourId: string, gameId: string): void;
  signedIn(): boolean;
  signIn(): void;
  balanceChanged(): void;
  /** re-render the page if it is showing */
  refresh(): void;
}

let c: TourCtx;
let list: Tour[] | null = null;
let loading: Promise<void> | null = null;
let filter: 'all' | 'live' | 'upcoming' | 'freeroll' | 'finished' = 'all';

export function initTours(ctx: TourCtx) {
  c = ctx;
  // one clock for every countdown on screen
  setInterval(tick, 1000);
  // known before anyone opens a game, so the game page shows its tournaments straight away; kept fresh
  setTimeout(() => void load(), 1200);
  setInterval(() => void load(true), 60_000);
  document.addEventListener('click', (e) => void onClick(e));
}

// ------------------------------------------------------------------ formatting
export const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const usd2 = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const credits = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${credits(Math.abs(n))}`;
export function span(ms: number) {
  if (ms <= 0) return '0s';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${String(sec).padStart(2, '0')}s` : `${sec}s`;
}
const at = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
/** "Ends in 1h 2m" style lines tick on their own: data-cd is the moment, data-cd-pre the words before it */
const cd = (pre: string, t: number) => `<span data-cd="${t}" data-cd-pre="${pre}">${pre} <b>${span(t - Date.now())}</b></span>`;
function when(t: Tour) {
  if (t.state === 'live') return cd('Ends in', t.endsAt);
  if (t.state === 'upcoming') return cd('Starts in', t.startsAt);
  return `<span>Ended ${at(t.endsAt)}</span>`;
}
function tick() {
  const now = Date.now();
  let ended = false;
  document.querySelectorAll<HTMLElement>('[data-cd]').forEach((el) => {
    const left = Number(el.dataset.cd) - now;
    if (left <= 0) ended = true;
    el.innerHTML = `${el.dataset.cdPre} <b>${span(left)}</b>`;
  });
  document.querySelectorAll<HTMLElement>('[data-cdv]').forEach((el) => {
    const left = Number(el.dataset.cdv) - now;
    if (left <= 0) ended = true;
    el.textContent = span(left);
  });
  // a tournament started or ended on screen: fetch the new state
  if (ended && list && !loading) void load(true);
}

// ------------------------------------------------------------------ data
export async function load(force = false) {
  if (loading) return loading;
  if (list && !force) return;
  loading = c
    .call<Tour[]>('tournaments')
    .then((r) => {
      list = r;
    })
    .catch(() => {
      list ??= [];
    })
    .finally(() => {
      loading = null;
      c.refresh();
    });
  return loading;
}
export const tours = () => list;
export function forGame(gameId: string) {
  return (list ?? []).filter((t) => t.games.includes(gameId) && t.state !== 'finished');
}

// ------------------------------------------------------------------ cards
const art = (t: Tour) => c.game(t.art)?.promo ?? c.game(t.art)?.tile ?? '';
/** a tournament's picture, composed: the type's colour (teal freeroll, gold cash), its games' tiles fanned, the holo trophy in front */
function artHtml(t: Tour) {
  const ids = [...new Set([t.art, ...t.games])].filter((id) => c.game(id)).slice(0, 3);
  const n = ids.length;
  const tiles = ids
    .map((id, i) => {
      const g = c.game(id)!;
      const src = g.thumb ?? g.tile ?? '';
      return src ? `<span class="tca-t" style="--i:${i - (n - 1) / 2};--z:${i === Math.floor(n / 2) ? 3 : 1}"><img src="${c.esc(src)}" alt="" loading="lazy" decoding="async"></span>` : '';
    })
    .join('');
  return `<div class="tca k-${t.kind}" aria-hidden="true"><i class="tca-foil"></i>${tiles}<i class="tca-cup"><b></b><s></s></i></div>`;
}
function kindChip(t: Tour) {
  return t.kind === 'freeroll' ? '<span class="tc-kind free">Freeroll</span>' : `<span class="tc-kind">${usd(t.entryUsd)} entry</span>`;
}
function stateChip(t: Tour) {
  return t.state === 'live' ? '<span class="tc-st live"><i></i>Live</span>' : t.state === 'upcoming' ? '<span class="tc-st">Upcoming</span>' : '<span class="tc-st done">Finished</span>';
}
function gamesLine(t: Tour) {
  const names = t.games.map((id) => c.game(id)?.name).filter(Boolean) as string[];
  return names.length <= 2 ? names.join(' · ') : `${names.slice(0, 2).join(' · ')} +${names.length - 2} more`;
}
/** the button a card or sheet ends on, by where the player stands */
function cta(t: Tour, big = false) {
  const cls = `tc-cta${big ? ' big' : ''}`;
  if (t.state === 'finished') return `<button class="${cls} ghost" data-tour-open="${t.id}">Results</button>`;
  if (t.me) {
    if (t.state === 'live' && t.me.canRebuy) return `<button class="${cls} go" data-tour-rebuy="${t.id}">${c.svg('reload')}Rebuy · ${t.kind === 'freeroll' ? 'Free' : usd(t.entryUsd)}</button>`;
    if (t.state === 'live' && t.me.out) return `<button class="${cls} ghost" disabled>Out of credits</button>`;
    if (t.state === 'live') return `<button class="${cls} go" data-tour-play="${t.id}">${c.svg('play')}Play</button>`;
    return `<button class="${cls} ghost in" data-tour-open="${t.id}">${c.svg('check')}You’re in</button>`;
  }
  if (t.regOpen) return `<button class="${cls} go" data-tour-join="${t.id}">${t.kind === 'freeroll' ? 'Join free' : `Join · ${usd(t.entryUsd)}`}</button>`;
  if (Date.now() < t.regOpensAt) return `<button class="${cls} ghost" disabled>Opens ${at(t.regOpensAt)}</button>`;
  return `<button class="${cls} ghost" disabled>Registration closed</button>`;
}
function myLine(t: Tour) {
  if (!t.me) return '';
  if (t.state === 'finished')
    return `<div class="tc-me">${t.me.settledPrizeUsd ? `<b>${ord(t.me.rank)}</b> · won <b>${usd2(t.me.settledPrizeUsd)}</b>` : `<b>${ord(t.me.rank)}</b> of ${t.entrants.toLocaleString('en-US')}`}</div>`;
  if (t.state === 'upcoming') return `<div class="tc-me">${credits(t.me.credits)} credits ready</div>`;
  return `<div class="tc-me"><b>#${t.me.rank}</b> · <span class="${t.me.profit >= 0 ? 'up' : 'dn'}">${signed(t.me.profit)}</span></div>`;
}
export function card(t: Tour) {
  // art (with the clock) → name → prize pool → the three facts → one action
  const img = art(t);
  return `<article class="tc2 s-${t.state}${t.me ? ' joined' : ''}" data-tour-open="${t.id}" tabindex="0">
    <div class="tc2-art">${artHtml(t)}
      <div class="tc2-tags">${stateChip(t)}${t.me ? `<span class="tc2-in">${c.svg('check')}You’re in</span>` : ''}</div>
      <span class="tc2-clock">${c.svg('recent')}${when(t)}</span></div>
    <div class="tc2-b">
      <h3>${c.esc(t.name)}</h3>
      <p class="tc2-g">${c.esc(gamesLine(t))}</p>
      <div class="tc2-pool"><small>Prize pool</small><b>${usd(t.poolUsd)}</b></div>
      <div class="pt-facts"><span><small>Entry</small><b>${t.kind === 'freeroll' ? 'Free' : usd(t.entryUsd)}</b></span><span><small>Players</small><b>${t.entrants.toLocaleString('en-US')}</b></span><span><small>Credits</small><b>${t.credits.toLocaleString('en-US')}</b></span></div>
    </div>
    <div class="tc2-f">${cta(t)}</div>
  </article>`;
}

/** Home: the next tournament beside the race card, art on the left so both cards sit at one compact height */
export function homeCard(t: Tour) {
  const img = art(t);
  return `<article class="th s-${t.state}" data-tour-open="${t.id}" tabindex="0">
    <div class="th-art">${artHtml(t)}<div class="tc2-tags">${stateChip(t)}</div></div>
    <div class="th-b">
      <div class="th-top"><span class="th-k">${t.kind === 'freeroll' ? 'Freeroll' : 'Tournament'}${t.me ? ` · <em>${c.svg('check')}You’re in</em>` : ''}</span><span class="th-clock">${c.svg('recent')}${when(t)}</span></div>
      <h3>${c.esc(t.name)}</h3>
      <div class="th-pool"><small>Prize pool</small><b>${usd(t.poolUsd)}</b></div>
      <div class="pt-facts"><span><small>Entry</small><b>${t.kind === 'freeroll' ? 'Free' : usd(t.entryUsd)}</b></span><span><small>Players</small><b>${t.entrants.toLocaleString('en-US')}</b></span><span><small>Credits</small><b>${t.credits.toLocaleString('en-US')}</b></span></div>
      <div class="th-f">${cta(t)}</div>
    </div>
  </article>`;
}

// ------------------------------------------------------------------ page
export function page() {
  if (!list) {
    void load();
    return `<section class="tp tp2"><div class="tp-hero sk"></div><div class="tp-grid">${'<div class="tc2 sk"><div class="tc2-art"></div><div class="tc2-b"><i></i><i></i><i></i></div></div>'.repeat(6)}</div></section>`;
  }
  const chips: [typeof filter, string][] = [['all', 'All'], ['live', 'Live'], ['upcoming', 'Upcoming'], ['freeroll', 'Freerolls'], ['finished', 'Finished']];
  const pick = list.filter((t) => (filter === 'all' ? t.state !== 'finished' : filter === 'freeroll' ? t.kind === 'freeroll' && t.state !== 'finished' : t.state === filter));
  const order = { live: 0, upcoming: 1, finished: 2 };
  pick.sort((a, b) => order[a.state] - order[b.state] || (a.state === 'finished' ? b.endsAt - a.endsAt : a.startsAt - b.startsAt));
  const mine = list.filter((t) => t.me && t.state !== 'finished').sort((a, b) => order[a.state] - order[b.state] || a.startsAt - b.startsAt);
  const open = list.filter((t) => t.state !== 'finished');
  const live = open.filter((t) => t.state === 'live').length;
  const pools = open.reduce((n, t) => n + t.poolUsd, 0);
  const mineRow = (t: Tour) => {
    const img = art(t);
    const stand = t.state === 'live' ? `<span class="tm-st"><b>#${t.me!.rank}</b> of ${t.entrants.toLocaleString('en-US')} · <em class="${t.me!.profit > 0 ? 'up' : t.me!.profit < 0 ? 'dn' : ''}">${signed(t.me!.profit)}</em></span>` : `<span class="tm-st">${credits(t.me!.credits)} credits ready</span>`;
    return `<article class="tm" data-tour-open="${t.id}" tabindex="0"><span class="tm-thumb">${img ? `<img src="${c.esc(img)}" alt="" loading="lazy">` : ''}</span>
      <span class="tm-mid"><span class="tm-top">${stateChip(t)}<small>${when(t)}</small></span><b>${c.esc(t.name)}</b>${stand}</span>${cta(t)}</article>`;
  };
  return `<section class="tp tp2">
    <div class="pr-lead3 tp-hero3 foil t-none foil-keep"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i>
      <span class="pl3-art"><img src="${c.esc(c.game('lantern-lode')?.promo ?? 'art/lantern-lode/promo.jpg')}" alt="" loading="lazy" decoding="async"></span>
      <div class="pl3-t"><span class="lv4-k">${c.svg('trophy')}Tournaments</span><h2>Same stack. Most profit wins.</h2>
        <p>Everyone starts with the same credits. When the clock runs out, the top 10 share the pool in real money.</p>
        <div class="pl3-acts"><span class="pl3-tag foil t-none foil-keep"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><span><b>${live}</b> live now</span></span><span class="pl3-tag foil t-none foil-keep"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><span><b>${usd(pools)}</b> up for grabs</span></span>${mine.length ? `<span class="pl3-tag foil t-none foil-keep"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><span>You’re in <b>${mine.length}</b></span></span>` : ''}</div>
        <p class="tp-how3">Join with the entry fee, or free in a freeroll · Play its games on your tournament credits · Top 10 by profit are paid</p></div>
    </div>
    ${mine.length ? `<div class="tp-sec"><h2>Your tournaments</h2></div><div class="tm-grid">${mine.map(mineRow).join('')}</div>` : ''}
    <div class="tp-sec"><h2>All tournaments</h2><div class="tp-chips" role="tablist">${chips.map(([k, n]) => `<button role="tab" aria-selected="${k === filter}" class="${k === filter ? 'on' : ''}" data-tour-f="${k}">${n}</button>`).join('')}</div></div>
    ${pick.length ? `<div class="tp-grid">${pick.map(card).join('')}</div>` : `<p class="tp-empty">Nothing here right now. The next one is always under All.</p>`}
  </section>`;
}

// ------------------------------------------------------------------ sheet: one tournament
let sheet: { id: string; panel: HTMLElement; close: () => void; timer: number } | null = null;

function boardHtml(t: Tour) {
  const n = fullBoard ? 10 : 3;
  const rows = t.board.slice(0, n).map(
    (r) => `<tr class="${r.mine ? 'mine' : ''}"><td><span class="tb-rank r${Math.min(r.rank, 4)}">${r.rank}</span></td><td class="tb-n">${c.esc(r.name)}</td><td class="tb-p ${r.profit > 0 ? 'up' : r.profit < 0 ? 'dn' : ''}">${signed(r.profit)}</td><td class="tb-z">${r.prizeUsd ? usd2(r.prizeUsd) : '—'}</td></tr>`,
  );
  const me = t.me && !t.board.slice(0, n).some((r) => r.mine) ? `<tr class="mine gap"><td><span class="tb-rank r4">${t.me.rank}</span></td><td class="tb-n">You</td><td class="tb-p ${t.me.profit > 0 ? 'up' : t.me.profit < 0 ? 'dn' : ''}">${signed(t.me.profit)}</td><td class="tb-z">—</td></tr>` : '';
  return rows.length ? `<table class="tb"><thead><tr><th>Rank</th><th>Player</th><th>Profit</th><th>Prize</th></tr></thead><tbody>${rows.join('')}${me}</tbody></table>` : `<p class="tp-empty">No one has entered yet. Be the first.</p>`;
}
let fullBoard = false;
function sheetHtml(t: Tour) {
  // a quick glance, like the race popup: medal, status, numbers, your standing, the action, the top three
  const pays = [0.3, 0.18, 0.12, 0.09, 0.07, 0.06, 0.05, 0.045, 0.045, 0.04];
  const games = t.games.map((id) => c.game(id)).filter((g): g is Game => !!g);
  const canPlay = t.state === 'live' && !!t.me;
  const p = (i: number) => usd2(Math.floor(t.poolUsd * pays[i]! * 100) / 100);
  lastSheet = t;
  // one brand foil card carries what it is (status, clock, pool); one strip carries where you stand and the action
  const clock = t.state === 'finished' ? `<span class="xr-pill"><small>Ended</small><b>${at(t.endsAt)}</b></span>` : `<span class="xr-pill"><small>${t.state === 'live' ? 'Ends in' : 'Starts in'}</small><b data-cdv="${t.state === 'live' ? t.endsAt : t.startsAt}">${span((t.state === 'live' ? t.endsAt : t.startsAt) - Date.now())}</b></span>`;
  const you = t.me
    ? `<div class="tz-you"><div class="tz-yn"><span><small>Your rank</small><b>${t.state === 'upcoming' ? '—' : `#${t.me.rank}`}<i> of ${t.entrants.toLocaleString('en-US')}</i></b></span><span><small>Profit</small><b class="${t.me.profit > 0 ? 'up' : t.me.profit < 0 ? 'dn' : ''}">${signed(t.me.profit)}</b></span><span><small>${t.state === 'finished' ? 'Prize' : 'Stack'}</small><b>${t.state === 'finished' ? (t.me.settledPrizeUsd ? usd2(t.me.settledPrizeUsd) : '—') : credits(t.me.credits)}</b></span></div>${cta(t)}</div>`
    : `<div class="tz-cta">${cta(t, true)}</div>`;
  return `<div class="rc-pop"><div class="rc-views"><div class="rc-v rc-sum"><div class="tz tz-pop tz3">
    <div class="rc-hd">${c.svg('trophy')}<b>${c.esc(t.name)}</b></div>
    <div class="bp tz-card"><i class="bp-sheen" aria-hidden="true"></i><i class="xr-crimp" aria-hidden="true"></i>
      <div class="tz-ct"><span class="tz-tags">${stateChip(t)}${kindChip(t)}</span>${clock}</div>
      <div class="tz-pool"><small>Prize pool</small><b>${usd(t.poolUsd)}</b></div>
      <div class="rh2-nums"><div><small>Players</small><b data-ts-n>${t.entrants.toLocaleString('en-US')}</b></div><div><small>Credits</small><b>${t.credits.toLocaleString('en-US')}</b></div><div><small>Paid</small><b>Top 10</b></div></div>
    </div>
    ${you}
    ${games.length > 1 ? `<div class="tz-games"><small>Play on</small>${games.map((g) => `<button class="tz-g${canPlay ? '' : ' off'}" ${canPlay ? `data-tour-game="${t.id}|${g.id}"` : 'disabled'} title="${c.esc(g.name)}"><img src="${c.esc(g.tile ?? g.thumb ?? '')}" alt="${c.esc(g.name)}" loading="lazy"></button>`).join('')}</div>` : ''}
    <h3 class="ts-h">Leaderboard <small>${t.state === 'live' ? 'Live' : t.state === 'finished' ? 'Final' : 'From the start'}</small><button class="rc-all" data-tz-full>Full leaderboard</button></h3>
    <div data-ts-board>${boardHtml(t)}</div>
    <div class="tz-pz"><div><small>1st</small><b>${p(0)}</b></div><div><small>2nd</small><b>${p(1)}</b></div><div><small>3rd</small><b>${p(2)}</b></div><div><small>4th–10th</small><b>${p(3)}–${p(9)}</b></div></div>
    <details class="tz-rules"><summary>Rules</summary><ul>
      <li>${t.kind === 'freeroll' ? 'Free to enter, once per player.' : `Entry is ${usd(t.entryUsd)}, once per player, taken from your balance when you join.`}</li>
      <li>Everyone starts with ${t.credits.toLocaleString('en-US')} credits, for this tournament only: not real money, can’t be withdrawn.</li>
      <li>Play between ${at(t.startsAt)} and ${at(t.endsAt)}. You can join until ten minutes before the end.</li>
      <li>Your score is your profit: credits now minus your starting ${t.credits.toLocaleString('en-US')}. Ties go to whoever joined first.</li>
      ${t.rebuys ? `<li>Out of credits? Rebuy up to ${t.rebuys} time${t.rebuys === 1 ? '' : 's'} for ${t.kind === 'freeroll' ? 'free' : usd(t.entryUsd)}, until ten minutes before the end. Each rebuy adds ${t.credits.toLocaleString('en-US')} credits, and they count towards what you started with.</li>` : ''}
      <li>The top 10 share the pool${t.kind === 'cash' ? `, which grows past the ${usd(t.guaranteeUsd)} guarantee as players join` : ''}. Prizes are paid to your balance when it ends.</li>
    </ul></details>
  </div></div><div class="rc-v rc-lbv" data-tz-lb></div></div></div>`;
}
let lastSheet: Tour | null = null;
/** the whole board, slid in over the sheet (back returns to it) */
function fullHtml(t: Tour) {
  const keep = fullBoard;
  fullBoard = true;
  const b = boardHtml(t);
  fullBoard = keep;
  return `<div class="tz"><div class="rc-hd"><button class="rc-back" data-tz-back aria-label="Back">${c.svg('chevl')}</button><b>Leaderboard</b><small>${t.entrants.toLocaleString('en-US')} entrants</small></div><div class="rc-lbl">${b}</div><p class="ts-fine">The top 10 share the ${usd(t.poolUsd)} pool. Ranked by profit: credits now minus the starting ${t.credits.toLocaleString('en-US')}.</p></div>`;
}
export async function open(id: string) {
  if (sheet?.id !== id) fullBoard = false;
  sheet?.close();
  const { panel, close } = c.modal(`<div class="ts-load"><i class="pl-spin"></i></div>`, {
    wide: true,
    onClose: () => {
      if (sheet) clearInterval(sheet.timer);
      sheet = null;
    },
  });
  panel.classList.add('ts-panel', 'rc-panel');
  sheet = { id, panel, close, timer: 0 };
  const draw = async (full: boolean) => {
    try {
      const t = await c.call<Tour>('tournament', { id });
      if (!sheet || sheet.id !== id) return;
      // a live board refreshes in place; everything else re-draws whole
      const host = panel.querySelector('[data-ts-board]');
      if (!full && host) {
        host.innerHTML = boardHtml(t);
        lastSheet = t;
        const lb = panel.querySelector('.show-lb [data-tz-lb] .rc-lbl');
        if (lb) {
          const keep = fullBoard;
          fullBoard = true;
          lb.innerHTML = boardHtml(t);
          fullBoard = keep;
        }
        const n = panel.querySelector('[data-ts-n]');
        if (n) n.textContent = t.entrants.toLocaleString('en-US');
      } else {
        const keep = panel.querySelector('.modal-x')?.outerHTML ?? '';
        panel.innerHTML = keep + sheetHtml(t);
      }
    } catch (e) {
      c.toast(c.errMsg(e), 'err');
    }
  };
  await draw(true);
  sheet.timer = window.setInterval(() => void draw(false), 5000);
}

// ------------------------------------------------------------------ actions
async function join(id: string, btn?: HTMLButtonElement) {
  if (!c.signedIn()) return c.signIn();
  const t = list?.find((x) => x.id === id);
  if (btn) btn.disabled = true;
  const p = c.toast(t?.kind === 'cash' ? `Paying the ${usd(t.entryUsd)} entry…` : 'Saving your seat…', 'pending', { title: t?.name ?? 'Tournament' });
  try {
    const r = await c.call<{ credits: number; balance?: number }>('tournamentJoin', { id });
    p.close();
    c.toast(t?.state === 'live' ? `You have ${r.credits.toLocaleString('en-US')} credits. Good luck!` : `You’re in. Your ${r.credits.toLocaleString('en-US')} credits are ready when it starts.`, 'ok', {
      title: `Joined ${t?.name ?? 'the tournament'}`,
      action: t?.state === 'live' ? { label: 'Play now', run: () => void playTour(id) } : undefined,
    });
    if (r.balance !== undefined) c.balanceChanged();
    await load(true);
    if (sheet?.id === id) void open(id);
  } catch (e) {
    p.close();
    c.toast(c.errMsg(e), 'err', { title: 'Couldn’t join' });
    if (btn) btn.disabled = false;
  }
}
/** rebuy: a fresh stack for the entry fee, then straight back into the game */
async function rebuy(id: string, btn?: HTMLButtonElement) {
  const t = list?.find((x) => x.id === id) ?? (lastSheet?.id === id ? lastSheet : undefined);
  if (btn) btn.disabled = true;
  const p = c.toast(t && t.entryUsd > 0 ? `Paying the ${usd(t.entryUsd)} rebuy…` : 'Getting your new stack…', 'pending', { title: t?.name ?? 'Tournament' });
  try {
    const r = await c.call<{ credits: number; rebuysLeft: number; balance?: number }>('tournamentRebuy', { id });
    p.close();
    c.toast(`${r.credits.toLocaleString('en-US')} credits. ${r.rebuysLeft ? `${r.rebuysLeft} rebuy${r.rebuysLeft === 1 ? '' : 's'} left.` : 'That was your last rebuy.'}`, 'ok', { title: 'Back in the game' });
    if (r.balance !== undefined) c.balanceChanged();
    await load(true);
    return playTour(id);
  } catch (e) {
    p.close();
    c.toast(c.errMsg(e), 'err', { title: 'Couldn’t rebuy' });
    if (btn) btn.disabled = false;
  }
}
/** play: straight into the game when there is only one, otherwise pick from the sheet */
async function playTour(id: string) {
  // straight into the game in tournament mode: the one you're on if it's in this tournament, else its first game
  let t = list?.find((x) => x.id === id) ?? (lastSheet?.id === id ? lastSheet : undefined);
  if (!t) {
    try {
      t = await c.call<Tour>('tournament', { id });
    } catch {
      return open(id);
    }
  }
  const here = /^#play\/([^/]+)/.exec(location.hash)?.[1];
  const game = here && t.games.includes(here) ? here : t.games[0];
  if (!game) return open(id);
  sheet?.close();
  return c.play(id, game);
}
async function onClick(e: Event) {
  const el = e.target as HTMLElement;
  const f = el.closest<HTMLElement>('[data-tour-f]');
  if (f) {
    filter = f.dataset.tourF as typeof filter;
    return c.refresh();
  }
  if (el.closest('[data-tz-full]') && sheet) {
    const pop = sheet.panel.querySelector('.rc-pop');
    if (pop && lastSheet) {
      sheet.panel.querySelector('[data-tz-lb]')!.innerHTML = fullHtml(lastSheet);
      pop.classList.add('show-lb');
    }
    return;
  }
  if (el.closest('[data-tz-back]') && sheet) return void sheet.panel.querySelector('.rc-pop')?.classList.remove('show-lb');
  const j = el.closest<HTMLButtonElement>('[data-tour-join]');
  if (j) {
    e.stopPropagation();
    return join(j.dataset.tourJoin!, j);
  }
  const rb = el.closest<HTMLButtonElement>('[data-tour-rebuy]');
  if (rb) {
    e.stopPropagation();
    return rebuy(rb.dataset.tourRebuy!, rb);
  }
  const p = el.closest<HTMLElement>('[data-tour-play]');
  if (p) {
    e.stopPropagation();
    return playTour(p.dataset.tourPlay!);
  }
  const g = el.closest<HTMLElement>('[data-tour-game]');
  if (g) {
    const [id, game] = g.dataset.tourGame!.split('|') as [string, string];
    sheet?.close();
    return c.play(id, game);
  }
  const o = el.closest<HTMLElement>('[data-tour-open]');
  if (o && !el.closest('button[disabled]')) return open(o.dataset.tourOpen!);
}

// ------------------------------------------------------------------ in game
/** the strip above a game played on tournament credits: name, clock, stack, rank; refreshes every few seconds */
export function strip(id: string, host: HTMLElement) {
  let alive = true;
  let ended = false;
  let offered = false;
  const draw = async () => {
    if (!alive || !host.isConnected) return;
    try {
      const t = await c.call<Tour>('tournament', { id });
      host.hidden = false;
      const me = t.me;
      const left = t.state === 'live' ? t.endsAt : t.startsAt;
      host.innerHTML = `<div class="ps-id"><span class="pt-ic">${c.svg('trophy')}</span><div class="pt-n"><b>${c.esc(t.name)}</b><small>${stateChip(t)}${t.kind === 'freeroll' ? 'Freeroll' : `${usd(t.entryUsd)} entry`} · ${usd(t.poolUsd)} pool</small></div></div>
        <div class="ps-nums"><div><small>Your rank</small><b>${me ? `#${me.rank}` : '—'}<em>/${t.entrants.toLocaleString('en-US')}</em></b></div><div><small>Profit</small><b class="${me && me.profit > 0 ? 'up' : me && me.profit < 0 ? 'dn' : ''}">${me ? signed(me.profit) : '—'}</b></div><div><small>Credits</small><b>${me ? credits(me.credits) : '—'}</b></div></div>
        <div class="ps-end">${t.state === 'finished' ? '<span class="ps-clock">Finished</span>' : `<span class="ps-clock">${c.svg('recent')}<b data-cdv="${left}">${span(left - Date.now())}</b></span>`}${me?.canRebuy ? `<button class="pt-b go" data-tour-rebuy="${t.id}">${c.svg('reload')}Rebuy · ${t.kind === 'freeroll' ? 'Free' : usd(t.entryUsd)}<em>${me.rebuysLeft} left</em></button>` : me?.out && t.state === 'live' ? '<span class="ps-clock ps-out">Out of credits</span>' : ''}<button class="pt-b" data-tour-open="${t.id}">${c.svg('bars')}Leaderboard</button></div>`;
      if (me?.canRebuy && !offered) {
        offered = true;
        c.toast(`You’re out of credits. Rebuy for ${t.kind === 'freeroll' ? 'free' : usd(t.entryUsd)} to get ${t.credits.toLocaleString('en-US')} more (${me.rebuysLeft} left).`, 'info', { title: 'Rebuy?', ms: 12000, action: { label: 'Rebuy', run: () => void rebuy(t.id) } });
      }
      if (!me?.out) offered = false;
      if (t.state === 'finished' && !ended) {
        ended = true;
        c.toast(me?.settledPrizeUsd ? `You finished ${ord(me.rank)} and won ${usd2(me.settledPrizeUsd)}.` : me ? `You finished ${ord(me.rank)} of ${t.entrants.toLocaleString('en-US')}.` : 'The tournament has finished.', me?.settledPrizeUsd ? 'ok' : 'info', { title: `${t.name} is over`, ms: 12000 });
        if (me?.settledPrizeUsd) c.balanceChanged();
        void load(true);
      }
    } catch {
      /* next tick */
    }
    if (!ended) setTimeout(draw, 5000);
  };
  void draw();
  return () => {
    alive = false;
  };
}

/** the game page's tournaments: slim rows like Games For You (live first, then the next to start; three at most).
 *  A row opens the tournament's sheet, which has Join and Play. */
export function gameBlock(gameId: string) {
  const order = { live: 0, upcoming: 1, finished: 2 };
  const ts = forGame(gameId).filter((t) => t.state !== 'finished').sort((a, b) => order[a.state] - order[b.state] || a.startsAt - b.startsAt).slice(0, 3);
  if (!ts.length) return '';
  const line = (t: Tour) => (t.state === 'live' ? cd('Ends in', t.endsAt) : cd('Starts in', t.startsAt));
  return `<section class="pl-card pl-tours"><div class="pl-ch"><h3>${c.svg('trophy')}Tournaments on this game</h3><button class="pl-link" data-view="tourneys">See all</button></div>
    <div class="pt-grid">${ts
      .map((t) => {
        const img = art(t);
        return `<article class="pt-c s-${t.state}${t.me ? ' joined' : ''}" data-tour-open="${t.id}" tabindex="0">
          <div class="pt-top"><span class="pt-thumb">${img ? `<img src="${c.esc(img)}" alt="" loading="lazy">` : ''}</span>
            <span class="pt-mid">${stateChip(t)}<b>${c.esc(t.name)}</b><small>${line(t)}</small></span></div>
          <div class="pt-facts"><span><small>Prize pool</small><b>${usd(t.poolUsd)}</b></span><span><small>Entry</small><b>${t.kind === 'freeroll' ? 'Free' : usd(t.entryUsd)}</b></span><span><small>Players</small><b>${t.entrants.toLocaleString('en-US')}</b></span></div>
          ${myLine(t)}${cta(t)}
        </article>`;
      })
      .join('')}</div></section>`;
}
