/**
 * Plinko board renderer (canvas 2D).
 *
 * Geometry: row i (0-based) has i + 3 pegs spaced s apart; the last row's n + 1 gaps are the
 * buckets. A ball that has gone right r times so far sits on peg r + 1 of the next row, so a
 * path of bits maps exactly onto pegs and buckets. The ball flies between peg contacts on
 * gravity arcs with a small random bounce and contact offset, so the result (already settled
 * by the platform) plays out like real physics.
 */

import { sample, simulate, type Flight } from './physics.js';
import { BALL_R, PEG_R, run } from './sim.js';
import STARTS from './starts.json';

/**
 * A real, unsteered drop that lands in `bucket`: try fresh random starts (≈40 µs each; even a
 * 16-row edge bucket needs only a few hundred), else one of the precomputed real starts.
 */
function realFlight(rows: number, bucket: number): Flight | null {
  const pick = (x: number, vx: number): Flight | null => {
    const r = run(rows, { x, vx, tilt: 0 }, true);
    if (!r.ok || r.bucket !== bucket || !r.xs) return null;
    return { xs: r.xs, ys: r.ys!, hits: r.hits!, duration: r.t, bucket, settle: 0 };
  };
  const t0 = performance.now();
  for (let i = 0; i < 20000 && performance.now() - t0 < 60; i++) {
    const x = (Math.random() - 0.5) * 0.3, vx = (Math.random() - 0.5) * 0.6;
    if (run(rows, { x, vx, tilt: 0 }).bucket === bucket) {
      const f = pick(x, vx);
      if (f) return f;
    }
  }
  const known = (STARTS as unknown as Record<string, [number, number][][]>)[rows]?.[bucket] ?? [];
  const order = known.map((_, i) => i).sort(() => Math.random() - 0.5);
  for (const i of order) {
    const f = pick(known[i]![0], known[i]![1]);
    if (f) return f;
  }
  return null;
}

export type Ball = {
  id: number;
  dirs: number[];
  /** the whole flight, simulated at drop time (board units: x in pegs from centre, y in rows) */
  flight: Flight;
  t0: number;
  trail: { x: number; y: number }[];
  done: boolean;
  bucket: number;
  hue: number;
  onLand: (bucket: number) => void;
  /** pegs already flashed */
  hit: number;
};
type Burst = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; kind: 0 | 1; spin: number };
type Pop = { k: number; x: number; text: string; t0: number; big: boolean };


const COLD = [255, 207, 58];
const WARM = [255, 122, 61];
const HOT = [255, 45, 120];
const mix = (a: number[], b: number[], u: number) => a.map((v, i) => Math.round(v + (b[i]! - v) * u));
export function bucketRgb(k: number, n: number) {
  const d = Math.abs(k - n / 2) / (n / 2);
  return d < 0.5 ? mix(COLD, WARM, d / 0.5) : mix(WARM, HOT, (d - 0.5) / 0.5);
}
export const rgb = (c: number[], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const fmtX = (x: number) => (x >= 100 ? String(Math.round(x)) : x >= 10 ? String(+x.toFixed(1)) : String(+x.toFixed(2)));

function sprite(size: number, draw: (c: CanvasRenderingContext2D, r: number) => void) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  draw(cv.getContext('2d')!, size / 2);
  return cv;
}

