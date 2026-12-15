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
  x.filter = 'blur(38px)';
  x.fillStyle = 'rgba(3,6,14,.78)';
  x.beginPath();
  x.roundRect(70, 70, 372, 372, 60);
  x.fill();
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
  cells: (View | null)[] = new Array(N * N).fill(null);
  cs = 60;
  private glowTex = glowTexture();
  private starTex = starTexture();
  private giant: Sprite | null = null;
  private giantCells = new Set<number>();
  constructor(private tex: Record<string, Texture>, ticker: Ticker, private sfx: (k: string, v?: number) => void) {
    this.shadow = new Sprite(shadowTexture());
    this.shadow.anchor.set(0.5);
    this.root.addChild(this.shadow, this.gems, this.fx);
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

  /** a new spin: the old gems drop away, the new ones fall in column by column; free-spin lanterns stay put */
  async reveal(grid: string[], keepLanterns: boolean) {
    this.clearGiant();
    const out: Promise<void>[] = [];
    this.cells.forEach((v, p) => {
      if (!v) return;
      const c = colOf(p);
      if (keepLanterns && v.sym === 'W' && grid[c]![rowOf(p)] === 'W') return;
      this.cells[p] = null;
      v.bob = 0;
      out.push(
        new Promise<void>((res) =>
          gsap.to(v, { y: v.y + this.size + this.cs, alpha: 0, duration: 0.34, delay: c * 0.025 + (N - 1 - rowOf(p)) * 0.008, ease: 'power2.in', onComplete: () => { this.kill(v); res(); } }),
        ),
      );
    });
    await wait(out.length ? 160 : 0);
    const ins: Promise<void>[] = [];
    for (let c = 0; c < N; c++)
      for (let r = N - 1; r >= 0; r--) {
        const p = posOf(c, r);
        if (this.cells[p]) continue;
        const v = this.make(grid[c]![r]!);
        this.cells[p] = v;
        const ty = this.cy(p);
        v.position.set(this.cx(p), ty - this.size - this.cs);
        v.alpha = 0;
        ins.push(
          new Promise<void>((res) =>
            gsap.to(v, { y: ty, alpha: 1, duration: 0.42, delay: 0.05 + c * 0.045 + (N - 1 - r) * 0.022, ease: 'back.out(0.9)', onComplete: () => res() }),
          ),
        );
      }
    gsap.delayedCall(0.2 + N * 0.045, () => this.sfx('land'));
    await Promise.all([...out, ...ins]);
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

  /** winning clusters glow and pulse together, the rest of the board dims; each cluster shows its pay */
  async wins(wins: WinLine[], fmt: (payout: number) => string) {
    const hit = new Set<number>();
    for (const w of wins) for (const p of w.positions) hit.add(p);
    this.cells.forEach((v, p) => v && !v.ghost && gsap.to(v, { alpha: hit.has(p) ? 1 : 0.32, duration: 0.18 }));
    if (this.giant && [...hit].some((p) => this.giantCellsAll.has(p))) {
      const s0 = this.giant.scale.x;
      gsap.fromTo(this.giant.scale, { x: s0, y: s0 }, { x: s0 * 1.08, y: s0 * 1.08, duration: 0.2, yoyo: true, repeat: 3, ease: 'sine.inOut' });
    }
    this.sfx('win', wins.reduce((a, w) => a + w.payout, 0));
    for (const p of hit) {
      const v = this.cells[p];
      if (!v || v.ghost) continue;
      gsap.fromTo(v.scale, { x: 1, y: 1 }, { x: 1.16, y: 1.16, duration: 0.2, yoyo: true, repeat: 3, ease: 'sine.inOut' });
      const g = new Sprite(this.glowTex);
      g.anchor.set(0.5);
      g.blendMode = 'add';
      g.tint = GEM_COLOR[v.sym === 'W' ? wins.find((w) => w.positions.includes(p))?.symbol ?? 'W' : v.sym] ?? 0xffffff;
      g.position.set(v.x, v.y);
      g.scale.set((this.cs * 1.6) / 256);
      g.alpha = 0;
      this.fx.addChild(g);
      gsap.to(g, { alpha: 0.85, duration: 0.2, yoyo: true, repeat: 3, onComplete: () => g.destroy() });
    }
    // lanterns that power a cluster pulse brighter
    for (const w of wins)
      for (const lp of w.lanterns) {
        const v = this.cells[lp];
        if (v?.glow) gsap.fromTo(v.glow, { alpha: 1.6 }, { alpha: 0.8, duration: 0.9 });
      }
    for (const w of wins) {
      const xs = w.positions.map((p) => this.cx(p));
      const ys = w.positions.map((p) => this.cy(p));
      const x = xs.reduce((a, b) => a + b, 0) / xs.length;
      const y = ys.reduce((a, b) => a + b, 0) / ys.length;
      const m = w.multiplier ?? 1;
      const label = new Text({
        text: fmt(w.payout),
        style: { fontFamily: 'Unbounded', fontWeight: '900', fontSize: Math.round(this.cs * 0.42), fill: 0xffffff, stroke: { color: 0x2a1500, width: Math.max(4, this.cs * 0.09), join: 'round' }, dropShadow: { color: 0x000000, alpha: 0.6, blur: 6, distance: 3, angle: Math.PI / 2 } },
      });
      label.anchor.set(0.5);
      label.position.set(x, y);
      this.fx.addChild(label);
      if (m > 1) {
        const mt = new Text({ text: `×${m}`, style: { fontFamily: 'Unbounded', fontWeight: '900', fontSize: Math.round(this.cs * 0.34), fill: 0xffc94a, stroke: { color: 0x2a1500, width: Math.max(3, this.cs * 0.07), join: 'round' } } });
        mt.anchor.set(0.5);
        mt.position.set(x, y - this.cs * 0.48);
        this.fx.addChild(mt);
        gsap.fromTo(mt.scale, { x: 2, y: 2 }, { x: 1, y: 1, duration: 0.35, ease: 'back.out(2)' });
        gsap.to(mt, { alpha: 0, y: mt.y - this.cs * 0.4, delay: 0.95, duration: 0.35, onComplete: () => mt.destroy() });
      }
      gsap.fromTo(label.scale, { x: 0.3, y: 0.3 }, { x: 1, y: 1, duration: 0.32, ease: 'back.out(2.2)' });
      gsap.to(label, { y: y - this.cs * 0.5, alpha: 0, delay: 1.0, duration: 0.4, onComplete: () => label.destroy() });
    }
    await wait(950);
    // the winning gems shatter
    for (const p of hit) {
      const v = this.cells[p];
      if (!v || v.sym === 'W') continue;
      if (!v.ghost) this.shatter(v.x, v.y, GEM_COLOR[v.sym] ?? 0xffffff);
      this.cells[p] = null;
      this.giantCells.delete(p);
      gsap.to(v.scale, { x: 1.5, y: 1.5, duration: 0.16 });
      gsap.to(v, { alpha: 0, duration: 0.16, onComplete: () => this.kill(v) });
    }
    if (this.giant && [...hit].some((p) => this.giantCellsAll.has(p))) this.shatterGiant();
    this.sfx('shatter');
    this.cells.forEach((v) => v && !v.ghost && gsap.to(v, { alpha: 1, duration: 0.2 }));
    await wait(260);
  }

  /** lanterns that helped a win grow and hop to a cleared cell next to them */
  async moves(moves: [number, number, number][]) {
    const taken = moves.map(([from]) => this.cells[from]);
    moves.forEach(([from]) => (this.cells[from] = null));
    const all = moves.map(([from, to, mult], i) => {
      const v = taken[i] ?? this.make('W');
      const old = this.cells[to];
      if (old) this.kill(old);
      this.cells[to] = v;
      const tx = this.cx(to);
      const ty = this.cy(to);
      const sx = v.x;
      const sy = v.y;
      const hop = { u: 0 };
      this.sfx('hop');
      return new Promise<void>((res) =>
        gsap.to(hop, {
          u: 1, duration: from === to ? 0.25 : 0.42, ease: 'power1.inOut', delay: i * 0.06,
          onUpdate: () => {
            v.x = sx + (tx - sx) * hop.u;
            v.y = sy + (ty - sy) * hop.u - Math.sin(hop.u * Math.PI) * this.cs * 0.55;
          },
          onComplete: () => {
            v.setMult(mult);
            this.sparkle(tx, ty, this.cs * 1.3, 1);
            res();
          },
        }),
      );
    });
    await Promise.all(all);
  }

  /** gems fall around the fixed lanterns; new gems drop into the space left at the top */
  async cascade(removed: number[], fill: [number, string][], grid: string[], oldLanterns: Set<number>) {
    for (const p of removed) {
      const v = this.cells[p];
      if (v && v.sym !== 'W') {
        this.shatter(v.x, v.y, GEM_COLOR[v.sym] ?? 0xffffff);
        this.kill(v);
        this.cells[p] = null;
      }
    }
    const rem = new Set(removed);
    const fills = new Map(fill);
    const next: (View | null)[] = new Array(N * N).fill(null);
    const anims: Promise<void>[] = [];
    let longest = 0;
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
      // lanterns hold their cells (moved ones were placed by moves())
      for (const r of lan) next[posOf(c, r)] = this.cells[posOf(c, r)]!;
      const free: number[] = [];
      for (let r = 0; r < N; r++) if (!lan.has(r)) free.push(r);
      const nNew = free.length - keep.length;
      free.forEach((r, i) => {
        const p = posOf(c, r);
        let v: View;
        let fromY: number;
        if (i < nNew) {
          v = this.make(fills.get(p) ?? grid[c]![r]!);
          fromY = this.cy(posOf(c, 0)) - (nNew - i) * this.cs - this.cs * 0.4;
          v.position.set(this.cx(p), fromY);
          v.alpha = 0;
        } else {
          v = keep[i - nNew]!;
          fromY = v.y;
        }
        next[p] = v;
        const ty = this.cy(p);
        const d = Math.abs(ty - fromY) / this.cs;
        if (d < 0.05) return;
        const dur = 0.2 + Math.sqrt(d) * 0.11;
        longest = Math.max(longest, dur);
        anims.push(new Promise<void>((res) => gsap.to(v, { y: ty, alpha: 1, duration: dur, delay: c * 0.02, ease: 'bounce.out', onComplete: () => res() })));
      });
    }
    this.cells = next;
    if (anims.length) gsap.delayedCall(0.18, () => this.sfx('land'));
    await Promise.all(anims);
    this.verify(grid);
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
            this.sfx('nugget');
            this.fx.addChild(v);
            gsap.to(v.scale, { x: 1.35, y: 1.35, duration: 0.25, yoyo: true, repeat: 1 });
            gsap.to(k, {
              u: 1, duration: 0.75, delay: 0.25 + i * 0.12, ease: 'power2.in',
              onUpdate: () => {
                v.x = sx + (g.x - sx) * k.u;
                v.y = sy + (g.y - sy) * k.u - Math.sin(k.u * Math.PI) * this.cs * 2.2;
                v.rotation = k.u * 4;
                v.scale.set(1.2 - k.u * 0.5);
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
          this.shatter(v.x, v.y, GEM_COLOR[v.sym] ?? 0xffffff, 5);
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
    for (let i = 0; i < 4; i++) this.shatter(g.x + (Math.random() - 0.5) * this.cs * 2, g.y + (Math.random() - 0.5) * this.cs * 2, GEM_COLOR[this.giantInfo?.symbol ?? 'C'] ?? 0xffffff, 10);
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
              this.shatter(old.x, old.y, GEM_COLOR[old.sym] ?? 0xffffff, 5);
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

  shatter(x: number, y: number, color: number, n = 9) {
    for (let i = 0; i < n; i++) {
      const g = new Graphics();
      const s = this.cs * (0.05 + Math.random() * 0.07);
      g.poly([0, -s, s * 0.8, 0, 0, s * 1.2, -s * 0.7, s * 0.1]).fill({ color }).stroke({ color: 0xffffff, alpha: 0.5, width: 1 });
      g.position.set(x, y);
      g.rotation = Math.random() * 6;
      this.fx.addChild(g);
      const a = Math.random() * Math.PI * 2;
      const d = this.cs * (0.45 + Math.random() * 0.7);
      gsap.to(g, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d + this.cs * 0.4, rotation: g.rotation + 4, alpha: 0, duration: 0.55 + Math.random() * 0.25, ease: 'power2.out', onComplete: () => g.destroy() });
    }
    const f = new Sprite(this.glowTex);
    f.anchor.set(0.5);
    f.blendMode = 'add';
    f.tint = color;
    f.position.set(x, y);
    f.scale.set((this.cs * 1.2) / 256);
    this.fx.addChild(f);
    gsap.to(f, { alpha: 0, duration: 0.35, onComplete: () => f.destroy() });
    gsap.to(f.scale, { x: (this.cs * 2.2) / 256, y: (this.cs * 2.2) / 256, duration: 0.35 });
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
