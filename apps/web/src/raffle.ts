/**
 * The Weekly Raffle in the lobby: its page (Promotions → Weekly Raffle), the pop-up that reveals a ticket the
 * moment it's unlocked, the 5-minute toast before the draw, and the live draw, where the winning tickets come
 * out one by one as winning tickets (Gold Bullion's gold leaf). The server hands out tickets and draws them.
 */
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import './raffle.css';

type Draw = {
  id: string; no: number; opensAt: number; drawAt: number; status: 'open' | 'drawn'; prizeUsd: number; winners: number; eachUsd: number;
  perTicketUsd: number; sold: number; players?: number; serverSeedHash: string; serverSeed?: string; drawnAt?: number;
  results?: { ticket: number; name: string; amountUsd: number }[];
};
type Me = { tickets: number[]; free: boolean; canClaimFree: boolean; needsVerify: boolean; fresh: number[]; wagerUsd: number; toNextUsd: number; capped: boolean };
export type RaffleInfo = { enabled: boolean; freeTicket: boolean; draw: Draw; me?: Me; last: Draw[]; won: { drawId: string; no: number; ticket: number; amountUsd: number }[]; lastMine: number[] };

export interface RaffleCtx {
  call<T>(method: string, args?: Record<string, unknown>): Promise<T>;
  esc: (s: string) => string;
  svg: (k: string, cls?: string) => string;
  modal: (html: string, o?: { wide?: boolean; sheet?: boolean; onClose?: () => void }) => { panel: HTMLElement; close: () => void };
  toast: (msg: string, kind?: 'ok' | 'err' | 'info' | 'warn', o?: { title?: string; ms?: number; action?: { label: string; run: () => void } }) => unknown;
  errMsg: (e: unknown) => string;
  sfx: { play: (name: never, o?: { rate?: number; gain?: number }) => ((fade?: number) => void) | undefined };
  confetti: (el?: HTMLElement) => void;
  /** signed in with a real-money account */
  real: () => boolean;
  signUp: () => void;
  /** show the raffle page */
  go: () => void;
  /** the raffle changed: re-render whatever shows it */
  changed: () => void;
  /** a game is open (a pop-up would get in the way: a toast instead) */
  playing: () => boolean;
}

let c: RaffleCtx;
let info: RaffleInfo | null = null;
let loading: Promise<void> | null = null;
let loadedAt = 0;
const play = (name: string, o?: { rate?: number; gain?: number }) => c.sfx.play(name as never, o);

export const raffle = () => info;
const pad = (n: number) => String(n).padStart(6, '0');
const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const when = (t: number) => new Date(t).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
const whenShort = (t: number) => new Date(t).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

export function initRaffle(ctx: RaffleCtx) {
  c = ctx;
  setTimeout(() => void load(), 3000);
  setInterval(() => {
    if (document.visibilityState === 'visible' && Date.now() - loadedAt > 40_000) void load();
  }, 10_000);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && Date.now() - loadedAt > 15_000 && void load());
  setInterval(tick, 1000);
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-rf-watch]')) return void openDraw();
    if (t.closest('[data-rf-claim]')) return void claimFree(t.closest<HTMLButtonElement>('[data-rf-claim]')!);
    if (t.closest('[data-rf-join]')) return void c.signUp();
    const pg = t.closest<HTMLElement>('[data-rf-res]');
    if (pg) {
      resAt = Math.max(0, Math.min((info?.last.length ?? 1) - 1, resAt + Number(pg.dataset.rfRes)));
      resAll = false;
      return c.changed();
    }
    if (t.closest('[data-rf-all]')) {
      resAll = !resAll;
      return c.changed();
    }
    if (t.closest('[data-rf-fair]')) {
      const box = document.querySelector<HTMLElement>('[data-rf-fairbox]');
      if (box) box.hidden = !box.hidden;
    }
  });
}

