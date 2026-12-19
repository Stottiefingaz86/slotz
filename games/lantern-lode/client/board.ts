import { gsap } from 'gsap';
import { Container, Graphics, Sprite, Text, Texture, type Ticker } from 'pixi.js';

/** gem colours: shards, glows and win flashes */
export const GEM_COLOR: Record<string, number> = {
  C: 0xffd23f, T: 0xff8a2a, A: 0x4fe3ff, E: 0x2ee07a, S: 0x3f7bff, R: 0xff3b5c, D: 0xeaf6ff, W: 0xffb83d, N: 0xffcf4a,
};
/** how much of a cell each painted symbol fills (the art is trimmed to its silhouette) */
const FIT: Record<string, number> = { C: 0.84, T: 0.86, A: 0.86, E: 0.84, S: 0.86, R: 0.86, D: 0.88, W: 1.1, N: 0.8 };
const N = 8;
export const posOf = (col: number, row: number) => col * N + row;
export const colOf = (p: number) => Math.floor(p / N);
export const rowOf = (p: number) => p % N;
const wait = (ms: number) => new Promise<void>((res) => gsap.delayedCall(ms / 1000, res));

/** soft round light: lantern glow, win flash, sparkle */
export function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  return Texture.from(c);
}
/** four-point star for glints */
export function starTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.2, 'rgba(255,255,255,.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(64, 0); x.quadraticCurveTo(70, 58, 128, 64); x.quadraticCurveTo(70, 70, 64, 128); x.quadraticCurveTo(58, 70, 0, 64); x.quadraticCurveTo(58, 58, 64, 0);
  x.fill();
  return Texture.from(c);
}
/** feathered dark pool that sits behind the floating gems (no frame) */
function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d')!;
  // feathered by hand: iOS Safari ignores canvas blur filters, which left a hard dark box on iPhones
  const img = x.createImageData(512, 512);
  const half = 186;
  const r = 60;
  for (let py = 0; py < 512; py++)
    for (let px = 0; px < 512; px++) {
      // signed distance to the rounded square (negative inside)
      const qx = Math.abs(px + 0.5 - 256) - (half - r);
      const qy = Math.abs(py + 0.5 - 256) - (half - r);
      const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      const t = Math.min(1, Math.max(0, (d + 56) / 112));
      const a = 0.78 * (1 - t * t * (3 - 2 * t));
      const i = (py * 512 + px) * 4;
      img.data[i] = 3;
      img.data[i + 1] = 6;
      img.data[i + 2] = 14;
      img.data[i + 3] = Math.round(a * 255);
    }
  x.putImageData(img, 0, 0);
  return Texture.from(c);
}

/** one symbol on the board: a bobbing sprite, plus a glow and multiplier badge when it is a lantern */
export class View extends Container {
  readonly art = new Container();
  readonly spr: Sprite;
  glow?: Sprite;
  badge?: Container;
  badgeText?: Text;
  mult = 1;
  phase = Math.random() * Math.PI * 2;
  bob = 1;
  /** an invisible stand-in under the giant gem */
  ghost = false;
  constructor(public sym: string, tex: Texture, cs: number, glowTex: Texture) {
    super();
    this.spr = new Sprite(tex);
    this.spr.anchor.set(0.5);
    if (sym === 'W') {
      this.glow = new Sprite(glowTex);
      this.glow.anchor.set(0.5);
      this.glow.tint = 0xffa63a;
      this.glow.blendMode = 'add';
      this.glow.alpha = 0.95;
      this.art.addChild(this.glow);
    }
    this.art.addChild(this.spr);
    this.addChild(this.art);
    if (sym === 'W') this.makeBadge();
    this.size(cs);
  }
  size(cs: number) {
    const t = this.spr.texture;
    const s = (cs * (FIT[this.sym] ?? 0.86)) / Math.max(t.width, t.height);
    this.spr.scale.set(s);
    if (this.glow) this.glow.scale.set((cs * 2.4) / 256);
    if (this.badge) {
      this.badge.position.set(cs * 0.24, cs * 0.3);
      this.badge.scale.set(cs / 50);
    }
  }
  private makeBadge() {
    const b = new Container();
    const g = new Graphics();
    g.roundRect(-15, -10, 30, 20, 10).fill({ color: 0x1a0d02, alpha: 0.88 }).stroke({ color: 0xffc94a, width: 1.6 });
    const t = new Text({ text: '×1', style: { fontFamily: 'Unbounded', fontWeight: '800', fontSize: 12, fill: 0xffe29a } });
    t.anchor.set(0.5);
    t.resolution = 3;
    b.addChild(g, t);
    this.badge = b;
    this.badgeText = t;
    this.addChild(b);
  }
  dimK = 1;
  /** darken (k < 1) without going see-through */
  dim(k: number) {
    this.dimK = k;
    const c = Math.round(255 * k);
    this.spr.tint = (c << 16) | (c << 8) | Math.min(255, Math.round(c * 1.12));
    if (this.glow) this.glow.visible = k > 0.6;
  }
  setMult(m: number, pop = true) {
    if (!this.badgeText) return;
    const grew = m > this.mult;
    this.mult = m;
    this.badgeText.text = `×${m}`;
    if (pop && grew) {
      gsap.fromTo(this.badge!.scale, { x: this.badge!.scale.x * 1.7, y: this.badge!.scale.y * 1.7 }, { x: this.badge!.scale.x, y: this.badge!.scale.y, duration: 0.45, ease: 'back.out(2.5)' });
      if (this.glow) gsap.fromTo(this.glow, { alpha: 1.4 }, { alpha: 0.95 + Math.min(0.4, m * 0.05), duration: 0.6 });
    }
  }
}

export interface WinLine { symbol: string; count: number; base?: number; multiplier?: number; payout: number; positions: number[]; lanterns: number[] }

/**
 * The 8×8 mine board: gems float in the air over a soft shadow, no frame.
 * Positions are col*8 + row, row 0 at the top (the maths' compact form).
 */
