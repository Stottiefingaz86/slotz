/**
 * Plinko board renderer (canvas 2D).
 *
 * Geometry: row i (0-based) has i + 3 pegs spaced s apart; the last row's n + 1 gaps are the
 * buckets. A ball that has gone right r times so far sits on peg r + 1 of the next row, so a
 * path of bits maps exactly onto pegs and buckets. The ball flies between peg contacts on
 * gravity arcs with a small random bounce and contact offset, so the result (already settled
 * by the platform) plays out like real physics.
 */

export type Ball = {
  id: number;
  dirs: number[];
  /** precomputed flight: contact points in board units (x in pegs from centre, y in rows) */
  segs: Seg[];
  t0: number;
  trail: { x: number; y: number }[];
  done: boolean;
  bucket: number;
  hue: number;
  onLand: (bucket: number) => void;
  /** pegs already flashed */
  hit: number;
};
type Seg = { x0: number; y0: number; x1: number; y1: number; vy: number; dur: number; peg?: [number, number] };
type Burst = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; kind: 0 | 1; spin: number };
type Pop = { k: number; x: number; text: string; t0: number; big: boolean };

/** gravity and bounce in board units (1 = peg spacing) per second */
const G = 82;
const BOUNCE: [number, number] = [2.4, 4.4];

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
  private pegHit = new Map<string, number>();
  private bucketHit = new Map<number, number>();
  private layoutAt = -1e9;
  private launchAt = -1e9;
  private insetTop = 0;
  private insetBottom = 0;
  private nextId = 1;
  private stars: { x: number; y: number; r: number; p: number }[] = [];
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
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 140; i++) this.stars.push({ x: rnd(), y: rnd(), r: 0.4 + rnd() * 1.3, p: rnd() * 6.28 });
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
    // n rows + launcher (≈1.6) + buckets (≈1.3)
    const s = Math.min(availW / (n + 2), availH / (n + 1.9));
    const totalH = s * (n + 1.9);
    const y0 = top + (availH - totalH) / 2 + s * 1.35;
    return {
      s, n, cx: this.w / 2, y0,
      pegR: Math.max(2, s * 0.115),
      ballR: Math.max(3.2, s * 0.24),
      bucketY: y0 + (n - 1) * s + s * 0.62,
      bucketH: s * 0.78,
    };
  }

  /** add a ball for a settled path; onLand fires as it drops into its bucket */
  drop(dirs: number[], onLand: (bucket: number) => void) {
    const n = dirs.length;
    const segs: Seg[] = [];
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    // spawn a little above row 0, centre, with a tiny wobble so stacked balls don't overlap
    let x = rnd(-0.05, 0.05);
    let y = -1.05;
    let r = 0;
    const contact = (row: number, rights: number) => ({ x: rights + 1 - (row + 2) / 2 + rnd(-0.07, 0.07), y: row - 0.36 });
    let p = contact(0, 0);
    segs.push(this.arc(x, y, p.x, p.y, 0, [0, 1]));
    x = p.x;
    y = p.y;
    for (let i = 0; i < n; i++) {
      r += dirs[i]!;
      if (i + 1 < n) {
        p = contact(i + 1, r);
        segs.push(this.arc(x, y, p.x, p.y, rnd(...BOUNCE), [i + 1, r + 1]));
      } else {
        // into the bucket mouth
        const bx = r - n / 2 + rnd(-0.12, 0.12);
        segs.push(this.arc(x, y, bx, n - 1 + 0.6, rnd(...BOUNCE)));
      }
      x = p.x;
      y = p.y;
    }
    const ball: Ball = { id: this.nextId++, dirs, segs, t0: performance.now(), trail: [], done: false, bucket: r, hue: 0, onLand, hit: 0 };
    this.balls.push(ball);
    this.launchAt = performance.now();
    return ball;
  }

  private arc(x0: number, y0: number, x1: number, y1: number, bounce: number, peg?: [number, number]): Seg {
    const dy = y1 - y0;
    const vy = -bounce;
    const dur = (-vy + Math.sqrt(vy * vy + 2 * G * dy)) / G;
    return { x0, y0, x1, y1, vy, dur, peg };
  }

  /** where a ball is t seconds into its flight (board units), and which segment */
  private pos(b: Ball, t: number) {
    let acc = 0;
    for (let i = 0; i < b.segs.length; i++) {
      const s = b.segs[i]!;
      if (t <= acc + s.dur) {
        const u = t - acc;
        // a peg kicks the ball sideways at once, so the sideways move is front-loaded (it clears the peg it hit)
        const k = u / s.dur;
        const side = s.peg || i > 0 ? 1 - Math.pow(1 - k, 2.2) : k;
        return { x: s.x0 + (s.x1 - s.x0) * side, y: s.y0 + s.vy * u + 0.5 * G * u * u, seg: i, done: false };
      }
      acc += s.dur;
    }
    const last = b.segs[b.segs.length - 1]!;
    return { x: last.x1, y: last.y1, seg: b.segs.length, done: true };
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
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1a0f3a');
    bg.addColorStop(0.55, '#120a28');
    bg.addColorStop(1, '#0b0618');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    // drifting aurora blobs
    const t = now / 1000;
    const blob = (x: number, y: number, r: number, col: string) => {
      const gr = c.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, col);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    };
    c.globalCompositeOperation = 'lighter';
    blob(w * (0.2 + 0.05 * Math.sin(t * 0.21)), h * (0.25 + 0.04 * Math.cos(t * 0.17)), Math.max(w, h) * 0.5, 'rgba(120,60,255,0.16)');
    blob(w * (0.82 + 0.04 * Math.cos(t * 0.19)), h * (0.35 + 0.05 * Math.sin(t * 0.23)), Math.max(w, h) * 0.45, 'rgba(255,60,170,0.12)');
    blob(w * 0.5, h * 1.05, Math.max(w, h) * 0.6, 'rgba(255,140,60,0.08)');
    for (const s of this.stars) {
      const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.3 + s.p));
      c.fillStyle = `rgba(255,255,255,${a})`;
      c.beginPath();
      c.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  }

  /** the board's glass triangle with a glowing violet → pink edge */
  private frame(g: ReturnType<Board['geo']>, now: number) {
    const c = this.c;
    const pad = g.s * 0.9;
    const topY = g.y0 - g.s * 0.9;
    const botY = g.bucketY + g.bucketH + g.s * 0.35;
    const topHalf = g.s * 1.5 + pad * 0.4;
    const botHalf = (g.n / 2 + 0.5) * g.s + pad * 0.55;
    c.save();
    c.beginPath();
    const r = g.s * 0.6;
    c.moveTo(g.cx - topHalf + r, topY);
    c.lineTo(g.cx + topHalf - r, topY);
    c.quadraticCurveTo(g.cx + topHalf, topY, g.cx + topHalf + r * 0.4, topY + r);
    c.lineTo(g.cx + botHalf, botY - r);
    c.quadraticCurveTo(g.cx + botHalf + r * 0.2, botY, g.cx + botHalf - r, botY);
    c.lineTo(g.cx - botHalf + r, botY);
    c.quadraticCurveTo(g.cx - botHalf - r * 0.2, botY, g.cx - botHalf, botY - r);
    c.lineTo(g.cx - topHalf - r * 0.4, topY + r);
    c.quadraticCurveTo(g.cx - topHalf, topY, g.cx - topHalf + r, topY);
    c.closePath();
    const fill = c.createLinearGradient(0, topY, 0, botY);
    fill.addColorStop(0, 'rgba(40,24,90,0.35)');
    fill.addColorStop(1, 'rgba(20,10,46,0.55)');
    c.fillStyle = fill;
    c.fill();
    const edge = c.createLinearGradient(g.cx - botHalf, 0, g.cx + botHalf, 0);
    const pulse = 0.75 + 0.25 * Math.sin(now / 900);
    edge.addColorStop(0, `rgba(123,92,255,${0.9 * pulse})`);
    edge.addColorStop(0.5, `rgba(255,95,162,${0.95 * pulse})`);
    edge.addColorStop(1, `rgba(123,92,255,${0.9 * pulse})`);
    c.strokeStyle = edge;
    c.lineWidth = Math.max(1.5, g.s * 0.06);
    c.shadowColor = 'rgba(200,90,255,0.8)';
    c.shadowBlur = g.s * 0.7;
    c.stroke();
    c.shadowBlur = 0;
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.stroke();
    c.restore();
  }

  private launcherDraw(g: ReturnType<Board['geo']>, now: number) {
    const c = this.c;
    const k = Math.max(0, 1 - (now - this.launchAt) / 260);
    const y = g.y0 - g.s * 1.25;
    if (this.launcher) {
      const size = g.s * 2.2;
      c.drawImage(this.launcher, g.cx - size / 2, y - size * 0.72 + k * g.s * 0.12, size, size);
      return;
    }
    const wTop = g.s * 1.25, wBot = g.s * 0.55, hgt = g.s * 0.7;
    const yt = y - hgt * 0.6 + k * g.s * 0.1;
    c.save();
    c.beginPath();
    c.moveTo(g.cx - wTop / 2, yt);
    c.lineTo(g.cx + wTop / 2, yt);
    c.lineTo(g.cx + wBot / 2, yt + hgt);
    c.lineTo(g.cx - wBot / 2, yt + hgt);
    c.closePath();
    const f = c.createLinearGradient(0, yt, 0, yt + hgt);
    f.addColorStop(0, '#8a6bff');
    f.addColorStop(1, '#4a2bb0');
    c.fillStyle = f;
    c.shadowColor = `rgba(255,95,162,${0.5 + k * 0.5})`;
    c.shadowBlur = g.s * (0.5 + k);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 1;
    c.stroke();
    // glowing mouth
    c.globalCompositeOperation = 'lighter';
    const m = g.s * (0.5 + k * 0.6);
    c.globalAlpha = 0.6 + k * 0.4;
    c.drawImage(this.glowSpr, g.cx - m, yt + hgt - m, m * 2, m * 2);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.restore();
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
      const p = this.pos(b, t);
      // flash every peg reached since last frame
      while (b.hit < Math.min(p.seg, b.segs.length)) {
        const peg = b.segs[b.hit]!.peg;
        if (peg) this.pegHit.set(`${peg[0]}:${peg[1]}`, now);
        b.hit++;
      }
      const px = toPx(p.x, p.y);
      b.trail.push(px);
      if (b.trail.length > 9) b.trail.shift();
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
      c.drawImage(this.ballSpr, q.x - r, q.y - r, r * 2, r * 2);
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