/** the raffle from the server: any ticket new since last time is revealed */
export function load(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    try {
      const was = info;
      info = await c.call<RaffleInfo>('raffle', {});
      loadedAt = Date.now();
      const fresh = info.me?.fresh ?? [];
      if (fresh.length && c.real()) revealSoon(fresh);
      if (!was || JSON.stringify(was) !== JSON.stringify(info)) c.changed();
    } catch {
      // try again shortly rather than leaving the page on its placeholder
      loadedAt = Date.now() - 35_000;
    } finally {
      loading = null;
    }
  })();
  return loading;
}

// ------------------------------------------------------------------ the ticket
/**
 * A raffle ticket, built like the mission tickets (notched either side of a perforated stub) and finished in the
 * casino's white holo foil (the banner tags' finish); a winning ticket says so. The light follows the pointer
 * (the shared .foil handler). The number can be reels, to roll into place.
 */
export function ticket(n: number | null, o: { gold?: boolean; win?: boolean; size?: 'sm' | 'md' | 'lg'; no?: number; prize?: number; reels?: boolean; cls?: string } = {}) {
  const win = o.win ?? o.gold;
  const digits = n == null ? '000000' : pad(n);
  const num = o.reels
    ? `<span class="sr">${n == null ? '' : digits}</span><span class="rtk-reels" aria-hidden="true">${[...digits].map((d) => `<span class="rd"><i class="rd-s" style="--to:${Number(d)}">${'0123456789'.repeat(4).split('').map((x) => `<b>${x}</b>`).join('')}</i></span>`).join('')}</span>`
    : digits;
  // the mission ticket itself (loyalty.css .mc, the active silver foil): the draw on the stub, the number as the prize
  return `<div class="mc s-active rmc foil t-none ${o.size ?? 'md'}${o.cls ? ` ${o.cls}` : ''}" data-mc aria-label="${n == null ? 'Raffle ticket' : `Ticket number ${digits}`}">
    <i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><i class="mc-sweep"></i>
    <div class="mc-stub"><span class="mc-dow">Draw</span><span class="mc-date">${o.no ?? '–'}</span></div>
    <div class="mc-main"><span class="mc-kick">${win ? 'Winner' : 'Ticket'}</span><div class="mc-rw"><b class="rtk-no">#${num}</b></div>${o.prize != null ? `<p class="mc-task">${usd(o.prize)} prize</p>` : ''}</div>
  </div>`;
}
/** an empty place in the ticket grid (the next one shows what it takes) */
const slot = (next?: string) => `<div class="rtk-slot${next ? ' next' : ''}"><span class="rtk-stub">${c.svg('ticket')}</span><span class="rtk-main">${next ? `<small>Next ticket</small><b>${next}</b>` : ''}</span></div>`;

/** roll a ticket's reels to its number: each digit lands a beat after the last, with a tick; resolves when done */
function rollTo(el: HTMLElement, n: number, o: { fast?: boolean } = {}) {
  const ds = [...pad(n)].map(Number);
  const strips = [...el.querySelectorAll<HTMLElement>('.rd-s')];
  const base = o.fast ? 380 : 900, step = o.fast ? 120 : 330;
  strips.forEach((s) => {
    s.classList.remove('spin');
    s.style.transition = 'none';
    s.style.setProperty('--to', '0');
  });
  void el.offsetWidth;
  const stopLoop = o.fast ? undefined : play('pack_reel_tension', { gain: 0.35 });
  strips.forEach((s, i) => {
    const t = base + i * step;
    s.style.transition = `transform ${t}ms cubic-bezier(.12,.72,.18,1)`;
    // land on the digit in the last full run of 0–9, so every reel spins a few times first
    s.style.setProperty('--to', String(30 + ds[i]!));
    setTimeout(() => play('pack_reel_tick', { gain: 0.5, rate: 0.9 + i * 0.04 }), t - 40);
  });
  const total = base + (strips.length - 1) * step;
  return new Promise<void>((res) =>
    setTimeout(() => {
      stopLoop?.(0.1);
      el.classList.add('landed');
      res();
    }, total + 60),
  );
}
/** reels spinning while a number is still to come */
function spin(el: HTMLElement) {
  el.classList.remove('landed');
  el.querySelectorAll<HTMLElement>('.rd-s').forEach((s, i) => {
    s.style.transition = 'none';
    s.style.setProperty('--to', '0');
    s.style.animationDelay = `${-i * 0.11}s`;
    s.classList.add('spin');
  });
}