export class Board {
  private c: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private rows = 16;
  private table: number[] = [];
  private balls: Ball[] = [];
  private bursts: Burst[] = [];
  private pops: Pop[] = [];
  /** a ball touched a peg (row 0 at the top): the game plays the tink */
  onPeg: (row: number, rows: number) => void = () => undefined;
  private pegHit = new Map<string, number>();
  private bucketHit = new Map<number, number>();
  private layoutAt = -1e9;
  private launchAt = -1e9;
  private insetTop = 0;
  private insetBottom = 0;
  private nextId = 1;
  private backdrop: HTMLImageElement | null = null;
  private mascot: { idle: HTMLImageElement; cheer: HTMLImageElement } | null = null;
  private launcher: HTMLImageElement | null = null;
  private cheerUntil = 0;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private pegSpr = sprite(64, (c, r) => {
    const g = c.createRadialGradient(r * 0.75, r * 0.7, r * 0.05, r, r, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#e9e3ff');
    g.addColorStop(0.85, '#a99be0');
    g.addColorStop(1, 'rgba(120,100,200,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(r, r, r, 0, Math.PI * 2);
    c.fill();
  });
  private glowSpr = sprite(128, (c, r) => {
    const g = c.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.18, 'rgba(255,150,220,0.9)');
    g.addColorStop(0.5, 'rgba(160,90,255,0.3)');
    g.addColorStop(1, 'rgba(120,60,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, r * 2, r * 2);
  });
  private ballSpr = sprite(128, (c, r) => {
    const g = c.createRadialGradient(r * 0.7, r * 0.62, r * 0.05, r, r, r * 0.98);
    g.addColorStop(0, '#fff6fb');
    g.addColorStop(0.25, '#ff9bd0');
    g.addColorStop(0.65, '#ff2f8f');
    g.addColorStop(0.92, '#a0145a');
    g.addColorStop(1, 'rgba(120,10,60,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(r, r, r * 0.98, 0, Math.PI * 2);
    c.fill();
    // specular highlight
    const s = c.createRadialGradient(r * 0.68, r * 0.55, 0, r * 0.68, r * 0.55, r * 0.34);
    s.addColorStop(0, 'rgba(255,255,255,0.95)');
    s.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = s;
    c.fillRect(0, 0, r * 2, r * 2);
  });
  private coinSpr = sprite(64, (c, r) => {
    const g = c.createRadialGradient(r * 0.7, r * 0.6, r * 0.1, r, r, r);
    g.addColorStop(0, '#fff6c4');
    g.addColorStop(0.5, '#ffd23a');
    g.addColorStop(0.9, '#c97a00');
    g.addColorStop(1, 'rgba(160,90,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(r, r, r * 0.95, 0, Math.PI * 2);
    c.fill();
  });

  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    const loop = () => {
      this.draw(performance.now());
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  setInsets(top: number, bottom: number) {
    this.insetTop = top;
    this.insetBottom = bottom;
  }
  setBackdrop(img: HTMLImageElement | null) {
    this.backdrop = img && img.naturalWidth ? img : null;
  }
  setMascot(idle: HTMLImageElement, cheer: HTMLImageElement) {
    if (idle.naturalWidth && cheer.naturalWidth) this.mascot = { idle, cheer };
  }
  setLauncher(img: HTMLImageElement) {
    if (img.naturalWidth) this.launcher = img;
  }

  /** change rows / payouts; pegs and buckets animate in */
  setBoard(rows: number, table: number[]) {
    const changed = rows !== this.rows;
    this.rows = rows;
    this.table = table;
    if (changed) {
      this.layoutAt = performance.now();
      this.pegHit.clear();
      this.bucketHit.clear();
    }
  }

  get inFlight() {
    return this.balls.length;
  }

  private resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.w = Math.max(1, r.width);
    this.h = Math.max(1, r.height);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  /** board metrics in CSS px for the current size */
  private geo() {
    const n = this.rows;
    const top = this.insetTop + 8;
    const bottom = this.insetBottom + 8;
    const availH = Math.max(50, this.h - top - bottom);
    const availW = this.w * (this.w < 600 ? 0.97 : 0.9);
    // n rows + room for the ball to appear above them (≈0.9, more if a painted dropper is set) + buckets (≈1.3)
    const head = this.launcher ? 1.35 : 0.85;
    const s = Math.min(availW / (n + 2), availH / (n + head + 0.55));
    const totalH = s * (n + head + 0.55);
    const y0 = top + (availH - totalH) / 2 + s * head;
    return {
      s, n, cx: this.w / 2, y0,
      pegR: Math.max(2.2, s * PEG_R),
      ballR: Math.max(3.2, s * BALL_R),
      bucketY: y0 + (n - 1) * s + s * 0.62,
      bucketH: s * 0.78,
    };
  }

  /** add a ball for a settled path; onLand fires as it drops into its bucket */
  drop(dirs: number[], onLand: (bucket: number) => void) {
    const target = dirs.reduce((a, b) => a + b, 0);
    // a free ball if one lands there (always, in practice); the guided flight only as a last resort
    const flight = realFlight(dirs.length, target) ?? simulate(dirs);
    const ball: Ball = { id: this.nextId++, dirs, flight, t0: performance.now(), trail: [], done: false, bucket: flight.bucket, hue: 0, onLand, hit: 0 };
    this.balls.push(ball);
    this.launchAt = performance.now();
    return ball;
  }

  /** a ball landed: flash the bucket, float the multiplier, burst coins on big hits */
  private land(b: Ball, now: number) {
    const x = this.table[b.bucket] ?? 0;
    this.bucketHit.set(b.bucket, now);
    const big = x >= 10;
    this.pops.push({ k: b.bucket, x: b.bucket - this.rows / 2, text: `${fmtX(x)}×`, t0: now, big });
    if (this.pops.length > 12) this.pops.shift();
    if (x >= 5 && !this.reduced) {
      const g = this.geo();
      const bx = g.cx + (b.bucket - g.n / 2) * g.s;
      const by = g.bucketY;
      const count = big ? 46 : 18;
      for (let i = 0; i < count; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
        const v = (big ? 9 : 6) * (0.5 + Math.random()) * g.s;
        this.bursts.push({ x: bx, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.9 + Math.random() * 0.7, size: g.s * (0.14 + Math.random() * 0.14), kind: Math.random() < 0.7 ? 0 : 1, spin: Math.random() * 6 });
      }
      this.cheerUntil = now + (big ? 2600 : 1400);
    }
    b.onLand(b.bucket);
  }

  // ------------------------------------------------------------------ drawing
  private draw(now: number) {
    const c = this.c;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    this.background(now);
    const g = this.geo();
    this.frame(g, now);
    this.mascotDraw(g, now);
    this.launcherDraw(g, now);
    this.pegs(g, now);
    this.ballsDraw(g, now);
    this.buckets(g, now);
    this.popsDraw(g, now);
    this.burstsDraw(now);
  }

  private background(now: number) {
    const c = this.c, w = this.w, h = this.h;
    if (this.backdrop) {
      const im = this.backdrop;
      const k = Math.max(w / im.naturalWidth, h / im.naturalHeight);
      const dw = im.naturalWidth * k, dh = im.naturalHeight * k;
      c.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
      const v = c.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.2, w / 2, h * 0.55, Math.max(w, h) * 0.75);
      v.addColorStop(0, 'rgba(10,6,24,0.25)');
      v.addColorStop(1, 'rgba(6,3,16,0.72)');
      c.fillStyle = v;
      c.fillRect(0, 0, w, h);
      return;
    }
    // deep violet base, two slow soft colour fields, a light behind the board and a vignette (no stars)
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1b1040');
    bg.addColorStop(0.5, '#130b2c');
    bg.addColorStop(1, '#0a0619');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    const t = now / 1000;
    const field = (x: number, y: number, rx: number, ry: number, col: string) => {
      c.save();
      c.translate(x, y);
      c.scale(1, ry / rx);
      const gr = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      gr.addColorStop(0, col);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr;
      c.fillRect(-rx, -rx, rx * 2, rx * 2);
      c.restore();
    };
    const m = Math.max(w, h);
    c.globalCompositeOperation = 'lighter';
    field(w * (0.18 + 0.03 * Math.sin(t * 0.13)), h * 0.12, m * 0.55, m * 0.38, 'rgba(110,70,255,0.20)');
    field(w * (0.86 + 0.03 * Math.cos(t * 0.11)), h * 0.38, m * 0.45, m * 0.42, 'rgba(255,70,170,0.13)');
    field(w * 0.5, h * 1.02, m * 0.6, m * 0.22, 'rgba(255,130,70,0.10)');
    c.globalCompositeOperation = 'source-over';
    // fine diagonal sheen so large flat areas don't band
    const sheen = c.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, 'rgba(255,255,255,0.025)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.02)');
    c.fillStyle = sheen;
    c.fillRect(0, 0, w, h);
    const vig = c.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.35, w / 2, h * 0.5, m * 0.8);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,2,12,0.55)');
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);
  }

