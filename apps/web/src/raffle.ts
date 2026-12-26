/**
 * The Weekly Raffle in the lobby: its page (Promotions → Weekly Raffle), the pop-up that reveals a ticket the
 * moment it's unlocked, the 5-minute toast before the draw, and the live draw, where the winning tickets come
 * out one by one as winning tickets (Gold Bullion's gold leaf). The server hands out tickets and draws them.
 */
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import './raffle.css';
import fireConfetti from 'canvas-confetti';
import { closeStage, drumHtml, spinDrum, stage } from './packs.js';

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
  /** a line in the bell, so an unlock missed as a toast is still there later */
  note: (id: string, title: string, body: string) => void;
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
    if (t.closest('[data-rf-tk-all]')) {
      tkAll = !tkAll;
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
  return `<div class="mc s-active rmc rz-metal ${o.size ?? 'md'}${o.cls ? ` ${o.cls}` : ''}" data-mc aria-label="${n == null ? 'Raffle ticket' : `Ticket number ${digits}`}">
    <i class="pk-foil" aria-hidden="true"></i><i class="pk-holo" aria-hidden="true"></i><i class="pk-gloss" aria-hidden="true"></i><i class="mc-sweep" aria-hidden="true"></i>
    <div class="mc-stub"><span class="mc-dow">Draw</span><span class="mc-date">${o.no ?? '–'}</span></div>
    <div class="mc-main"><span class="mc-kick">${win ? 'Winner' : 'Ticket'}</span><div class="mc-rw"><b class="rtk-no">#${num}</b></div>${o.prize != null ? `<p class="mc-task">${usd(o.prize)} prize</p>` : ''}</div>
  </div>`;
}
/** an empty place in the ticket grid (the next one shows what it takes) */
const slot = (next?: string) => `<div class="rtk-slot${next ? ' next' : ''}"><span class="rtk-stub">${c.svg('ticket')}</span><span class="rtk-main">${next ? `<small>Next ticket</small><b>${next}</b>` : ''}</span></div>`;