// ------------------------------------------------------------------ a ticket unlocked: the reveal
let revealing = false;
let toastedFresh = '';
function revealSoon(fresh: number[]) {
  if (revealing) return;
  // one pop-up at a time, and never over a game: a toast that opens it instead
  if (c.playing() || document.querySelector('.modal')) {
    const key = fresh.join(',');
    if (toastedFresh === key) return;
    toastedFresh = key;
    c.toast(fresh.length === 1 ? `Ticket Nº ${pad(fresh[0]!)} is in this week’s draw.` : `${fresh.length} new tickets are in this week’s draw.`, 'ok', {
      title: fresh.length === 1 ? 'Raffle ticket unlocked' : `${fresh.length} raffle tickets unlocked`,
      ms: 9000,
      action: { label: 'Reveal', run: () => void openUnlock(fresh) },
    });
    return;
  }
  void openUnlock(fresh);
}
async function openUnlock(fresh: number[]) {
  if (!info || revealing) return;
  revealing = true;
  const d = info.draw;
  const n = fresh.length;
  const { panel, close } = c.modal(
    `<div class="lo rfu">
      <div class="rfu-stage">${n > 1 ? `<span class="rfu-back" aria-hidden="true">${ticket(null, { size: 'md', no: d.no })}</span>` : ''}${ticket(fresh[0]!, { size: 'md', no: d.no, reels: true, cls: 'rfu-tk' })}</div>
      <h2>${n === 1 ? 'You unlocked a ticket' : `You unlocked ${n} tickets`}</h2>
      <p>${n === 1 ? 'It’s' : 'They’re'} in Raffle #${d.no}, drawn ${c.esc(when(d.drawAt))}. ${d.winners} winning tickets win ${usd(d.eachUsd)} each.</p>
      ${n > 1 ? `<div class="rfu-more" data-rfu-more hidden>${fresh.slice(1, 9).map((t) => `<span>Nº ${pad(t)}</span>`).join('')}${n > 9 ? `<span>+${n - 9} more</span>` : ''}</div>` : ''}
      <div class="lo-btns"><button class="lo-cancel" data-rfu-see>See my tickets</button><button class="lo-go" data-rfu-ok>Done</button></div>
    </div>`,
    { sheet: true, onClose: () => (revealing = false) },
  );
  const tk = panel.querySelector<HTMLElement>('.rfu-tk')!;
  panel.querySelector('[data-rfu-ok]')!.addEventListener('click', close);
  panel.querySelector('[data-rfu-see]')!.addEventListener('click', () => {
    close();
    c.go();
  });
  play('pack_reel_start', { gain: 0.5 });
  await new Promise((r) => setTimeout(r, 350));
  await rollTo(tk, fresh[0]!);
  play('pack_land', { gain: 0.7 });
  const more = panel.querySelector<HTMLElement>('[data-rfu-more]');
  if (more) more.hidden = false;
  // seen: it won't pop up again
  const upTo = info.me?.tickets.length ?? 0;
  void c.call('raffleSeen', { upTo }).then(() => {
    if (info?.me) info.me.fresh = [];
  });
}

async function claimFree(btn: HTMLButtonElement) {
  if (!c.real()) return c.signUp();
  btn.disabled = true;
  try {
    const r = await c.call<{ tickets: number[]; fresh: number[] }>('raffleFree', {});
    if (info?.me) Object.assign(info.me, { tickets: r.tickets, free: true, canClaimFree: false, fresh: r.fresh });
    c.changed();
    if (r.fresh.length) void openUnlock(r.fresh);
  } catch (e) {
    btn.disabled = false;
    c.toast(c.errMsg(e), 'err', { title: 'Couldn’t get your ticket' });
  }
}

