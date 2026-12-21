/**
 * The table: DOM cards (crisp at any size, real 3D flips) moved by GSAP, light from fx.ts.
 *
 * Deal motion, after Rainbet's: each card leaves the shoe turned a quarter, flies a short hooked
 * path (a point just short of its slot, a little past it towards the player or dealer), straightens
 * as it hooks in, touches down and flips. Ours adds a lift (scale and shadow) in flight, a light
 * trail, a glow where it lands and a small settle.
 */
import { gsap } from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { handTotal, type BjPublic, type HandResult } from '../../../packages/platform/src/blackjack.js';
import { cardEl, chipsFor, chipHtml, setFace } from './cards.js';
import { Fx, HUE } from './fx.js';

gsap.registerPlugin(MotionPathPlugin);

/** up: has (or is getting) its face; shown: the face is visible now; flying: on its way from the shoe */
type CardView = { el: HTMLElement; code: number | null; up: boolean; shown?: boolean; flying?: boolean; sideways?: boolean };
type Pt = { x: number; y: number };
export type Seat = number | 'd';

const wait = (s: number) => new Promise<void>((r) => gsap.delayedCall(s, r));

export class Table {
  /** sound cues: deal (a card lands), flip (a card turns), stack (chips pushed in), chip (a payout chip lands) */
  sfx: (k: string) => void = () => undefined;
  readonly fx: Fx;
  private layer: HTMLElement;
  private hud: HTMLElement;
  private shoe: HTMLElement;
  private w = 0;
  private h = 0;
  /** card width, height */
  cw = 100;
  ch = 140;
  dealer: CardView[] = [];
  hands: CardView[][] = [[]];
  private pills: HTMLElement[] = [];
  private dpill: HTMLElement;
  private stacks: HTMLElement[] = [];
  private sides: Record<'pp' | 't21', HTMLElement>;
  private active = -1;
  /** set when the hand is over and the table is showing results */
  settled = false;
  calm = false;

  constructor(private stage: HTMLElement) {
    this.layer = stage.querySelector('[data-cards]')!;
    this.hud = stage.querySelector('[data-hud]')!;
    this.fx = new Fx(stage.querySelector('[data-fx-back]')!, stage.querySelector('[data-fx-front]')!);
    this.shoe = document.createElement('div');
    this.shoe.className = 'shoe';
    this.shoe.innerHTML = '<i></i><i></i><i></i><i></i><i></i><b></b>';
    this.layer.appendChild(this.shoe);
    this.dpill = this.pill();
    this.pills[0] = this.pill();
    this.sides = { pp: this.sideSpot('pp', 'Perfect Pairs'), t21: this.sideSpot('t21', '21+3') };
    new ResizeObserver(() => this.layout(true)).observe(stage);
    this.layout(true);
  }

  // ------------------------------------------------------------------ geometry
  private get narrow() {
    return this.w < 620;
  }
  /** room the floating top bar takes */
  private get inset() {
    return this.narrow ? 58 : 70;
  }
  private dealerY() {
    return Math.max(this.h * 0.19, this.inset + this.ch / 2 + 10);
  }
  private betY() {
    // keep the spot and its amount clear of the Place bet button that floats half over the felt
    return Math.min(this.h * 0.86, this.h - 66 - this.cw * 0.45);
  }
  private playerY() {
    // on short screens the hand may sit over the top of the bet spot, never under the dealer's
    return Math.min(this.h * 0.655, this.betY() - this.ch / 2 - this.cw * 0.2);
  }
  /** free band between the bottom of the dealer's total and the top of the player's (the result banner sits here) */
  private band() {
    return { top: this.dealerY() + this.ch / 2 + 38, bottom: this.playerY() - this.ch / 2 - 38 };
  }
  private handX(i: number, n = this.hands.length) {
    if (n < 2) return this.w / 2;
    const off = Math.min(this.w * (this.narrow ? 0.245 : 0.2), this.cw * 2.4);
    return this.w / 2 + (i === 0 ? -off : off);
  }
  /** room a hand may take across the felt */
  private avail(seat: Seat) {
    // on a phone the last results run down the left edge (style.css), so the dealer's hand keeps clear of them
    if (seat === 'd') return this.narrow ? this.w - 2 * 60 : this.w * 0.7;
    if (this.hands.length < 2) return this.w * (this.narrow ? 0.86 : 0.7);
    return this.w * (this.narrow ? 0.47 : 0.36);
  }
  /** cards sit side by side (a small gap) and the hand shrinks to fit; past 72% they start to overlap */
  private fit(seat: Seat, n: number) {
    const gap = this.cw * 0.1;
    const need = n * this.cw + (n - 1) * gap;
    const k = Math.max(0.72, Math.min(1, this.avail(seat) / need));
    const step = n > 1 ? Math.min((this.cw + gap) * k, (this.avail(seat) - this.cw * k) / (n - 1)) : 0;
    return { k, step };
  }
  /** where card k of a hand of n sits (its centre), its tilt and scale */
  slot(seat: Seat, k: number, n: number): Pt & { r: number; s: number } {
    const { k: sc, step } = this.fit(seat, n);
    const cx = seat === 'd' ? this.w / 2 : this.handX(seat);
    const cy = seat === 'd' ? this.dealerY() : this.playerY();
    const x = cx - ((n - 1) * step) / 2 + k * step;
    const sideways = seat !== 'd' && this.hands[seat]?.[k]?.sideways;
    // a doubled card lies across the hand
    return { x, y: sideways ? cy + this.ch * 0.08 * sc : cy, r: sideways ? 90 : 0, s: sc };
  }
  private shoePt(): Pt {
    return { x: this.w - this.cw * (this.narrow ? 0.18 : 0.28), y: (this.dealerY() + this.playerY()) / 2 };
  }
  private betPt(i: number): Pt {
    return { x: this.handX(i), y: this.betY() };
  }