export class Board {
  readonly root = new Container();
  readonly fx = new Container();
  private shadow: Sprite;
  private gems = new Container();
  /** lit cells behind winning clusters */
  private plates = new Container();
  private clip = new Sprite();
  cells: (View | null)[] = new Array(N * N).fill(null);
  cs = 60;
  private glowTex = glowTexture();
  private starTex = starTexture();
  private giant: Sprite | null = null;
  private giantCells = new Set<number>();
  constructor(private tex: Record<string, Texture>, ticker: Ticker, private sfx: (k: string, v?: number) => void) {
    this.shadow = new Sprite(shadowTexture());
    this.shadow.anchor.set(0.5);
    this.root.addChild(this.shadow, this.plates, this.gems, this.clip, this.fx);
    this.gems.mask = this.clip;
    let t = 0;
    let glint = 0;
    ticker.add((tk) => {
      t += tk.deltaMS / 1000;
      for (const v of this.cells) {
        if (!v) continue;
        v.art.y = Math.sin(t * 1.6 + v.phase) * this.cs * 0.022 * v.bob;
        if (v.glow) v.glow.scale.set(((this.cs * 2.4) / 256) * (1 + Math.sin(t * 3 + v.phase) * 0.06));
      }
      // diamonds catch the light now and then
      glint -= tk.deltaMS;
      if (glint < 0) {
        glint = 700 + Math.random() * 900;
        const ds = this.cells.filter((v) => v && (v.sym === 'D' || Math.random() < 0.06)) as View[];
        const v = ds[Math.floor(Math.random() * ds.length)];
        if (v && v.bob > 0) this.sparkle(v.x + (Math.random() - 0.5) * this.cs * 0.35, v.y - this.cs * 0.18, this.cs * 0.55, 0.9);
      }
    });
  }

  get size() {
    return this.cs * N;
  }
  cx(p: number) {
    return colOf(p) * this.cs + this.cs / 2;
  }
  cy(p: number) {
    return rowOf(p) * this.cs + this.cs / 2;
  }

  layout(cs: number) {
    this.cs = cs;
    this.shadow.position.set(this.size / 2, this.size / 2);
    this.shadow.scale.set((this.size * 1.5) / 512);
    this.cells.forEach((v, p) => {
      if (!v) return;
      v.size(cs);
      v.position.set(this.cx(p), this.cy(p));
    });
    if (this.giant) this.placeGiant();
    this.makeClip();
  }

  /** the board clips falling gems with feathered top and bottom edges, so they drop in from just above the top row */
  private makeClip() {
    const cs = this.cs;
    // new gems appear right at the top row, not a row above it
    const top = cs * 0.4;
    const bot = cs * 0.7;
    const h = this.size + top + bot;
    const c = document.createElement('canvas');
    c.width = 8;
    c.height = Math.max(64, Math.round(h));
    const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop((top * 0.9) / h, 'rgba(255,255,255,1)');
    g.addColorStop(1 - (bot * 0.6) / h, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 8, c.height);
    const old = this.clip.texture;
    this.clip.texture = Texture.from(c);
    if (old && old !== Texture.EMPTY) old.destroy(true);
    this.clip.position.set(-cs * 1.2, -top);
    this.clip.width = this.size + cs * 2.4;
    this.clip.height = h;
  }

  private make(sym: string) {
    const v = new View(sym, this.tex[sym] ?? this.tex.C!, this.cs, this.glowTex);
    this.gems.addChild(v);
    return v;
  }
  private kill(v: View) {
    gsap.killTweensOf(v);
    gsap.killTweensOf(v.scale);
    v.destroy({ children: true });
  }

  /** instant board (first load, resize safety) */
  set(grid: string[], lanterns: [number, number][] = []) {
    this.cells.forEach((v) => v && this.kill(v));
    this.cells = new Array(N * N).fill(null);
    for (let c = 0; c < N; c++)
      for (let r = 0; r < N; r++) {
        const v = this.make(grid[c]![r]!);
        const p = posOf(c, r);
        v.position.set(this.cx(p), this.cy(p));
        this.cells[p] = v;
      }
    for (const [p, m] of lanterns) this.cells[p]?.setMult(m, false);
  }

  /** a gem lands: squash flat, then spring back (on the inner art, so it never fights the pulse scale) */
  /** told when a winning gem bursts, for its sound */
  onGemPop?: () => void;
  /** told when a gem lands (k: how hard, 0–1), for its sound */
  onGemLand?: (k: number, sym: string) => void;
  private land(v: View, k = 1) {
    this.onGemLand?.(k, v.sym);
    gsap.killTweensOf(v.art.scale);
    gsap.fromTo(v.art.scale, { x: 1 + 0.16 * k, y: 1 - 0.2 * k }, { x: 1, y: 1, duration: 0.42, ease: 'elastic.out(1, 0.45)' });
  }
  /** fall under gravity from where it is to y, then land */
  private fall(v: View, y: number, delay: number, onDone?: () => void) {
    const d = Math.max(0.3, (y - v.y) / this.cs);
    const dur = 0.16 + Math.sqrt(d) * 0.085;
    gsap.to(v, {
      y, duration: dur, delay, ease: 'power2.in',
      onComplete: () => {
        this.land(v, Math.min(1, 0.45 + d * 0.12));
        onDone?.();
      },
    });
    return delay + dur;
  }

  /** a new spin: the old gems drop out of the board together, the new set falls in column by column and lands with a squash; free-spin lanterns stay put */
  /**
   * The old gems fall away the moment the player presses spin, while the server is asked for the result; reveal()
   * then drops the new board straight in. Returns the board as it was (to put back if the round never starts).
   */
  clearOut(): string[] | null {
    if (!this.cells.some(Boolean)) return null;
    const prev = Array.from({ length: N }, (_, c) => Array.from({ length: N }, (_, r) => this.cells[posOf(c, r)]?.sym ?? 'A').join(''));
    this.clearGiant();
    this.cells.forEach((v, p) => {
      if (!v) return;
      const c = colOf(p);
      this.cells[p] = null;
      v.bob = 0;
      gsap.to(v, { y: v.y + this.size + this.cs * 2, duration: 0.26, delay: c * 0.018, ease: 'power2.in', onComplete: () => this.kill(v) });
    });
    return prev;
  }

