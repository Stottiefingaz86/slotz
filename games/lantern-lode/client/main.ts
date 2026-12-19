// PixiJS without eval: the page runs under a strict Content Security Policy
import 'pixi.js/unsafe-eval';
import '@fontsource-variable/outfit';
import '@fontsource/luckiest-guy';
import '@fontsource/unbounded/700.css';
import '@fontsource/unbounded/800.css';
import '@fontsource/unbounded/900.css';
import { gsap } from 'gsap';
import { Application, Assets, Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { LocalRgs, type DemoData } from '../../../packages/engine/src/localRgs.js';
import { platformFromUrl } from '../../../packages/platform/src/gameRgs.js';
import { GameChrome } from '../../../packages/shell/src/chrome.js';
import { sfx as shared } from '../../../packages/shell/src/sfx.js';
import { GameAudio } from '../../../packages/shell/src/gameAudio.js';
import { Ambient } from './ambient.js';
import { Board, glowTexture, type WinLine } from './board.js';

type Book = { id: number; payout: number; tags: string[]; events: Record<string, unknown>[] };
type Cart = { count: number; capacity: number; added?: number; full?: boolean };
type Played = { book: Book; balance?: number; cart?: Cart; bonus?: { book: Book; balance: number } };
type Info = {
  symbols: { id: string; role: string; pays?: Record<string, number> }[];
  maxWin: number; hitRate: number; rtpTotal: number; featureOdds: number; minCluster: number;
  lantern: { triggerCount: number; awardSpins: number; spinsPerNewLantern: number; maxLanterns: number };
  burst: { chance: number; sizes: number[] };
  collector: { capacity: number; mode: string; average: number; rtpShare: number };
  motherLode: { start: { min: number; max: number }; respins: number; chance: number; values: Record<string, number>; jackpot: number };
};

const GAME = 'lantern-lode';
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const wait = (ms: number) => new Promise<void>((res) => gsap.delayedCall(ms / 1000, res));
const store = {
  get: (k: string, d: string) => {
    try { return localStorage.getItem(`sm.${GAME}.${k}`) ?? d; } catch { return d; }
  },
  set: (k: string, v: string) => {
    try { localStorage.setItem(`sm.${GAME}.${k}`, v); } catch { /* storage unavailable */ }
  },
};

/** the compact demo-pack events and the full form both play */
function norm(e: Record<string, unknown>): Record<string, unknown> {
  const P = (p: unknown) => (typeof p === 'number' ? p : (p as { col: number; row: number }).col * 8 + (p as { col: number; row: number }).row);
  const o: Record<string, unknown> = { ...e };
  if (Array.isArray(o.grid)) o.grid = (o.grid as (string | string[])[]).map((c) => (Array.isArray(c) ? c.join('') : c));
  for (const k of ['positions', 'removed']) if (Array.isArray(o[k])) o[k] = (o[k] as unknown[]).map(P);
  if (o.type === 'cascade' && Array.isArray(o.fill)) o.fill = (o.fill as unknown[]).map((f) => (Array.isArray(f) ? f : [P((f as { pos: unknown }).pos), (f as { cell: string }).cell]));
  if (o.type === 'lanterns' && Array.isArray(o.lanterns)) o.lanterns = (o.lanterns as unknown[]).map((l) => (Array.isArray(l) ? l : [P((l as { pos: unknown }).pos), (l as { mult: number }).mult]));
  if (Array.isArray(o.moves)) o.moves = (o.moves as unknown[]).map((m) => (Array.isArray(m) ? m : [P((m as { from: unknown }).from), P((m as { to: unknown }).to), (m as { mult: number }).mult]));
  if (o.origin !== undefined) o.origin = P(o.origin);
  if (Array.isArray(o.wins)) o.wins = (o.wins as Record<string, unknown>[]).map((w) => ({ ...w, positions: (w.positions as unknown[]).map(P), lanterns: ((w.lanterns as unknown[]) ?? []).map(P) }));
  return o;
}

let chrome: GameChrome;
let board: Board;
let ambient: Ambient;
let app: Application;
let info: Info;
let data: DemoData & { info: Info };
let tex: Record<string, Texture> = {};
let glowTex: Texture;

const st = {
  currency: 'USD',
  balance: 0,
  bets: [0.1, 0.2, 0.4, 0.6, 1, 2, 3, 5, 10, 20, 50, 100],
  betIndex: 4,
  busy: false,
  turbo: Number(store.get('turbo', '0')),
  auto: 0,
  cart: 0,
  capacity: 15,
  history: [] as { at: number; bet: number; win: number; mode: string; nonce: number }[],
  local: null as null | { rgs: LocalRgs },
  remote: null as null | Awaited<ReturnType<typeof platformFromUrl>>,
};
/** the bet of the spin in play: an operator free spin fixes it for that spin */
let spinBet: number | undefined;
const bet = () => spinBet ?? st.bets[st.betIndex]!;
const pegged = () => /^(USD|USDT|USDC)$/i.test(st.currency);
const cash = (x: number) => {
  const n = x.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return pegged() ? `$${n}` : `${n} ${st.currency}`;
};
/** recorded sound (Chris's ElevenLabs takes, trimmed and levelled by tools/audio/prep.py); missing files stay silent */
const audio = new GameAudio({
  music_base: './sfx/music_base.mp3',
  music_free: './sfx/music_free.mp3',
  music_goldrush: './sfx/music_goldrush.mp3',
  amb: './sfx/amb_mine.mp3',
  spin_start: './sfx/spin_start.mp3',
  gems_drop: './sfx/gems_drop.mp3',
  gem_land: './sfx/gem_land.mp3',
  lantern_land: './sfx/lantern_land.mp3',
  lantern_up: './sfx/lantern_up.mp3',
  lantern_hop: './sfx/lantern_hop.mp3',
  tumble_1: './sfx/tumble_1.mp3',
  tumble_2: './sfx/tumble_2.mp3',
  tumble_3: './sfx/tumble_3.mp3',
  // listed now so they play as soon as the files are in (a missing one stays silent)
  cluster_win: './sfx/cluster_win.mp3',
  gem_pop: './sfx/gem_pop.mp3',
  nugget_land: './sfx/nugget_land.mp3',
  nugget_fly: './sfx/nugget_fly.mp3',
  chalk_mark: './sfx/chalk_mark.mp3',
  goldrush_coin: './sfx/goldrush_coin.mp3',
  goldrush_respin: './sfx/goldrush_respin.mp3',
  respins_reset: './sfx/respins_reset.mp3',
  goldrush_collect: './sfx/goldrush_collect.mp3',
  jackpot_full: './sfx/jackpot_full.mp3',
  count_loop: './sfx/count_loop.mp3',
  count_end: './sfx/count_end.mp3',
  bigwin_end: './sfx/bigwin_end.mp3',
  digby_cheer: './sfx/digby_cheer.mp3',
  digby_gasp: './sfx/digby_gasp.mp3',
  giant_gem: './sfx/giant_gem.mp3',
  freespins_trigger: './sfx/freespins_trigger.mp3',
  cart_add: './sfx/cart_add.mp3',
  cart_full: './sfx/cart_full.mp3',
  bigwin_start: './sfx/bigwin_start.mp3',
}, { sfx: 0.9, music: 0.45, amb: 0.12 }); // the mine ambience: a faint bed, well under the music
/** tumbles so far in this spin's chain */
let tumbles = 0;
// a clack per gem as it lands; at most one every 35 ms so a full board stays a patter, not a buzz
let lastClack = 0;
const clack = (k: number, sym: string) => {
  // a lantern lands with its own flare of flame
  if (sym === 'W') return audio.play('lantern_land', { rate: 0.96 + Math.random() * 0.08 });
  const now = performance.now();
  if (now - lastClack < 35) return;
  lastClack = now;
  audio.play('gem_land', { rate: 0.9 + Math.random() * 0.25, gain: 0.25 + k * 0.45 });
};
audio.song('music_base');
// the moments the game and board already call out, and the file each one plays (names from the prompt sheet)
const CUE: Record<string, string> = {
  win: 'cluster_win',
  hop: 'lantern_hop',
  lanternUp: 'lantern_up',
  nuggetFly: 'nugget_fly',
  rushCoin: 'goldrush_coin',
  burst: 'giant_gem',
  trigger: 'freespins_trigger',
  cart: 'cart_add',
  big: 'bigwin_start',
};
const sfx = (k: string, _v?: number) => {
  const f = CUE[k];
  if (f) audio.play(f, { rate: k === 'shatter' || k === 'hop' ? 0.95 + Math.random() * 0.1 : 1 });
};
const speed = () => [1, 1.7, 3][st.turbo] ?? 1;
/** a tap mid-round hurries the spin on screen along; the next spin (or free spin) is back at the player's speed */
const hurry = () => { if (st.busy && gsap.globalTimeline.timeScale() >= speed()) gsap.globalTimeline.timeScale(Math.max(speed(), 2.2)); };

// ------------------------------------------------------------------ rounds
/** one paid round through the platform, or the in-browser demo wallet */
async function playRound(): Promise<Played> {
  if (st.remote?.rgs) {
    const r = (await st.remote.rgs.play('base', null, bet())) as unknown as Played;
    return r;
  }
  const rgs = st.local!.rgs;
  const r = await rgs.play('base', 'none', bet());
  const book = r.book as unknown as Book;
  let balance = st.balance - bet() + book.payout * bet();
  const added = Number(book.tags.find((t) => t.startsWith('nuggets:'))?.slice(8) ?? 0);
  let count = st.cart + added;
  let full = false;
  let bonus: Played['bonus'];
  if (count >= st.capacity) {
    count -= st.capacity;
    full = true;
    const b = await rgs.play(info.collector.mode, 'none', bet());
    balance += (b.book as unknown as Book).payout * bet();
    bonus = { book: b.book as unknown as Book, balance };
  }
  store.set('balance', String(balance));
  store.set('cart', String(count));
  return { book, balance, cart: { count, capacity: st.capacity, added, full }, bonus };
}

/** a free Gold Rush (e.g. from a booster pack): plays the bonus straight away at the granted bet, at no cost */
async function freeGoldRush(grantBet: number) {
  st.busy = true;
  spinBet = grantBet;
  sync();
  let r: Played & { roundId?: string; feature?: boolean };
  try {
    r = (await st.remote!.rgs!.play(info.collector.mode, null, grantBet)) as unknown as Played & { roundId?: string; feature?: boolean };
  } catch (e) {
    st.busy = false;
    spinBet = undefined;
    sync();
    chrome.toast(String((e as Error)?.message ?? e));
    return;
  }
  const win = r.book.payout * grantBet;
  const finalBalance = r.balance ?? st.balance + win;
  setBalance(finalBalance - win);
  await motherLode(r.book);
  st.history.unshift({ at: Date.now(), bet: 0, win, mode: 'goldRush', nonce: st.history.length + 1 });
  setBalance(finalBalance);
  if (r.feature && r.roundId) void st.remote?.rgs?.seen?.(r.roundId);
  spinBet = undefined;
  st.busy = false;
  sync();
}

async function spin() {
  if (st.busy) return;
  const grantedRush = st.remote?.rgs?.freeRound?.(info.collector.mode);
  if (grantedRush) return freeGoldRush(grantedRush.bet);
  spinBet = st.remote?.rgs?.freeRound?.('base')?.bet;
  if (spinBet === undefined && bet() > st.balance + 1e-9) {
    stopAuto();
    shared.play('error');
    chrome.toast('Not enough balance');
    return;
  }
  st.busy = true;
  sync();
  audio.play('spin_start', { gain: 0.4 });
  gsap.globalTimeline.timeScale(speed());
  let r: Played;
  // the old gems fall away on the press, while the server deals the round (the wait hides in the drop)
  const prev = board.clearOut();
  try {
    r = await playRound();
  } catch (e) {
    if (prev) void board.reveal(prev, false);
    st.busy = false;
    spinBet = undefined;
    stopAuto();
    sync();
    chrome.toast(String((e as Error)?.message ?? e));
    return;
  }
  const bonusWin = r.bonus ? r.bonus.book.payout * bet() : 0;
  const finalBalance = r.balance ?? st.balance;
  // the stake goes now; wins are paid as they land
  setBalance(finalBalance - r.book.payout * bet() - bonusWin);
  const win = await playBook(r.book, false);
  if (win > 0) setBalance(st.balance + win * bet());
  st.history.unshift({ at: Date.now(), bet: bet(), win: win * bet(), mode: 'base', nonce: st.history.length + 1 });
  if (r.cart) st.cart = r.cart.count;
  if (r.bonus) {
    await motherLode(r.bonus.book);
    st.history.unshift({ at: Date.now(), bet: 0, win: bonusWin, mode: 'goldRush', nonce: st.history.length + 1 });
    setBalance(finalBalance);
    cart.set(st.cart, true);
  } else {
    setBalance(finalBalance);
    cart.set(st.cart, false);
  }
  // the feature has been shown to the end: the platform will not replay it on the next launch
  const done = r as Played & { roundId?: string; feature?: boolean };
  if (done.feature && done.roundId) void st.remote?.rgs?.seen?.(done.roundId);
  spinBet = undefined;
  gsap.globalTimeline.timeScale(1);
  st.busy = false;
  sync();
}

/** play one book's events on the board; returns the round win in bet multiples */
async function playBook(book: Book, bonus: boolean): Promise<number> {
  let total = 0;
  let oldLan: Set<number> | null = null;
  let fsTotal = 0;
  let rush = new Map<number, number>();
  let rushDone = false;
  hud.release();
  for (const raw of book.events) {
    const e = norm(raw);
    switch (e.type) {
      case 'reveal': {
        const fs = e.mode === 'freeSpins';
        if (fs) hud.fs(Number(e.spin), fsTotal);
        // a tap only hurries the spin it was made in
        gsap.globalTimeline.timeScale(speed());
        audio.play('gems_drop', { rate: 0.97 + Math.random() * 0.06, gain: 0.3 });
        tumbles = 0;
        await board.reveal(e.grid as string[], fs);
        break;
      }
      case 'lanterns': {
        const l = e.lanterns as [number, number][];
        board.lanterns(l);
        // one lantern short of free spins: Digby holds his helmet
        if (fsTotal === 0 && !bonus && l.length === info.lantern.triggerCount - 1) digby.pose('gasp', 1200);
        break;
      }
      case 'nuggets':
        await nuggetMoment(e.positions as number[]);
        break;
      case 'burst':
        digby.pose('swing', 700);
        shake(10);
        await board.burst(String(e.symbol), Number(e.size), Number(e.origin));
        digby.pose('gasp', 900);
        break;
      case 'winInfo': {
        const wins = e.wins as WinLine[];
        // each tumble in a chain hits a little harder
        const chain = Number(e.tumble ?? 0);
        digby.pose('cheer', 1100);
        await board.wins(wins, (x) => cash(x * bet()), () => hud.target(), 1 + Math.min(2, chain * 0.4));
        total += wins.reduce((a, w) => a + w.payout, 0);
        {
          const t = total;
          const fsOn = fsTotal > 0;
          gsap.delayedCall(0.75, () => hud.win(t * bet(), fsOn));
        }
        break;
      }
      case 'lanternMove':
        oldLan = board.lanternPositions();
        await board.moves(e.moves as [number, number, number][]);
        break;
      case 'cascade':
        // fewer gems fall in a tumble: the same rattle, lighter; each tumble in a chain gets a brighter run
        audio.play('gems_drop', { rate: 1.04 + Math.random() * 0.06, gain: 0.2 });
        tumbles++;
        audio.play(`tumble_${Math.min(3, tumbles)}`, { rate: tumbles > 3 ? 1 + Math.min(4, tumbles - 3) * 0.04 : 1 });
        await board.cascade(e.removed as number[], e.fill as [number, string][], e.grid as string[], oldLan ?? board.lanternPositions());
        oldLan = null;
        break;
      case 'freeSpinTrigger': {
        fsTotal = Number(e.spins);
        const pos = e.positions as number[];
        {
          digby.pose('cheer', 2400);
          await board.flare(pos);
          if (total > 0) await wait(200);
          await panel({
            art: ['./art/W.png', './art/W.png', './art/W.png'],
            kicker: `${pos.length} lanterns lit`,
            title: `${fsTotal} Free Spins`,
            text: 'Lanterns stay put for the whole bonus. Every win they power makes them bigger, and every new lantern adds a spin.',
            cta: 'Start',
          });
        }
        hud.fs(0, fsTotal);
        audio.song('music_free');
        break;
      }
      case 'goldRushStart': {
        audio.song('music_goldrush');
        const coins = e.coins as [number, number][];
        rush = new Map(coins);
        hud.plate('Respins', String(e.respins));
        await board.goldRushStart(coins, cart.target(), (x) => cash(x * bet()));
        break;
      }
      case 'goldRushSpin': {
        const added = e.added as [number, number][];
        for (const [p, v] of added) rush.set(p, v);
        gsap.globalTimeline.timeScale(speed());
        audio.play('goldrush_respin');
        await board.goldRushSpin(added, (x) => cash(x * bet()));
        hud.plate('Respins', String(e.respins), added.length > 0);
        if (added.length > 0) audio.play('respins_reset');
        break;
      }
      case 'goldRushEnd': {
        hud.fs(-1, 0);
        let acc = 0;
        let picked = 0;
        let lastPick = 0;
        await board.goldRushCollect(() => hud.target(), (v) => {
          acc += v;
          // each coin swooshes to the win box a touch higher than the last; at most one every 60 ms
          const now = performance.now();
          if (now - lastPick > 60) {
            lastPick = now;
            audio.play('goldrush_collect', { rate: Math.min(1.35, 0.96 + picked * 0.025) });
          }
          picked++;
          hud.win(acc * bet(), true);
        }, rush);
        total = Number(e.total);
        if (e.full) {
          digby.pose('cheer', 3000);
          audio.play('jackpot_full');
          await panel({ art: ['./art/cart.png'], kicker: 'Every cell filled', title: 'Mother Lode', text: `Jackpot: ${fmtX(Number(e.jackpot))} your bet`, cta: 'Collect' });
        }
        hud.win(total * bet(), true);
        await wait(400);
        hud.release();
        if (total < 15) await panel({ art: ['./art/digby_cheer.png'], kicker: 'Gold Rush complete', title: cash(total * bet()), text: `${fmtX(total)} your bet`, cta: 'Collect', big: true });
        else await bigWin(total);
        await board.goldRushClear();
        audio.song('music_base');
        rushDone = true;
        break;
      }
      case 'freeSpinRetrigger':
        fsTotal = Number(e.total);
        hud.fs(null, fsTotal, `+${e.added} SPIN`);
        sfx('trigger');
        break;
      case 'setTotalWin':
        total = Number(e.amount);
        hud.win(total * bet(), true);
        break;
      case 'freeSpinEnd':
        total = Number(e.totalWin);
        audio.song('music_base');
        hud.fs(-1, 0);
        await wait(400);
        hud.release();
        if (total < 15) await panel({ art: ['./art/digby_cheer.png'], kicker: bonus ? 'Mother Lode complete' : 'Free spins complete', title: cash(total * bet()), text: `${fmtX(total)} your bet`, cta: 'Collect', big: true });
        break;
      case 'finalWin':
        total = Number(e.amount);
        break;
    }
  }
  await wait(total > 0 && !rushDone ? 500 : 0);
  hud.release();
  if (rushDone) return total;
  if (total >= 15) await bigWin(total);
  else if (total > 0) digby.pose('cheer', 700);
  return total;
}

/**
 * A nugget lands: a speed ramp. Time slows and the camera pushes in on it while the board darkens,
 * then snaps back to speed as the nugget rockets into the cart, which takes the chalk mark.
 */
async function nuggetMoment(positions: number[]) {
  audio.play('nugget_land');
  const before = gsap.globalTimeline.timeScale();
  const pt = board.root.toGlobal({ x: board.cx(positions[0]!), y: board.cy(positions[0]!) });
  const W = innerWidth;
  const H = innerHeight;
  // ease into slow motion and push the camera in (real time, outside the slowed timeline)
  const cam = { s: 1, k: 0 };
  const s1 = calm() ? 1 : 1.14;
  const apply = () => {
    const pull = calm() ? 0 : 0.3;
    const qx = pt.x + (W / 2 - pt.x) * pull * cam.k;
    const qy = pt.y + (H / 2 - pt.y) * pull * cam.k;
    scene.stage.scale.set(cam.s);
    scene.stage.position.set(qx - pt.x * cam.s, qy - pt.y * cam.s);
  };
  const ramp = (to: { s: number; k: number; ts: number }, ms: number, ease: (u: number) => number) =>
    new Promise<void>((res) => {
      const from = { s: cam.s, k: cam.k, ts: gsap.globalTimeline.timeScale() };
      const t0 = performance.now();
      const step = () => {
        const u = Math.min(1, (performance.now() - t0) / ms);
        const e = ease(u);
        cam.s = from.s + (to.s - from.s) * e;
        cam.k = from.k + (to.k - from.k) * e;
        gsap.globalTimeline.timeScale(from.ts + (to.ts - from.ts) * e);
        apply();
        if (u < 1) requestAnimationFrame(step);
        else res();
      };
      step();
    });
  const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
  const easeIn = (u: number) => u * u * u;
  board.focus(positions);
  digby.pose('gasp', 1400);
  ambient.flare(1.2);
  await ramp({ s: s1, k: 1, ts: 0.35 }, 380, easeOut);
  // hold the slow moment
  await new Promise((r) => setTimeout(r, 520));
  // snap back to speed as it flies
  const fly = board.nuggets(positions, cart.target(), () => {
    cart.add();
    cart.dust();
    digby.pose('cheer', 900);
  });
  // the flight and the chalk mark always play at normal speed, even on turbo; the player's speed resumes after
  await ramp({ s: 1, k: 0, ts: 1 }, 320, easeIn);
  scene.stage.scale.set(1);
  scene.stage.position.set(0, 0);
  await fly;
  await wait(450);
  board.unfocus();
  gsap.globalTimeline.timeScale(before);
}

async function motherLode(book: Book, review = false) {
  gsap.globalTimeline.timeScale(1);
  if (!review) cart.set(st.capacity, false);
  cart.shine();
  digby.pose('push', 2600);
  audio.play('cart_full');
  await panel({
    art: ['./art/digby_push.png', './art/cart.png'],
    kicker: 'Your cart is full',
    title: 'Gold Rush',
    text: `Digby tips the cart: gold nuggets stick to the board as cash prizes. Every new nugget resets ${info.motherLode.respins} respins. Fill every cell for the Mother Lode jackpot.`,
    cta: 'Tip it',
  });
  if (!review) cart.set(0, false);
  gsap.globalTimeline.timeScale(speed());
  const w = await playBook(book, true);
  gsap.globalTimeline.timeScale(1);
  if (w > 0 && !review) setBalance(st.balance + w * bet());
}

/** Settings → Review: plays a feature now so it can be seen. Not a real round: no stake, no win, the cart is untouched. */
async function review(kind: 'ml' | 'fs' | 'burst' | 'nugget') {
  if (st.busy || st.auto) return;
  chrome.close();
  st.busy = true;
  sync();
  const base = data.modes.base.books as unknown as Book[];
  const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]!;
  try {
    if (kind === 'ml') await motherLode(pick(data.modes.motherLode!.books as unknown as Book[]), true);
    else {
      const pool = base.filter((b) =>
        kind === 'fs' ? b.tags.includes('freeSpins') : kind === 'burst' ? b.events.some((e) => e.type === 'burst') : b.tags.some((t) => t.startsWith('nuggets')),
      );
      await playBook(pick(pool), false);
    }
  } finally {
    cart.set(st.cart, false);
    st.history.unshift({ at: Date.now(), bet: 0, win: 0, mode: 'review', nonce: st.history.length + 1 });
    gsap.globalTimeline.timeScale(1);
    st.busy = false;
    sync();
  }
}