// ------------------------------------------------------------------ five minutes to go, and the live draw
const calledKey = (id: string) => `rf.called.${id}`;
function tick() {
  if (!info?.enabled) return;
  const d = info.draw;
  const left = d.drawAt - Date.now();
  // the page's countdown
  document.querySelectorAll<HTMLElement>('[data-rf-cd]').forEach((el) => (el.innerHTML = countdown(left)));
  document.querySelectorAll<HTMLElement>('[data-rf-cdt]').forEach((el) => (el.textContent = shortLeft(left)));
  // five minutes before: a toast that opens the draw (once per draw on this device)
  if (d.status === 'open' && left > 0 && left <= 5 * 60_000) {
    let done = '1';
    try {
      done = localStorage.getItem(calledKey(d.id)) ?? '';
      if (!done) localStorage.setItem(calledKey(d.id), '1');
    } catch {
      /* private mode: once per page */
      done = (tick as unknown as { t?: string }).t === d.id ? '1' : '';
      (tick as unknown as { t?: string }).t = d.id;
    }
    if (!done && !drawOpen) {
      play('rain_alert', { gain: 0.8 });
      c.toast(`${d.winners} winning tickets, ${usd(d.eachUsd)} each. ${info.me?.tickets.length ? `You have ${info.me.tickets.length} in.` : 'Watch them come out live.'}`, 'info', {
        title: `Raffle #${d.no} draws in 5 minutes`,
        ms: 20_000,
        action: { label: 'Watch live', run: () => void openDraw() },
      });
    }
  }
  // the draw is due: look sooner, so the live view and the page catch the result
  if (left <= 0 && Date.now() - loadedAt > (drawOpen ? 2500 : 20_000)) void load();
}
function countdown(ms: number) {
  if (ms <= 0) return '<span><b>Drawing</b></span>';
  const s = Math.floor(ms / 1000);
  const parts: [number, string][] = [[Math.floor(s / 86400), 'd'], [Math.floor((s % 86400) / 3600), 'h'], [Math.floor((s % 3600) / 60), 'm'], [s % 60, 's']];
  return parts.map(([v, u]) => `<span><b>${String(v).padStart(2, '0')}</b><small>${u}</small></span>`).join('');
}

let drawOpen = false;
/**
 * The draw: before it, a spinning winning ticket and the countdown; once drawn, the winning tickets come out one
 * by one (who won, how much), each landing in the list below. Opened after a draw, it replays the last one.
 */