  async reveal(grid: string[], keepLanterns: boolean) {
    this.clearGiant();
    let outEnd = 0;
    this.cells.forEach((v, p) => {
      if (!v) return;
      const c = colOf(p);
      if (keepLanterns && v.sym === 'W' && grid[c]![rowOf(p)] === 'W') return;
      this.cells[p] = null;
      v.bob = 0;
      const delay = c * 0.018;
      outEnd = Math.max(outEnd, delay + 0.26);
      gsap.to(v, { y: v.y + this.size + this.cs * 2, duration: 0.26, delay, ease: 'power2.in', onComplete: () => this.kill(v) });
    });
    await wait(outEnd ? outEnd * 1000 - 120 : 0);
    let end = 0;
    for (let c = 0; c < N; c++) {
      let k = 0;
      for (let r = N - 1; r >= 0; r--) {
        const p = posOf(c, r);
        if (this.cells[p]) continue;
        const v = this.make(grid[c]![r]!);
        this.cells[p] = v;
        // the whole column falls as a stack from above the board
        v.position.set(this.cx(p), this.cy(p) - this.size - this.cs * 0.5);
        end = Math.max(end, this.fall(v, this.cy(p), c * 0.045 + k * 0.022));
        k++;
      }
    }
    gsap.delayedCall(0.3, () => this.sfx('land'));
    await wait(end * 1000 + 60);
  }

  /** authoritative lantern multipliers; any 'W' without a badge is adopted */
  lanterns(list: [number, number][], pop = true) {
    for (const [p, m] of list) {
      let v = this.cells[p];
      if (!v || v.sym !== 'W') {
        if (v) this.kill(v);
        v = this.make('W');
        v.position.set(this.cx(p), this.cy(p));
        this.cells[p] = v;
      }
      if (v.mult !== m) v.setMult(m, pop);
    }
  }

  /** the cluster lights up from behind: a soft glow in the gem's colour under each winning gem, overlapping into one lit shape */
  private plate(cells: number[], color: number, delayOf: (p: number) => number) {
    const cs = this.cs;
    const g = new Container();
    for (const p of cells) {
      for (const [tint, size, alpha] of [[color, 1.9, 0.6], [0xffffff, 0.9, 0.35]] as const) {
        const b = new Sprite(this.glowTex);
        b.anchor.set(0.5);
        b.blendMode = 'add';
        b.tint = tint;
        b.position.set(this.cx(p), this.cy(p));
        b.scale.set((cs * size * 0.4) / 256);
        b.alpha = 0;
        g.addChild(b);
        gsap.to(b, { alpha, duration: 0.25, delay: delayOf(p) });
        gsap.to(b.scale, { x: (cs * size) / 256, y: (cs * size) / 256, duration: 0.4, delay: delayOf(p), ease: 'power2.out' });
        // the light breathes while the win shows
        gsap.to(b, { alpha: alpha * 0.6, duration: 0.3, delay: delayOf(p) + 0.35, yoyo: true, repeat: 2, ease: 'sine.inOut' });
      }
    }
    this.plates.addChild(g);
    return g;
  }