  /** no outline: a soft light behind the pegs and a warm glow along the bucket row anchor the board */
  private frame(g: ReturnType<Board['geo']>, now: number) {
    const c = this.c;
    const midY = g.y0 + (g.n - 1) * g.s * 0.55;
    const span = (g.n / 2 + 1) * g.s;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const halo = c.createRadialGradient(g.cx, midY, 0, g.cx, midY, span * 1.15);
    const pulse = 0.85 + 0.15 * Math.sin(now / 1400);
    halo.addColorStop(0, `rgba(110,70,255,${0.13 * pulse})`);
    halo.addColorStop(0.6, `rgba(90,50,200,${0.05 * pulse})`);
    halo.addColorStop(1, 'rgba(60,30,160,0)');
    c.fillStyle = halo;
    c.fillRect(g.cx - span * 1.2, midY - span * 1.2, span * 2.4, span * 2.4);
    // warm floor light under the buckets
    const fy = g.bucketY + g.bucketH;
    c.translate(g.cx, fy);
    c.scale(1, 0.18);
    const floor = c.createRadialGradient(0, 0, 0, 0, 0, span);
    floor.addColorStop(0, 'rgba(255,120,90,0.22)');
    floor.addColorStop(0.5, 'rgba(255,60,140,0.08)');
    floor.addColorStop(1, 'rgba(255,60,140,0)');
    c.fillStyle = floor;
    c.fillRect(-span, -span, span * 2, span * 2);
    c.restore();
  }

