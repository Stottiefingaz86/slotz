/**
 * Free bets in an Original or a scratch card (from a booster pack, the welcome offer, a campaign).
 *
 * A card above the bet controls says how many are left and at what value. They switch on by
 * themselves when the game opens; the player can pause them to play with their balance. While
 * they're on, the game fixes the bet at the free bet's value and sends its id with the round.
 */
import { icons } from './icons.js';

export interface FreeRound {
  id: string;
  remaining: number;
  total: number;
  /** value of one free bet, currency micros */
  bet: number;
  /** won so far, currency micros */
  won: number;
  expiresAt: number;
  mode?: string;
}

export interface FreeBetsOptions {
  /** the card goes at the top of this element (or before `before`) */
  host: HTMLElement;
  before?: Element | null;
  money: (micros: number) => string;
  /** what one is called: bet or card */
  noun?: 'bet' | 'card';
  /** how they're played, shown under the count (e.g. "Place $1.00 of chips, then spin") */
  hint?: (fr: FreeRound) => string;
  /** the free bet in use changed: fix the bet at its value and lock it (fr), or give the controls back (null) */
  onChange: (fr: FreeRound | null) => void;
  /** a round's result comes after the bet is accepted (Crash, Chicken, a card still to scratch): the
   *  summary waits for settle(), so it never says "no win" before the last one has played out */
  later?: boolean;
}

export interface FreeBets {
  /** the grants from authenticate (base-game ones are kept) */
  set(list: FreeRound[]): void;
  /** the free bet in use, if any */
  active(): FreeRound | null;
  /** the round was accepted as a free bet */
  played(): void;
  /** a free bet's round paid this much */
  won(micros: number): void;
  /** a free bet was taken back before it played (Crash cancelled) */
  back(): void;
  /** with `later`: the round of the last free bet has played out (call it after won()) */
  settle(): void;
}

const CSS = `
.fbx { position: relative; display: flex; align-items: center; gap: 12px; margin: 0 0 14px; padding: 12px 12px 12px 14px; border-radius: 14px;
  background: linear-gradient(180deg, rgba(61, 220, 151, 0.12), rgba(61, 220, 151, 0.05)); box-shadow: inset 0 0 0 1px rgba(61, 220, 151, 0.32);
  color: #eef1f4; font: inherit; animation: fbx-in 320ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.fbx[hidden] { display: none; }
.fbx.off { background: rgba(255, 255, 255, 0.04); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08); }
.fbx-ic { flex: none; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 11px; background: rgba(61, 220, 151, 0.16); color: #3ddc97; }
.fbx.off .fbx-ic { background: rgba(255, 255, 255, 0.06); color: #9aa6b2; }
.fbx-ic svg { width: 20px; height: 20px; }
.fbx-t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; line-height: 1.25; }
.fbx-t b { font-size: 14px; font-weight: 800; }
.fbx-t small { font-size: 12px; color: #a9b4bf; overflow: hidden; text-overflow: ellipsis; }
.fbx-t i { display: block; height: 4px; margin-top: 6px; border-radius: 2px; background: rgba(255, 255, 255, 0.1); overflow: hidden; }
.fbx-t i::after { content: ''; display: block; height: 100%; width: var(--p, 0%); border-radius: inherit; background: #3ddc97; transition: width 400ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.fbx-b { flex: none; height: 32px; padding: 0 12px; border: 0; border-radius: 9px; background: rgba(255, 255, 255, 0.08); color: #dfe5ea; font: inherit; font-size: 12.5px; font-weight: 800; cursor: pointer; transition: background-color 140ms; }
.fbx-b:hover { background: rgba(255, 255, 255, 0.14); }
.fbx.off .fbx-b { background: #3ddc97; color: #0b1a12; }
.fbx.off .fbx-b:hover { background: #5be6aa; }
.fbx.done { background: linear-gradient(180deg, rgba(61, 220, 151, 0.2), rgba(61, 220, 151, 0.08)); }
.fbx.bump .fbx-ic { animation: fbx-bump 420ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.fbx-dock { position: fixed; left: 50%; z-index: 40; width: min(380px, calc(100vw - 24px)); transform: translateX(-50%); }
.fbx-dock.side { left: 24px; width: 320px; transform: none; }
.fbx-dock.compact .fbx { padding: 8px 8px 8px 10px; gap: 10px; }
.fbx-dock.compact .fbx-ic { width: 30px; height: 30px; border-radius: 9px; }
.fbx-dock.compact .fbx-ic svg { width: 16px; height: 16px; }
.fbx-dock.compact .fbx-t i { display: none; }
.fbx-dock.compact .fbx-t b { font-size: 13px; }
.fbx-dock.compact .fbx-t small { font-size: 11.5px; white-space: nowrap; }
.fbx-dock.compact .fbx-b { height: 28px; padding: 0 10px; font-size: 12px; }
.fbx-dock .fbx { margin: 0; background-color: rgba(20, 20, 20, 0.92); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
@keyframes fbx-in { from { opacity: 0; transform: translateY(-6px); } }
@keyframes fbx-bump { 40% { transform: scale(1.14); } }
@media (prefers-reduced-motion: reduce) { .fbx, .fbx.bump .fbx-ic { animation: none; } }
`;