  /**
   * Cluster wins, Jammin' Jars style: the rest of the board dims, each cluster's cells light up as plates
   * with an outline around the shape, the gems pop once and jiggle, the pay counts up in the middle,
   * then the gems burst outwards from the centre and the pay flies to the win box.
   */
  async wins(wins: WinLine[], fmt: (payout: number) => string, flyTo?: () => { x: number; y: number }, power = 1) {
    const hit = new Set<number>();
    for (const w of wins) for (const p of w.positions) hit.add(p);
    this.cells.forEach((v, p) => {
      if (!v || v.ghost) return;
      if (hit.has(p)) return;
      const d = { k: 1 };
      gsap.to(d, { k: 0.38, duration: 0.2, onUpdate: () => v.dim(d.k) });
      gsap.to(v.scale, { x: 0.92, y: 0.92, duration: 0.2 });
    });
    this.sfx('win', wins.reduce((a, w) => a + w.payout, 0));
    const giantHit = this.giant && [...hit].some((p) => this.giantCellsAll.has(p));
    if (giantHit && this.giant) {
      const s0 = this.giant.scale.x;
      gsap.fromTo(this.giant.scale, { x: s0, y: s0 }, { x: s0 * 1.12, y: s0 * 1.12, duration: 0.16, yoyo: true, repeat: 1, ease: 'power2.out' });
    }
    const groups: { g: Container; w: WinLine; x: number; y: number; label: Text; dist: (p: number) => number }[] = [];
    for (const w of wins) {
      const xs = w.positions.map((p) => this.cx(p));
      const ys = w.positions.map((p) => this.cy(p));
      const x = xs.reduce((a, b) => a + b, 0) / xs.length;
      const y = ys.reduce((a, b) => a + b, 0) / ys.length;
      const dist = (p: number) => Math.hypot(this.cx(p) - x, this.cy(p) - y) / this.cs;
      const color = GEM_COLOR[w.symbol] ?? 0xffffff;
      const g = this.plate(w.positions, color, (p) => dist(p) * 0.035);
      this.celebrate(x, y, w.positions, color, power * (1 + Math.min(1.5, w.payout)));
      // each gem pops once (in a ripple from the centre), then jiggles
      for (const p of w.positions) {
        const v = this.cells[p];
        if (!v || v.ghost) continue;
        const d = dist(p) * 0.035;
        gsap.timeline({ delay: d })
          .to(v.scale, { x: 1.16, y: 1.16, duration: 0.12, ease: 'power2.out' })
          .to(v.scale, { x: 1.04, y: 1.04, duration: 0.35, ease: 'elastic.out(1, 0.4)' });
        gsap.fromTo(v, { rotation: 0 }, { rotation: 0.07, duration: 0.09, yoyo: true, repeat: 5, delay: d + 0.15, ease: 'sine.inOut', onComplete: () => void (v.rotation = 0) });
      }
      for (const lp of w.lanterns) {
        const v = this.cells[lp];
        if (v?.glow) gsap.fromTo(v.glow, { alpha: 1.7 }, { alpha: 0.95, duration: 1.0 });
      }
      // the pay counts up at the cluster's centre
      const m = w.multiplier ?? 1;
      const label = new Text({
        text: fmt(0),
        style: { fontFamily: 'Unbounded', fontWeight: '900', fontSize: Math.round(this.cs * (0.52 + Math.min(0.22, w.payout * 0.04))), fill: 0xffeaa0, stroke: { color: 0x2b1200, width: Math.max(5, this.cs * 0.12), join: 'round' }, dropShadow: { color: 0x000000, alpha: 0.75, blur: 1, distance: Math.max(2, this.cs * 0.06), angle: Math.PI / 2 } },
      });
      label.anchor.set(0.5);
      label.position.set(x, y);
      label.resolution = 3;
      this.fx.addChild(label);
      gsap.fromTo(label.scale, { x: 0.2, y: 0.2 }, { x: 1, y: 1, duration: 0.45, delay: 0.12, ease: 'back.out(3)' });
      const cnt = { v: 0 };
      gsap.to(cnt, { v: w.payout, duration: 0.45, delay: 0.12, ease: 'power1.out', onUpdate: () => void (label.text = fmt(cnt.v)) });
      if (m > 1) {
        const mt = new Text({ text: `×${m}`, style: { fontFamily: 'Unbounded', fontWeight: '900', fontSize: Math.round(this.cs * 0.36), fill: 0xffc94a, stroke: { color: 0x2a1500, width: Math.max(3, this.cs * 0.08), join: 'round' } } });
        mt.anchor.set(0.5);
        mt.resolution = 2;
        mt.position.set(x, y - this.cs * 0.52);
        this.fx.addChild(mt);
        gsap.fromTo(mt.scale, { x: 3, y: 3 }, { x: 1, y: 1, duration: 0.22, delay: 0.3, ease: 'power3.in', onComplete: () => {
          gsap.fromTo(label.scale, { x: 1.35, y: 1.35 }, { x: 1, y: 1, duration: 0.4, ease: 'elastic.out(1, 0.4)' });
          this.flash(x, y, 0xffc94a, this.cs * 3);
          this.onImpact?.(4 + m);
        } });
        gsap.fromTo(mt, { alpha: 0 }, { alpha: 1, duration: 0.15, delay: 0.3 });
        gsap.to(mt, { alpha: 0, y: mt.y - this.cs * 0.3, delay: 1.05, duration: 0.25, onComplete: () => mt.destroy() });
      }
      groups.push({ g, w, x, y, label, dist });
    }
    await wait(1000);
    // the gems burst, from each cluster's centre outwards
    let burstEnd = 0;
    for (const { w, dist } of groups)
      for (const p of w.positions) {
        const v = this.cells[p];
        if (!v || v.sym === 'W') continue;
        const d = dist(p) * 0.03;
        burstEnd = Math.max(burstEnd, d);
        this.cells[p] = null;
        this.giantCellsAll.has(p);
        gsap.delayedCall(d, () => {
          this.onGemPop?.();
          if (!v.ghost) this.shatter(v.x, v.y, GEM_COLOR[v.sym] ?? 0xffffff, v.spr.texture);
          gsap.to(v.scale, { x: 1.45, y: 1.45, duration: 0.1, ease: 'power2.out' });
          gsap.to(v, { alpha: 0, duration: 0.1, onComplete: () => this.kill(v) });
        });
      }
    if (giantHit) gsap.delayedCall(0.05, () => this.shatterGiant());
    gsap.delayedCall(0.05, () => this.sfx('shatter'));
    for (const { g } of groups) gsap.to(g, { alpha: 0, duration: 0.25, delay: burstEnd + 0.1, onComplete: () => g.destroy({ children: true }) });
    // pays float off: a gentle rise with a little sway, then they drift up into the win bubble and merge
    groups.forEach(({ label }, i) => {
      const t = flyTo?.();
      const sx = label.x;
      const sy = label.y;
      const rise = this.cs * 0.7;
      const end = t ? this.fx.toLocal(t) : { x: sx, y: sy - this.cs * 2.5 };
      const k = { u: 0 };
      gsap.to(k, {
        u: 1, duration: 1.0, delay: 0.05 + i * 0.08, ease: 'sine.inOut',
        onUpdate: () => {
          // up first, then across: a curve rather than a straight shot
          const up = Math.min(1, k.u * 1.6);
          const across = Math.max(0, (k.u - 0.25) / 0.75);
          const e = across * across * (3 - 2 * across);
          label.x = sx + (end.x - sx) * e + Math.sin(k.u * Math.PI * 2) * this.cs * 0.08;
          label.y = sy - rise * Math.sin((up * Math.PI) / 2) + (end.y - (sy - rise)) * e;
          label.scale.set(1 - e * 0.45);
        },
        onComplete: () => {
          gsap.to(label, { alpha: 0, duration: 0.12, onComplete: () => label.destroy() });
          gsap.to(label.scale, { x: 0.3, y: 0.3, duration: 0.12 });
        },
      });
    });
    this.cells.forEach((v) => {
      if (!v || v.ghost) return;
      const d = { k: v.dimK };
      gsap.to(d, { k: 1, duration: 0.22, delay: 0.15, onUpdate: () => v.dim(d.k) });
      gsap.to(v.scale, { x: 1, y: 1, duration: 0.22, delay: 0.15 });
    });
    await wait(burstEnd * 1000 + 300);
  }

  /** lanterns that helped a win crouch, show +1, then hop to a cleared cell next to them leaving an ember trail */
  async moves(moves: [number, number, number][]) {
    const taken = moves.map(([from]) => this.cells[from]);
    moves.forEach(([from]) => (this.cells[from] = null));
    const all = moves.map(([from, to, mult], i) => {
      const v = taken[i] ?? this.make('W');
      const old = this.cells[to];
      if (old && old !== v) this.kill(old);
      this.cells[to] = v;
      const tx = this.cx(to);
      const ty = this.cy(to);
      const sx = v.x;
      const sy = v.y;
      const d0 = i * 0.08;
      // +1 rises off the lantern
      gsap.delayedCall(d0, () => this.sfx('lanternUp'));
      const plus = new Text({ text: '+1', style: { fontFamily: 'Luckiest Guy', fontSize: Math.round(this.cs * 0.5), fill: 0xffe08a, stroke: { color: 0x5a2600, width: Math.max(3, this.cs * 0.08), join: 'round' } } });
      plus.anchor.set(0.5);
      plus.resolution = 2;
      plus.position.set(sx, sy - this.cs * 0.35);
      plus.alpha = 0;
      this.fx.addChild(plus);
      gsap.timeline({ delay: d0 })
        .to(plus, { alpha: 1, y: sy - this.cs * 0.7, duration: 0.22, ease: 'back.out(2)' })
        .to(plus, { alpha: 0, y: sy - this.cs * 1.05, duration: 0.3, delay: 0.25, onComplete: () => plus.destroy() });
      return new Promise<void>((res) => {
        // anticipation crouch, then the hop (above the board's clip so the arc shows)
        gsap.timeline({ delay: d0 })
          .to(v.art.scale, { x: 1.14, y: 0.82, duration: 0.12, ease: 'power2.out' })
          .add(() => {
            this.fx.addChild(v);
            this.sfx('hop');
          })
          .to(v.art.scale, { x: 0.92, y: 1.12, duration: 0.12 })
          .add(() => {
            const k = { u: 0 };
            let last = 0;
            gsap.to(k, {
              u: 1, duration: from === to ? 0.3 : 0.4, ease: 'none',
              onUpdate: () => {
                const e = k.u < 0.5 ? 2 * k.u * k.u : 1 - Math.pow(-2 * k.u + 2, 2) / 2;
                v.x = sx + (tx - sx) * e;
                v.y = sy + (ty - sy) * e - Math.sin(k.u * Math.PI) * this.cs * 0.85;
                v.scale.set(1 + Math.sin(k.u * Math.PI) * 0.16);
                if (k.u - last > 0.12) {
                  last = k.u;
                  this.ember(v.x, v.y);
                }
              },
              onComplete: () => {
                v.scale.set(1);
                this.gems.addChild(v);
                this.land(v, 1);
                v.setMult(mult);
                this.sparkle(tx, ty, this.cs * 1.5, 1);
                res();
              },
            });
          }, '+=0');
      });
    });
    await Promise.all(all);
    await wait(120);
  }

