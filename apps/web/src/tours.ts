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
  entrants: number;
  poolUsd: number;
  board: TourRow[];
  me: (TourRow & { credits: number; paidUsd: number; settledPrizeUsd?: number; settled: boolean }) | null;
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
  const img = art(t);
  return `<article class="tc s-${t.state}${t.me ? ' joined' : ''}" data-tour-open="${t.id}" tabindex="0">
    <div class="tc-art">${img ? `<img src="${c.esc(img)}" alt="" loading="lazy" decoding="async">` : ''}${stateChip(t)}${kindChip(t)}</div>
    <div class="tc-b">
      <h3>${c.esc(t.name)}</h3>
      <p class="tc-g">${c.esc(gamesLine(t))}</p>
      <div class="tc-pool"><small>Prize pool</small><b>${usd(t.poolUsd)}</b></div>
      <div class="tc-facts"><span>${c.svg('users')}${t.entrants.toLocaleString('en-US')}</span><span>${c.svg('credits')}${t.credits.toLocaleString('en-US')} credits</span><span class="tc-t">${c.svg('recent')}${when(t)}</span></div>
    </div>
    <div class="tc-f">${myLine(t)}${cta(t)}</div>
  </article>`;
}

// ------------------------------------------------------------------ page
export function page() {
  if (!list) {
    void load();
    return `<section class="tp"><div class="tp-h"><h1>Tournaments</h1></div><div class="tp-grid">${'<div class="tc sk"><div class="tc-art"></div><div class="tc-b"><i></i><i></i><i></i></div></div>'.repeat(6)}</div></section>`;
  }
  const chips: [typeof filter, string][] = [['all', 'All'], ['live', 'Live'], ['upcoming', 'Upcoming'], ['freeroll', 'Freerolls'], ['finished', 'Finished']];
  const pick = list.filter((t) => (filter === 'all' ? t.state !== 'finished' : filter === 'freeroll' ? t.kind === 'freeroll' && t.state !== 'finished' : t.state === filter));
  const order = { live: 0, upcoming: 1, finished: 2 };
  pick.sort((a, b) => order[a.state] - order[b.state] || (a.state === 'finished' ? b.endsAt - a.endsAt : a.startsAt - b.startsAt));
  const mine = list.filter((t) => t.me && t.state !== 'finished');
  return `<section class="tp">
    <div class="tp-h">
      <div><span class="kicker">${c.svg('trophy')}Promotions</span><h1>Tournaments</h1><p>Everyone starts with the same stack of credits. Whoever has made the most when the clock runs out wins, and the top 10 share the prize pool in real money.</p></div>
      <div class="tp-how"><span><b>1</b>Join with the entry fee, or free in a freeroll</span><span><b>2</b>Play the tournament’s games on your credits</span><span><b>3</b>Top 10 by profit are paid when it ends</span></div>
    </div>
    ${mine.length ? `<div class="tp-mine">${mine.map((t) => `<button class="tp-m" data-tour-open="${t.id}">${stateChip(t)}<b>${c.esc(t.name)}</b>${t.state === 'live' ? `<span>#${t.me!.rank} · <em class="${t.me!.profit >= 0 ? 'up' : 'dn'}">${signed(t.me!.profit)}</em></span>` : `<span>${cd('Starts in', t.startsAt)}</span>`}</button>`).join('')}</div>` : ''}
    <div class="tp-chips" role="tablist">${chips.map(([k, n]) => `<button role="tab" aria-selected="${k === filter}" class="${k === filter ? 'on' : ''}" data-tour-f="${k}">${n}</button>`).join('')}</div>
    ${pick.length ? `<div class="tp-grid">${pick.map(card).join('')}</div>` : `<p class="tp-empty">Nothing here right now. The next one is always under All.</p>`}
  </section>`;
}

// ------------------------------------------------------------------ sheet: one tournament
let sheet: { id: string; panel: HTMLElement; close: () => void; timer: number } | null = null;

function boardHtml(t: Tour) {
  const rows = t.board.map(
    (r) => `<tr class="${r.mine ? 'mine' : ''}"><td><span class="tb-rank r${Math.min(r.rank, 4)}">${r.rank}</span></td><td class="tb-n">${c.esc(r.name)}</td><td class="tb-p ${r.profit > 0 ? 'up' : r.profit < 0 ? 'dn' : ''}">${signed(r.profit)}</td><td class="tb-z">${r.prizeUsd ? usd2(r.prizeUsd) : '—'}</td></tr>`,
  );
  const me = t.me && !t.board.some((r) => r.mine) ? `<tr class="mine gap"><td><span class="tb-rank r4">${t.me.rank}</span></td><td class="tb-n">You</td><td class="tb-p ${t.me.profit >= 0 ? 'up' : 'dn'}">${signed(t.me.profit)}</td><td class="tb-z">—</td></tr>` : '';
  return rows.length ? `<table class="tb"><thead><tr><th>Rank</th><th>Player</th><th>Profit</th><th>Prize</th></tr></thead><tbody>${rows.join('')}${me}</tbody></table>` : `<p class="tp-empty">No one has entered yet. Be the first.</p>`;
}
function sheetHtml(t: Tour) {
  const img = art(t);
  const pays = [0.3, 0.18, 0.12, 0.09, 0.07, 0.06, 0.05, 0.045, 0.045, 0.04];
  const games = t.games.map((id) => c.game(id)).filter((g): g is Game => !!g);
  const canPlay = t.state === 'live' && !!t.me;
  return `<div class="ts">
    <div class="ts-hero">${img ? `<img src="${c.esc(img)}" alt="">` : ''}<div class="ts-ht">${stateChip(t)}${kindChip(t)}<h2>${c.esc(t.name)}</h2><p>${when(t)} · ${at(t.startsAt)}–${at(t.endsAt)}</p></div></div>
    <div class="ts-stats">
      <div><small>Prize pool</small><b>${usd(t.poolUsd)}</b></div>
      <div><small>Entrants</small><b data-ts-n>${t.entrants.toLocaleString('en-US')}</b></div>
      <div><small>Entry</small><b>${t.kind === 'freeroll' ? 'Free' : usd(t.entryUsd)}</b></div>
      <div><small>Starting credits</small><b>${t.credits.toLocaleString('en-US')}</b></div>
    </div>
    ${t.me ? `<div class="ts-me"><div><small>Your rank</small><b>${t.state === 'upcoming' ? '—' : `#${t.me.rank}`}</b></div><div><small>Profit</small><b class="${t.me.profit > 0 ? 'up' : t.me.profit < 0 ? 'dn' : ''}">${signed(t.me.profit)}</b></div><div><small>${t.state === 'finished' ? 'Prize' : 'Stack'}</small><b>${t.state === 'finished' ? (t.me.settledPrizeUsd ? usd2(t.me.settledPrizeUsd) : '—') : credits(t.me.credits)}</b></div>${cta(t, true)}</div>` : `<div class="ts-join">${cta(t, true)}<p>${t.kind === 'freeroll' ? 'Free to enter. ' : `The ${usd(t.entryUsd)} fee comes from your balance. `}You get ${t.credits.toLocaleString('en-US')} credits to play with; credits aren’t real money and can’t be withdrawn.</p></div>`}
    <h3 class="ts-h">Games${canPlay ? ' <small>Tap one to play on your credits</small>' : ''}</h3>
    <div class="ts-games">${games.map((g) => `<button class="ts-g${canPlay ? '' : ' off'}" ${canPlay ? `data-tour-game="${t.id}|${g.id}"` : 'disabled'} aria-label="${c.esc(g.name)}"><img src="${c.esc(g.tile ?? g.thumb ?? '')}" alt="" loading="lazy"></button>`).join('')}</div>
    <div class="ts-cols">
      <div><h3 class="ts-h">Leaderboard <small>${t.state === 'live' ? 'Updates live' : t.state === 'finished' ? 'Final' : 'Opens at the start'}</small></h3><div data-ts-board>${boardHtml(t)}</div></div>
      <div><h3 class="ts-h">Prizes</h3><ol class="ts-pz">${pays.map((s, i) => `<li><span>${ord(i + 1)}</span><b>${usd2(Math.floor(t.poolUsd * s * 100) / 100)}</b></li>`).join('')}</ol>
        <h3 class="ts-h">Rules</h3><ul class="ts-rules">
          <li>${t.kind === 'freeroll' ? 'Free to enter, once per player.' : `Entry is ${usd(t.entryUsd)}, once per player, taken from your balance when you join.`}</li>
          <li>Everyone starts with ${t.credits.toLocaleString('en-US')} credits. Credits are for this tournament only: they aren’t real money and can’t be withdrawn.</li>
          <li>Play any of the tournament’s games with your credits between ${at(t.startsAt)} and ${at(t.endsAt)}. You can join late, until ten minutes before the end.</li>
          <li>Your score is your profit: credits now minus the ${t.credits.toLocaleString('en-US')} you started with.</li>
          <li>The top 10 share the ${usd(t.poolUsd)} prize pool${t.kind === 'cash' ? ` (it grows past the ${usd(t.guaranteeUsd)} guarantee as more players join)` : ''}. Prizes are paid automatically when it ends.</li>
        </ul>
        <p class="ts-fine">Ranked by profit: credits now minus your starting stack. Ties go to whoever joined first. Prizes are paid to your balance in the currency you entered with.</p></div>
    </div>
  </div>`;
}
export async function open(id: string) {
  sheet?.close();
  const { panel, close } = c.modal(`<div class="ts-load"><i class="pl-spin"></i></div>`, {
    wide: true,
    onClose: () => {
      if (sheet) clearInterval(sheet.timer);
      sheet = null;
    },
  });
  panel.classList.add('ts-panel');
  sheet = { id, panel, close, timer: 0 };
  const draw = async (full: boolean) => {
    try {
      const t = await c.call<Tour>('tournament', { id });
      if (!sheet || sheet.id !== id) return;
      // a live board refreshes in place; everything else re-draws whole
      const host = panel.querySelector('[data-ts-board]');
      if (!full && host) {
        host.innerHTML = boardHtml(t);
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
/** play: straight into the game when there is only one, otherwise pick from the sheet */
async function playTour(id: string) {
  const t = list?.find((x) => x.id === id);
  if (t && t.games.length === 1) {
    sheet?.close();
    return c.play(id, t.games[0]!);
  }
  return open(id);
}
async function onClick(e: Event) {
  const el = e.target as HTMLElement;
  const f = el.closest<HTMLElement>('[data-tour-f]');
  if (f) {
    filter = f.dataset.tourF as typeof filter;
    return c.refresh();
  }
  const j = el.closest<HTMLButtonElement>('[data-tour-join]');
  if (j) {
    e.stopPropagation();
    return join(j.dataset.tourJoin!, j);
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
  const draw = async () => {
    if (!alive || !host.isConnected) return;
    try {
      const t = await c.call<Tour>('tournament', { id });
      host.hidden = false;
      const me = t.me;
      host.innerHTML = `<span class="pt-ic">${c.svg('trophy')}</span><div class="pt-n"><b>${c.esc(t.name)}</b><small>${t.state === 'live' ? cd('Ends in', t.endsAt) : t.state === 'finished' ? 'Finished' : cd('Starts in', t.startsAt)}</small></div>
        <div class="pt-k"><small>Stack</small><b>${me ? credits(me.credits) : '—'}</b></div>
        <div class="pt-k"><small>Profit</small><b class="${me && me.profit > 0 ? 'up' : me && me.profit < 0 ? 'dn' : ''}">${me ? signed(me.profit) : '—'}</b></div>
        <div class="pt-k"><small>Rank</small><b>${me ? `#${me.rank}` : '—'}<em> of ${t.entrants.toLocaleString('en-US')}</em></b></div>
        <span class="grow"></span><button class="pt-b" data-tour-open="${t.id}">${c.svg('bars')}Leaderboard</button>`;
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

/** the game page's "Tournaments on this game" block */
export function gameBlock(gameId: string) {
  const ts = forGame(gameId);
  if (!ts.length) return '';
  return `<section class="pl-card pl-tours"><div class="pl-ch"><h3>${c.svg('trophy')}Tournaments on this game</h3><button class="pl-link" data-view="tournaments">All tournaments</button></div>
    <div class="pl-tlist">${ts
      .map(
        (t) => `<div class="pl-t" data-tour-open="${t.id}">${stateChip(t)}<div class="pl-tn"><b>${c.esc(t.name)}</b><small>${kindChip(t)} ${when(t)}</small></div><div class="pl-tp"><small>Prize pool</small><b>${usd(t.poolUsd)}</b></div><button class="tc-cta ghost" data-tour-open="${t.id}">Details</button>${cta(t)}</div>`,
      )
      .join('')}</div></section>`;
}