export async function openDraw() {
  if (drawOpen) return;
  if (!info) await load();
  if (!info) return;
  drawOpen = true;
  const live = info.draw.drawAt - Date.now() <= 5 * 60_000;
  const target = live ? info.draw : info.last[0] ?? info.draw;
  const { panel, close } = c.modal(
    `<div class="rfd">
      <span class="rfd-k">${c.svg('ticket')}Raffle #${target.no}</span>
      <h2 data-rfd-h>${target.status === 'drawn' ? 'The winning tickets' : 'Live draw'}</h2>
      <p class="rfd-sub" data-rfd-sub>${target.status === 'drawn' ? `${target.results?.length ?? 0} winning tickets, ${usd(target.results?.[0]?.amountUsd ?? target.eachUsd)} each` : `${target.winners} winning tickets, ${usd(target.eachUsd)} each`}</p>
      <div class="rfd-stage">${ticket(null, { gold: true, size: 'lg', no: target.no, prize: target.eachUsd, reels: true, cls: 'rfd-tk' })}</div>
      <p class="rfd-who" data-rfd-who>${target.status === 'drawn' ? '' : `<span class="rf-cd sm" data-rf-cd>${countdown(target.drawAt - Date.now())}</span>`}</p>
      <div class="rfd-list" data-rfd-list></div>
      <div class="lo-btns"><button class="lo-cancel" data-rfd-all>Show all</button><button class="lo-go" data-rfd-close>Close</button></div>
    </div>`,
    { wide: true, sheet: true, onClose: () => (drawOpen = false) },
  );
  const tk = panel.querySelector<HTMLElement>('.rfd-tk')!;
  panel.querySelector('[data-rfd-close]')!.addEventListener('click', close);
  let skip = false;
  panel.querySelector('[data-rfd-all]')!.addEventListener('click', () => (skip = true));
  spin(tk);
  // live: wait for the result
  let d = target;
  if (d.status !== 'drawn') {
    while (drawOpen) {
      await new Promise((r) => setTimeout(r, 2500));
      if (Date.now() >= d.drawAt) await load();
      const got = info?.last.find((x) => x.id === d.id);
      if (got) {
        d = got;
        break;
      }
    }
    if (!drawOpen) return;
  }
  const res = d.results ?? [];
  const mine = new Set(info?.lastMine ?? []);
  const list = panel.querySelector<HTMLElement>('[data-rfd-list]')!;
  const who = panel.querySelector<HTMLElement>('[data-rfd-who]')!;
  panel.querySelector<HTMLElement>('[data-rfd-h]')!.textContent = 'The winning tickets';
  if (!res.length) {
    who.innerHTML = 'No tickets in this draw.';
    tk.classList.add('landed');
    return;
  }
  const add = (x: (typeof res)[number], i: number) =>
    list.insertAdjacentHTML('beforeend', `<div class="rfd-w${mine.has(x.ticket) ? ' me' : ''}" style="--i:${i}">${ticket(x.ticket, { win: true, size: 'sm', no: d.no })}<span><b>${c.esc(x.name)}</b><small>${mine.has(x.ticket) ? 'Your ticket · ' : ''}${usd(x.amountUsd)}</small></span></div>`);
  let wonMine = 0;
  for (let i = 0; i < res.length; i++) {
    if (!drawOpen) return;
    const x = res[i]!;
    if (skip) {
      for (const y of res.slice(i)) {
        add(y, res.indexOf(y));
        if (mine.has(y.ticket)) wonMine += y.amountUsd;
      }
      const last = res[res.length - 1]!;
      await rollTo(tk, last.ticket, { fast: true });
      who.innerHTML = `<b>${c.esc(last.name)}</b> won ${usd(last.amountUsd)}`;
      break;
    }
    who.innerHTML = `<span class="rfd-n">Ticket ${i + 1} of ${res.length}</span>`;
    if (i) spin(tk);
    await new Promise((r) => setTimeout(r, i ? 500 : 250));
    await rollTo(tk, x.ticket, { fast: res.length > 12 });
    const isMine = mine.has(x.ticket);
    who.innerHTML = isMine ? `<b class="rfd-me">That’s your ticket!</b> You won ${usd(x.amountUsd)}` : `<b>${c.esc(x.name)}</b> won ${usd(x.amountUsd)}`;
    play(isMine ? 'prize_epic' : 'coin_land', { gain: isMine ? 0.9 : 0.6 });
    if (isMine) {
      wonMine += x.amountUsd;
      c.confetti(tk);
    }
    add(x, i);
    await new Promise((r) => setTimeout(r, isMine ? 2200 : 1100));
  }
  if (wonMine) panel.querySelector<HTMLElement>('[data-rfd-sub]')!.innerHTML = `You won <b>${usd(wonMine)}</b>. It’s in your balance.`;
  panel.querySelector<HTMLElement>('[data-rfd-all]')?.remove();
}