  /** big moments ask the scene for a shake / lantern flare */
  onImpact?: (power: number) => void;

  /** a white-hot flash that blooms and fades */
  flash(x: number, y: number, color: number, size: number) {
    const f = new Sprite(this.glowTex);
    f.anchor.set(0.5);
    f.blendMode = 'add';
    f.tint = color;
    f.position.set(x, y);
    f.scale.set((size * 0.3) / 256);
    f.alpha = 0.95;
    this.fx.addChildAt(f, 0);
    gsap.to(f.scale, { x: size / 256, y: size / 256, duration: 0.45, ease: 'power2.out' });
    gsap.to(f, { alpha: 0, duration: 0.5, ease: 'power1.in', onComplete: () => f.destroy() });
  }

  /** a winning cluster goes off: a soft bloom from its centre and sparkles fizz off its gems */
  private celebrate(x: number, y: number, cells: number[], color: number, power: number) {
    const cs = this.cs;
    this.flash(x, y, 0xffffff, cs * (1.8 + power * 0.5));
    this.flash(x, y, color, cs * (3 + power));
    const count = Math.round(8 + power * 5);
    for (let i = 0; i < count; i++) {
      const p = cells[Math.floor(Math.random() * cells.length)]!;
      gsap.delayedCall(0.1 + Math.random() * 0.8, () => {
        const sx = this.cx(p) + (Math.random() - 0.5) * cs * 0.7;
        const sy = this.cy(p) + (Math.random() - 0.5) * cs * 0.7;
        this.sparkle(sx, sy, cs * (0.4 + Math.random() * 0.5), 1);
        const d = new Sprite(this.glowTex);
        d.anchor.set(0.5);
        d.blendMode = 'add';
        d.tint = Math.random() < 0.5 ? 0xffffff : color;
        d.position.set(sx, sy);
        d.scale.set((cs * 0.22) / 256);
        this.fx.addChild(d);
        gsap.to(d, { y: sy - cs * (0.5 + Math.random() * 0.6), x: sx + (Math.random() - 0.5) * cs * 0.5, alpha: 0, duration: 0.7, ease: 'power1.out', onComplete: () => d.destroy() });
      });
    }
    this.onImpact?.(1 + power);
  }

  private ember(x: number, y: number) {
    const e = new Sprite(this.glowTex);
    e.anchor.set(0.5);
    e.blendMode = 'add';
    e.tint = 0xffa13a;
    e.position.set(x, y);
    e.scale.set((this.cs * 0.7) / 256);
    this.fx.addChildAt(e, 0);
    gsap.to(e, { alpha: 0, y: y + this.cs * 0.15, duration: 0.45, onComplete: () => e.destroy() });
    gsap.to(e.scale, { x: (this.cs * 0.2) / 256, y: (this.cs * 0.2) / 256, duration: 0.45 });
  }

  /** gems fall under gravity around the fixed lanterns and land with a squash; new gems drop in from just above the board */
  async cascade(removed: number[], fill: [number, string][], grid: string[], oldLanterns: Set<number>) {
    for (const p of removed) {
      const v = this.cells[p];
      if (v && v.sym !== 'W') {
        this.shatter(v.x, v.y, GEM_COLOR[v.sym] ?? 0xffffff, v.spr.texture);
        this.kill(v);
        this.cells[p] = null;
      }
    }
    const rem = new Set(removed);
    const fills = new Map(fill);
    const next: (View | null)[] = new Array(N * N).fill(null);
    let end = 0;
    for (let c = 0; c < N; c++) {
      const keep: View[] = [];
      const lan = new Set<number>();
      for (let r = 0; r < N; r++) {
        const p = posOf(c, r);
        const v = this.cells[p];
        if (v?.sym === 'W') lan.add(r);
        if (rem.has(p) || oldLanterns.has(p) || !v || v.sym === 'W') continue;
        keep.push(v);
      }
      for (const r of lan) next[posOf(c, r)] = this.cells[posOf(c, r)]!;
      const free: number[] = [];
      for (let r = 0; r < N; r++) if (!lan.has(r)) free.push(r);
      const nNew = free.length - keep.length;
      // bottom-most movers go first, the rest follow a beat behind: a falling stack
      let k = 0;
      for (let i = free.length - 1; i >= 0; i--) {
        const r = free[i]!;
        const p = posOf(c, r);
        let v: View;
        if (i < nNew) {
          v = this.make(fills.get(p) ?? grid[c]![r]!);
          v.position.set(this.cx(p), -(nNew - i) * this.cs - this.cs * 0.1);
        } else v = keep[i - nNew]!;
        next[p] = v;
        const ty = this.cy(p);
        if (Math.abs(ty - v.y) < this.cs * 0.05) continue;
        end = Math.max(end, this.fall(v, ty, c * 0.012 + k * 0.03));
        k++;
      }
    }
    this.cells = next;
    if (end) gsap.delayedCall(0.2, () => this.sfx('land'));
    await wait(end * 1000 + 160);
    this.verify(grid);
  }

  // ------------------------------------------------------------------ Gold Rush (the Mother Lode)
  private rush = new Container();
  private sockets = new Container();
  private coins = new Map<number, Container>();
  private beforeRush: string[] | null = null;