const fmtX = (x: number) => `${x.toLocaleString('en', { maximumFractionDigits: 2 })}×`;

// ------------------------------------------------------------------ scene
const scene = {
  bg: new Sprite(),
  /** the hanging sign: logo plus its two chains running up off the top of the screen; swings as one */
  sign: new Container(),
  chains: [] as TilingSprite[],
  /** dark foreground band the characters stand in front of and tuck into */
  front: new Sprite(),
  logo: new Sprite(),
  stage: new Container(),
  portrait: true,
};
let shakeT: gsap.core.Tween | null = null;
/** Settings → Reduced motion: no shake, no camera moves */
const calm = () => !!chrome?.settings.reducedMotion;
function shake(px: number) {
  if (calm()) return;
  shakeT?.kill();
  const o = { k: 1 };
  shakeT = gsap.to(o, {
    k: 0, duration: 0.45, ease: 'power2.out',
    onUpdate: () => scene.stage.position.set((Math.random() - 0.5) * px * o.k, (Math.random() - 0.5) * px * o.k),
    onComplete: () => scene.stage.position.set(0, 0),
  });
}

/** Digby the mole: idle, cheer, swing */
const digby = {
  spr: new Sprite(),
  /** contact shadow: plants his feet on the floor */
  shadow: new Sprite(),
  base: 1,
  timer: null as gsap.core.Tween | null,
  pose(p: 'idle' | 'cheer' | 'swing' | 'gasp' | 'push', ms = 0) {
    const t = tex[`digby_${p}`];
    if (!t) return;
    const h = this.height;
    this.spr.texture = t;
    this.fit(h);
    // Digby only speaks up for the bigger moments (not every small win), and never twice in quick succession
    const now = performance.now();
    if ((p === 'cheer' && ms >= 1000) || p === 'gasp') {
      if (now - this.spoke > 1500) {
        this.spoke = now;
        audio.play(`digby_${p}`, { rate: 0.97 + Math.random() * 0.06 });
      }
    }
    if (p !== 'idle') {
      gsap.fromTo(this.spr.scale, { y: this.base * 0.9 }, { y: this.base, duration: 0.35, ease: 'back.out(3)' });
      this.timer?.kill();
      this.timer = gsap.delayedCall(ms / 1000, () => this.pose('idle'));
    }
  },
  height: 200,
  spoke: 0,
  fit(h: number) {
    this.height = h;
    const t = this.spr.texture;
    this.base = h / t.height;
    this.spr.scale.set(this.base);
    const w = Math.min(t.width * this.base, h * 0.7);
    this.shadow.scale.set((w * 1.15) / 256, (w * 0.2) / 256);
  },
  stand(x: number, y: number) {
    this.spr.position.set(x, y);
    this.shadow.position.set(x - this.height * 0.03, y - this.height * 0.012);
  },
};