export function freeBets(o: FreeBetsOptions): FreeBets {
  if (!document.getElementById('fbx-css')) {
    const st = document.createElement('style');
    st.id = 'fbx-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const one = o.noun === 'card' ? 'free card' : 'free bet';
  const many = o.noun === 'card' ? 'free cards' : 'free bets';
  const el = document.createElement('div');
  el.className = 'fbx';
  el.hidden = true;
  el.setAttribute('role', 'status');
  o.host.insertBefore(el, o.before ?? o.host.firstChild);

  let list: FreeRound[] = [];
  let on = false;
  let doneT: ReturnType<typeof setTimeout> | undefined;
  /** what the last finished set won (a Crash cash-out can land after its last bet was placed) */
  let ended = 0;
  /** with `later`: the last free bet is in play; what the set has won so far */
  let pending: number | null = null;
  const cur = () => list[0] ?? null;
  const left = () => list.reduce((a, f) => a + f.remaining, 0);

  function paint(bump = false) {
    const f = cur();
    if (!f) return;
    const n = left();
    const used = f.total - f.remaining;
    const word = n === 1 ? one : many;
    el.hidden = false;
    el.classList.toggle('off', !on);
    el.classList.remove('done');
    el.innerHTML = on
      ? `<span class="fbx-ic">${icons.gift}</span>
        <span class="fbx-t"><b>${n} ${word} left</b><small>${o.hint ? o.hint(f) : `${o.money(f.bet)} each, on us`}${f.won > 0 ? ` · won ${o.money(f.won)}` : ''}</small><i style="--p:${Math.round((used / Math.max(1, f.total)) * 100)}%"></i></span>
        <button type="button" class="fbx-b" data-fbx-pause>Use balance</button>`
      : `<span class="fbx-ic">${icons.gift}</span>
        <span class="fbx-t"><b>${n} ${word} waiting</b><small>${o.money(f.bet)} each, on us</small></span>
        <button type="button" class="fbx-b" data-fbx-use>Use ${n === 1 ? 'it' : 'them'}</button>`;
    if (bump) {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    }
  }
  function finish(won: number) {
    ended = won;
    on = false;
    el.classList.remove('off');
    el.classList.add('done');
    el.innerHTML = `<span class="fbx-ic">${icons.gift}</span><span class="fbx-t"><b>${many[0]!.toUpperCase() + many.slice(1)} finished</b><small>${won > 0 ? `You won ${o.money(won)}. It's in your balance.` : 'No win this time. Back to your balance.'}</small></span>`;
    clearTimeout(doneT);
    doneT = setTimeout(() => {
      if (!cur()) el.hidden = true;
      else paint();
    }, 5000);
    o.onChange(null);
  }
  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-fbx-pause]')) {
      on = false;
      paint();
      o.onChange(null);
    } else if (t.closest('[data-fbx-use]')) {
      on = true;
      paint(true);
      o.onChange(cur());
    }
  });

  return {
    set(l) {
      list = l.filter((f) => (f.mode ?? 'base') === 'base' && f.remaining > 0);
      if (!list.length) {
        if (on) o.onChange(null);
        on = false;
        el.hidden = true;
        return;
      }
      on = true;
      paint();
      o.onChange(cur());
    },
    active: () => (on ? cur() : null),
    played() {
      const f = cur();
      if (!f) return;
      f.remaining -= 1;
      if (f.remaining > 0) return void paint(true);
      const won = f.won;
      list.shift();
      if (list.length) {
        paint(true);
        o.onChange(cur());
      } else if (o.later) {
        pending = won;
        on = false;
        el.classList.remove('off');
        el.innerHTML = `<span class="fbx-ic">${icons.gift}</span><span class="fbx-t"><b>Last ${one} in play</b><small>Good luck</small></span>`;
        o.onChange(null);
      } else finish(won);
    },
    won(m) {
      if (!(m > 0)) return;
      if (pending !== null) {
        pending += m;
        return;
      }
      // the win lands on the grant that was in use: the current one, or the one that just finished
      const f = cur();
      if (f && on) {
        f.won += m;
        paint();
      } else if (el.classList.contains('done')) {
        ended += m;
        const b = el.querySelector('small');
        if (b) b.textContent = `You won ${o.money(ended)}. It's in your balance.`;
      }
    },
    back() {
      const f = cur();
      if (f) {
        f.remaining += 1;
        paint();
      }
    },
    settle() {
      if (pending === null) return;
      const won = pending;
      pending = null;
      finish(won);
    },
  };
}