  /** the board as it stands, so it can come back after the Gold Rush */
  snapshot() {
    const g: string[] = [];
    for (let c = 0; c < N; c++) {
      let col = '';
      for (let r = 0; r < N; r++) col += this.cells[posOf(c, r)]?.sym ?? 'C';
      g.push(col);
    }
    return g;
  }

  private coin(p: number, value: number, fmt: (x: number) => string) {
    const c = new Container();
    const n = new Sprite(this.tex.N);
    n.anchor.set(0.5);
    n.scale.set((this.cs * 0.78) / Math.max(n.texture.width, n.texture.height));
    n.y = -this.cs * 0.06;
    const glow = new Sprite(this.glowTex);
    glow.anchor.set(0.5);
    glow.blendMode = 'add';
    glow.tint = value >= 50 ? 0xff7a2a : 0xffc23d;
    glow.alpha = value >= 50 ? 0.9 : 0.5;
    glow.scale.set((this.cs * (value >= 50 ? 1.9 : 1.4)) / 256);
    const t = new Text({ text: fmt(value), style: { fontFamily: 'Unbounded', fontWeight: '900', fontSize: Math.round(this.cs * (value >= 100 ? 0.27 : 0.24)), fill: value >= 50 ? 0xffd27a : 0xffffff, stroke: { color: 0x2a1300, width: Math.max(3, this.cs * 0.07), join: 'round' } } });
    t.anchor.set(0.5);
    t.resolution = 3;
    t.y = this.cs * 0.28;
    c.addChild(glow, n, t);
    c.position.set(this.cx(p), this.cy(p));
    this.rush.addChild(c);
    this.coins.set(p, c);
    return c;
  }

  /** the cart tips over: the gems fall away to an empty board of sockets, and nugget coins arc out of the cart onto it */
  async goldRushStart(coins: [number, number][], from: { x: number; y: number }, fmt: (x: number) => string) {
    this.beforeRush = this.snapshot();
    this.clearGiant();
    this.cells.forEach((v, p) => {
      if (!v) return;
      this.cells[p] = null;
      v.bob = 0;
      gsap.to(v, { y: v.y + this.size + this.cs * 2, alpha: 0, duration: 0.45, delay: colOf(p) * 0.03 + Math.random() * 0.1, ease: 'power2.in', onComplete: () => this.kill(v) });
    });
    // sockets: dark recesses the nuggets settle into
    this.sockets.removeChildren().forEach((c) => c.destroy());
    for (let p = 0; p < N * N; p++) {
      const g = new Graphics();
      g.roundRect(-this.cs / 2 + 3, -this.cs / 2 + 3, this.cs - 6, this.cs - 6, this.cs * 0.18).fill({ color: 0x000000, alpha: 0.34 }).stroke({ color: 0xffd9a0, alpha: 0.08, width: 1 });
      g.position.set(this.cx(p), this.cy(p));
      g.alpha = 0;
      this.sockets.addChild(g);
      gsap.to(g, { alpha: 1, duration: 0.3, delay: 0.3 + (colOf(p) + rowOf(p)) * 0.02 });
    }
    if (!this.rush.parent) this.root.addChildAt(this.rush, this.root.getChildIndex(this.fx));
    if (!this.sockets.parent) this.root.addChildAt(this.sockets, this.root.getChildIndex(this.rush));
    await wait(650);
    const f = this.root.toLocal(from);
    await Promise.all(
      coins.map(([p, v], i) => new Promise<void>((res) => {
        const c = this.coin(p, v, fmt);
        const tx = c.x;
        const ty = c.y;
        c.position.set(f.x, f.y);
        c.scale.set(0.5);
        const k = { u: 0 };
        gsap.to(k, {
          u: 1, duration: 0.6, delay: i * 0.09, ease: 'power1.inOut',
          onUpdate: () => {
            c.x = f.x + (tx - f.x) * k.u;
            c.y = f.y + (ty - f.y) * k.u - Math.sin(k.u * Math.PI) * this.cs * 3.2;
            c.scale.set(0.5 + k.u * 0.5);
            c.rotation = (1 - k.u) * 2;
          },
          onComplete: () => {
            c.rotation = 0;
            this.landCoin(c, v);
            res();
          },
        });
      })),
    );
    await wait(300);
  }

  private landCoin(c: Container, v: number) {
    gsap.fromTo(c.scale, { x: 1.3, y: 0.75 }, { x: 1, y: 1, duration: 0.45, ease: 'elastic.out(1, 0.45)' });
    this.flash(c.x, c.y, 0xffc94a, this.cs * (v >= 50 ? 4 : 2.6));
    this.sparkle(c.x, c.y, this.cs * 1.4, 1);
    this.sfx('rushCoin');
    this.onImpact?.(v >= 50 ? 3 : 1);
  }

  /** a respin: a shimmer sweeps the empty sockets, then any new nuggets slam down */
  async goldRushSpin(added: [number, number][], fmt: (x: number) => string) {
    // the sweep
    const sweep = { u: 0 };
    const lit = new Set<number>();
    await new Promise<void>((res) =>
      gsap.to(sweep, {
        u: 1, duration: 0.55, ease: 'none',
        onUpdate: () => {
          const col = Math.floor(sweep.u * N);
          for (let r = 0; r < N; r++) {
            const p = posOf(Math.min(N - 1, col), r);
            if (lit.has(p) || this.coins.has(p)) continue;
            lit.add(p);
            const g = this.sockets.children[p]!;
            gsap.fromTo(g, { alpha: 2.2 }, { alpha: 1, duration: 0.35 });
          }
        },
        onComplete: () => res(),
      }),
    );
    if (!added.length) {
      await wait(250);
      return;
    }
    await Promise.all(
      added.map(([p, v], i) => new Promise<void>((res) => {
        const c = this.coin(p, v, fmt);
        const ty = c.y;
        c.y = ty - this.cs * 4;
        c.alpha = 0;
        gsap.to(c, { alpha: 1, duration: 0.12, delay: i * 0.12 });
        gsap.to(c, { y: ty, duration: 0.38, delay: i * 0.12, ease: 'power3.in', onComplete: () => { this.landCoin(c, v); res(); } });
      })),
    );
    await wait(350);
  }