/** the mine cart: nuggets pile up inside it; full = Mother Lode */
const cart = {
  root: new Container(),
  shadowSpr: null as Sprite | null,
  pile: new Container(),
  /** nuggets seen through the opening in the cart's front panel, filling it from the bottom up */
  inner: new Container({ sortableChildren: true }),
  /** chalk tally marks on the cart's lower front plank: four strokes and one across, three bundles for 15 */
  tally: new Container(),
  /** the cart's near rim and front faces, drawn over the heap so the nuggets sit inside */
  front: new Sprite(),
  spr: new Sprite(),
  glow: new Sprite(),
  w: 200,
  shown: 0,
  target() {
    return this.root.toGlobal({ x: this.w * 0.1, y: -this.w * 0.32 });
  },
  layout(w: number) {
    this.w = w;
    const t = this.spr.texture;
    this.spr.scale.set(w / t.width);
    this.spr.anchor.set(0.5, 0.5);
    this.glow.anchor.set(0.5);
    this.glow.scale.set((w * 1.9) / 256);
    this.glow.y = -w * 0.15;
    this.front.scale.set(w / t.width);
    this.front.anchor.set(0.5, 0.5);
    if (this.shadowSpr) {
      this.shadowSpr.scale.set((w * 1.25) / 256, (w * 0.22) / 256);
      this.shadowSpr.y = (t.height * (w / t.width)) / 2 - w * 0.02;
    }
    this.draw();
  },
  /** nuggets heaped in a mound inside the cart's opening: five along the rim, then four, three, two, one */
  slot(i: number) {
    const rows = [5, 4, 3, 2, 1];
    let r = 0;
    let k = i;
    while (k >= rows[r]!) {
      k -= rows[r]!;
      r++;
    }
    const n = rows[r]!;
    const span = this.w * 0.56 * (n / 5);
    const cx = this.w * 0.1;
    const x = cx - span / 2 + (n === 1 ? span / 2 : (span * k) / (n - 1));
    // the front rim of the art is at y = -0.236w: the bottom row half hides behind it
    return { x: x + (r % 2 ? this.w * 0.012 : 0), y: -this.w * 0.27 - r * this.w * 0.066 };
  },
  /**
   * The cart fills like a real one: the level rises from the floor, seen through the front opening as a packed pile
   * (art coords: opening x 257-486, y 102-227). Only once it's full to the rim do the last nuggets heap up over the edge.
   */
  innerSlots: [] as { x: number; y: number; k: number; r: number }[],
  slotsInside() {
    if (!this.innerSlots.length) {
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let row = 0; row < 8; row++) {
        const y = 222 - row * 17;
        const right = 480 - row * 2 + (y > 200 ? -18 : 0);
        for (let x = 250 + (row % 2) * 16; x < right; x += 30) {
          this.innerSlots.push({ x: x + (rnd() - 0.5) * 10, y: y + (rnd() - 0.5) * 8, k: 0.085 + rnd() * 0.03, r: rnd() * 6 });
        }
      }
    }
    return this.innerSlots;
  },
  /** count at which the inside is full to the rim; above it, nuggets heap over the edge */
  rimAt: 10,
  innerCount(n: number) {
    return Math.round((Math.min(n, this.rimAt) / this.rimAt) * this.slotsInside().length);
  },
  heapCount(n: number) {
    return Math.max(0, Math.min(n, st.capacity) - this.rimAt);
  },
  draw() {
    this.pile.removeChildren().forEach((c) => c.destroy());
    this.inner.removeChildren().forEach((c) => c.destroy());
    this.tally.removeChildren().forEach((c) => c.destroy());
    for (let i = 0; i < st.capacity; i++) this.ghost(i);
    for (let i = 0; i < this.shown; i++) this.chalk(i, false);
    for (let i = 0; i < this.heapCount(this.shown); i++) this.pile.addChild(this.nugget(i));
    for (let i = 0; i < this.innerCount(this.shown); i++) this.inner.addChild(this.innerNugget(i));
    hud.cart(this.shown, st.capacity);
    this.glow.alpha = this.shown >= st.capacity ? 0.9 : 0;
  },
  nugget(i: number) {
    // the heap starts in the middle of the rim and spreads outwards
    if (i < 5) i = [2, 1, 3, 0, 4][i]!;
    const s = new Sprite(tex.N);
    s.anchor.set(0.5);
    s.scale.set((this.w * 0.17) / Math.max(tex.N!.width, tex.N!.height));
    const p = this.slot(i);
    s.position.set(p.x, p.y);
    s.rotation = ((i * 37) % 7) * 0.2 - 0.6;
    return s;
  },
  /** a puff of chalk dust where the newest tally mark went */
  dust() {
    const i = Math.max(0, this.shown - 1);
    const sc = this.w / 560;
    const s0 = this.stroke(i);
    const cx = ((s0.x0 + s0.x1) / 2 - 280) * sc;
    const cy = ((s0.y0 + s0.y1) / 2 - 212) * sc;
    for (let n = 0; n < 10; n++) {
      const d = new Sprite(glowTex);
      d.anchor.set(0.5);
      d.tint = 0xf6f1e6;
      d.alpha = 0.7;
      d.position.set(cx + (Math.random() - 0.5) * this.w * 0.05, cy + (Math.random() - 0.5) * this.w * 0.04);
      d.scale.set((this.w * 0.035) / 256);
      this.root.addChild(d);
      gsap.to(d, { x: d.x + (Math.random() - 0.5) * this.w * 0.12, y: d.y - this.w * (0.04 + Math.random() * 0.08), alpha: 0, duration: 0.7 + Math.random() * 0.4, ease: 'power1.out', onComplete: () => d.destroy() });
      gsap.to(d.scale, { x: (this.w * 0.09) / 256, y: (this.w * 0.09) / 256, duration: 0.9 });
    }
    gsap.fromTo(this.glow, { alpha: 0.9 }, { alpha: this.shown >= st.capacity ? 0.9 : 0, duration: 0.6 });
  },
  /** one chalk stroke in art coords (lower plank: x 262-455, y 236-290), drawn rough like real chalk */
  stroke(i: number) {
    const g = Math.floor(i / 5);
    const k = i % 5;
    const gx = 272 + g * 64;
    const jit = (n: number) => (((i * 9301 + n * 49297) % 233280) / 233280 - 0.5);
    if (k < 4) {
      const x = gx + k * 11 + jit(1) * 3;
      return { x0: x + jit(2) * 2, y0: 244 + jit(3) * 3, x1: x + 2 + jit(4) * 3, y1: 284 + jit(5) * 3 };
    }
    return { x0: gx - 6, y0: 279 + jit(6) * 2, x1: gx + 42, y1: 249 + jit(7) * 2 };
  },
  /** the strokes still to come, as faint guide marks: you can see how many are left */
  ghost(i: number) {
    const sc = this.w / 560;
    const st0 = this.stroke(i);
    const g = new Graphics();
    g.moveTo((st0.x0 - 280) * sc, (st0.y0 - 212) * sc).lineTo((st0.x1 - 280) * sc, (st0.y1 - 212) * sc);
    g.stroke({ color: 0xf4efe4, width: Math.max(1, sc * 3), alpha: 0.16, cap: 'round' });
    this.tally.addChildAt(g, 0);
  },
  chalk(i: number, animate: boolean) {
    if (animate) audio.play('chalk_mark', { rate: 0.94 + Math.random() * 0.12 });
    const sc = this.w / 560;
    const st0 = this.stroke(i);
    const L = (x: number) => (x - 280) * sc;
    const T = (y: number) => (y - 212) * sc;
    const g = new Graphics();
    this.tally.addChild(g);
    const draw = (u: number) => {
      g.clear();
      const x1 = st0.x0 + (st0.x1 - st0.x0) * u;
      const y1 = st0.y0 + (st0.y1 - st0.y0) * u;
      // a few rough passes make it read as chalk on wood
      for (let p = 0; p < 4; p++) {
        const o = (p - 1.5) * 0.9;
        g.moveTo(L(st0.x0 + o), T(st0.y0 + o * 0.4)).lineTo(L(x1 + o * 0.6), T(y1 - o * 0.3));
        g.stroke({ color: 0xf4efe4, width: Math.max(1, sc * (p === 0 ? 4.2 : 2)), alpha: p === 0 ? 0.55 : 0.32, cap: 'round' });
      }
    };
    if (animate) {
      const o = { u: 0 };
      gsap.to(o, { u: 1, duration: 0.28, ease: 'power1.out', onUpdate: () => draw(o.u) });
    } else draw(1);
  },
  innerNugget(i: number) {
    const p = this.slotsInside()[i]!;
    const sc = this.w / 560;
    const n = new Sprite(tex.N);
    n.anchor.set(0.5);
    n.scale.set((this.w * p.k) / Math.max(tex.N!.width, tex.N!.height));
    n.position.set((p.x - 280) * sc, (p.y - 212) * sc);
    n.rotation = p.r;
    // deeper in the cart is darker; lower (nearer the opening's lip) draws in front
    n.tint = p.y > 200 ? 0xc9ab86 : 0xb59878;
    n.zIndex = p.y;
    return n;
  },
  add() {
    if (this.shown >= st.capacity) return;
    const inBefore = this.innerCount(this.shown);
    const heapBefore = this.heapCount(this.shown);
    this.shown++;
    // the level rises inside, or (once full) one more nugget lands on the heap
    for (let i = inBefore; i < this.innerCount(this.shown); i++) {
      const n = this.innerNugget(i);
      this.inner.addChild(n);
      gsap.from(n, { y: n.y - this.w * 0.08, alpha: 0, duration: 0.32, delay: (i - inBefore) * 0.03, ease: 'bounce.out' });
    }
    for (let i = heapBefore; i < this.heapCount(this.shown); i++) {
      const n = this.nugget(i);
      this.pile.addChild(n);
      gsap.from(n, { y: n.y - this.w * 0.25, duration: 0.3, ease: 'bounce.out' });
    }
    this.chalk(this.shown - 1, true);
    gsap.fromTo(this.root.scale, { x: 1.06, y: 0.94 }, { x: 1, y: 1, duration: 0.35, ease: 'back.out(3)' });
    sfx('cart');
    hud.cart(this.shown, st.capacity, true);
    if (this.shown >= st.capacity) this.shine();
  },
  set(n: number, _celebrate: boolean) {
    this.shown = Math.min(n, st.capacity);
    this.draw();
  },
  shine() {
    gsap.to(this.glow, { alpha: 1, duration: 0.3, yoyo: true, repeat: 5 });
    gsap.fromTo(this.root, { rotation: -0.05 }, { rotation: 0.05, duration: 0.08, yoyo: true, repeat: 9, onComplete: () => void (this.root.rotation = 0) });
  },
};