  layout(snap = false) {
    const r = this.stage.getBoundingClientRect();
    if (!r.width) return;
    this.w = r.width;
    this.h = r.height;
    // the biggest card that still leaves room for the result banner between the two hands
    let cw = Math.round(Math.max(52, Math.min(this.h * 0.158, this.w * (this.narrow ? 0.17 : 0.085), 116)));
    for (; cw > 52; cw -= 2) {
      this.cw = cw;
      this.ch = Math.round(cw * 1.4);
      const b = this.band();
      if (b.bottom - b.top >= 54) break;
    }
    this.cw = cw;
    this.ch = Math.round(this.cw * 1.4);
    this.stage.style.setProperty('--cw', this.cw + 'px');
    this.fx.resize(this.w, this.h);
    const s = this.shoePt();
    gsap.set(this.shoe, { x: s.x, y: s.y, xPercent: -50, yPercent: -50 });
    // the printed table text sits in the band between the dealer's total and the player's
    // (between the bottom of the dealer's total pill and the top of the player's, cascade included)
    const { top, bottom } = this.band();
    this.stage.style.setProperty('--band-y', Math.round((top + bottom) / 2) + 'px');
    this.place(snap);
  }

  /**
   * where the result banner goes: the band between the two totals when it fits; on short screens,
   * beside the cards in the open felt on the left; failing that, over the middle
   */
  bannerSpot(bw: number, bh: number): Pt & { cover?: boolean } {
    const b = this.band();
    if (b.bottom - b.top >= bh + 6) return { x: this.w / 2, y: (b.top + b.bottom) / 2 };
    const cards = [...this.dealer, ...this.hands.flat()];
    const half = cards.reduce((m, c) => Math.max(m, Math.abs((gsap.getProperty(c.el, 'x') as number) - this.w / 2) + this.cw / 2), this.cw);
    const x = this.w / 2 - half - 28 - bw / 2;
    const y = (this.dealerY() + this.playerY()) / 2;
    if (x - bw / 2 >= 14) return { x, y };
    // no free felt: the banner takes the middle and the totals under it step back while it shows
    return { x: this.w / 2, y: Math.max(bh / 2 + 8, (b.top + b.bottom) / 2), cover: true };
  }