  /** the collect: each nugget flashes in turn and its value flies into the win bubble */
  async goldRushCollect(flyTo: () => { x: number; y: number }, onEach: (v: number) => void, values: Map<number, number>) {
    const order = [...this.coins.keys()].sort((a, b) => rowOf(a) - rowOf(b) || colOf(a) - colOf(b));
    for (const p of order) {
      const c = this.coins.get(p)!;
      const v = values.get(p) ?? 0;
      gsap.fromTo(c.scale, { x: 1.35, y: 1.35 }, { x: 1, y: 1, duration: 0.3, ease: 'back.out(2)' });
      this.flash(c.x, c.y, 0xffe08a, this.cs * 2);
      const t = this.fx.toLocal(flyTo());
      const spark = new Sprite(this.starTex);
      spark.anchor.set(0.5);
      spark.blendMode = 'add';
      spark.position.set(c.x, c.y);
      spark.scale.set((this.cs * 0.9) / 128);
      this.fx.addChild(spark);
      gsap.to(spark, { x: t.x, y: t.y, duration: 0.35, ease: 'power2.in', onComplete: () => { spark.destroy(); onEach(v); } });
      gsap.to(c, { alpha: 0.55, duration: 0.3, delay: 0.1 });
      await wait(order.length > 24 ? 70 : 120);
    }
    await wait(500);
  }

  /** after the Gold Rush the coins clear and the gems come back */
  async goldRushClear() {
    for (const c of this.coins.values()) gsap.to(c, { alpha: 0, duration: 0.3, onComplete: () => c.destroy({ children: true }) });
    this.coins.clear();
    gsap.to(this.sockets, { alpha: 0, duration: 0.3, onComplete: () => { this.sockets.removeChildren().forEach((c) => c.destroy()); this.sockets.alpha = 1; } });
    await wait(300);
    if (this.beforeRush) await this.reveal(this.beforeRush, false);
    this.beforeRush = null;
  }

  /** a nugget has landed: the rest of the board darkens, the nugget swells and glows */
  focus(positions: number[]) {
    const set = new Set(positions);
    this.cells.forEach((v, p) => {
      if (!v || set.has(p)) return;
      const d = { k: v.dimK };
      gsap.to(d, { k: 0.32, duration: 0.35, onUpdate: () => v.dim(d.k) });
    });
    for (const p of positions) {
      const v = this.cells[p];
      if (!v) continue;
      v.bob = 0;
      gsap.to(v.scale, { x: 1.55, y: 1.55, duration: 0.6, ease: 'back.out(2)' });
      gsap.fromTo(v, { rotation: -0.12 }, { rotation: 0.12, duration: 0.18, yoyo: true, repeat: 3, ease: 'sine.inOut', onComplete: () => void (v.rotation = 0) });
      this.flash(v.x, v.y, 0xffc94a, this.cs * 4);
      for (let i = 0; i < 7; i++) gsap.delayedCall(0.08 + i * 0.09, () => this.sparkle(v.x + (Math.random() - 0.5) * this.cs * 0.8, v.y + (Math.random() - 0.5) * this.cs * 0.8, this.cs * (0.6 + Math.random() * 0.5), 1));
    }
  }
  unfocus() {
    this.cells.forEach((v) => {
      if (!v || v.dimK >= 1) return;
      const d = { k: v.dimK };
      gsap.to(d, { k: 1, duration: 0.3, onUpdate: () => v.dim(d.k) });
    });
  }

  /** gold nuggets lift off the board and fly to the cart */
  nuggets(positions: number[], to: { x: number; y: number }, onArrive: () => void) {
    return Promise.all(
      positions.map(
        (p, i) =>
          new Promise<void>((res) => {
            const v = this.cells[p];
            this.cells[p] = null;
            if (!v) return res();
            v.bob = 0;
            const g = this.root.toLocal(to);
            const sx = v.x;
            const sy = v.y;
            const k = { u: 0 };
            this.sparkle(sx, sy, this.cs * 1.6, 1);
            this.sfx('nuggetFly');
            this.fx.addChild(v);
            gsap.to(k, {
              u: 1, duration: 0.65, delay: i * 0.12, ease: 'power3.in',
              onUpdate: () => {
                v.x = sx + (g.x - sx) * k.u;
                v.y = sy + (g.y - sy) * k.u - Math.sin(k.u * Math.PI) * this.cs * 2.2;
                v.rotation = k.u * 5;
                v.scale.set(1.55 - k.u * 0.9);
                if (Math.random() < 0.6) this.sparkle(v.x, v.y, this.cs * 0.5, 0.8);
              },
              onComplete: () => {
                this.kill(v);
                onArrive();
                res();
              },
            });
          }),
      ),
    );
  }

  /** a losing first look bursts into one giant gem */
  async burst(symbol: string, size: number, origin: number) {
    const c0 = colOf(origin);
    const r0 = rowOf(origin);
    this.giantCellsAll = new Set();
    for (let c = c0; c < c0 + size; c++)
      for (let r = r0; r < r0 + size; r++) {
        const p = posOf(c, r);
        this.giantCellsAll.add(p);
        const v = this.cells[p];
        if (v) {
          this.shatter(v.x, v.y, GEM_COLOR[v.sym] ?? 0xffffff, v.spr.texture, 5);
          gsap.to(v, { alpha: 0, duration: 0.15 });
        }
      }
    this.sfx('burst');
    await wait(160);
    // the cells under the giant hold invisible stand-ins so the cascade logic sees the real grid
    for (const p of this.giantCellsAll) {
      const old = this.cells[p];
      if (old) this.kill(old);
      const v = this.make(symbol);
      v.position.set(this.cx(p), this.cy(p));
      v.alpha = 0;
      v.bob = 0;
      v.ghost = true;
      this.cells[p] = v;
    }
    this.giantCells = new Set(this.giantCellsAll);
    const g = new Sprite(this.tex[symbol]);
    g.anchor.set(0.5);
    this.giant = g;
    this.giantInfo = { symbol, size, origin };
    this.gems.addChild(g);
    this.placeGiant();
    const s = g.scale.x;
    g.scale.set(s * 0.2);
    gsap.to(g.scale, { x: s, y: s, duration: 0.55, ease: 'back.out(1.8)' });
    this.sparkle(g.x, g.y, this.cs * size * 2.2, 1.2);
    await wait(600);
    // stand-ins become visible underneath only for the win highlight logic; the giant carries the look
  }
  private giantCellsAll = new Set<number>();
  private giantInfo: { symbol: string; size: number; origin: number } | null = null;
  private placeGiant() {
    if (!this.giant || !this.giantInfo) return;
    const { size, origin } = this.giantInfo;
    const t = this.giant.texture;
    this.giant.scale.set((this.cs * size * 0.92) / Math.max(t.width, t.height));
    this.giant.position.set(colOf(origin) * this.cs + (size * this.cs) / 2, rowOf(origin) * this.cs + (size * this.cs) / 2);
  }
  private shatterGiant() {
    const g = this.giant;
    if (!g) return;
    this.giant = null;
    for (let i = 0; i < 5; i++) this.shatter(g.x + (Math.random() - 0.5) * this.cs * 2, g.y + (Math.random() - 0.5) * this.cs * 2, GEM_COLOR[this.giantInfo?.symbol ?? 'C'] ?? 0xffffff, g.texture, 10);
    gsap.to(g.scale, { x: g.scale.x * 1.3, y: g.scale.y * 1.3, duration: 0.2 });
    gsap.to(g, { alpha: 0, duration: 0.2, onComplete: () => g.destroy() });
  }
  private clearGiant() {
    if (this.giant) {
      this.giant.destroy();
      this.giant = null;
    }
    this.giantCells.clear();
    this.giantCellsAll.clear();
  }