  private launcherDraw(g: ReturnType<Board['geo']>, now: number) {
    const c = this.c;
    const k = Math.max(0, 1 - (now - this.launchAt) / 320);
    const y = g.y0 - g.s * 1.05;
    if (this.launcher) {
      const size = g.s * 2.2;
      c.drawImage(this.launcher, g.cx - size / 2, y - size * 0.8 + k * g.s * 0.12, size, size);
      return;
    }
    // no dropper by default (like the reference games): the ball simply appears above the top pegs
  }

  private mascotDraw(g: ReturnType<Board['geo']>, now: number) {
    if (!this.mascot) return;
    const c = this.c;
    // room beside the triangle's top corners
    const room = this.w / 2 - (g.s * 2.2);
    const size = Math.min(room * 0.8, this.h * 0.42, 340);
    if (size < 90) return;
    const cheer = now < this.cheerUntil;
    const im = cheer ? this.mascot.cheer : this.mascot.idle;
    const bob = cheer ? Math.abs(Math.sin(now / 140)) * size * 0.06 : Math.sin(now / 700) * size * 0.015;
    const x = this.w - size - Math.max(10, (room - size) * 0.35);
    const y = g.y0 + g.s * 1.2 - bob;
    c.drawImage(im, x, y, size, size);
  }