  /** put every card, pill and stack where it belongs */
  place(snap = false, dur = 0.32) {
    const go = (el: HTMLElement, v: gsap.TweenVars) => (snap ? gsap.set(el, v) : gsap.to(el, { ...v, duration: dur, ease: 'power2.out', overwrite: 'auto' }));
    this.dealer.forEach((c, k) => {
      if (c.flying && !snap) return;
      const p = this.slot('d', k, this.dealer.length);
      go(c.el, { x: p.x, y: p.y, rotation: p.r, scale: p.s });
    });
    this.hands.forEach((h, i) =>
      h.forEach((c, k) => {
        if (c.flying && !snap) return;
        const p = this.slot(i, k, h.length);
        go(c.el, { x: p.x, y: p.y, rotation: p.r, scale: p.s });
      }),
    );
    // totals: under the dealer's cards, over the player's
    gsap.set(this.dpill, { x: this.w / 2, y: this.dealerY() + this.ch / 2 + 22 });
    this.hands.forEach((h, i) => {
      const p = this.pills[i];
      if (p) go(p, { x: this.handX(i), y: this.playerY() - this.ch / 2 - 22 });
    });
    this.stacks.forEach((s, i) => go(s, { x: this.betPt(i).x, y: this.betPt(i).y }));
    const bp = this.betPt(0);
    const sx = Math.min(this.cw * (this.narrow ? 1.5 : 1.9), this.w * 0.3);
    if (this.hands.length < 2) {
      go(this.sides.pp, { x: bp.x - sx, y: bp.y, autoAlpha: this.sidesOn ? 1 : 0 });
      go(this.sides.t21, { x: bp.x + sx, y: bp.y, autoAlpha: this.sidesOn ? 1 : 0 });
    } else {
      go(this.sides.pp, { x: this.w / 2 - this.cw * 0.6, y: bp.y + 4, autoAlpha: this.sidesOn ? 1 : 0 });
      go(this.sides.t21, { x: this.w / 2 + this.cw * 0.6, y: bp.y + 4, autoAlpha: this.sidesOn ? 1 : 0 });
    }
    if (this.active >= 0) this.emberAt(this.active, snap);
  }

  // ------------------------------------------------------------------ pieces
  private pill() {
    const p = document.createElement('div');
    p.className = 'pill';
    p.innerHTML = '<b></b><span></span>';
    gsap.set(p, { xPercent: -50, yPercent: -50, autoAlpha: 0 });
    this.hud.appendChild(p);
    return p;
  }
  private sideSpot(kind: 'pp' | 't21', label: string) {
    const el = document.createElement('div');
    el.className = `spot side ${kind}`;
    el.dataset.spot = kind;
    el.innerHTML = `<span class="ring"></span><span class="stack"></span><em></em><small>${label}</small>`;
    gsap.set(el, { xPercent: -50, yPercent: -50 });
    this.layer.appendChild(el);
    return el;
  }
  private stackEl(first = false) {
    const el = document.createElement('div');
    el.className = 'spot main';
    if (first) el.dataset.spot = 'main';
    el.innerHTML = `<span class="ring"><span class="dash"></span><span class="plus">+</span></span><span class="stack"></span><em></em>${first ? '<small>Bet</small>' : ''}`;
    gsap.set(el, { xPercent: -50, yPercent: -50 });
    this.layer.appendChild(el);
    return el;
  }
  private newCard(seat: Seat, sideways = false): CardView {
    const el = cardEl();
    this.layer.appendChild(el);
    gsap.set(el, { xPercent: -50, yPercent: -50 });
    const c: CardView = { el, code: null, up: false, sideways, flying: true };
    if (seat === 'd') this.dealer.push(c);
    else this.hands[seat]!.push(c);
    return c;
  }

  /** bet chips on the felt: one stack per hand, plus the side bets */
  setBets(main: number[], fmt: (u: number) => string, units: (u: number) => number, side?: { pp?: number; t21?: number }) {
    while (this.stacks.length < main.length) {
      const s = this.stackEl(this.stacks.length === 0);
      const from = this.betPt(0);
      gsap.set(s, { x: from.x, y: from.y });
      this.stacks.push(s);
    }
    main.forEach((m, i) => this.fill(this.stacks[i]!, m, fmt, units));
    if (side) {
      this.fill(this.sides.pp, side.pp ?? 0, fmt, units);
      this.fill(this.sides.t21, side.t21 ?? 0, fmt, units);
    }
    this.place(false);
  }
  private fill(spot: HTMLElement, amount: number, fmt: (u: number) => string, units: (u: number) => number) {
    const stack = spot.querySelector('.stack')!;
    const key = String(amount);
    spot.classList.toggle('on', amount > 0);
    if (stack.getAttribute('data-v') === key) return;
    const before = Number(stack.getAttribute('data-n') ?? 0);
    stack.setAttribute('data-v', key);
    const chips = amount > 0 ? chipsFor(units(amount)) : [];
    stack.setAttribute('data-n', String(chips.length));
    stack.innerHTML = chips.map(chipHtml).join('');
    spot.querySelector('em')!.textContent = amount > 0 ? fmt(amount) : '';
    // only chips that are new to the stack drop in
    const fresh = [...stack.querySelectorAll('.chip')].slice(Math.min(before, chips.length - 1));
    if (amount > 0 && !this.calm && chips.length > before) gsap.fromTo(fresh, { y: -14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.22, stagger: 0.03, ease: 'power2.out' });
  }
  /** the stake chips as the bet field changes between hands (no hand on the table) */
  previewBets(main: number, side: { pp: number; t21: number }, fmt: (u: number) => string, units: (u: number) => number) {
    if (this.dealer.length) return;
    this.setBets([main], fmt, units, side);
  }