  /** the free-spin trigger: these lanterns flare */
  async flare(positions: number[]) {
    for (const p of positions) {
      const v = this.cells[p];
      if (!v) continue;
      gsap.fromTo(v.scale, { x: 1, y: 1 }, { x: 1.35, y: 1.35, duration: 0.3, yoyo: true, repeat: 3, ease: 'sine.inOut' });
      this.sparkle(v.x, v.y, this.cs * 2.4, 1.3);
    }
    this.sfx('trigger');
    await wait(1300);
  }

  /** Mother Lode: lanterns at ×2 tumble onto the board out of the cart */
  async dropLanterns(list: [number, number][], from: { x: number; y: number }) {
    const f = this.root.toLocal(from);
    await Promise.all(
      list.map(
        ([p, m], i) =>
          new Promise<void>((res) => {
            const old = this.cells[p];
            if (old) {
              this.shatter(old.x, old.y, GEM_COLOR[old.sym] ?? 0xffffff, old.spr.texture, 5);
              this.kill(old);
            }
            const v = this.make('W');
            v.setMult(m, false);
            this.cells[p] = v;
            const tx = this.cx(p);
            const ty = this.cy(p);
            v.position.set(f.x, f.y);
            const k = { u: 0 };
            gsap.to(k, {
              u: 1, duration: 0.8, delay: i * 0.18, ease: 'power1.inOut',
              onUpdate: () => {
                v.x = f.x + (tx - f.x) * k.u;
                v.y = f.y + (ty - f.y) * k.u - Math.sin(k.u * Math.PI) * this.cs * 3;
              },
              onComplete: () => {
                this.sparkle(tx, ty, this.cs * 2.4, 1.2);
                this.sfx('hop');
                res();
              },
            });
          }),
      ),
    );
  }

  /** the board must match the maths after every step; anything off is rebuilt in place */
  verify(grid: string[]) {
    for (let c = 0; c < N; c++)
      for (let r = 0; r < N; r++) {
        const p = posOf(c, r);
        const want = grid[c]![r]!;
        const v = this.cells[p];
        if (v && v.sym === want) continue;
        if (v) this.kill(v);
        const nv = this.make(want);
        nv.position.set(this.cx(p), this.cy(p));
        this.cells[p] = nv;
      }
  }

  lanternPositions() {
    const s = new Set<number>();
    this.cells.forEach((v, p) => v?.sym === 'W' && s.add(p));
    return s;
  }

  /** a crystal bursts: a white flash, a shock ring and chips of the gem itself flung out under gravity */
  shatter(x: number, y: number, color: number, tex?: Texture, n = 9) {
    const cs = this.cs;
    for (let i = 0; i < n; i++) {
      const s = tex ? new Sprite(tex) : new Sprite(this.starTex);
      s.anchor.set(0.5);
      const k = (cs * (0.16 + Math.random() * 0.14)) / Math.max(s.texture.width, s.texture.height);
      s.scale.set(k);
      s.position.set(x, y);
      s.rotation = Math.random() * 6;
      this.fx.addChild(s);
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const sp = cs * (0.9 + Math.random() * 0.9);
      const vx = Math.cos(a) * sp;
      const vy = Math.sin(a) * sp - cs * 0.9;
      const o = { t: 0 };
      const dur = 0.55 + Math.random() * 0.2;
      gsap.to(o, {
        t: dur, duration: dur, ease: 'none',
        onUpdate: () => {
          s.x = x + vx * o.t;
          s.y = y + vy * o.t + 0.5 * cs * 9 * o.t * o.t;
          s.rotation += 0.2;
          s.alpha = 1 - o.t / dur;
          s.scale.set(k * (1 - (o.t / dur) * 0.5));
        },
        onComplete: () => s.destroy(),
      });
    }
    const f = new Sprite(this.glowTex);
    f.anchor.set(0.5);
    f.blendMode = 'add';
    f.tint = 0xffffff;
    f.position.set(x, y);
    f.scale.set((cs * 1.6) / 256);
    this.fx.addChild(f);
    gsap.to(f, { alpha: 0, duration: 0.22, onComplete: () => f.destroy() });
    const c2 = new Sprite(this.glowTex);
    c2.anchor.set(0.5);
    c2.blendMode = 'add';
    c2.tint = color;
    c2.position.set(x, y);
    c2.scale.set((cs * 1.4) / 256);
    this.fx.addChild(c2);
    gsap.to(c2, { alpha: 0, duration: 0.4, onComplete: () => c2.destroy() });
    gsap.to(c2.scale, { x: (cs * 2.6) / 256, y: (cs * 2.6) / 256, duration: 0.4 });
  }

  sparkle(x: number, y: number, size: number, alpha: number) {
    const s = new Sprite(this.starTex);
    s.anchor.set(0.5);
    s.blendMode = 'add';
    s.position.set(x, y);
    s.scale.set(0.01);
    s.alpha = alpha;
    this.fx.addChild(s);
    const k = size / 128;
    gsap.to(s.scale, { x: k, y: k, duration: 0.22, yoyo: true, repeat: 1, ease: 'sine.out' });
    gsap.to(s, { rotation: 0.8, duration: 0.44, onComplete: () => s.destroy() });
  }
}