// ------------------------------------------------------------------ HUD (DOM, crisp text)
const hud = {
  el: document.createElement('div'),
  /** board centre and the bubble's resting place (top edge of the board), set by layout() */
  spot: { cx: 0, cy: 0, park: 0 },
  shown: 0,
  /** where flying pays should go: the bubble if it's up, else the board's centre */
  target() {
    const w = this.el.querySelector<HTMLElement>('.ll-win')!;
    if (this.shown > 0) {
      const r = w.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return { x: this.spot.cx, y: this.spot.cy };
  },
  /** the pays have arrived: the bubble swells up in the middle of the board (or grows), then glides up to rest on the top edge */
  win(x: number, total: boolean) {
    const w = this.el.querySelector<HTMLElement>('.ll-win')!;
    if (x <= 0) return;
    w.querySelector('small')!.textContent = total ? 'Total win' : 'Win';
    w.querySelector('b')!.textContent = cash(x);
    const grow = 1 + Math.min(0.45, Math.log10(1 + x / bet()) * 0.28);
    if (this.shown <= 0) {
      gsap.killTweensOf(w);
      gsap.set(w, { left: this.spot.cx, top: this.spot.cy, x: 0, y: 0, xPercent: -50, yPercent: -50, scale: 0.3, opacity: 0 });
      gsap.to(w, { scale: grow * 1.15, opacity: 1, duration: 0.35, ease: 'back.out(2)' });
      gsap.to(w, { top: this.spot.park, scale: grow, duration: 0.75, delay: 0.4, ease: 'power2.inOut' });
    } else {
      // a new pay merges in: a soft bump, settling at the new size
      gsap.killTweensOf(w, 'scale');
      gsap.timeline().to(w, { scale: grow * 1.12, duration: 0.14, ease: 'power2.out' }).to(w, { scale: grow, duration: 0.45, ease: 'elastic.out(1, 0.5)' });
    }
    this.shown = x;
  },
  /** the round is over: the bubble floats up and away */
  release() {
    const w = this.el.querySelector<HTMLElement>('.ll-win')!;
    if (this.shown <= 0) return;
    this.shown = 0;
    gsap.killTweensOf(w);
    gsap.to(w, { top: `-=${Math.max(70, this.spot.cy * 0.12)}`, opacity: 0, duration: 0.9, ease: 'sine.in' });
  },
  /** the plate above the board: free spins x / y, or the Gold Rush respins */
  plate(label: string, value: string, bump = false) {
    const p = this.el.querySelector<HTMLElement>('.ll-fs')!;
    p.classList.add('on');
    p.querySelector('small')!.textContent = label;
    const b = p.querySelector('b')!;
    b.textContent = value;
    if (bump) {
      b.animate([{ transform: 'scale(1.8)', color: '#ffd56b' }, { transform: 'scale(1)', color: '#fff' }], { duration: 450, easing: 'cubic-bezier(.2,1.6,.4,1)' });
    }
  },
  fsLeft: 0,
  fs(spin: number | null, of: number, flash?: string) {
    const p = this.el.querySelector<HTMLElement>('.ll-fs')!;
    if (spin === -1) {
      p.classList.remove('on');
      return;
    }
    p.classList.add('on');
    p.querySelector('small')!.textContent = 'Free spins';
    if (spin !== null) this.fsLeft = spin;
    p.querySelector('b')!.textContent = `${this.fsLeft} / ${of}`;
    if (flash) {
      const f = document.createElement('i');
      f.textContent = flash;
      p.appendChild(f);
      setTimeout(() => f.remove(), 1500);
    }
  },
  /** the iron plate on the cart: one socket per nugget, filled sockets hold a glowing nugget */
  cart(n: number, cap: number, bump = false) {
    const c = this.el.querySelector<HTMLElement>('.ll-cart')!;
    const pips = c.querySelector<HTMLElement>('.pips')!;
    if (pips.children.length !== cap) pips.innerHTML = Array.from({ length: cap }, () => '<span></span>').join('');
    [...pips.children].forEach((el, i) => {
      el.classList.toggle('on', i < n);
      el.classList.toggle('new', bump && i === n - 1);
    });
    c.classList.toggle('full', n >= cap);
    c.setAttribute('aria-label', `Mother Lode: ${n} of ${cap} nuggets`);
  },
};

function setBalance(b: number) {
  st.balance = b;
  chrome?.balance(b, !!(st.remote?.rgs as { fun?: boolean } | undefined)?.fun);
  st.remote?.notify?.(b);
}

// ------------------------------------------------------------------ overlays
function panel(o: { art: string[]; kicker: string; title: string; text: string; cta: string; big?: boolean }) {
  return new Promise<void>((res) => {
    const el = document.createElement('div');
    el.className = 'sm ll-panel';
    el.innerHTML = `<div class="in ${o.big ? 'big' : ''}"><div class="art">${o.art.map((a) => `<img src="${a}" alt="">`).join('')}</div>
      <div class="ll-plaque"><i class="rv a"></i><i class="rv b"></i><i class="rv c"></i><i class="rv d"></i>${o.big ? `<h2>${o.kicker}</h2><b class="amt">${o.title}</b><p>${o.text}</p>` : `<small>${o.kicker}</small><h2>${o.title}</h2><p>${o.text}</p>`}<button class="ll-btn">${o.cta}</button></div></div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      el.classList.remove('show');
      setTimeout(() => el.remove(), 350);
      res();
    };
    el.querySelector('button')!.addEventListener('click', close);
    // autoplay and turbo don't wait for a tap
    if (st.auto || st.turbo === 2) setTimeout(close, 2600);
  });
}

/** BIG / MEGA / EPIC: the amount counts up over Digby cheering, gems rain; tap to skip */
function bigWin(x: number) {
  const tier = x >= 100 ? 'Epic' : x >= 40 ? 'Mega' : 'Big';
  const amount = x * bet();
  return new Promise<void>((res) => {
    gsap.globalTimeline.timeScale(1);
    const el = document.createElement('div');
    el.className = `sm ll-big t-${tier.toLowerCase()}`;
    const gems = ['C', 'T', 'A', 'E', 'S', 'R', 'D', 'N'];
    el.innerHTML = `<div class="rain">${Array.from({ length: 34 }, (_, i) => `<img src="./art/${gems[i % gems.length]}.png" style="left:${(i * 29) % 100}%;animation-delay:${((i * 0.137) % 1.6).toFixed(2)}s;animation-duration:${(1.6 + ((i * 0.31) % 1.2)).toFixed(2)}s;width:${28 + ((i * 7) % 26)}px" alt="">`).join('')}</div>
      <div class="in"><img class="dig" src="./art/digby_cheer.png" alt=""><div class="ll-plaque"><i class="rv a"></i><i class="rv b"></i><i class="rv c"></i><i class="rv d"></i><h2>${tier} Win</h2><b>${cash(0)}</b><span>${fmtX(x)} your bet</span></div></div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    sfx('big');
    const b = el.querySelector('b')!;
    const o = { v: 0 };
    const dur = tier === 'Epic' ? 6 : tier === 'Mega' ? 4.5 : 3.2;
    // the count rolls under the climb, its pitch rising with the number
    audio.loop('count_loop', 0.8);
    audio.bend('count_loop', 1.4, dur);
    const tw = gsap.to(o, {
      v: amount, duration: dur, ease: 'power1.out',
      onUpdate: () => {
        b.textContent = cash(o.v);
      },
      onComplete: () => {
        audio.stop('count_loop', 0.08);
        audio.play('count_end');
        audio.play('bigwin_end');
        b.textContent = cash(amount);
        el.classList.add('done');
        gsap.delayedCall(st.auto ? 1.6 : 2.6, close);
      },
    });
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      audio.stop('count_loop', 0.08);
      el.classList.remove('show');
      setTimeout(() => el.remove(), 400);
      res();
    }
    el.addEventListener('click', () => {
      if (tw.progress() < 1) tw.progress(1);
      else close();
    });
  });
}