  /** side-bet spots on the felt follow the Side bets switch */
  sidesVisible(on: boolean) {
    gsap.to([this.sides.pp, this.sides.t21], { autoAlpha: on ? 1 : 0, duration: 0.2 });
    this.sidesOn = on;
  }
  private sidesOn = true;

  // ------------------------------------------------------------------ dealing
  /** fly a card from the shoe to a seat; face up shows `code`, face down shows the back */
  async deal(seat: Seat, code: number | null, opts: { sideways?: boolean; up?: boolean } = {}) {
    const up = opts.up ?? code !== null;
    const c = this.newCard(seat, opts.sideways);
    const n = seat === 'd' ? this.dealer.length : this.hands[seat]!.length;
    const to = this.slot(seat, n - 1, n);
    const from = this.shoePt();
    const toPlayer = seat !== 'd';
    // the others in the hand make room
    this.place(false, 0.28);
    const flip = c.el.querySelector<HTMLElement>('.flip')!;
    const shadow = c.el.querySelector<HTMLElement>('.shadow')!;
    gsap.set(c.el, { x: from.x, y: from.y, rotation: toPlayer ? 90 : -90, scale: 0.82 * to.s, zIndex: 10 + n });
    gsap.set(flip, { rotationY: 0 });
    gsap.set(shadow, { y: 16, scale: 1.08, opacity: 0.32 });
    const mid = { x: to.x + (from.x - to.x) * 0.14, y: to.y + (toPlayer ? 1 : -1) * this.ch * 0.2 };
    const dur = 0.4;
    const tl = gsap.timeline();
    tl.to(c.el, {
      motionPath: { path: [{ x: from.x, y: from.y }, mid, { x: to.x, y: to.y }], curviness: 1.1 },
      duration: dur,
      ease: 'power2.out',
      onUpdate: () => {
        const x = gsap.getProperty(c.el, 'x') as number, y = gsap.getProperty(c.el, 'y') as number;
        this.fx.trail(x, y, HUE.white, c.el);
      },
    }, 0);
    // straighten while hooking in
    tl.to(c.el, { rotation: to.r, duration: dur * 0.72, ease: 'power2.inOut' }, dur * 0.18);
    // lift, then set down
    tl.to(c.el, { scale: 1.06 * to.s, duration: dur * 0.45, ease: 'sine.out' }, 0);
    tl.to(c.el, { scale: to.s, duration: dur * 0.55, ease: 'power2.in' }, dur * 0.45);
    tl.to(shadow, { y: 3, scale: 1, opacity: 0.5, duration: dur, ease: 'power2.in' }, 0);
    tl.call(() => this.fx.land(to.x, to.y, HUE.white, this.cw / 100), [], dur - 0.03);
    tl.call(() => this.sfx('deal'), [], Math.max(0, dur - 0.12));
    // a small settle
    tl.to(c.el, { y: to.y + 2, duration: 0.06, ease: 'sine.out' }, dur);
    tl.to(c.el, { y: to.y, duration: 0.14, ease: 'sine.inOut' }, dur + 0.06);
    tl.set(c.el, { zIndex: n }, dur + 0.2);
    tl.call(() => void (c.flying = false), [], dur + 0.2);
    if (up && code !== null) {
      setFace(c.el, code);
      c.code = code;
      c.up = true;
      tl.add(this.flipTl(c.el), dur - 0.06);
      tl.call(() => void (c.shown = true), [], dur - 0.06 + 0.2);
    }
    await tl.then();
    return c;
  }