  private pegs(g: ReturnType<Board['geo']>, now: number) {
    const c = this.c;
    const appear = (now - this.layoutAt) / 1000;
    for (let i = 0; i < g.n; i++) {
      const y = g.y0 + i * g.s;
      const a = Math.min(1, Math.max(0, (appear - i * 0.025) / 0.25));
      if (a <= 0) continue;
      for (let j = 0; j < i + 3; j++) {
        const x = g.cx + (j - (i + 2) / 2) * g.s;
        const hit = this.pegHit.get(`${i}:${j}`);
        const e = hit !== undefined ? Math.max(0, 1 - (now - hit) / 420) : 0;
        const r = g.pegR * (a < 1 ? 0.4 + 0.6 * a : 1) * (1 + e * 0.35);
        if (e > 0) {
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = e;
          const gr = g.s * 0.75;
          c.drawImage(this.glowSpr, x - gr, y - gr, gr * 2, gr * 2);
          // ripple
          c.globalAlpha = e * 0.7;
          c.strokeStyle = 'rgba(255,150,220,0.9)';
          c.lineWidth = 1.2;
          c.beginPath();
          c.arc(x, y, g.pegR + (1 - e) * g.s * 0.45, 0, Math.PI * 2);
          c.stroke();
          c.globalAlpha = 1;
          c.globalCompositeOperation = 'source-over';
        }
        c.globalAlpha = a * 0.5;
        c.fillStyle = 'rgba(6,2,18,0.9)';
        c.beginPath();
        c.arc(x + r * 0.25, y + r * 0.45, r * 1.05, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = a;
        c.drawImage(this.pegSpr, x - r * 1.25, y - r * 1.25, r * 2.5, r * 2.5);
        c.globalAlpha = 1;
      }
    }
  }

  private ballsDraw(g: ReturnType<Board['geo']>, now: number) {
    const c = this.c;
    const toPx = (x: number, y: number) => ({ x: g.cx + x * g.s, y: g.y0 + y * g.s });
    for (const b of this.balls) {
      const t = (now - b.t0) / 1000;
      const p = sample(b.flight, t);
      // flash every peg touched by now
      const hits = b.flight.hits;
      while (b.hit < hits.length && hits[b.hit]!.t <= t) {
        const h = hits[b.hit]!;
        this.pegHit.set(`${h.row}:${h.peg}`, now);
        this.onPeg(h.row, this.rows);
        b.hit++;
      }
      const px = toPx(p.x, p.y);
      b.trail.push(px);
      if (b.trail.length > 7) b.trail.shift();
      if (p.done && !b.done) {
        b.done = true;
        this.land(b, now);
      }
    }
    this.balls = this.balls.filter((b) => !b.done);
    c.globalCompositeOperation = 'lighter';
    for (const b of this.balls) {
      b.trail.forEach((q, i) => {
        const u = (i + 1) / b.trail.length;
        const r = g.ballR * (0.4 + 0.6 * u);
        c.globalAlpha = u * 0.22;
        c.drawImage(this.glowSpr, q.x - r * 1.6, q.y - r * 1.6, r * 3.2, r * 3.2);
      });
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    for (const b of this.balls) {
      const q = b.trail[b.trail.length - 1];
      if (!q) continue;
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.55;
      const gr = g.ballR * 2.6;
      c.drawImage(this.glowSpr, q.x - gr, q.y - gr, gr * 2, gr * 2);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      const r = g.ballR;
      c.globalAlpha = Math.min(1, (now - b.t0) / 90);
      c.drawImage(this.ballSpr, q.x - r, q.y - r, r * 2, r * 2);
      c.globalAlpha = 1;
    }
  }

  private buckets(g: ReturnType<Board['geo']>, now: number) {
    const c = this.c;
    const n = g.n;
    const bw = g.s * 0.9;
    const appear = (now - this.layoutAt) / 1000;
    const fs = Math.max(7.5, Math.min(g.s * 0.33, 15));
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let k = 0; k <= n; k++) {
      const x = g.cx + (k - n / 2) * g.s;
      const a = Math.min(1, Math.max(0, (appear - 0.2 - Math.abs(k - n / 2) * 0.02) / 0.3));
      if (a <= 0) continue;
      const hit = this.bucketHit.get(k);
      const ht = hit !== undefined ? (now - hit) / 1000 : 9;
      // press down then spring back
      const press = ht < 0.5 ? Math.sin(Math.min(1, ht / 0.5) * Math.PI) * Math.exp(-ht * 3) * g.bucketH * 0.32 : 0;
      const flash = Math.max(0, 1 - ht / 0.6);
      const col = bucketRgb(k, n);
      const dark = col.map((v) => Math.round(v * 0.55));
      const y = g.bucketY + press;
      const h = g.bucketH;
      const rr = Math.min(6, g.s * 0.16);
      c.globalAlpha = a;
      // lip (3D bottom edge)
      c.fillStyle = rgb(dark);
      this.rrect(x - bw / 2, y + h * 0.16, bw, h, rr);
      c.fill();
      const face = c.createLinearGradient(0, y, 0, y + h);
      face.addColorStop(0, rgb(mix(col, [255, 255, 255], 0.28 + flash * 0.5)));
      face.addColorStop(1, rgb(mix(col, [0, 0, 0], 0.08)));
      c.fillStyle = face;
      if (flash > 0) {
        c.shadowColor = rgb(col, 0.9);
        c.shadowBlur = g.s * 1.2 * flash;
      }
      this.rrect(x - bw / 2, y, bw, h, rr);
      c.fill();
      c.shadowBlur = 0;
      // gloss
      c.fillStyle = 'rgba(255,255,255,0.18)';
      this.rrect(x - bw / 2 + 1.5, y + 1.5, bw - 3, h * 0.38, rr * 0.8);
      c.fill();
      const x$ = this.table[k];
      if (x$ !== undefined) {
        c.fillStyle = 'rgba(40,8,20,0.92)';
        const label = fmtX(x$) + (bw > 30 ? '×' : '');
        let f = fs;
        c.font = `800 ${f}px "Outfit Variable", Outfit, system-ui, sans-serif`;
        while (f > 6 && c.measureText(label).width > bw - 3) {
          f -= 0.5;
          c.font = `800 ${f}px "Outfit Variable", Outfit, system-ui, sans-serif`;
        }
        c.fillText(label, x, y + h * 0.53);
      }
      c.globalAlpha = 1;
    }
  }

  private popsDraw(g: ReturnType<Board['geo']>, now: number) {
    const c = this.c;
    this.pops = this.pops.filter((p) => now - p.t0 < 1100);
    for (const p of this.pops) {
      const u = (now - p.t0) / 1100;
      const x = g.cx + p.x * g.s;
      const y = g.bucketY - g.s * 0.2 - u * g.s * (p.big ? 2.6 : 1.6);
      const size = Math.max(11, g.s * (p.big ? 0.62 : 0.4)) * (u < 0.15 ? 0.6 + (u / 0.15) * 0.4 : 1);
      c.globalAlpha = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
      c.font = `800 ${size}px "Outfit Variable", Outfit, system-ui, sans-serif`;
      c.textAlign = 'center';
      c.lineJoin = 'round';
      c.lineWidth = Math.max(3, size * 0.16);
      c.strokeStyle = 'rgba(20,6,30,0.85)';
      c.strokeText(p.text, x, y);
      c.fillStyle = p.big ? '#ffd23a' : rgb(bucketRgb(p.k, g.n));
      c.fillText(p.text, x, y);
      c.globalAlpha = 1;
    }
  }

  private burstsDraw(now: number) {
    const c = this.c;
    const dt = 1 / 60;
    this.bursts = this.bursts.filter((b) => b.life < b.max);
    for (const b of this.bursts) {
      b.life += dt;
      b.vy += 900 * dt * (b.size / 10);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= 0.985;
      const a = 1 - b.life / b.max;
      c.globalAlpha = Math.min(1, a * 1.4);
      if (b.kind === 0) {
        const squash = Math.abs(Math.cos(b.spin + b.life * 9));
        c.drawImage(this.coinSpr, b.x - b.size, b.y - b.size * squash, b.size * 2, b.size * 2 * Math.max(0.15, squash));
      } else {
        c.globalCompositeOperation = 'lighter';
        const r = b.size * 1.4;
        c.drawImage(this.glowSpr, b.x - r, b.y - r, r * 2, r * 2);
        c.globalCompositeOperation = 'source-over';
      }
    }
    c.globalAlpha = 1;
    void now;
  }

  private rrect(x: number, y: number, w: number, h: number, r: number) {
    const c = this.c;
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
}