let revealing = false;
let toastedFresh = '';
/** tickets earned from play: a toast, never a pop-up (the full reveal is kept for claiming the free ticket) */
function revealSoon(fresh: number[]) {
  if (revealing) return;
  const key = fresh.join(',');
  if (toastedFresh === key) return;
  toastedFresh = key;
  const n = fresh.length;
  play('coin_land', { gain: 0.6 });
  c.toast(n === 1 ? `Ticket #${pad(fresh[0]!)} is in this week’s draw.` : `Tickets #${pad(fresh[0]!)} to #${pad(fresh[n - 1]!)} are in this week’s draw.`, 'ok', {
    title: n === 1 ? 'Raffle ticket unlocked' : `${n} raffle tickets unlocked`,
    ms: 7000,
    action: c.playing() ? undefined : { label: 'My tickets', run: () => c.go() },
  });
  c.note(`raffle-tk-${info?.draw?.no ?? ''}-${fresh[n - 1]}`, n === 1 ? 'Raffle ticket unlocked' : `${n} raffle tickets unlocked`,
    n === 1 ? `Ticket #${pad(fresh[0]!)} is in this week’s draw.` : `Tickets #${pad(fresh[0]!)} to #${pad(fresh[n - 1]!)} are in this week’s draw.`);
  // seen: it won't be announced again
  const upTo = info?.me?.tickets.length ?? 0;
  void c.call('raffleSeen', { upTo }).then(() => {
    if (info?.me) info.me.fresh = [];
  }).catch(() => undefined);
}
/** a bet was just placed: look again shortly, so a ticket earned by it shows up within seconds, not at the next poll */
let nudgeT: ReturnType<typeof setTimeout> | undefined;
export function nudge() {
  if (!info?.enabled || !c.real()) return;
  clearTimeout(nudgeT);
  nudgeT = setTimeout(() => void load(), 2500);
}
// ------------------------------------------------------------------ the reveals, on the booster packs' stage
/** the drum's length and where the real ticket sits (as the packs' reel) */
const DRUM = 40;
const AT = 32;
/** the stage light: the tickets' silver */
const SILVER = '#c9d3de';
/** a drum of tickets from this draw with `win` at AT: the others are other numbers sold, so it reads as the real pot */
function drumOf(win: number, sold: number, no: number) {
  const top = Math.max(sold, win, 40);
  const nums: number[] = [];
  for (let k = 0; k < DRUM; k++) {
    if (k === AT) {
      nums.push(win);
      continue;
    }
    let n = 0;
    do n = 1 + Math.floor(Math.random() * top);
    while (n === win || n === nums[k - 1] || (k === AT + 1 && n === nums[AT - 1]));
    nums.push(n);
  }
  return nums.map((n, k) => `<div class="pz rz-c${k === AT ? ' rz-win-c' : ''}">${ticket(n, { size: 'lg', no })}</div>`).join('');
}
/** watches a stage: `gone()` is true once it's closing or closed (its ✕, Escape, or our own buttons) */
function watch(el: HTMLElement, after: () => void) {
  let isGone = false;
  let opened = false;
  const mo = new MutationObserver(() => {
    if (el.classList.contains('open')) opened = true;
    if (!el.isConnected || (opened && !el.classList.contains('open'))) {
      isGone = true;
      mo.disconnect();
      after();
    }
  });
  mo.observe(document.body, { childList: true });
  mo.observe(el, { attributes: true, attributeFilter: ['class'] });
  return () => isGone;
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * A ticket unlocked: the packs' stage and drum, landing on the new ticket's number, then its card.
 */
async function openUnlock(fresh: number[]) {
  if (!info || revealing || !fresh.length) return;
  revealing = true;
  const d = info.draw;
  const n = fresh.length;
  const el = stage(
    `<div class="pk-reel-wrap rz">
      <div class="rz-head"><h2>You’re in this week’s raffle</h2><p>${n === 1 ? 'Your ticket for' : `${n} tickets for`} the ${usdK(d.prizeUsd)} draw, ${c.esc(when(d.drawAt))}</p></div>
      ${drumHtml(drumOf(fresh[0]!, d.sold, d.no))}
      <div class="pk-result" hidden></div>
    </div>`,
    SILVER,
  );
  document.body.classList.add('rz-on');
  const gone = watch(el, () => {
    revealing = false;
    document.body.classList.remove('rz-on');
  });
  // seen: it won't come up again
  const upTo = info.me?.tickets.length ?? 0;
  void c.call('raffleSeen', { upTo }).then(() => {
    if (info?.me) info.me.fresh = [];
  });
  spinDrum(el, {
    at: AT,
    run: 3600,
    color: SILVER,
    tension: false,
    land: ({ wrap, items, sparks }) => {
      items[AT]!.classList.add('won');
      play('pack_land');
      play('prize_epic', { gain: 1.1 });
      wrap.classList.add('landed');
      sparks.burst('#eef2f6', 44);
      setTimeout(() => {
        if (gone()) return;
        const box = el.querySelector<HTMLElement>('.pk-result')!;
        box.className = 'pk-result rz-result';
        box.innerHTML = `<div class="pk-res rz-res">
            <div class="rz-res-tk">${ticket(fresh[0]!, { size: 'lg', no: d.no })}</div>
            <div class="pk-res-body">
              <span class="pk-kicker">${n === 1 ? 'Your ticket' : 'Your tickets'}</span>
              <h3>#${pad(fresh[0]!)}${n > 1 ? ` <small>+${n - 1}</small>` : ''}</h3>
              <p class="pk-res-sub">${d.winners} tickets are drawn ${c.esc(when(d.drawAt))} and win ${usd(d.eachUsd)} each. Watch it live from the raffle page.</p>
              ${n > 1 ? `<div class="rz-more">${fresh.slice(1, 9).map((t) => `<span>#${pad(t)}</span>`).join('')}${n > 9 ? `<span>+${n - 9} more</span>` : ''}</div>` : ''}
              <div class="pk-acts"><button class="pk-try" data-rz-see>See my tickets</button><button class="pk-try rz-done" data-rz-done>Done</button></div>
            </div>
          </div>`;
        box.hidden = false;
        el.querySelector('.pk-reel-wrap')?.classList.add('resulted');
        requestAnimationFrame(() => box.classList.add('in'));
        box.querySelector('[data-rz-done]')!.addEventListener('click', () => closeStage());
        box.querySelector('[data-rz-see]')!.addEventListener('click', () => {
          closeStage();
          c.go();
        });
      }, 900);
    },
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
 * The draw, on the packs' stage. Before it: the countdown under a face-down ticket. Then each winning ticket comes
 * off the drum in turn (the packs' reel: the pull, the blur, the climbing ticks), lands, and drops into the row of
 * winners; yours gets the legendary sting and confetti. Opened after a draw, it replays the last one, quicker.
 */
export async function openDraw() {
  if (drawOpen) return;
  if (!info) await load();
  if (!info) return;
  const isLive = info.draw.status === 'open' && info.draw.drawAt - Date.now() <= 5 * 60_000;
  const first = isLive ? info.draw : info.last[0];
  if (!first) return;
  let d: Draw = first;
  drawOpen = true;
  const show = Math.min(d.winners, 10);
  const el = stage(
    `<div class="pk-reel-wrap rz rz-draw${isLive ? ' waiting' : ''}">
      <div class="rz-head">${isLive ? '<span class="rz-live"><i></i>Live draw</span>' : '<span class="rz-live rz-replay">Replay</span>'}<h2>Weekly Raffle</h2><p data-rz-sub>${usdK(d.prizeUsd)} prize pot, ${d.winners} winning tickets of ${usd(d.eachUsd)}</p></div>
      <div class="rz-stage" data-rz-stage>
        <div class="rz-wait${isLive ? ' live' : ''}">
          <div class="rz-idle">${ticket(null, { size: 'lg', no: d.no, cls: 'rz-face' }).replace('#000000', '#??????')}</div>
          ${isLive ? `<div class="rz-clock" data-rz-clock aria-live="off"><span><b data-rz-m>00</b><small>minutes</small></span><i aria-hidden="true">:</i><span><b data-rz-s>00</b><small>seconds</small></span></div>
          <p class="rz-wait-t">until the winning tickets are drawn</p>
          <div class="rz-facts"><span><b>${d.sold.toLocaleString('en-US')}</b>${d.sold === 1 ? 'ticket' : 'tickets'} in so far</span>${info.me ? `<span><b>${info.me.tickets.length.toLocaleString('en-US')}</b>yours</span>` : ''}<span><b>${usd(d.eachUsd)}</b>for each of ${d.winners} winners</span></div>` : ''}
        </div>
        <div class="rz-count" data-rz-count hidden></div>
      </div>
      <div class="rz-win" data-rz-win aria-live="polite"></div>
      <p class="rz-status" data-rz-status>${isLive ? '' : 'Replaying the draw'}</p>
      <div class="rz-wins" data-rz-wins>${Array.from({ length: show }, () => '<span class="rz-slot"></span>').join('')}${d.winners > show ? `<span class="rz-slot rz-plus">+${d.winners - show}</span>` : ''}</div>
      <button class="rz-skip" data-rz-skip hidden>Skip to the winners</button>
      <div class="pk-result" hidden></div>
    </div>`,
    SILVER,
  );
  document.body.classList.add('rz-on');
  const gone = watch(el, () => {
    drawOpen = false;
    document.body.classList.remove('rz-on');
  });
  const status = el.querySelector<HTMLElement>('[data-rz-status]')!;
  const stageEl = el.querySelector<HTMLElement>('[data-rz-stage]')!;
  const slots = [...el.querySelectorAll<HTMLElement>('.rz-slot:not(.rz-plus)')];
  const skipBtn = el.querySelector<HTMLButtonElement>('[data-rz-skip]')!;
  let skip = false;
  skipBtn.addEventListener('click', () => (skip = true));
  const count = el.querySelector<HTMLElement>('[data-rz-count]')!;
  const winEl = el.querySelector<HTMLElement>('[data-rz-win]')!;
  let lastSec = -1;
  // live: count down, then wait for the server's result
  if (d.status !== 'drawn') {
    while (!gone()) {
      const left = d.drawAt - Date.now();
      if (left > 0) {
        // the big clock: minutes and seconds, each digit pair ticking over as it changes
        const sec = Math.ceil(left / 1000);
        if (sec !== lastSec) {
          const set = (sel: string, v: number) => {
            const b = el.querySelector<HTMLElement>(sel);
            const txt = String(v).padStart(2, '0');
            if (!b || b.textContent === txt) return;
            b.textContent = txt;
            b.classList.remove('tick');
            void b.offsetWidth;
            b.classList.add('tick');
          };
          set('[data-rz-m]', Math.floor(sec / 60));
          set('[data-rz-s]', sec % 60);
          // the last ten seconds: the clock steps aside for one big number, a tick on each
          stageEl.classList.toggle('final', sec <= 10);
          if (sec <= 10) {
            count.innerHTML = `<b style="--k:${sec}">${sec}</b>`;
            count.hidden = false;
            play('pack_reel_tick', { rate: 0.8 + (10 - sec) * 0.05, gain: 0.5 + (10 - sec) * 0.06 });
          }
          lastSec = sec;
        }
        await wait(100);
        continue;
      }
      count.hidden = true;
      stageEl.classList.add('final');
      el.querySelector('.rz-draw')?.classList.remove('waiting');
      status.innerHTML = '<b>Drawing the winners</b>';
      el.querySelector('.rz-face')?.classList.add('rz-pulse');
      await load();
      const got = info?.last.find((x) => x.id === d.id);
      if (got?.results) {
        d = got;
        break;
      }
      await wait(2000);
    }
  }
  if (gone()) return;
  const res = d.results ?? [];
  const mine = new Set(info?.lastMine ?? []);
  if (!res.length) {
    status.textContent = 'No tickets were in this draw.';
    return;
  }
  skipBtn.hidden = res.length < 2;
  let wonMine = 0;
  const fill = (i: number) => {
    const x = res[i]!;
    const s = slots[i];
    if (!s) return;
    s.classList.add('in');
    if (mine.has(x.ticket)) s.classList.add('me');
    s.innerHTML = `<b>#${pad(x.ticket)}</b><small>${mine.has(x.ticket) ? 'You' : c.esc(x.name)}</small>`;
  };
  for (let i = 0; i < res.length && !gone() && !skip; i++) {
    const x = res[i]!;
    const isMine = mine.has(x.ticket);
    // the call: which ticket is coming out
    winEl.classList.remove('in');
    status.innerHTML = '';
    stageEl.innerHTML = `<div class="rz-call"><span>Winning ticket</span><b>${i + 1}<small> of ${res.length}</small></b></div>`;
    play('pack_start', { gain: 0.6 });
    await wait(isLive ? 1300 : 800);
    if (gone() || skip) break;
    stageEl.innerHTML = drumHtml(drumOf(x.ticket, d.sold, d.no));
    status.innerHTML = `Winning ticket <b>${i + 1}</b> of ${res.length}`;
    // the first is the full run with the swell; the rest quicker; a replay quicker again
    const run = isLive ? (i === 0 ? 5600 : res.length > 5 ? 2800 : 3800) : i === 0 ? 3200 : 2400;
    const card = await new Promise<HTMLElement>((landed) =>
      spinDrum(el, {
        at: AT,
        run,
        color: SILVER,
        tension: isLive && (i === 0 || i === res.length - 1),
        land: ({ wrap, items, sparks }) => {
          const won = items[AT]!;
          won.classList.add('won');
          won.querySelector('.mc-kick')!.textContent = 'Winner';
          wrap.classList.add('landed', 'rz-held');
          play('pack_land');
          if (isMine) {
            play('prize_legendary', { gain: 1.4, rate: 1.06 });
            sparks.burst('#ffffff', 80);
          } else {
            play('prize_epic', { gain: 1 });
            sparks.burst('#eef2f6', 36);
          }
          landed(won);
        },
      }),
    );
    // the reveal: the winner's name resolves letter by letter, then the prize counts up
    status.innerHTML = '';
    winEl.className = `rz-win${isMine ? ' me' : ''}`;
    winEl.innerHTML = `<span class="rz-win-k">${isMine ? 'That’s your ticket' : 'The winner is'}</span><b class="rz-win-name" data-rz-name></b><em class="rz-win-amt" data-rz-amt>$0</em>`;
    requestAnimationFrame(() => winEl.classList.add('in'));
    // a name resolves from scrambled letters; yours just lands
    if (isMine) winEl.querySelector<HTMLElement>('[data-rz-name]')!.textContent = 'You won';
    else await scramble(winEl.querySelector<HTMLElement>('[data-rz-name]')!, x.name, isLive ? 900 : 500);
    await countUp(winEl.querySelector<HTMLElement>('[data-rz-amt]')!, x.amountUsd, isLive ? 900 : 500);
    if (isMine) {
      wonMine += x.amountUsd;
      void fireConfetti({ particleCount: 180, spread: 90, startVelocity: 46, origin: { y: 0.55 }, colors: ['#ffffff', '#dfe6ee', getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#8b5cf6'], zIndex: 90 });
    }
    await wait(isMine ? 2400 : isLive ? 1500 : 800);
    if (gone()) break;
    // the ticket flies down into its place in the row of winners
    await flyTo(card, slots[i], () => fill(i));
  }
  if (gone()) return;
  if (skip) {
    for (let i = 0; i < res.length; i++) fill(i);
    wonMine = res.filter((x) => mine.has(x.ticket)).reduce((a, x) => a + x.amountUsd, 0);
  }
  skipBtn.hidden = true;
  winEl.classList.remove('in');
  setTimeout(() => (winEl.innerHTML = ''), 350);
  // the winners, as the packs' result card
  const box = el.querySelector<HTMLElement>('.pk-result')!;
  box.className = 'pk-result rz-result';
  box.innerHTML = `<div class="pk-res rz-res">
      <div class="pk-res-body">
        <span class="pk-kicker">Raffle #${d.no}</span>
        <h3>${wonMine ? `You won ${usd(wonMine)}` : `${res.length} winning tickets`}</h3>
        <p class="pk-res-sub">${wonMine ? 'It’s in your balance.' : `${usd(res[0]!.amountUsd)} each, paid to their balance.`}</p>
        <div class="rz-list">${res.map((x) => `<div class="rz-row${mine.has(x.ticket) ? ' me' : ''}"><span>#${pad(x.ticket)}</span><b>${mine.has(x.ticket) ? 'You' : c.esc(x.name)}</b><em>${usd(x.amountUsd)}</em></div>`).join('')}</div>
        <div class="pk-acts rz-one"><button class="pk-try rz-done" data-rz-done>Done</button></div>
        ${d.serverSeed ? `<p class="pk-proof">Provably fair: seed ${c.esc(d.serverSeed.slice(0, 12))}…</p>` : ''}
      </div>
    </div>`;
  box.hidden = false;
  el.querySelector('.pk-reel-wrap')?.classList.add('resulted');
  requestAnimationFrame(() => box.classList.add('in'));
  box.querySelector('[data-rz-done]')!.addEventListener('click', () => closeStage());
  c.changed();
}
/** a name resolving from random letters, left to right */
function scramble(el: HTMLElement, name: string, ms: number) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz0123456789';
  return new Promise<void>((done) => {
    const t0 = performance.now();
    let lastTick = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const fixed = Math.floor(k * name.length);
      el.textContent = name.slice(0, fixed) + [...name.slice(fixed)].map((ch) => (ch === ' ' ? ' ' : A[Math.floor(Math.random() * A.length)])).join('');
      if (t - lastTick > 70 && k < 1) {
        lastTick = t;
        play('pack_reel_tick', { rate: 1.3 + k * 0.4, gain: 0.25 });
      }
      if (k < 1) requestAnimationFrame(step);
      else {
        el.textContent = name;
        done();
      }
    };
    requestAnimationFrame(step);
  });
}
/** the prize counting up from $0, easing out, with the coin sound as it lands */
function countUp(el: HTMLElement, to: number, ms: number) {
  return new Promise<void>((done) => {
    const t0 = performance.now();
    const stop = play('count_loop', { gain: 0.5 });
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const v = to * (1 - (1 - k) ** 3);
      el.textContent = usd(k < 1 ? Math.floor(v) : to);
      if (k < 1) requestAnimationFrame(step);
      else {
        stop?.(0.08);
        play('count_end', { gain: 0.9 });
        el.classList.add('done');
        done();
      }
    };
    requestAnimationFrame(step);
  });
}
/** a landed ticket flies into a slot (a copy of it, so the drum is untouched), then the slot fills */
function flyTo(card: HTMLElement, slot: HTMLElement | undefined, fill: () => void) {
  return new Promise<void>((done) => {
    if (!slot || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      fill();
      return done();
    }
    const a = card.getBoundingClientRect();
    const b = slot.getBoundingClientRect();
    const ghost = card.cloneNode(true) as HTMLElement;
    ghost.className += ' rz-ghost';
    Object.assign(ghost.style, { position: 'fixed', left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, margin: '0', transform: 'none', zIndex: '6' });
    document.body.appendChild(ghost);
    card.style.visibility = 'hidden';
    play('pack_reel_start', { gain: 0.35, rate: 1.3 });
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const sc = Math.min(b.width / a.width, b.height / a.height) * 1.05;
    const anim = ghost.animate(
      [
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.35}px, ${dy * 0.2 - 40}px) scale(${0.6 + sc * 0.4})`, opacity: 1, offset: 0.4 },
        { transform: `translate(${dx}px, ${dy}px) scale(${sc})`, opacity: 0.2 },
      ],
      { duration: 700, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' },
    );
    anim.onfinish = () => {
      ghost.remove();
      fill();
      play('pack_land', { gain: 0.5, rate: 1.2 });
      done();
    };
  });
}
/** 4:59, or 1:02:03 when over an hour */
function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

// ------------------------------------------------------------------ the page
/** the banner's painted art (art/banners, 960 × 400, art on the right) */
const RAFFLE_ART = 'art/banners/raffle.jpg?v=4';
let resAt = 0;
/** Your tickets: every ticket, not just the latest few */
let tkAll = false;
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
  // the latest few, or every one of them (up to 500 on screen) when asked
  const shown = tkAll ? tickets.slice(-500) : tickets.slice(-14);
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
      ${got > 14 ? `<div class="rf-res-f rf-tk-f"><span>Showing ${shown.length === got ? `all ${got}` : `your latest ${shown.length} of ${got}`} tickets</span><button class="rf-tk-all" data-rf-tk-all aria-expanded="${tkAll}">${tkAll ? 'Show fewer' : `Show all ${got > 500 ? 'latest 500' : got}`}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${tkAll ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>` : ''}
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
/** draw day: this week's draw happens today (and hasn't been drawn yet), for the banner on Home, Casino and Sports */
export function drawToday(now = Date.now()) {
  if (!info?.enabled) return null;
  const d = info.draw;
  if (d.status !== 'open' || new Date(d.drawAt).toDateString() !== new Date(now).toDateString()) return null;
  return { prize: usdK(d.prizeUsd), each: usd(d.eachUsd), winners: d.winners, drawAt: d.drawAt, left: d.drawAt - now, cd: shortLeft(d.drawAt - now) };
}