  private flipTl(el: HTMLElement) {
    const flip = el.querySelector<HTMLElement>('.flip')!;
    const tl = gsap.timeline();
    tl.call(() => this.sfx('flip'), [], 0);
    tl.to(flip, { rotationY: 180, duration: 0.36, ease: 'power3.inOut' }, 0);
    const s0 = (gsap.getProperty(el, 'scale') as number) || 1;
    tl.fromTo(el, { scale: s0 }, { scale: s0 * 1.07, duration: 0.18, ease: 'sine.out', yoyo: true, repeat: 1 }, 0);
    return tl;
  }

  /** turn the dealer's hole card */
  async reveal(code: number) {
    const c = this.dealer[1];
    if (!c || c.up) return;
    setFace(c.el, code);
    c.code = code;
    c.up = true;
    const p = this.slot('d', 1, this.dealer.length);
    const tl = gsap.timeline();
    tl.to(c.el, { y: p.y - 8, duration: 0.16, ease: 'sine.out' });
    tl.add(this.flipTl(c.el), 0.05);
    tl.call(() => void (c.shown = true), [], 0.25);
    tl.to(c.el, { y: p.y, duration: 0.2, ease: 'sine.in' }, 0.32);
    tl.call(() => this.fx.land(p.x, p.y, HUE.white, this.cw / 100), [], 0.45);
    await tl.then();
  }

  /** split the pair: the second card slides over to start the second hand */
  async split() {
    this.stage.querySelectorAll('.side-win').forEach((e) => e.remove());
    const h = this.hands[0]!;
    const moved = h.pop()!;
    moved.flying = false;
    this.hands.push([moved]);
    // the second bet slides out of the first stack
    const s = this.stackEl();
    const from = this.betPt(0);
    gsap.set(s, { x: from.x, y: from.y });
    this.stacks.push(s);
    const st0 = this.stacks[0]!;
    s.querySelector('.stack')!.innerHTML = st0.querySelector('.stack')!.innerHTML;
    s.querySelector('em')!.textContent = st0.querySelector('em')!.textContent;
    s.classList.add('on');
    const p = this.pills[1] ?? this.pill();
    this.pills[1] = p;
    this.active = 0;
    this.place(false, 0.45);
    const to = this.slot(1, 0, 1);
    this.fx.trail(to.x, to.y, HUE.ember);
    await wait(0.48);
  }

  /** stage a hand to the felt instantly (resume after reload) */
  restore(v: BjPublic) {
    this.clearNow();
    v.hands.forEach((h, i) => {
      if (i > 0) {
        this.hands.push([]);
        const s = this.stackEl();
        this.stacks.push(s);
      }
      h.cards.forEach((code, k) => {
        const c = this.newCard(i, h.doubled && k === 2);
        setFace(c.el, code);
        c.code = code;
        c.up = c.shown = true;
        c.flying = false;
        gsap.set(c.el.querySelector('.flip'), { rotationY: 180 });
      });
    });
    v.dealer.forEach((code) => {
      const c = this.newCard('d');
      c.flying = false;
      if (code !== null) {
        setFace(c.el, code);
        c.code = code;
        c.up = c.shown = true;
        c.flying = false;
        gsap.set(c.el.querySelector('.flip'), { rotationY: 180 });
      }
    });
    this.place(true);
  }