function intro(done: () => void) {
  // a free Gold Rush waiting (from a booster pack) skips the intro: the game opens straight into it
  if (store.get('introSkip', '0') === '1' || st.remote?.rgs?.freeRound?.(info.collector.mode)) return done();
  const el = document.createElement('div');
  el.className = 'sm sm-intro ll-intro';
  el.innerHTML = `<div class="in">
    <img class="logo" src="./art/logo.png" alt="Lantern Lode">
    <div class="tag">Win up to ${info.maxWin.toLocaleString('en')}× your bet</div>
    <div class="cards">
      <div class="card"><div class="art"><img src="./art/W.png" alt=""><img src="./art/W.png" alt=""></div><div><b>Walking lanterns</b><p>Lanterns are wild. Each win they power adds +1 to their multiplier, then they hop to a cleared cell.</p></div></div>
      <div class="card"><div class="art"><img src="./art/N.png" alt=""><img src="./art/cart.png" alt=""></div><div><b>Fill the cart</b><p>Gold nuggets go into your cart and stay there. Fill it with ${info.collector.capacity} and Digby tips it for a free Gold Rush of cash nuggets.</p></div></div>
      <div class="card"><div class="art"><img src="./art/R.png" alt=""><img src="./art/D.png" alt=""><img src="./art/E.png" alt=""></div><div><b>Free spins</b><p>${info.lantern.triggerCount} lanterns at once start ${info.lantern.awardSpins} free spins. Lanterns stay put and new ones add a spin.</p></div></div>
    </div>
    <button class="sm-cta play">Play</button>
    <label class="skip"><input type="checkbox"> Don't show this again</label>
  </div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  el.querySelector('button')!.addEventListener('click', () => {
    if (el.querySelector<HTMLInputElement>('input')!.checked) store.set('introSkip', '1');
    el.classList.remove('show');
    setTimeout(() => el.remove(), 400);
    done();
  });
}

// ------------------------------------------------------------------ chrome + controls
// free spins switched on or off from their pill
window.addEventListener('sz-free', () => sync());
function sync() {
  chrome.setLocked(st.busy || st.auto > 0);
  // operator free spins fix the bet: show it and lock the bet until they're used
  chrome.setFreeBet(st.remote?.rgs?.freeRound?.('base')?.bet);
  chrome.setSpin({ icon: 'spin', busy: st.busy && !st.auto, autoLeft: st.auto ? st.auto : null });
  chrome.setTurbo(st.turbo);
}
async function startAuto(n: number) {
  if (st.busy) return;
  st.auto = n;
  sync();
  while (st.auto > 0) {
    await spin();
    if (st.auto === 0) break;
    st.auto = st.auto === Infinity ? Infinity : st.auto - 1;
    sync();
    if (st.auto > 0) await wait(250);
  }
  st.auto = 0;
  sync();
}
function stopAuto() {
  st.auto = 0;
  sync();
}

// menu tabs: the same markup and shared styles as Power Monger's menu
const money = (x: number) => x.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const paytable = () => {
  const gems = info.symbols.filter((s) => s.pays);
  const name: Record<string, string> = { C: 'Citrine', T: 'Topaz', A: 'Aquamarine', E: 'Emerald', S: 'Sapphire', R: 'Ruby', D: 'Diamond' };
  const cards = [...gems].reverse().map((g) => {
    const keys = Object.keys(g.pays!).map(Number).sort((a, b) => b - a);
    const rows = keys
      .map((k, i) => {
        const label = i === 0 ? `${k}+` : keys[i - 1]! - 1 > k ? `${k}–${keys[i - 1]! - 1}` : `${k}`;
        return `<li><span>${label}</span>${money(g.pays![String(k)]! * bet())}</li>`;
      })
      .join('');
    return `<div class="sm-sym"><img src="./art/${g.id}.png" alt="${name[g.id]}"><ul>${rows}</ul></div>`;
  });
  const sizes = info.burst.sizes.map((n) => `${n}×${n}`).join(' or ');
  return `
    <h3>Features</h3>
    <div class="sm-feature"><img src="./art/W.png" alt="Lantern"><p><b>Walking lanterns</b>Lanterns are wild for every gem. A cluster pays its win times the sum of its lanterns' multipliers. After a win, each lantern that helped gains +1 and hops to a cleared cell next to it. In the base game they stay until the tumbles stop.</p></div>
    <div class="sm-feature"><img src="./art/W.png" alt="Free spins"><p><b>Free spins</b>${info.lantern.triggerCount} or more lanterns on the board start ${info.lantern.awardSpins} free spins. Lanterns stay for the whole bonus, every new lantern adds +${info.lantern.spinsPerNewLantern} spin, and each lantern grows at most once per spin. Up to ${info.lantern.maxLanterns} lanterns.</p></div>
    <div class="sm-feature"><img src="./art/R.png" alt="Giant gem"><p><b>Giant gem</b>A losing first look can burst into one giant ${sizes} gem, a guaranteed cluster.</p></div>
    <div class="sm-feature"><img src="./art/N.png" alt="Gold nugget"><p><b>Gold nuggets</b>Nuggets land now and then and go straight into your mine cart. Your cart is saved between visits.</p></div>
    <div class="sm-feature"><img src="./art/cart.png" alt="Mine cart"><p><b>Gold Rush</b>At ${info.collector.capacity} nuggets the cart is full and Digby tips it over the board, free at your bet. ${info.motherLode.start.min}–${info.motherLode.start.max} gold nuggets land as cash prizes from 1× to ${Math.max(...Object.keys(info.motherLode.values).map(Number)).toLocaleString('en')}× and stick. You get ${info.motherLode.respins} respins; every new nugget resets them to ${info.motherLode.respins}. Fill all 64 cells for the Mother Lode jackpot of ${info.motherLode.jackpot.toLocaleString('en')}×.</p></div>
    <h3>Symbols</h3>
    <p class="lead">Pays for your bet of ${cash(bet())}. A cluster is ${info.minCluster} or more matching gems touching up, down, left or right.</p>
    <div class="sm-pay">${cards.join('')}</div>`;
};
const rules = () => {
  const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
  return `
    <div class="sm-facts">
      <div class="sm-fact"><span class="sm-label">RTP</span><b>${pct(info.rtpTotal)}</b></div>
      <div class="sm-fact"><span class="sm-label">Max win</span><b>${info.maxWin.toLocaleString('en')}×</b></div>
      <div class="sm-fact"><span class="sm-label">Volatility</span><b>High</b></div>
      <div class="sm-fact"><span class="sm-label">Free spins</span><b>1 in ${Math.round(info.featureOdds).toLocaleString('en')}</b></div>
    </div>
    <h3>How to play</h3>
    <p>The game is played on an 8×8 grid. ${info.minCluster} or more matching gems touching up, down, left or right form a cluster and win, as shown in the paytable.</p>
    <p><b>Tumble.</b> Winning gems are removed and the gems above fall into place, with new gems dropping in from the top. Lanterns do not fall. This repeats while new clusters form.</p>
    <p><b>Lantern wilds.</b> Lanterns substitute for every gem. A cluster's win is multiplied by the sum of the multipliers of the lanterns in it. Each lantern that helps a win gains +1 and moves to a cleared cell next to it.</p>
    <p><b>Giant gem.</b> When the first look of a base spin has no win, it can burst into a ${info.burst.sizes.map((n) => `${n}×${n}`).join(' or ')} giant gem, which always forms a cluster.</p>
    <p><b>Free spins.</b> ${info.lantern.triggerCount} or more lanterns award ${info.lantern.awardSpins} free spins. Lanterns stay in place for the feature; each new lantern adds ${info.lantern.spinsPerNewLantern} spin, up to ${info.lantern.maxLanterns} lanterns.</p>
    <p><b>Mine cart and Gold Rush.</b> Gold nuggets are collected into your cart, which is kept between sessions. When it holds ${info.collector.capacity}, the Gold Rush plays at your current bet at no cost. The board clears and ${info.motherLode.start.min}–${info.motherLode.start.max} nugget coins land, each showing a cash prize from 1× to ${Math.max(...Object.keys(info.motherLode.values).map(Number)).toLocaleString('en')}× the bet; they stay in place. ${info.motherLode.respins} respins follow; any respin that lands a new nugget resets the respins to ${info.motherLode.respins}. When the respins run out, every nugget pays its prize. Filling all 64 cells also pays the Mother Lode jackpot of ${info.motherLode.jackpot.toLocaleString('en')}× the bet. Nuggets in a part-filled cart stay for next time.</p>
    <p><b>Max win.</b> A round's total win is capped at ${info.maxWin.toLocaleString('en')}× the bet; the round ends when it is reached.</p>
    <h3>Fairness and maths</h3>
    <p>Every round is chosen from pre-simulated outcomes using a provably fair draw you can verify (see Provably fair). The theoretical RTP is ${pct(info.rtpTotal)}, of which ${pct(info.collector.rtpShare)} comes from the Gold Rush; about ${(info.hitRate * 100).toFixed(0)}% of spins return a win.</p>
    <p>Malfunction voids all pays and plays. Wins are shown in the currency of your account.</p>`;
};
const historyHtml = () => {
  if (!st.history.length) return '<div class="sm-empty">No rounds yet this session.</div>';
  const t = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return `<div class="sm-hist">${st.history
    .slice(0, 200)
    .map(
      (h) => `<div class="sm-h"><span>${t(h.at)}${h.mode === 'review' ? '<span class="sm-tag">REVIEW</span>' : h.mode !== 'base' ? '<span class="sm-tag">GOLD RUSH</span>' : ''}</span>
      <span class="w ${h.win > 0 ? 'pos' : ''} sm-num">${h.win > 0 ? '+' : ''}${cash(h.win)}</span>
      <span class="meta">Bet ${h.bet ? cash(h.bet) : 'free'} · round #${h.nonce}</span><span class="meta sm-num">${h.bet ? (h.win / h.bet).toFixed(2) : '–'}×</span></div>`,
    )
    .join('')}</div>`;
};
const rgsAny = () => (st.remote?.rgs ?? st.local?.rgs) as unknown as { serverSeedHash: string; clientSeed: string; history: { forced?: boolean }[]; rotate(): Promise<{ revealed: string; revealedHash: string; rounds: { forced?: boolean }[] }>; verify(a: string, b: string, r: unknown[]): Promise<{ ok: boolean; checked: number; reason?: string }> };
const escH = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fair = () => {
  const r = rgsAny();
  return `
    <p>Before you play, the server commits to a secret seed by showing its hash. Each round's outcome comes from that seed, your client seed and the round number. Reveal the seed at any time to check every round.</p>
    <span class="sm-label">Server seed hash</span><code>${r.serverSeedHash}</code>
    <span class="sm-label">Your client seed</span><input type="text" data-ll="seed" value="${escH(r.clientSeed)}" spellcheck="false" autocomplete="off">
    <span class="sm-label">Rounds on this seed</span><code>${r.history.length}</code>
    <button class="sm-cta" data-ll="rotate">Reveal seed and verify my rounds</button>
    <div data-ll="out" style="margin-top:12px"></div>`;
};

// ------------------------------------------------------------------ layout
function layout() {
  const W = innerWidth;
  const H = innerHeight;
  const top = chrome.topInset();
  const bot = chrome.barInset();
  scene.portrait = W / H < 1.05;
  const bgT = scene.portrait ? tex.bg_portrait! : tex.bg_landscape!;
  scene.bg.texture = bgT;
  const k = Math.max(W / bgT.width, H / bgT.height);
  scene.bg.scale.set(k);
  const bgw = bgT.width * k;
  const bgh = bgT.height * k;
  // desktop: the floor is never cropped (the cart and Digby stand on it); wide screens lose rock from the top instead
  const bgTop = scene.portrait ? (H - bgh) / 2 : H - bgh;
  scene.bg.anchor.set(0.5, 0);
  scene.bg.position.set(W / 2, bgTop);
  /** a point of the background image (as fractions) on screen */
  const bgAt = (u: number, v: number) => ({ x: W / 2 + (u - 0.5) * bgw, y: bgTop + v * bgh });
  ambient.layout(scene.portrait, bgAt, bgw, W, H);
  const logoT = tex.logo!;
  const la = logoT.height / logoT.width;
  const winEl = hud.el.querySelector<HTMLElement>('.ll-win')!;
  const fsEl = hud.el.querySelector<HTMLElement>('.ll-fs')!;
  const cartEl = hud.el.querySelector<HTMLElement>('.ll-cart')!;
  let cs: number;
  let gx: number;
  let gy: number;
  if (scene.portrait) {
    // phones: the mine gets the width first (8 gems edge to edge), the sign shrinks to make room,
    // and Digby and the cart stand in front, their lower halves tucked behind the (frameless) bar
    const glass = document.querySelector('.sm-bar-in')?.getBoundingClientRect().top ?? H - bot;
    const minStrip = Math.max(54, Math.min(H * 0.1, 96));
    const csW = Math.floor((W - 10) / 8);
    const lwMax = Math.min(W * 0.66, 420);
    const lwMin = Math.min(W * 0.42, 200);
    const bottomOf = (lw: number) => top - lw * la * 0.16 + lw * la + 8;
    // the widest sign that still leaves the full-width board
    const fit = (glass - minStrip - csW * 8 - top - 8) / (la * 0.84);
    const lw = Math.max(lwMin, Math.min(lwMax, fit));
    scene.logo.scale.set(lw / logoT.width);
    const lh = lw * la;
    hangSign(W / 2, lw, top - lh * 0.16);
    const logoBottom = bottomOf(lw);
    cs = Math.floor(Math.min(csW, (glass - minStrip - logoBottom) / 8));
    gx = Math.round((W - cs * 8) / 2);
    // spare height splits: a little under the sign, the rest to the foreground strip
    const spare = Math.max(0, glass - minStrip - logoBottom - cs * 8);
    gy = Math.round(logoBottom + spare * 0.3);
    const stripTop = gy + cs * 8;
    const vis = Math.max(glass - stripTop, minStrip);
    // the cart and Digby: sized to the strip, standing on the bar line, bottoms hidden behind it
    cart.layout(Math.min(W * 0.44, vis * 2.1, 250));
    const cartH = (tex.cart!.height / tex.cart!.width) * cart.w;
    cart.root.position.set(Math.max(cart.w * 0.5 + 4, W * 0.24), glass + cartH * 0.34 - cartH / 2);
    // no Digby on phones: the mine gets the room
    digby.spr.visible = digby.shadow.visible = false;
    frontBand(glass - vis * 0.5, H, 0.92);
    place(fsEl, W / 2, stripTop + 18, 'center');
  } else {
    const avail = H - top - bot - 18;
    cs = Math.floor(Math.min(avail / 8, (W * 0.5) / 8));
    gx = Math.round((W - cs * 8) / 2);
    gy = Math.round(top + 9 + (avail - cs * 8) / 2);
    const side = gx;
    const lw = Math.min(side * 0.88, 460);
    scene.logo.scale.set(lw / logoT.width);
    const lh = lw * la;
    hangSign(side / 2, lw, top - lh * 0.02);
    // the cart stands on the painted floor where the background's own cart was (painted out), wheels on the rock
    const floorPt = bgAt(196 / 1376, 728 / 768);
    cart.layout(Math.min((290 / 1376) * bgw, side * 1.05));
    const ch = (tex.cart!.height / tex.cart!.width) * cart.w;
    cart.root.position.set(Math.max(cart.w * 0.42, floorPt.x), floorPt.y - ch / 2 + ch * 0.02);
    digby.spr.visible = digby.shadow.visible = true;
    digby.fit(Math.min((H - top - bot) * 0.62, side * 1.1));
    digby.spr.anchor.set(0.5, 1);
    // tucked below the bottom edge of the screen: he stands in the foreground
    digby.stand(W - side / 2, H + digby.height * 0.1);
    frontBand(H - (H - top) * 0.2, H, 0.7);
    place(fsEl, side / 2, top + lh * 0.9 + 8, 'center');
  }
  board.root.position.set(gx, gy);
  board.layout(cs);
  hud.spot = { cx: gx + cs * 4, cy: gy + cs * 4, park: gy + cs * 0.35 };
  if (hud.shown > 0) gsap.set(winEl, { left: hud.spot.cx, top: hud.spot.park });
  // the counter sits on the cart's lower front plank, below the opening the nuggets show through
  // the plate is bolted to the cart's lower plank, below the opening the nuggets show through:
  // one row of 15 sockets if that fits across the cart with readable sockets, else three rows of five
  // always one row of 15 sockets; on phones the plate sits on the cart's last visible strip, just above the bar
  const pip = Math.round(scene.portrait ? Math.min(13, (cart.w * 1.15 - 24) / 17.7) : Math.min(16, (cart.w * 0.8) / 18));
  cartEl.style.setProperty('--p', `${pip}px`);
  cartEl.style.setProperty('--cols', '15');
  if (scene.portrait) {
    const glass = document.querySelector('.sm-bar-in')?.getBoundingClientRect().top ?? innerHeight - chrome.barInset();
    const cx = cart.root.toGlobal({ x: cart.w * 0.06, y: 0 }).x;
    place(cartEl, Math.max(cx, pip * 9.5 + 14), glass - pip - 12, 'center');
  } else {
    const ct = cart.root.toGlobal({ x: cart.w * 0.12, y: cart.w * 0.14 });
    place(cartEl, ct.x, ct.y, 'center');
  }
}
/** the sign hangs from a beam above the screen: chains run from off the top edge down into the sign's own chain ends */
function hangSign(cx: number, lw: number, logoTop: number) {
  const s = lw / tex.logo!.width;
  scene.sign.position.set(cx, 0);
  scene.logo.position.set(-lw / 2, logoTop);
  // the sign's chains start 10 px into the art (where the tile was cut); columns 272 and 763 of 1100
  const joinY = logoTop + 10 * s;
  const top = -40;
  for (const [i, col] of [272, 763].entries()) {
    const c = scene.chains[i]!;
    c.tileScale.set(s);
    c.width = 60 * s;
    c.height = Math.max(1, joinY - top);
    c.position.set(-lw / 2 + col * s, top);
    // the repeat ends exactly where the sign's own chain continues
    c.tilePosition.y = (joinY - top) % (93 * s);
  }
}

/** a dark band across the bottom of the scene, in front of the characters */
function frontBand(y0: number, y1: number, alpha: number) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(3,4,9,0)');
  g.addColorStop(0.55, `rgba(3,4,9,${alpha * 0.6})`);
  g.addColorStop(1, `rgba(3,4,9,${alpha})`);
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 128);
  const old = scene.front.texture;
  scene.front.texture = Texture.from(c);
  if (old && old !== Texture.EMPTY) old.destroy(true);
  scene.front.position.set(0, y0);
  scene.front.width = innerWidth;
  scene.front.height = Math.max(1, y1 - y0);
}
function place(el: HTMLElement, x: number, y: number, _a: 'center') {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
}

// ------------------------------------------------------------------ boot
async function start() {
  data = (await (await fetch('./demo.json')).json()) as DemoData & { info: Info };
  info = data.info;
  st.capacity = info.collector.capacity;
  const pf = await platformFromUrl(GAME, data as unknown as Parameters<typeof platformFromUrl>[1]);
  let replay: { bet: number; mode: string } | undefined;
  if (pf.rgs) {
    st.remote = pf;
    const a = (await pf.rgs.init()) as { balance?: number; currency?: string; betLevels?: number[]; cart?: Cart; replay?: { bet: number; mode: string } };
    st.currency = a.currency ?? 'USD';
    if (a.betLevels?.length) st.bets = a.betLevels;
    st.balance = a.balance ?? 0;
    st.cart = a.cart?.count ?? 0;
    replay = a.replay;

  } else {
    const rgs = new LocalRgs(data);
    await rgs.init();
    st.local = { rgs };
    st.balance = Number(store.get('balance', '1000'));
    if (!(st.balance >= 1)) st.balance = 1000;
    st.cart = Number(store.get('cart', '0')) || 0;
  }
  st.betIndex = Math.max(0, st.bets.indexOf(Number(store.get('bet', '1'))));
  if (st.bets[st.betIndex] === undefined) st.betIndex = 0;
  // a replay shows the bet the round was played at
  if (replay) {
    st.bets = [replay.bet];
    st.betIndex = 0;
  }

  const names = ['C', 'T', 'A', 'E', 'S', 'R', 'D', 'W', 'N'];
  // Digby and the cart are relit to the mine (warm lantern key, cool crystal rim, shadowed feet): tools/art/grade_scene.py
  const files: Record<string, string> = { bg_portrait: 'bg_portrait.jpg', bg_landscape: 'bg_landscape.jpg', logo: 'logo.png', chain_tile: 'chain_tile.png', cart: 'cart_lit.png', cart_front: 'cart_front_lit.png', digby_idle: 'digby_idle_lit.png', digby_cheer: 'digby_cheer_lit.png', digby_swing: 'digby_swing_lit.png', digby_gasp: 'digby_gasp_lit.png', digby_push: 'digby_push_lit.png' };
  for (const n of names) files[n] = `${n}.png`;
  const loaded = await Promise.all(Object.entries(files).map(async ([k, f]) => [k, (await Assets.load(`./art/${f}`)) as Texture] as const));
  tex = Object.fromEntries(loaded);
  await Promise.all(['400 40px "Luckiest Guy"', '900 40px Unbounded', '800 40px Unbounded', '700 20px Unbounded', '600 16px "Outfit Variable"'].map((f) => document.fonts.load(f).catch(() => undefined)));

  app = new Application();
  await app.init({ resizeTo: window, backgroundAlpha: 0, antialias: true, resolution: Math.min(devicePixelRatio || 1, 2), autoDensity: true });
  $('#stage').appendChild(app.canvas);
  board = new Board(tex, app.ticker, sfx);
  board.onGemLand = clack;
  // one pop per gem as the cluster bursts outwards, each a touch different (never closer than 30 ms)
  let lastPop = 0;
  board.onGemPop = () => {
    const now = performance.now();
    if (now - lastPop < 30) return;
    lastPop = now;
    audio.play('gem_pop', { rate: 0.92 + Math.random() * 0.2, gain: 0.6 + Math.random() * 0.25 });
  };
  board.onImpact = (p) => {
    shake(Math.min(7, p * 1.1));
    ambient.flare(Math.min(1.4, p * 0.18));
  };
  scene.logo.texture = tex.logo!;
  for (let i = 0; i < 2; i++) {
    const c = new TilingSprite({ texture: tex.chain_tile!, width: 10, height: 10 });
    scene.chains.push(c);
    scene.sign.addChild(c);
  }
  scene.sign.addChild(scene.logo);
  cart.spr.texture = tex.cart!;
  cart.glow.texture = glowTexture();
  cart.glow.tint = 0xffc23d;
  cart.glow.blendMode = 'add';
  cart.front.texture = tex.cart_front!;
  cart.root.addChild(cart.glow, cart.spr, cart.inner, cart.pile, cart.front, cart.tally);
  digby.spr.texture = tex.digby_idle!;
  digby.shadow.texture = glowTexture();
  digby.shadow.anchor.set(0.5);
  digby.shadow.tint = 0x000000;
  digby.shadow.alpha = 0.95;
  const cartShadow = new Sprite(digby.shadow.texture);
  cartShadow.anchor.set(0.5);
  cartShadow.tint = 0x000000;
  cartShadow.alpha = 0.9;
  cart.root.addChildAt(cartShadow, 0);
  cart.shadowSpr = cartShadow;
  // the sign hangs in front of the board: nothing on the board can pass over it
  scene.stage.addChild(board.root, scene.sign, cart.root, digby.shadow, digby.spr, scene.front);
  glowTex = glowTexture();
  ambient = new Ambient(glowTex, app.ticker);
  app.stage.addChild(scene.bg, ambient.back, scene.stage, ambient.front);
  // the sign sways on its chains, Digby breathes
  let t = 0;
  app.ticker.add((tk) => {
    t += tk.deltaMS / 1000;
    // the whole sign swings gently from the beam above
    scene.sign.rotation = Math.sin(t * 0.9) * 0.006;
    digby.spr.scale.y = digby.base * (1 + Math.sin(t * 2.2) * 0.012);
    // the lanterns flicker on Digby and the cart
    const fl = 0.93 + 0.07 * (Math.sin(t * 7.3) * 0.5 + Math.sin(t * 13.1) * 0.3 + Math.sin(t * 2.1) * 0.2);
    const tint = (Math.round(255 * fl) << 16) | (Math.round(238 * fl) << 8) | Math.round(222 * fl);
    digby.spr.tint = tint;
    cart.spr.tint = tint;
    cart.pile.tint = tint;
    cart.inner.tint = tint;
    cart.front.tint = tint;
    cart.tally.tint = tint;
  });

  hud.el.className = 'll-hud';
  hud.el.innerHTML = `<div class="ll-win"><small>Win</small><b></b></div><div class="ll-fs"><small>Free spins</small><b></b></div><div class="ll-cart"><i class="rv a"></i><i class="rv b"></i><i class="rv c"></i><i class="rv d"></i><small>Mother Lode</small><div class="pips"></div></div>`;
  document.body.appendChild(hud.el);

  chrome = new GameChrome({
    name: 'Lantern Lode',
    subtitle: `Max win ${info.maxWin.toLocaleString('en')}× · High volatility · Provably fair`,
    currency: st.currency,
    onHome: pf.onHome ?? (() => (window.parent !== window ? window.parent.postMessage({ type: 'slotmaker:close' }, '*') : history.back())),
    paytable,
    rules,
    history: historyHtml,
    fair,
    onRender: (tab, body) => {
      // review tools only with #review on the address, like Power Monger's review mode
      if (tab === 'settings' && location.hash.includes('review')) {
        const sec = document.createElement('div');
        sec.innerHTML = `<h3>Review</h3><p class="lead">Play a feature now to see it. Not a real round: no stake, no win, and your cart is untouched.</p>
          <div class="ll-review"><button class="sm-cta" data-rv="ml">Gold Rush</button><button class="sm-cta" data-rv="fs">Free spins</button><button class="sm-cta" data-rv="burst">Giant gem</button><button class="sm-cta" data-rv="nugget">Gold nugget</button></div>`;
        body.appendChild(sec);
        sec.querySelectorAll<HTMLButtonElement>('[data-rv]').forEach((b) => b.addEventListener('click', () => void review(b.dataset.rv as 'ml')));
        return;
      }
      if (tab !== 'fair') return;
      body.querySelector<HTMLInputElement>('[data-ll=seed]')?.addEventListener('change', (e) => {
        const v = (e.target as HTMLInputElement).value.trim();
        if (v) rgsAny().clientSeed = v;
      });
      body.querySelector('[data-ll=rotate]')?.addEventListener('click', async () => {
        const r = rgsAny();
        const { revealed, revealedHash, rounds } = await r.rotate();
        const res = await r.verify(revealed, revealedHash, rounds);
        chrome.render();
        const out = document.querySelector<HTMLElement>('[data-ll=out]');
        if (!out) return;
        out.className = res.ok ? 'ok' : 'bad';
        out.innerHTML = res.ok
          ? `<b>✓ ${res.checked} round${res.checked === 1 ? '' : 's'} verified.</b><span class="sm-label">Revealed seed</span><code>${revealed}</code><p>A new seed is now committed.</p>`
          : `<b>✗ ${escH(res.reason ?? 'Verification failed')}</b>`;
      });
    },
    bar: {
      bets: st.bets,
      betIndex: st.betIndex,
      onBet: (i) => {
        if (st.busy || st.auto || st.remote?.rgs?.freeRound?.('base')) return;
        st.betIndex = Math.max(0, Math.min(st.bets.length - 1, i));
        store.set('bet', String(bet()));
        chrome.setBet(st.betIndex);
      },
      onSpin: () => {
        if (st.auto) return stopAuto();
        if (st.busy) {
          // tap again to hurry this spin along
          hurry();
          return;
        }
        void spin();
      },
      onTurbo: () => {
        st.turbo = (st.turbo + 1) % 3;
        store.set('turbo', String(st.turbo));
        chrome.toast(['Normal speed', 'Fast', 'Turbo'][st.turbo]!);
        sync();
      },
      onAuto: (n) => void startAuto(n),
      onStopAuto: stopAuto,
    },
    // the mine's palette: dark timber, warm lantern light (no blue)
    // the same header as every game; the switches drive the game's sound once recordings are in
    soundSub: 'Tumbles, wins and features',
    onSettings: (s) => {
      audio.setSfx(s.sound);
      audio.setMusic(s.music);
    },
    theme: {
      '--sm-accent': '#f2a93b', '--sm-accent-2': '#ffd38a', '--sm-accent-ink': '#2a1500', '--sm-spin-a': '#f2a93b', '--sm-spin-b': '#d9661c',
      '--sm-surface-solid': '#18110b', '--sm-surface-2': '#22180f', '--sm-glass': 'rgba(24,16,9,.66)', '--sm-raise': 'rgba(255,214,160,.055)',
      '--sm-stroke': 'rgba(255,220,170,.10)', '--sm-stroke-2': 'rgba(255,220,170,.18)', '--sm-muted': 'rgba(245,228,205,.6)',
    },
  });
  chrome.mount();
  chrome.setBet(st.betIndex);
  setBalance(st.balance);
  sync();

  // a tap on the board hurries a round along too
  app.canvas.addEventListener('pointerdown', hurry);
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !chrome.menuOpen && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault();
      if (st.busy) hurry();
      else if (!st.auto) void spin();
    }
  });

  // first look: a quiet board
  const first = norm(data.modes.base.books.find((b) => b.payout === 0)!.events[0] as Record<string, unknown>);
  board.set(first.grid as string[]);
  cart.set(st.cart, false);
  addEventListener('resize', () => requestAnimationFrame(layout));
  layout();
  requestAnimationFrame(layout);
  $('#boot').classList.add('done');
  setTimeout(() => $('#boot').remove(), 500);
  if (replay) {
    chrome.toast('Replay of a recorded round');
    const r = (await st.remote!.rgs!.play(replay.mode as 'base', null, replay.bet)) as unknown as Played;
    st.bets = [replay.bet];
    st.betIndex = 0;
    await playBook(r.book, replay.mode !== 'base');
    return;
  }
  // a free Gold Rush waiting (e.g. from a booster pack) starts on its own once the intro is gone
  intro(() => {
    if (st.remote?.rgs?.freeRound?.(info.collector.mode)) setTimeout(() => void spin(), 900);
  });
  (window as unknown as { ll: unknown }).ll = { st, board, spin, playBook, motherLode, data, cart, panel, bigWin };
}

start().catch((e) => {
  console.error(e);
  const b = document.getElementById('boot');
  if (b) b.textContent = `Could not start: ${String(e?.message ?? e)}`;
});