// ------------------------------------------------------------------ the page
/** the banner's painted art (art/banners, 960 × 400, art on the right) */
const RAFFLE_ART = 'art/banners/missions.jpg';
let resAt = 0;
let resAll = false;
const usdK = (n: number) => (n >= 1000 ? `$${(n / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })}K` : usd(n));
const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** a banner timer: 2d 4h, 4h 05m, 4m 09s */
function shortLeft(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(x).padStart(2, '0')}s`;
}
function cdCells(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return ([[Math.floor(s / 86400), 'Days'], [Math.floor((s % 86400) / 3600), 'Hours'], [Math.floor((s % 3600) / 60), 'Min'], [s % 60, 'Sec']] as [number, string][])
    .map(([v, u]) => `<span><b>${String(v).padStart(2, '0')}</b><small>${u}</small></span>`)
    .join('');
}
/**
 * Promotions → Weekly Raffle: a gold hero (the draw, the prize, the claim, the countdown), three lines on how it
 * works, the player's tickets with what's left to the next one, and past results, a draw at a time.
 */
let seenReal: boolean | null = null;
export function page() {
  // signed in or out since the last look: this player's tickets (or none) come fresh
  if (seenReal !== null && seenReal !== c.real()) {
    if (info && !c.real()) info.me = undefined;
    void load();
  }
  seenReal = c.real();
  if (!info) {
    void load();
    return `<section class="vp rf"><div class="rf-hero skel-block"></div></section>`;
  }
  const { draw: d, me } = info;
  const real = c.real();
  const left = d.drawAt - Date.now();
  const cta = !info.enabled
    ? '<span class="rf-chip">Paused</span>'
    : !real
      ? `<button class="lp-btn go" data-rf-join>Get a free ticket</button>`
      : me?.canClaimFree
        ? `<button class="lp-btn go" data-rf-claim>Claim free ticket</button>`
        : me?.free
          ? `<span class="rf-chip">${c.svg('check')}Free ticket claimed</span>`
          : me?.needsVerify && info.freeTicket
            ? '<span class="rf-chip">Confirm your email for a free ticket</span>'
            : '';
  const watch = left <= 5 * 60_000 || info.last.length ? `<button class="rf-watch" data-rf-watch>${c.svg('play')}${left <= 5 * 60_000 ? 'Watch live' : 'Last draw'}</button>` : '';
  const tickets = me?.tickets ?? [];
  const got = tickets.length;
  const wagered = me ? Math.max(0, d.perTicketUsd - me.toNextUsd) : 0;
  const pct = me && !me.capped ? Math.max(0, Math.min(100, (wagered / d.perTicketUsd) * 100)) : me?.capped ? 100 : 0;
  // the grid: your tickets, the next one, then empty places to a full row (two rows at least)
  const cols = 5;
  const shown = tickets.slice(-14);
  const total = Math.max(10, Math.ceil((shown.length + 1) / cols) * cols);
  const grid = [
    ...shown.map((t) => ticket(t, { size: 'sm', no: d.no })),
    me?.capped ? '' : slot(real ? `${usd(Math.ceil(me?.toNextUsd ?? d.perTicketUsd))} to go` : 'Free with an account'),
    ...Array.from({ length: Math.max(0, total - shown.length - 1) }, () => slot()),
  ].join('');
  const past = info.last;
  const r = past[Math.min(resAt, past.length - 1)];
  const mine = new Set(r && r.id === past[0]?.id ? info.lastMine : []);
  const rows = r?.results ?? [];
  const show = resAll ? rows : rows.slice(0, 10);
  const info3: [string, string, string][] = [
    ['ticket', 'Free entry ticket', info.freeTicket ? 'Every player gets one free ticket each draw.' : 'Tickets come from playing this week.'],
    ['holdwin', 'Earn tickets as you play', `One extra ticket for every ${usd(d.perTicketUsd)} wagered.`],
    ['calendar', 'Weekly draw', `${d.winners} tickets drawn ${c.esc(whenShort(d.drawAt))}. ${usd(d.eachUsd)} each.`],
  ];
  return `<section class="vp rf">
    <div class="pr-lead3 rf-banner foil t-none foil-keep"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i>
      <div class="pl3-t">
        <span class="gbn-badge k-popular pl3-badge">${c.svg('ticket')}Weekly Raffle · Draw #${d.no}</span>
        <h2>${usdK(d.prizeUsd)} Weekly Raffle</h2><p>${d.winners} winning tickets win ${usd(d.eachUsd)} each</p>
        <div class="pl3-acts">${cta}<span class="pl3-tag foil t-none foil-keep"><i class="fl-holo" aria-hidden="true"></i><i class="fl-glare" aria-hidden="true"></i><span><small>${left > 0 ? 'Draw in' : 'Drawing'}</small> <b data-rf-cdt>${shortLeft(left)}</b></span></span>${watch}</div>
      </div>
      <div class="pl3-art rf-art" aria-hidden="true"><img src="${RAFFLE_ART}" alt="" decoding="async" style="object-position:100% 50%"></div>
    </div>

    <div class="rf-info">${info3.map(([ic, t, s]) => `<div><span class="rf-ic">${c.svg(ic)}</span><span><b>${t}</b><small>${s}</small></span></div>`).join('')}</div>

    <div class="rf-card">
      <div class="rf-card-h">
        <h2>Your tickets <i class="rf-count">${real ? got : 0}</i></h2>
        ${real && me ? `<div class="rf-next"><span><small>${me.capped ? 'Ticket limit reached' : 'Next ticket'}</small><b>${me.capped ? '' : `${usd(Math.floor(wagered))} / ${usd(d.perTicketUsd)} wagered`}</b></span><i class="rf-bar"><i style="width:${pct}%"></i></i></div>` : ''}
      </div>
      <div class="rf-grid">${grid}</div>
      ${got > shown.length ? `<p class="rf-note">Showing your latest ${shown.length} of ${got} tickets.</p>` : ''}
    </div>

    <div class="rf-card rf-results">
      <div class="rf-card-h">
        <h2>Results</h2>
        ${r ? `<div class="rf-pager"><button data-rf-res="1" aria-label="Earlier draw" ${resAt >= past.length - 1 ? 'disabled' : ''}>${c.svg('chevl')}</button><span><b>Draw #${r.no}</b><small>${day(r.drawAt)}</small></span><button data-rf-res="-1" aria-label="Later draw" ${resAt <= 0 ? 'disabled' : ''}>${c.svg('chev')}</button></div>` : ''}
      </div>
      ${r ? `<table class="rf-tbl"><thead><tr><th>Ticket</th><th>Player</th><th class="r">Prize</th></tr></thead><tbody>
        ${show.map((x) => `<tr${mine.has(x.ticket) ? ' class="me"' : ''}><td class="rf-tn">#${pad(x.ticket)}</td><td>${c.esc(x.name)}${mine.has(x.ticket) ? ' <i class="rf-you">You</i>' : ''}</td><td class="r">${usd(x.amountUsd)}</td></tr>`).join('') || '<tr><td colspan="3" class="rf-empty-row">No tickets in this draw.</td></tr>'}
      </tbody></table>
      <div class="rf-res-f"><span>Showing ${show.length} of ${rows.length} winners</span>${rows.length > 10 ? `<button class="lnk" data-rf-all>${resAll ? 'Show fewer' : 'Show all'}</button>` : ''}<span class="grow"></span><button class="lnk" data-rf-fair>${c.svg('fair')}Provably fair</button></div>
      <div class="rf-fairbox" data-rf-fairbox hidden><p>Winning tickets are the ones with the lowest HMAC-SHA256(server seed, “${c.esc(r.id)}:ticket number”). The seed’s hash was shown all week before the draw.</p><dl><dt>Server seed hash</dt><dd>${c.esc(r.serverSeedHash)}</dd><dt>Server seed</dt><dd>${c.esc(r.serverSeed ?? '')}</dd></dl></div>`
      : `<p class="rf-empty-row">The first draw is ${c.esc(when(d.drawAt))}. Winners show here.</p>`}
    </div>
  </section>`;
}

/** the side nav and promo cards: when the next draw is */
export const drawTag = () => (info ? whenShort(info.draw.drawAt) : '');