  // ------------------------------------------------------------------ totals, the active hand and results
  totals(v: BjPublic, opts: { dealerShown?: number } = {}) {
    // dealer: what is face up so far
    const shown = this.dealer.filter((c) => c.shown && c.code !== null).map((c) => c.code!);
    const n = opts.dealerShown ?? shown.length;
    if (n) {
      const t = handTotal(shown.slice(0, n));
      this.setPill(this.dpill, totalText(t, shown.length === 2 && t.total === 21 ? 'bj' : null), '');
    } else this.setPill(this.dpill, '', '');
    v.hands.forEach((h, i) => {
      if (!this.pills[i]) this.pills[i] = this.pill();
      const shownCards = this.hands[i]?.filter((c) => c.shown).map((c) => c.code!) ?? [];
      if (!shownCards.length) return;
      const t = handTotal(shownCards);
      this.setPill(this.pills[i]!, totalText(t, !h.split && shownCards.length === 2 && t.total === 21 ? 'bj' : null), '');
    });
    this.place(false, 0.2);
  }
  private setPill(p: HTMLElement, total: string, msg: string, cls = '') {
    const b = p.querySelector('b')!, s = p.querySelector('span')!;
    const was = b.textContent;
    b.textContent = total;
    s.textContent = msg;
    p.className = `pill ${cls}${msg ? ' msg' : ''}`;
    const on = !!total;
    gsap.to(p, { autoAlpha: on ? 1 : 0, duration: 0.2 });
    if (on && was !== total && !this.calm) gsap.fromTo(b, { scale: 1.25 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' });
  }

  setActive(i: number) {
    // the hand in play is only marked once there are two of them
    if (this.hands.length < 2) i = -1;
    this.active = i;
    this.pills.forEach((p, k) => p.classList.toggle('active', k === i && this.hands.length > 1));
    this.hands.forEach((h, k) => h.forEach((c) => c.el.classList.toggle('dim', i >= 0 && this.hands.length > 1 && k !== i)));
    if (i < 0) return this.fx.emberOff();
    this.emberAt(i);
  }
  private emberAt(i: number, snap = false) {
    const h = this.hands[i]!;
    const n = Math.max(1, h.length);
    const first = this.slot(i, 0, n), last = this.slot(i, n - 1, n);
    this.fx.emberTo((first.x + last.x) / 2, this.playerY(), (last.x - first.x) / 2 + this.cw * 0.9, snap);
  }

  /** results: pills, rings on the cards, light, chips paid or taken */
  async results(v: BjPublic, fmt: (micros: number) => string, units: (u: number) => number) {
    this.setActive(-1);
    this.settled = true;
    const d = handTotal(v.dealer.filter((c): c is number => c !== null));
    this.setPill(this.dpill, totalText(d, v.dealerBj ? 'bj' : null), d.total > 21 ? 'Bust' : '', d.total > 21 ? 'bust' : v.dealerBj ? 'dealer-bj' : '');
    let best: HandResult | null = null;
    const order: HandResult[] = ['lose', 'bust', 'push', 'win', 'blackjack'];
    v.hands.forEach((h, i) => {
      const r = h.result!;
      if (!best || order.indexOf(r) > order.indexOf(best)) best = r;
      const label = r === 'blackjack' ? 'Blackjack' : r === 'win' ? `+${fmt(h.win! - h.bet)}` : r === 'push' ? 'Push' : r === 'bust' ? 'Bust' : 'Lose';
      this.setPill(this.pills[i]!, totalText(h.total, r === 'blackjack' ? 'bj' : null), label, r);
      this.hands[i]!.forEach((c) => {
        c.el.classList.remove('dim');
        c.el.classList.add('res-' + r);
      });
      const hx = this.handX(i), hy = this.playerY();
      if (r === 'blackjack') {
        this.fx.bloom(hx, hy, this.cw * 3.2, HUE.gold, 0.55, 1.6);
        this.fx.burst(hx, hy - this.ch * 0.2, HUE.gold, 70, Math.max(0.7, this.h / 700));
        this.fx.rise(hx, hy, HUE.gold, 30, this.cw * 1.6);
        this.sheen(this.hands[i]!);
      } else if (r === 'win') {
        this.fx.bloom(hx, hy, this.cw * 2.4, HUE.green, 0.4, 1.2);
        this.fx.burst(hx, hy - this.ch * 0.2, HUE.green, 34, Math.max(0.6, this.h / 800));
        this.fx.rise(hx, hy, HUE.green, 14, this.cw);
      } else if (r === 'bust' || r === 'lose') {
        this.fx.bloom(hx, hy, this.cw * 1.8, HUE.red, 0.16, 0.9);
      }
      this.payStack(i, h, units, fmt);
    });
    this.payStack('pp', v.side.pp, units, fmt);
    this.payStack('t21', v.side.t21, units, fmt);
    if (v.dealerBj) this.dealer.forEach((c) => c.el.classList.add('res-dealer-bj'));
    await wait(0.6);
    return best as HandResult | null;
  }

  /** a light sweeping over the cards */
  private sheen(cards: CardView[]) {
    if (this.calm) return;
    cards.forEach((c, k) => gsap.fromTo(c.el.querySelector('.sheen i'), { xPercent: -160 }, { xPercent: 160, duration: 0.85, delay: 0.1 + k * 0.08, ease: 'power2.inOut' }));
  }

  /** winning stakes get paid chips from the dealer's side; lost stakes slide to the dealer */
  private payStack(which: number | 'pp' | 't21', h: { bet: number; win?: number } | undefined, units: (u: number) => number, fmt: (m: number) => string) {
    if (!h || !h.bet) return;
    const spot = typeof which === 'number' ? this.stacks[which] : this.sides[which];
    if (!spot) return;
    const win = h.win ?? 0;
    const stack = spot.querySelector<HTMLElement>('.stack')!;
    const em = spot.querySelector('em')!;
    if (win > h.bet) {
      // paid: chips arrive from the dealer and the tag counts up
      const paid = document.createElement('span');
      paid.className = 'stack paid';
      paid.innerHTML = chipsFor(units(win - h.bet)).map(chipHtml).join('');
      spot.appendChild(paid);
      const r = spot.getBoundingClientRect(), st = this.stage.getBoundingClientRect();
      const dx = this.w / 2 - (r.left - st.left + r.width / 2), dy = this.dealerY() - (r.top - st.top + r.height / 2);
      gsap.fromTo(paid, { x: dx, y: dy, autoAlpha: 0, scale: 0.7 }, { x: 0, y: 0, autoAlpha: 1, scale: 1, duration: 0.55, delay: 0.25, ease: 'power3.out' });
      spot.classList.add('won');
      const o = { v: h.bet };
      gsap.to(o, { v: win, duration: 0.7, delay: 0.3, ease: 'power2.out', onUpdate: () => void (em.textContent = fmt(Math.round(o.v))) });
    } else if (win === h.bet) {
      spot.classList.add('pushed');
    } else {
      spot.classList.add('lost');
      const r = spot.getBoundingClientRect(), st = this.stage.getBoundingClientRect();
      const dx = this.w / 2 - (r.left - st.left + r.width / 2), dy = this.dealerY() - (r.top - st.top + r.height / 2);
      gsap.to(stack, { x: dx * 0.9, y: dy * 0.9, autoAlpha: 0, scale: 0.7, duration: 0.5, delay: 0.35, ease: 'power2.in' });
      gsap.to(em, { autoAlpha: 0, duration: 0.3, delay: 0.35 });
    }
  }

  /**
   * after a paying hand: every chip still on a winning or pushed spot (stake and winnings)
   * arcs up into the balance; `onHit` fires as each one lands, `onLanded` once with the first
   */
  async collect(to: DOMRect, onHit: () => void) {
    const spots = [...this.stacks, this.sides.pp, this.sides.t21].filter((sp) => sp.classList.contains('won') || sp.classList.contains('pushed'));
    const chips = spots.flatMap((sp) => [...sp.querySelectorAll<HTMLElement>('.stack .chip')]);
    if (!chips.length) return;
    const st = this.stage.getBoundingClientRect();
    const tx = to.left + Math.min(26, to.width * 0.25) - st.left, ty = to.top + to.height / 2 - st.top;
    // lift copies of the chips into the hud, top chip first, and empty the spots
    const fly = chips
      .map((c) => {
        const r = c.getBoundingClientRect();
        const k = c.cloneNode(true) as HTMLElement;
        k.classList.add('flychip');
        k.style.cssText += `;left:${r.left - st.left}px;top:${r.top - st.top}px;width:${r.width}px;height:${r.height}px`;
        return { k, x: r.left - st.left + r.width / 2, y: r.top - st.top + r.height / 2 };
      })
      .reverse();
    fly.forEach((f) => this.hud.appendChild(f.k));
    spots.forEach((sp) => {
      gsap.set(sp.querySelectorAll('.stack'), { autoAlpha: 0 });
      gsap.to(sp.querySelector('em'), { autoAlpha: 0, duration: 0.2 });
    });
    const dur = this.calm ? 0.45 : 0.8, gap = this.calm ? 0.03 : 0.055;
    await Promise.all(
      fly.map(
        (f, i) =>
          new Promise<void>((done) => {
            const dx = tx - f.x, dy = ty - f.y;
            // swing out sideways first, then up into the balance
            const mid = { x: dx * 0.82, y: dy * 0.18 + 24 };
            gsap.to(f.k, {
              motionPath: { path: [{ x: 0, y: 0 }, mid, { x: dx, y: dy }], curviness: 1.25 },
              scale: 0.42,
              rotation: 200 + i * 25,
              duration: dur,
              delay: i * gap,
              ease: 'power1.in',
              onUpdate: () => {
                if (this.calm) return;
                const x = f.x + (gsap.getProperty(f.k, 'x') as number), y = f.y + (gsap.getProperty(f.k, 'y') as number);
                this.fx.trail(x, y, HUE.green, f.k);
              },
              onComplete: () => {
                f.k.remove();
                onHit();
                done();
              },
            });
          }),
      ),
    );
  }

  /** a side bet paying: a label pops over its spot */
  sideWin(kind: 'pp' | 't21', label: string, amount: string) {
    const spot = this.sides[kind];
    const tag = document.createElement('div');
    tag.className = 'side-win';
    tag.innerHTML = `<small>${label}</small><b>${amount}</b>`;
    this.hud.appendChild(tag);
    const x = gsap.getProperty(spot, 'x') as number, y = gsap.getProperty(spot, 'y') as number;
    gsap.set(tag, { x, y: y - this.cw * 0.7, xPercent: -50, yPercent: -100 });
    gsap.fromTo(tag, { autoAlpha: 0, y: y - this.cw * 0.4, scale: 0.8 }, { autoAlpha: 1, y: y - this.cw * 0.7, scale: 1, duration: 0.45, ease: 'back.out(2)' });
    gsap.to(tag, { autoAlpha: 0, y: y - this.cw * 1.1, duration: 0.5, delay: 2.4, onComplete: () => tag.remove() });
    this.fx.burst(x, y, HUE.gold, 24, 0.6);
    this.fx.bloom(x, y, this.cw * 1.2, HUE.gold, 0.45, 1);
  }

  /** a hand goes over 21: a shudder and a red cool-down on its cards */
  bust(i: number) {
    const h = this.hands[i];
    if (!h) return;
    const x = this.handX(i), y = this.playerY();
    this.fx.bloom(x, y, this.cw * 2, HUE.red, 0.28, 0.9);
    h.forEach((c) => c.el.classList.add('res-bust'));
    if (!this.calm) gsap.fromTo(h.map((c) => c.el), { x: '+=0' }, { keyframes: [{ x: '-=5' }, { x: '+=10' }, { x: '-=8' }, { x: '+=3' }], duration: 0.32, ease: 'none', onComplete: () => this.place(false, 0.15) });
  }

  // ------------------------------------------------------------------ clearing
  /** sweep the last hand off the felt (to the dealer's left, like a discard) */
  async clear() {
    this.settled = false;
    this.setActive(-1);
    const cards = [...this.dealer, ...this.hands.flat()];
    const tgt = { x: this.cw * 0.6, y: this.ch * 0.4 };
    if (cards.length) {
      const tl = gsap.timeline();
      cards.forEach((c, i) => {
        tl.to(c.el, { x: tgt.x, y: tgt.y, rotation: -20 + Math.random() * 10, scale: 0.7, autoAlpha: 0, duration: 0.34, ease: 'power2.in' }, i * 0.025);
      });
      [this.dpill, ...this.pills].forEach((p) => tl.to(p, { autoAlpha: 0, duration: 0.15 }, 0));
      this.stage.querySelectorAll('.side-win').forEach((e) => e.remove());
      await tl.then();
    }
    this.clearNow();
  }
  private clearNow() {
    [...this.dealer, ...this.hands.flat()].forEach((c) => c.el.remove());
    this.dealer = [];
    this.hands = [[]];
    this.pills.slice(1).forEach((p) => p.remove());
    this.pills = this.pills.slice(0, 1);
    if (!this.pills[0]) this.pills[0] = this.pill();
    this.pills.forEach((p) => this.setPill(p, '', ''));
    this.setPill(this.dpill, '', '');
    this.stacks.slice(1).forEach((s) => s.remove());
    this.stacks = this.stacks.slice(0, 1);
    [...this.stacks, this.sides.pp, this.sides.t21].forEach((s) => {
      s.classList.remove('won', 'lost', 'pushed');
      s.querySelectorAll('.paid').forEach((p) => p.remove());
      gsap.set([s.querySelector('.stack'), s.querySelector('em')], { clearProps: 'all' });
      s.querySelector('.stack')!.removeAttribute('data-v');
      s.querySelector('.stack')!.removeAttribute('data-n');
    });
    this.settled = false;
    this.place(true);
  }
}

function totalText(t: { total: number; soft: boolean; low: number }, bj: 'bj' | null) {
  if (bj) return 'BJ';
  if (t.soft && t.total !== 21) return `${t.low}/${t.total}`;
  return String(t.total);
}
