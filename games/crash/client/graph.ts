/**
 * Crash stage: a sky that climbs with the multiplier (dusk skyline → clouds → night → space),
 * parallax cloud layers with depth blur, a jet at the tip of a glowing curve with a contrail,
 * and a fireball + smoke at the crash. Canvas 2D; soft layers are pre-rendered once.
 */
import { K } from '../../../packages/platform/src/crash.js';

export type Phase = 'betting' | 'running' | 'crashed';
export interface Frame {
  phase: Phase;
  t: number;
  m: number;
  countdown: number;
  secondsLeft: number;
  marks: { x: number; label: string; tier?: string; level?: string }[];
  /** artwork renders (lobby tile): no axes, no numbers */
  bare?: boolean;
  /** artwork renders: make the hero bigger */
  heroScale?: number;
}

/** VIP tier colours (light, dark, text), as in the lobby's VIP Club */
const TIER_COL: Record<string, [string, string, string]> = {
  bronze: ['#ffc08e', '#b24c1c', '#f0874a'], silver: ['#f4f7fa', '#8d99a5', '#c9d3dc'], gold: ['#ffe08a', '#c98a1c', '#f0c05a'],
  platinum: ['#e6fbff', '#6fb9cf', '#a9e2f0'], diamond: ['#b9d3ff', '#3f6cf0', '#7ea6ff'], black: ['#f1f3f6', '#15181c', '#d9dee4'], obsidian: ['#d9c9ff', '#6a3df0', '#b39bff'],
};
/** the brand mark painted in a tier's gradient (the lobby's VIP badge), drawn once per tier */
const MARK = new Image();
MARK.src = '/brand/raw-casino-rc.png';
const marks = new Map<string, { canvas: HTMLCanvasElement; complete: boolean }>();
function tierMark(tier: string) {
  let m = marks.get(tier);
  if (m?.complete) return m;
  if (!m) marks.set(tier, (m = { canvas: document.createElement('canvas'), complete: false }));
  if (!MARK.complete || !MARK.naturalWidth) return m;
  const S = 72, cv = m.canvas, g = cv.getContext('2d')!;
  cv.width = cv.height = S;
  const k = Math.min(S / MARK.naturalWidth, S / MARK.naturalHeight);
  const w = MARK.naturalWidth * k, h = MARK.naturalHeight * k;
  g.drawImage(MARK, (S - w) / 2, (S - h) / 2, w, h);
  g.globalCompositeOperation = 'source-in';
  const T = TIER_COL[tier] ?? TIER_COL.bronze!;
  const gr = g.createLinearGradient(0, 0, S * 0.4, S);
  gr.addColorStop(0, T[0]);
  gr.addColorStop(1, T[1]);
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  m.complete = true;
  return m;
}

type Cloud = { x: number; y: number; s: number; layer: number; img: number; drift: number };
type Puff = { x: number; y: number; vx: number; vy: number; r: number; grow: number; life: number; max: number; kind: 'fire' | 'smoke' | 'spark' | 'trail' };

/** the brand accent (white-label), read from the page's CSS and refreshed now and then */
let violetAt = 0;
let violetVal = '#7b5cff';
const violet = () => {
  const now = performance.now();
  if (now - violetAt > 1000) {
    violetAt = now;
    violetVal = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#7b5cff';
  }
  return violetVal;
};
const PINK = '#ff5fa2';
const GOLD = '#ffd23a';
const RED = '#ff4d6d';
const GREEN = '#3ee08f';

/** sky colours at altitude 0 (dusk), 0.35 (evening), 0.7 (night), 1 (space): top, middle, horizon */
const SKY: [number, [string, string, string]][] = [
  [0, ['#22194f', '#5b2f86', '#f27a5e']],
  [0.35, ['#120f3a', '#33246e', '#8a4fb0']],
  [0.7, ['#070a22', '#141a4a', '#3a2a7a']],
  [1, ['#02030a', '#070921', '#151238']],
];
const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: string, b: string, t: number) => {
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i]! - v) * t)).join(',')})`;
};
function skyAt(alt: number) {
  for (let i = 1; i < SKY.length; i++) {
    const [a0, c0] = SKY[i - 1]!, [a1, c1] = SKY[i]!;
    if (alt <= a1) {
      const t = (alt - a0) / (a1 - a0);
      return c0.map((c, j) => mix(c, c1[j]!, t));
    }
  }
  return SKY[SKY.length - 1]![1].map((c) => mix(c, c, 0));
}

/** a soft cloud sprite: many overlapping radial puffs (no canvas filter needed, so Safari matches) */
function cloudSprite(w: number, h: number, tint: string, soft: number, seed: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const n = 30;
  for (let i = 0; i < n; i++) {
    const u = r();
    const px = w * (0.22 + 0.56 * u);
    const py = h * (0.56 + 0.12 * (r() - 0.5)) - h * 0.14 * Math.sin(Math.PI * u) * r();
    // puffs stay inside the sprite, so no edge ever cuts one off
    const room = Math.min(px, w - px, py, h - py) / (1 + soft);
    const pr = Math.min(room, h * (0.14 + 0.16 * r()) * (1 - 0.5 * Math.abs(u - 0.5)));
    const g = c.createRadialGradient(px, py, pr * (1 - soft), px, py, pr * (1 + soft));
    g.addColorStop(0, tint);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(px, py, pr * (1 + soft), 0, Math.PI * 2);
    c.fill();
  }
  // shade the underside
  c.globalCompositeOperation = 'source-atop';
  const sh = c.createLinearGradient(0, h * 0.35, 0, h);
  sh.addColorStop(0, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(40,20,90,0.45)');
  c.fillStyle = sh;
  c.fillRect(0, 0, w, h);
  return cv;
}

/** the jet, drawn once at high resolution, nose pointing right; returns sprite + its pixel scale */
function jetSprite() {
  const S = 3;
  const cv = document.createElement('canvas');
  cv.width = 150 * S;
  cv.height = 70 * S;
  const c = cv.getContext('2d')!;
  c.scale(S, S);
  c.translate(66, 36);
  // far wing (behind fuselage)
  let g = c.createLinearGradient(0, -30, 0, 0);
  g.addColorStop(0, '#4a33c9');
  g.addColorStop(1, '#6b51f0');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(4, -4); c.lineTo(-18, -30); c.lineTo(-28, -30); c.lineTo(-14, -4); c.closePath();
  c.fill();
  // tail fin
  g = c.createLinearGradient(-50, -28, -36, 0);
  g.addColorStop(0, '#ff5fa2');
  g.addColorStop(1, violet());
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-40, -3); c.lineTo(-56, -27); c.lineTo(-47, -27); c.lineTo(-28, -3); c.closePath();
  c.fill();
  // fuselage
  g = c.createLinearGradient(0, -10, 0, 10);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, '#e7e3ff');
  g.addColorStop(1, '#9b92d6');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(62, 2);
  c.bezierCurveTo(56, -9, 30, -10, 0, -9);
  c.lineTo(-44, -6);
  c.bezierCurveTo(-54, -5, -58, 2, -50, 5);
  c.lineTo(0, 9);
  c.bezierCurveTo(30, 10, 54, 9, 62, 2);
  c.closePath();
  c.fill();
  // livery stripe
  c.save();
  c.clip();
  g = c.createLinearGradient(-50, 0, 60, 0);
  g.addColorStop(0, '#ff5fa2');
  g.addColorStop(1, violet());
  c.fillStyle = g;
  c.fillRect(-60, 2, 130, 3.2);
  c.restore();
  // cockpit glass
  g = c.createLinearGradient(36, -9, 52, -1);
  g.addColorStop(0, '#1b2a6b');
  g.addColorStop(0.5, '#59c8ff');
  g.addColorStop(1, '#d9f6ff');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(34, -7); c.bezierCurveTo(44, -11, 54, -6, 57, -2); c.lineTo(38, -2); c.closePath();
  c.fill();
  // windows
  c.fillStyle = '#2b2366';
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.ellipse(24 - i * 8, -3.2, 1.6, 2, 0, 0, Math.PI * 2);
    c.fill();
  }
  // near wing
  g = c.createLinearGradient(0, 0, -10, 30);
  g.addColorStop(0, '#9a86ff');
  g.addColorStop(1, '#5b40e0');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(10, 3); c.lineTo(-20, 32); c.lineTo(-32, 32); c.lineTo(-12, 3); c.closePath();
  c.fill();
  // engine
  g = c.createLinearGradient(0, 8, 0, 18);
  g.addColorStop(0, '#d9d4ff');
  g.addColorStop(1, '#6d5fc0');
  c.fillStyle = g;
  c.beginPath();
  c.roundRect(-16, 9, 22, 8, 4);
  c.fill();
  // tailplane
  c.fillStyle = '#5b40e0';
  c.beginPath();
  c.moveTo(-40, 3); c.lineTo(-54, 12); c.lineTo(-47, 12); c.lineTo(-30, 3); c.closePath();
  c.fill();
  // rim light on top
  c.strokeStyle = 'rgba(255,255,255,0.8)';
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(56, -5); c.bezierCurveTo(40, -9.5, 20, -9.5, -40, -6.5);
  c.stroke();
  const pad = 24;
  const out = document.createElement('canvas');
  out.width = cv.width + pad * 2 * S;
  out.height = cv.height + pad * 2 * S;
  const o = out.getContext('2d')!;
  o.shadowColor = 'rgba(123,92,255,0.85)';
  o.shadowBlur = 20 * S;
  o.drawImage(cv, pad * S, pad * S);
  return { cv: out, S, ax: 66 + pad, ay: 36 + pad };
}

/** our holo foil, for the countdown bar */
const HOLO = new Image();
HOLO.src = './art/holo.jpg';

export class Graph {
  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private clouds: Cloud[] = [];
  private cloudImgs: HTMLCanvasElement[][] = [];
  private nebula: HTMLCanvasElement;
  private jet = jetSprite();
  private stars: { x: number; y: number; z: number; p: number }[] = [];
  private puffs: Puff[] = [];
  private angS = -0.3;
  /** painted backdrop (canyon + moon); when set it replaces the code-drawn sky, sun and skyline */
  private bg?: HTMLImageElement;
  setBackdrop(img: HTMLImageElement) {
    this.bg = img;
  }
  /** nearer painted layer (canyon spires, transparent sky): moves faster than the backdrop */
  private mid?: HTMLImageElement;
  setMidground(img: HTMLImageElement) {
    this.mid = img;
  }

  /** painted deep space behind everything; the backdrop's top fades into it */
  private space?: HTMLImageElement;
  private bgFaded?: HTMLCanvasElement;
  setSpace(img: HTMLImageElement) {
    this.space = img;
  }
  /** painted explosion burst for the crash */
  private boom?: HTMLImageElement;
  private boomAt = -1;
  private punch = 0;
  private debris: { x: number; y: number; vx: number; vy: number; rot: number; vr: number; s: number; life: number; col: string }[] = [];
  private boomPos = { x: 0, y: 0 };
  setExplosion(img: HTMLImageElement) {
    this.boom = img;
  }
  /** fire particles: soft additive sprites in five temperatures (white-hot → violet smoke) */
  private fire: { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; spin: number }[] = [];
  private fireSprites = ['255,252,235', '255,214,110', '255,138,60', '255,72,140', '140,80,255'].map((rgb) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const c = cv.getContext('2d')!;
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${rgb},1)`);
    g.addColorStop(0.35, `rgba(${rgb},0.55)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return cv;
  });

  /** cash-out moment: shockwave rings + coin burst at the cash-out point on the curve */
  private cash: { x: number; at: number } | null = null;
  private coins: { x: number; y: number; vx: number; vy: number; r: number; spin: number; life: number; max: number; glint: boolean }[] = [];
  private pulse = 0;
  private lastMilestone = 0;
  celebrate(x: number) {
    this.cash = { x, at: performance.now() };
  }

  /** painted hero (rocket), nose pointing right; nozzle = fraction of its width from the left */
  private hero?: { img: HTMLImageElement; nozzle: number };
  setHero(img: HTMLImageElement, nozzle = 0.14) {
    this.hero = { img, nozzle };
  }
  /** hero width on screen */
  private heroBoost = 1;
  private heroW() {
    return Math.max(84, Math.min(176, this.w * 0.13)) * this.heroBoost;
  }
  /** distance from the hero's centre back to its nozzle */
  private tailDist() {
    const k = Math.max(0.55, Math.min(1, this.w / 900));
    return this.hero ? (0.5 - this.hero.nozzle) * this.heroW() : 62 * k;
  }

  /** closest painted layer (soft-focus boulders): fastest of all */
  private near?: HTMLImageElement;
  setForeground(img: HTMLImageElement) {
    this.near = img;
  }

  private foreground(now: number) {
    const img = this.near;
    if (!img?.complete || !img.naturalWidth) return;
    const c = this.ctx;
    const sc = Math.max(this.w / img.naturalWidth, (this.h * 0.8) / img.naturalHeight) * 1.12;
    const dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
    const y = this.h - dh * 0.95 + this.alt * this.h * 4.2;
    if (y > this.h) return;
    const sway = this.reduced ? 0 : Math.sin(now / 5000) * this.w * 0.04;
    c.drawImage(img, (this.w - dw) / 2 - sway, y, dw, dh);
  }

  private midground(now: number) {
    const img = this.mid;
    if (!img?.complete || !img.naturalWidth) return;
    const c = this.ctx;
    const sc = Math.max(this.w / img.naturalWidth, (this.h * 0.75) / img.naturalHeight) * 1.08;
    const dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
    const y = this.h - dh * 0.92 + this.alt * this.h * 2.6;
    if (y > this.h) return;
    const sway = this.reduced ? 0 : Math.sin(now / 6000) * this.w * 0.025;
    c.drawImage(img, (this.w - dw) / 2 + sway, y, dw, dh);
  }
  private shake = 0;
  private flash = 0;
  private last = performance.now();
  private crashedAt = -1;
  private fall = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0 };
  private scroll = 0;
  private alt = 0;
  private view = { xMax: 10_000, yMax: 2 };
  reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    // three depths of cloud: far (small, sharp), mid, near (big, very soft = depth blur)
    const tints = ['rgba(255,214,230,0.9)', 'rgba(236,226,255,0.85)', 'rgba(255,255,255,0.75)'];
    for (let l = 0; l < 3; l++) this.cloudImgs.push([0, 1, 2].map((i) => cloudSprite(360 + l * 120, 150 + l * 50, tints[l]!, 0.35 + l * 0.3, 7 + l * 31 + i * 101)));
    for (let i = 0; i < 16; i++) this.clouds.push(this.newCloud(i % 3, Math.random() * 1.4));
    for (let i = 0; i < 160; i++) this.stars.push({ x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.8, p: Math.random() * 6.28 });
    this.nebula = this.makeNebula();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  private newCloud(layer: number, x = 1.1 + Math.random() * 0.4): Cloud {
    return { x, y: 0.15 + Math.random() * 0.75, s: 0.6 + Math.random() * 0.6, layer, img: Math.floor(Math.random() * 3), drift: 0.6 + Math.random() * 0.8 };
  }

  private makeNebula() {
    const cv = document.createElement('canvas');
    cv.width = 640;
    cv.height = 400;
    const c = cv.getContext('2d')!;
    const blobs: [number, number, number, string][] = [
      [180, 160, 200, 'rgba(123,92,255,0.55)'], [380, 220, 230, 'rgba(255,95,162,0.40)'], [520, 120, 170, 'rgba(80,200,255,0.35)'], [300, 90, 140, 'rgba(160,120,255,0.4)'],
    ];
    for (const [x, y, r, col] of blobs) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 640, 400);
    }
    return cv;
  }

  private resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.w = Math.max(1, r.width);
    this.h = Math.max(1, r.height);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  /** screen space taken by the GUI bars (top bar, results strip, dock) */
  private ins = { top: 0, bottom: 0 };
  setInsets(top: number, bottom: number) {
    this.ins = { top, bottom };
  }
  private area() {
    const s = Math.min(1, this.w / 640);
    const left = 52 * s + 10, bottom = 30 * s + 8 + this.ins.bottom, top = 22 + this.ins.top, right = 26;
    return { x: left, y: top, w: this.w - left - right, h: Math.max(60, this.h - top - bottom), s };
  }
  /** vertical centre of the free play area, for the big numbers */
  private midY(f = 0.36) {
    const free = this.h - this.ins.top - this.ins.bottom;
    return this.ins.top + free * f;
  }

  draw(f: Frame) {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.heroBoost = f.heroScale ?? 1;
    const A = this.area();

    // altitude follows the multiplier (eased), speed follows its growth
    const targetAlt = f.phase === 'betting' ? 0 : Math.min(1, Math.log(f.m) / Math.log(60));
    this.alt += (targetAlt - this.alt) * Math.min(1, dt * (f.phase === 'betting' ? 1.5 : 3));
    const speed = f.phase === 'running' ? 0.06 + 0.25 * Math.min(4, Math.log(f.m) + 0.3) : f.phase === 'crashed' ? 0.02 : 0.015;
    if (!this.reduced) this.scroll += speed * dt;

    c.save();
    if (this.punch > 0.001) {
      const k = 1 + 0.06 * this.punch * this.punch;
      c.translate(this.boomPos.x, this.boomPos.y);
      c.scale(k, k);
      c.translate(-this.boomPos.x, -this.boomPos.y);
      this.punch *= Math.pow(0.02, dt);
    }
    if (this.shake > 0 && !this.reduced) {
      c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.9;
      if (this.shake < 0.3) this.shake = 0;
    }
    this.sky(now);
    this.skyline();
    this.midground(now);
    this.foreground(now);
    this.cloudLayers(dt, speed, [0, 1]);

    // view keeps the tip near 80% of the plot
    const target = f.phase === 'betting' ? { xMax: 10_000, yMax: 2 } : { xMax: Math.max(10_000, f.t / 0.8), yMax: Math.max(2, 1 + (f.m - 1) / 0.74) };
    const ease = f.phase === 'betting' ? 1 : Math.min(1, dt * 6);
    this.view.xMax += (target.xMax - this.view.xMax) * ease;
    this.view.yMax += (target.yMax - this.view.yMax) * ease;
    const X = (t: number) => A.x + (t / this.view.xMax) * A.w;
    const Y = (m: number) => A.y + A.h - ((m - 1) / (this.view.yMax - 1)) * A.h;
    if (!f.bare) this.axes(A, X, Y);

    if (f.phase === 'betting') {
      this.crashedAt = -1;
      this.angS = -0.3;
      this.cash = null;
      this.coins = [];
      this.lastMilestone = 0;
      const bob = Math.sin(now / 420) * 2;
      this.drawJet(X(0) + (this.hero ? this.heroW() * 0.45 : 34), Y(1) - (this.hero ? this.heroW() * 0.22 : 16) + bob, -0.12, 0.9, now, false);
      this.cloudLayers(dt, speed, [2]);
      this.countdown(f);
    } else {
      const crashed = f.phase === 'crashed';
      // draw from the continuous curve (the number shown is floored to 0.01, the jet must not step)
      const mc = crashed ? f.m : Math.exp(K * f.t);
      const pts: [number, number][] = [];
      const n = 100;
      for (let i = 0; i <= n; i++) {
        const t = (f.t * i) / n;
        pts.push([X(t), Y(i === n ? mc : Math.exp(K * t))]);
      }
      const [tx, ty] = pts[n]!;
      // area under the curve
      const fill = c.createLinearGradient(0, ty, 0, A.y + A.h);
      fill.addColorStop(0, crashed ? 'rgba(255,77,109,0.22)' : 'rgba(123,92,255,0.24)');
      fill.addColorStop(1, 'rgba(123,92,255,0)');
      c.beginPath();
      c.moveTo(pts[0]![0], A.y + A.h);
      for (const [x, y] of pts) c.lineTo(x, y);
      c.lineTo(tx, A.y + A.h);
      c.closePath();
      c.fillStyle = fill;
      if (!this.bg) c.fill();
      // the line: wide soft bloom, then the core
      const stroke = c.createLinearGradient(A.x, 0, tx, 0);
      stroke.addColorStop(0, crashed ? RED : violet());
      stroke.addColorStop(1, crashed ? RED : f.m > 10 ? GOLD : PINK);
      c.save();
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.strokeStyle = stroke;
      c.globalAlpha = 0.1;
      c.lineWidth = 26 * Math.max(0.7, A.s);
      this.path(pts);
      c.stroke();
      c.globalAlpha = 0.22;
      c.lineWidth = 12 * Math.max(0.7, A.s);
      c.stroke();
      c.globalAlpha = 1;
      c.shadowColor = crashed ? RED : violet();
      c.shadowBlur = 8;
      c.lineWidth = Math.max(3, 5 * A.s);
      this.path(pts);
      c.stroke();
      c.restore();

      for (const mk of f.marks) {
        const t = Math.log(mk.x) / K;
        if (t <= f.t) this.marker(X(t), Y(mk.x), mk.label, mk.tier, mk.level);
      }
      if (this.cash) this.cashFx(X(Math.log(this.cash.x) / K), Y(this.cash.x), now, dt);
      // milestone pulse on the multiplier (2×, 5×, 10×, 25×, 50×, 100×…)
      const ms = [2, 5, 10, 25, 50, 100, 250, 500, 1000].filter((v) => f.m >= v).pop() ?? 0;
      if (!crashed && ms > this.lastMilestone) this.pulse = 1;
      this.lastMilestone = Math.max(this.lastMilestone, ms);

      const dxdt = A.w / this.view.xMax;
      const dydt = (A.h / (this.view.yMax - 1)) * K * mc;
      const raw = Math.max(-0.75, Math.min(0.05, -Math.atan2(dydt, dxdt)));
      this.angS += (raw - this.angS) * Math.min(1, dt * 8);
      const ang = this.angS;
      if (!crashed) {
        this.contrail(f.t, X, Y, ang);
        this.engine(tx, ty, ang, f.m, dt);
        this.drawJet(tx, ty, ang, 1, now, true);
        (window as unknown as { __jet?: number[] }).__jet = [tx, ty, ang, this.view.xMax, this.view.yMax];
      } else {
        if (this.crashedAt < 0) {
          this.crashedAt = now;
          this.boomAt = now;
          this.boomPos = { x: tx, y: ty };
          this.fire = [];
          this.debris = [];
          this.explode(tx, ty, ang);
          this.fall = { x: tx, y: ty, vx: Math.cos(ang) * 90, vy: Math.sin(ang) * 90 - 40, rot: ang, vr: 2.6 };
          this.shake = this.reduced ? 0 : 26;
          this.flash = this.reduced ? 0 : 0.42;
          this.punch = this.reduced ? 0 : 1;
        }
        // the jet tumbles out of the sky trailing smoke
        const F = this.fall;
        F.vy += 260 * dt;
        F.x += F.vx * dt;
        F.y += F.vy * dt;
        F.rot += F.vr * dt;
        if (!this.hero && F.y < this.h + 80) {
          if (!this.reduced && Math.random() < 0.8) this.puffs.push({ x: F.x, y: F.y, vx: (Math.random() - 0.5) * 20, vy: -20, r: 6, grow: 26, life: 0, max: 1.4, kind: 'smoke' });
          this.drawJet(F.x, F.y, F.rot, 1, now, false, true);
        }
      }
      this.updatePuffs(dt);
      if (crashed) this.explosion(now);
      this.cloudLayers(dt, speed, [2]);
      if (!f.bare) this.multiplier(f, crashed);
    }
    c.restore();

    // flash + vignette on top
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,236,220,${this.flash})`;
      c.fillRect(0, 0, this.w, this.h);
      this.flash = Math.max(0, this.flash - dt * 1.8);
    }
    const v = c.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.35, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(5,4,16,0.55)');
    c.fillStyle = v;
    c.fillRect(0, 0, this.w, this.h);
  }

  private path(pts: [number, number][]) {
    const c = this.ctx;
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  }

  // ---------------------------------------------------------------- background
  private sky(now: number) {
    if (this.bg?.complete && this.bg.naturalWidth) return this.paintedSky(now);
    const c = this.ctx;
    const [top, mid, hor] = skyAt(this.alt);
    const g = c.createLinearGradient(0, 0, 0, this.h);
    g.addColorStop(0, top!);
    g.addColorStop(0.55, mid!);
    g.addColorStop(1, hor!);
    c.fillStyle = g;
    c.fillRect(-20, -20, this.w + 40, this.h + 40);

    // setting sun: sinks below the horizon as we climb
    const sunA = Math.max(0, 1 - this.alt * 2.2);
    if (sunA > 0) {
      const sx = this.w * 0.72, sy = this.h * (0.86 + this.alt * 0.9), r = Math.min(this.w, this.h) * 0.16;
      const sg = c.createRadialGradient(sx, sy, 0, sx, sy, r * 3.2);
      sg.addColorStop(0, `rgba(255,214,150,${0.9 * sunA})`);
      sg.addColorStop(0.18, `rgba(255,140,110,${0.55 * sunA})`);
      sg.addColorStop(1, 'rgba(255,95,162,0)');
      c.fillStyle = sg;
      c.fillRect(sx - r * 3.2, sy - r * 3.2, r * 6.4, r * 6.4);
      c.fillStyle = `rgba(255,232,200,${0.95 * sunA})`;
      c.beginPath();
      c.arc(sx, sy, r * 0.42, 0, Math.PI * 2);
      c.fill();
    }

    // stars fade in with altitude; twinkle; streak at speed
    const sa = Math.max(0, Math.min(1, (this.alt - 0.2) / 0.4));
    if (sa > 0) {
      c.fillStyle = '#fff';
      for (const s of this.stars) {
        const x = ((s.x - this.scroll * 0.05 * s.z) % 1 + 1) % 1;
        c.globalAlpha = sa * (0.25 + 0.6 * s.z) * (0.75 + 0.25 * Math.sin(now / 500 + s.p));
        const sz = 0.7 + s.z * 1.3;
        c.fillRect(x * this.w, s.y * this.h * 0.85, sz, sz);
      }
      c.globalAlpha = 1;
    }
    // nebula past ~50×
    const na = Math.max(0, (this.alt - 0.75) / 0.25);
    if (na > 0) {
      c.globalAlpha = na * 0.9;
      c.globalCompositeOperation = 'screen';
      const drift = Math.sin(now / 9000) * 30;
      c.drawImage(this.nebula, -40 + drift, -20, this.w + 80, this.h * 0.9);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
    }
  }

  /**
   * The painted scene, with the camera climbing: the canyon slides down out of view and the
   * sky above the painting continues as deep space (stars and nebula drawn in code).
   */
  private paintedSky(now: number) {
    const c = this.ctx;
    const img = this.bg!;
    const portrait = this.h > this.w;
    const sc = Math.max(this.w / img.naturalWidth, this.h / img.naturalHeight) * 1.12;
    const dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
    // phones: keep the moon in frame
    const fx = portrait ? 0.36 : 0.5;
    const sway = this.reduced ? 0 : Math.sin(now / 9000) * this.w * 0.012;
    const x = Math.min(0, Math.max(this.w - dw, this.w * 0.5 - dw * fx)) + sway;
    const climb = this.alt * this.h * 1.35;
    const y = this.h - dh + climb;
    if (this.space?.complete && this.space.naturalWidth) {
      // deep space: cover, drifting slowly as we climb, always behind the backdrop
      const sp = this.space;
      const ss = Math.max(this.w / sp.naturalWidth, this.h / sp.naturalHeight) * 1.2;
      const sw = sp.naturalWidth * ss, sh2 = sp.naturalHeight * ss;
      const drift = this.reduced ? 0 : Math.sin(now / 14000) * this.w * 0.015;
      c.drawImage(sp, (this.w - sw) / 2 + drift, this.h - sh2 + this.alt * (sh2 - this.h), sw, sh2);
      // the backdrop, with its top 30% faded out (built once) so the sky melts into space
      if (!this.bgFaded) {
        const f = document.createElement('canvas');
        f.width = img.naturalWidth;
        f.height = img.naturalHeight;
        const fc = f.getContext('2d')!;
        fc.drawImage(img, 0, 0);
        fc.globalCompositeOperation = 'destination-out';
        const fg = fc.createLinearGradient(0, 0, 0, f.height * 0.32);
        fg.addColorStop(0, 'rgba(0,0,0,1)');
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        fc.fillStyle = fg;
        fc.fillRect(0, 0, f.width, f.height * 0.32);
        this.bgFaded = f;
      }
      // at take-off the full painting shows: blend from the original to the faded copy as we climb
      const lift = Math.min(1, this.alt * 6);
      if (lift < 1) {
        c.globalAlpha = 1 - lift;
        c.drawImage(img, x, y, dw, dh);
        c.globalAlpha = 1;
      }
      if (lift > 0) {
        c.globalAlpha = lift;
        c.drawImage(this.bgFaded, x, y, dw, dh);
        c.globalAlpha = 1;
      }
    } else {
      if (y > -2) {
        const g = c.createLinearGradient(0, 0, 0, y + 2);
        g.addColorStop(0, '#05030f');
        g.addColorStop(1, 'rgb(25,13,58)');
        c.fillStyle = g;
        c.fillRect(-20, -20, this.w + 40, y + 24);
      }
      c.drawImage(img, x, y, dw, dh);
    }
    // stars twinkle over the painted sky and fill the space above it
    c.fillStyle = '#fff';
    for (const st of this.stars) {
      const sx = ((st.x - this.scroll * 0.03 * st.z) % 1 + 1) % 1;
      const sy = st.y * this.h * 0.9;
      if (sy > y + dh * 0.45) continue; // not over the canyon
      c.globalAlpha = (0.2 + 0.55 * st.z) * (0.6 + 0.4 * Math.sin(now / 450 + st.p));
      const sz = 0.6 + st.z * 1.2;
      c.fillRect(sx * this.w, sy, sz, sz);
    }
    c.globalAlpha = 1;
    // nebula fades in high up (code fallback when there is no space art)
    const na = this.space ? 0 : Math.max(0, (this.alt - 0.6) / 0.4);
    if (na > 0) {
      c.globalAlpha = na * 0.85;
      c.globalCompositeOperation = 'screen';
      c.drawImage(this.nebula, -40 + Math.sin(now / 9000) * 30, -20, this.w + 80, this.h * 0.9);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
    }
    // a soft shade over the top third so the multiplier always reads
    const sh = c.createLinearGradient(0, 0, 0, this.h * 0.55);
    sh.addColorStop(0, 'rgba(8,5,24,0.35)');
    sh.addColorStop(1, 'rgba(8,5,24,0)');
    c.fillStyle = sh;
    c.fillRect(0, 0, this.w, this.h * 0.55);
  }

  /** city skyline on the horizon; drops away as we climb */
  private skyline() {
    if (this.bg) return;
    const c = this.ctx;
    const off = this.alt * this.h * 0.75;
    if (off > this.h * 0.4) return;
    const base = this.h + off;
    const layers: [number, string, number][] = [
      [0.26, 'rgba(58,32,110,0.85)', 0.25],
      [0.17, 'rgba(26,16,60,0.95)', 0.55],
    ];
    for (const [hh, col, par] of layers) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, base);
      const step = 26;
      const shift = (this.scroll * 60 * par) % (step * 40);
      for (let i = -1; i < this.w / step + 2; i++) {
        const k = i + Math.floor(shift / step);
        const bh = this.h * hh * (0.35 + 0.65 * Math.abs(Math.sin(k * 12.9898 + par * 78.233)));
        const x = i * step - (shift % step);
        c.lineTo(x, base - bh);
        c.lineTo(x + step * 0.82, base - bh);
        c.lineTo(x + step * 0.82, base - bh * 0.7);
        c.lineTo(x + step, base - bh * 0.7);
      }
      c.lineTo(this.w, base);
      c.closePath();
      c.fill();
    }
    // lit windows on the near layer, scattered (hash per window, scrolling with that layer)
    c.fillStyle = 'rgba(255,200,120,0.5)';
    const hsh = (n: number) => {
      const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const span = this.w + 60;
    for (let i = 0; i < 70; i++) {
      const x = ((hsh(i) * span - this.scroll * 33) % span + span) % span - 30;
      const y = base - this.h * (0.015 + 0.1 * hsh(i + 91));
      c.fillRect(x, y, 2, 2);
    }
  }

  private cloudLayers(dt: number, speed: number, layers: number[]) {
    const c = this.ctx;
    // clouds thin out at night and vanish in space
    const vis = Math.max(0, 1 - Math.max(0, this.alt - 0.45) / 0.35);
    for (const cl of this.clouds) {
      if (!layers.includes(cl.layer)) continue;
      const par = [0.25, 0.55, 1.25][cl.layer]!;
      if (!this.reduced) {
        cl.x -= speed * par * cl.drift * dt * 1.6;
        // climbing: clouds slide down past us
        cl.y += speed * par * dt * 0.5 * (this.alt < 0.98 ? 1 : 0);
      }
      if (cl.x < -0.6 || cl.y > 1.25) Object.assign(cl, this.newCloud(cl.layer), { y: cl.y > 1.25 ? -0.2 + Math.random() * 0.3 : 0.1 + Math.random() * 0.8 });
      if (vis <= 0) continue;
      const img = this.cloudImgs[cl.layer]![cl.img]!;
      const scale = cl.s * (this.w / 900) * [0.55, 0.85, 1.4][cl.layer]!;
      const a = vis * (this.bg ? [0.12, 0.16, 0.14] : [0.45, 0.5, 0.26])[cl.layer]!;
      c.globalAlpha = a;
      c.drawImage(img, cl.x * this.w, cl.y * this.h - (img.height * scale) / 2, img.width * scale, img.height * scale);
    }
    c.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- jet and effects
  private drawJet(x: number, y: number, ang: number, scale: number, now: number, flying: boolean, falling = false) {
    const c = this.ctx;
    if (this.hero?.img.complete && this.hero.img.naturalWidth) {
      const img = this.hero.img;
      const hw = this.heroW() * scale, hh = (hw * img.naturalHeight) / img.naturalWidth;
      c.save();
      c.translate(x, y);
      c.rotate(ang + (flying && !this.reduced ? Math.sin(now / 700) * 0.012 : 0));
      if (falling) c.globalAlpha = 0.8;
      c.drawImage(img, -hw / 2, -hh / 2, hw, hh);
      c.restore();
      return;
    }
    const k = Math.max(0.55, Math.min(1, this.w / 900)) * scale;
    const J = this.jet;
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    // banking wobble while flying
    if (flying && !this.reduced) c.rotate(Math.sin(now / 700) * 0.012);
    c.scale(k, k);
    if (falling) c.globalAlpha = 0.75;
    c.drawImage(J.cv, -J.ax - 44, -J.ay, J.cv.width / J.S, J.cv.height / J.S);
    c.restore();
  }

  /**
   * Rocket fire: a particle emitter at the nozzle. Particles shoot backwards with spread and
   * turbulence, shrink and cool from white-hot to violet, drawn additively, so the flame flickers
   * and streams on its own. Faster climbs throw a longer, denser flame.
   */
  private engine(x: number, y: number, ang: number, m: number, dt: number) {
    const c = this.ctx;
    const td = this.tailDist();
    const ex = x - Math.cos(ang) * td, ey = y - Math.sin(ang) * td;
    const big = this.hero ? this.heroW() / 140 : Math.max(0.55, Math.min(1, this.w / 900));
    const power = Math.min(1.6, 0.8 + Math.log(m) * 0.35);
    if (!this.reduced) {
      const n = Math.round(9 * power);
      for (let i = 0; i < n; i++) {
        const a = ang + Math.PI + (Math.random() - 0.5) * 0.5;
        const v = (260 + Math.random() * 220) * big * power;
        // spawn spread across the nozzle mouth
        const off = (Math.random() - 0.5) * 16 * big;
        this.fire.push({ x: ex - Math.sin(ang) * off, y: ey + Math.cos(ang) * off, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.3 + Math.random() * 0.34, size: (13 + Math.random() * 9) * big, spin: (Math.random() - 0.5) * 6 });
      }
    }
    // inherit a little of the rocket's screen drift is unnecessary: the curve barely moves on screen
    this.fire = this.fire.filter((p) => (p.life += dt) < p.max);
    c.save();
    // cool particles first with normal blending (keeps orange / pink / violet saturated), hot ones on top additively
    for (const pass of [0, 1]) {
      c.globalCompositeOperation = pass === 0 ? 'source-over' : 'lighter';
      for (const p of this.fire) {
        const u = p.life / p.max;
        const stage = u < 0.1 ? 0 : u < 0.28 ? 1 : u < 0.52 ? 2 : u < 0.76 ? 3 : 4;
        if ((stage <= 1) !== (pass === 1)) continue;
        if (pass === 0) {
          // move once per frame (in the first pass)
          const wob = Math.sin(p.life * 40 + p.spin) * 30 * u * big;
          p.x += (p.vx - Math.sin(ang) * wob) * dt;
          p.y += (p.vy + Math.cos(ang) * wob) * dt;
          p.vx *= 0.93;
          p.vy = p.vy * 0.93 - 20 * dt;
        }
        const sz = p.size * (0.7 + 0.9 * Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.5)) * (1 - u * 0.35);
        c.globalAlpha = (1 - u) * (pass === 1 ? 0.5 : 0.55);
        c.drawImage(this.fireSprites[stage]!, p.x - sz, p.y - sz, sz * 2, sz * 2);
      }
    }
    // hot particles were not moved in pass 0: move them now
    for (const p of this.fire) {
      const u = p.life / p.max;
      if (u < 0.28) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.93;
        p.vy *= 0.93;
      }
    }
    c.globalCompositeOperation = 'lighter';
    // white-hot glow right at the nozzle
    c.globalAlpha = 0.65 + Math.random() * 0.2;
    const r = 12 * big * power;
    c.drawImage(this.fireSprites[0]!, ex - r, ey - r, r * 2, r * 2);
    c.restore();
  }

  /** a ribbon of vapour behind the jet: the last stretch of the curve itself, offset to the tail */
  private contrail(t: number, X: (t: number) => number, Y: (m: number) => number, ang: number) {
    const c = this.ctx;
    const k = Math.max(0.55, Math.min(1, this.w / 900));
    const td = this.tailDist() + 10 * k;
    const ox = -Math.cos(ang) * td, oy = -Math.sin(ang) * td;
    const span = Math.min(t, 2600);
    const n = 28;
    c.save();
    c.lineCap = 'round';
    for (let i = 1; i <= n; i++) {
      const t0 = t - span * (1 - (i - 1) / n), t1 = t - span * (1 - i / n);
      const a = i / n;
      c.strokeStyle = `rgba(255,255,255,${0.3 * a})`;
      c.lineWidth = (2 + 8 * (1 - a)) * k;
      c.beginPath();
      c.moveTo(X(t0) + ox * a, Y(Math.exp(K * t0)) + oy * a);
      c.lineTo(X(t1) + ox * a, Y(Math.exp(K * t1)) + oy * a);
      c.stroke();
    }
    c.restore();
  }

  private cashFx(x: number, y: number, now: number, dt: number) {
    const c = this.ctx;
    const t = (now - this.cash!.at) / 1000;
    if (t < dt * 1.5 && !this.reduced) {
      // burst of coins and glints
      for (let i = 0; i < 26; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        const v = 160 + Math.random() * 260;
        this.coins.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 5 + Math.random() * 4, spin: Math.random() * 6.28, life: 0, max: 1.1 + Math.random() * 0.5, glint: i % 3 === 0 });
      }
    }
    // shockwave rings
    if (t < 0.9) {
      c.save();
      for (const [d, w] of [[0, 4], [0.12, 2]] as const) {
        const u = Math.max(0, (t - d) / 0.75);
        if (u <= 0 || u >= 1) continue;
        const r = 10 + (1 - Math.pow(1 - u, 3)) * 90;
        c.strokeStyle = `rgba(62,224,143,${(1 - u) * 0.9})`;
        c.lineWidth = w * (1 - u) + 1;
        c.shadowColor = GREEN;
        c.shadowBlur = 16;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }
    // coins: spin (squash on x), fall with gravity, fade at the end
    this.coins = this.coins.filter((p) => (p.life += dt) < p.max);
    c.save();
    for (const p of this.coins) {
      p.vy += 520 * dt;
      p.vx *= 0.99;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.spin += dt * 10;
      const u = p.life / p.max;
      c.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1;
      if (p.glint) {
        c.fillStyle = '#fff6c2';
        c.beginPath();
        const g = p.r * 0.9;
        c.moveTo(p.x, p.y - g); c.lineTo(p.x + g * 0.25, p.y - g * 0.25); c.lineTo(p.x + g, p.y); c.lineTo(p.x + g * 0.25, p.y + g * 0.25);
        c.lineTo(p.x, p.y + g); c.lineTo(p.x - g * 0.25, p.y + g * 0.25); c.lineTo(p.x - g, p.y); c.lineTo(p.x - g * 0.25, p.y - g * 0.25);
        c.closePath();
        c.fill();
        continue;
      }
      const sx = Math.abs(Math.cos(p.spin));
      const gr = c.createLinearGradient(p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r);
      gr.addColorStop(0, '#fff1a8');
      gr.addColorStop(0.5, '#ffc93a');
      gr.addColorStop(1, '#d9861a');
      c.fillStyle = gr;
      c.beginPath();
      c.ellipse(p.x, p.y, p.r * Math.max(0.18, sx), p.r, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(160,90,10,0.8)';
      c.lineWidth = 1;
      c.stroke();
    }
    c.restore();
  }

  /** the crash: glow + shockwave, the painted burst punching in, two secondary blasts, burning debris */
  private explosion(now: number) {
    const c = this.ctx;
    const t = (now - this.boomAt) / 1000;
    if (this.boomAt < 0 || t > 3) return;
    const { x, y } = this.boomPos;
    const dt = Math.min(0.05, 1 / 60);
    const R = this.heroW();
    // hot glow that floods the area for a moment
    if (t < 0.6) {
      const u = t / 0.6;
      const g = c.createRadialGradient(x, y, 0, x, y, R * (2.2 + 3 * u));
      g.addColorStop(0, `rgba(255,245,210,${0.9 * (1 - u)})`);
      g.addColorStop(0.3, `rgba(255,150,60,${0.55 * (1 - u)})`);
      g.addColorStop(1, 'rgba(255,60,120,0)');
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = g;
      c.fillRect(x - R * 6, y - R * 6, R * 12, R * 12);
      c.restore();
    }
    // shockwave ring
    if (t < 0.7) {
      const u = t / 0.7;
      c.save();
      c.strokeStyle = `rgba(255,190,110,${0.85 * (1 - u)})`;
      c.lineWidth = 3 + 10 * (1 - u);
      c.shadowColor = 'rgba(255,140,60,0.9)';
      c.shadowBlur = 20;
      c.beginPath();
      c.arc(x, y, R * 0.4 + (1 - Math.pow(1 - u, 3)) * Math.min(this.w, this.h) * 0.42, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    // burning debris with smoke trails
    this.debris = this.debris.filter((d) => (d.life += dt) < 2.2);
    for (const d of this.debris) {
      d.vy += 420 * dt;
      d.vx *= 0.985;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vr * dt;
      if (!this.reduced && Math.random() < 0.5) this.puffs.push({ x: d.x, y: d.y, vx: 0, vy: -10, r: 3, grow: 18, life: 0, max: 0.7, kind: 'smoke' });
      c.save();
      c.translate(d.x, d.y);
      c.rotate(d.rot);
      c.globalAlpha = Math.max(0, 1 - Math.max(0, d.life - 1.6) / 0.6);
      c.fillStyle = d.col;
      c.beginPath();
      c.moveTo(-d.s, -d.s * 0.4); c.lineTo(d.s * 0.7, -d.s * 0.6); c.lineTo(d.s, d.s * 0.3); c.lineTo(-d.s * 0.4, d.s * 0.6);
      c.closePath();
      c.fill();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(255,200,90,0.6)';
      c.beginPath();
      c.arc(0, 0, d.s * 0.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    // painted bursts: the main one with an overshoot, then two smaller ones beside it
    const img = this.boom;
    if (!img?.complete || !img.naturalWidth) return;
    // keep the painted burst on screen when the rocket dies near an edge
    const bx = Math.max(R * 1.6, Math.min(this.w - R * 1.6, x));
    const by = Math.max(this.ins.top + R * 1.25, Math.min(this.h - this.ins.bottom - R * 0.8, y));
    const burst = (delay: number, ox: number, oy: number, size: number, rot: number) => {
      const u = t - delay;
      if (u < 0 || u > 1.3) return;
      const pop = u < 0.16 ? 0.2 + 1.15 * (1 - Math.pow(1 - u / 0.16, 3)) : u < 0.3 ? 1.35 - (u - 0.16) * 1.1 : 1.2 + (u - 0.3) * 0.22;
      const a = u < 0.6 ? 1 : Math.max(0, 1 - (u - 0.6) / 0.7);
      const w = R * size * pop, h = (w * img.naturalHeight) / img.naturalWidth;
      c.save();
      c.globalAlpha = a;
      c.translate(bx + ox * R, by + oy * R);
      c.rotate(rot + u * 0.2);
      c.drawImage(img, -w / 2, -h / 2, w, h);
      c.restore();
    };
    burst(0.12, 0.9, 0.5, 1.4, 1.2);
    burst(0.22, -0.8, 0.3, 1.1, -0.8);
    burst(0, 0, 0, 3.1, Math.sin(this.boomAt) * 0.3);
  }

  private explode(x: number, y: number, ang: number) {
    if (this.reduced) return;
    // burning hull fragments
    const cols = ['#ff8a2a', '#e0541e', '#ffb347', '#c0392b', '#ffd23a'];
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, v = 180 + Math.random() * 320;
      this.debris.push({ x, y, vx: Math.cos(a) * v + Math.cos(ang) * 80, vy: Math.sin(a) * v - 120, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14, s: 5 + Math.random() * 9, life: 0, col: cols[i % cols.length]! });
    }
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, v = 200 + Math.random() * 520;
      this.puffs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.5 + Math.random() * 2.5, grow: 0, life: 0, max: 0.7 + Math.random() * 0.9, kind: 'spark' });
    }
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 120;
      this.puffs.push({ x, y, vx: Math.cos(a) * v + Math.cos(ang) * 60, vy: Math.sin(a) * v, r: 8 + Math.random() * 10, grow: 60 + Math.random() * 60, life: 0, max: 0.5 + Math.random() * 0.5, kind: 'fire' });
    }
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, v = 20 + Math.random() * 60;
      this.puffs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, r: 14, grow: 90 + Math.random() * 70, life: 0, max: 1.8 + Math.random() * 1.0, kind: 'smoke' });
    }
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 320;
      this.puffs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.5 + Math.random() * 2.2, grow: 0, life: 0, max: 0.6 + Math.random() * 0.7, kind: 'spark' });
    }
  }

  private updatePuffs(dt: number) {
    const c = this.ctx;
    this.puffs = this.puffs.filter((p) => (p.life += dt) < p.max);
    // smoke first (normal blend), then fire and sparks (additive)
    for (const pass of ['smoke', 'fire'] as const) {
      c.save();
      if (pass === 'fire') c.globalCompositeOperation = 'lighter';
      for (const p of this.puffs) {
        if ((pass === 'smoke') !== (p.kind === 'smoke')) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.95;
        p.vy = p.kind === 'spark' ? p.vy * 0.97 + 260 * dt : p.vy * 0.95 - (p.kind === 'smoke' ? 14 * dt : 0);
        const u = p.life / p.max;
        const r = p.r + p.grow * u;
        if (p.kind === 'spark') {
          c.globalAlpha = 1 - u;
          c.fillStyle = u < 0.4 ? '#fff4c2' : GOLD;
          c.beginPath();
          c.arc(p.x, p.y, p.r * (1 - u * 0.6), 0, Math.PI * 2);
          c.fill();
          continue;
        }
        const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        if (p.kind === 'fire') {
          g.addColorStop(0, `rgba(255,245,200,${0.9 * (1 - u)})`);
          g.addColorStop(0.35, `rgba(255,150,70,${0.7 * (1 - u)})`);
          g.addColorStop(1, 'rgba(255,60,90,0)');
        } else {
          g.addColorStop(0, `rgba(48,40,70,${0.55 * (1 - u)})`);
          g.addColorStop(1, 'rgba(48,40,70,0)');
        }
        c.globalAlpha = 1;
        c.fillStyle = g;
        c.beginPath();
        c.arc(p.x, p.y, r, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
  }

  // ---------------------------------------------------------------- overlays
  private axes(A: ReturnType<Graph['area']>, X: (t: number) => number, Y: (m: number) => number) {
    const c = this.ctx;
    c.font = `600 ${Math.round(12 * Math.max(0.85, A.s))}px "Outfit Variable", system-ui, sans-serif`;
    c.fillStyle = 'rgba(240,242,244,0.6)';
    c.strokeStyle = 'rgba(255,255,255,0.06)';
    c.lineWidth = 1;
    const span = this.view.yMax - 1;
    const raw = span / 4;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((v) => v >= raw)!;
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.setLineDash([2, 6]);
    for (let v = 1; v <= this.view.yMax + 1e-9; v += step) {
      const y = Y(v);
      c.beginPath();
      c.moveTo(A.x, Math.round(y) + 0.5);
      c.lineTo(A.x + A.w, Math.round(y) + 0.5);
      c.stroke();
      c.fillText(`${v >= 100 ? v.toFixed(0) : v.toFixed(1)}×`, A.x - 10, y);
    }
    c.setLineDash([]);
    const secs = this.view.xMax / 1000;
    const sStep = [2, 5, 10, 20, 30, 60, 120].find((v) => secs / v <= 6) ?? 300;
    c.textAlign = 'center';
    c.textBaseline = 'top';
    for (let v = 0; v <= secs + 1e-9; v += sStep) c.fillText(`${v}s`, X(v * 1000), A.y + A.h + 8);
  }

  private marker(x: number, y: number, label: string, tier?: string, level?: string) {
    const c = this.ctx;
    c.save();
    c.fillStyle = GREEN;
    c.shadowColor = GREEN;
    c.shadowBlur = 12;
    c.beginPath();
    c.arc(x, y, 5.5, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;
    // [VIP mark] name · Level  +$x @ y×  — the badge and level in the tier's colours
    const medal = tier ? tierMark(tier) : null;
    const T = tier ? TIER_COL[tier] ?? TIER_COL.bronze! : null;
    const [who, ...rest] = label.split(' ');
    const tail = ' ' + rest.join(' ');
    c.font = '700 12px "Outfit Variable", system-ui, sans-serif';
    const lv = level ? ` ${level}` : '';
    c.font = '600 11px "Outfit Variable", system-ui, sans-serif';
    const wl = c.measureText(lv).width;
    c.font = '700 12px "Outfit Variable", system-ui, sans-serif';
    const ww = c.measureText(who!).width, wt = c.measureText(tail).width;
    const mw = medal ? 20 : 0;
    const w = 16 + mw + ww + wl + wt;
    const bx = Math.max(8, Math.min(x - w / 2, this.w - w - 8)), by = y - 34;
    c.fillStyle = 'rgba(13,16,19,0.82)';
    c.beginPath();
    c.roundRect(bx, by, w, 24, 12);
    c.fill();
    c.strokeStyle = 'rgba(62,224,143,0.5)';
    c.stroke();
    let cx = bx + 8;
    if (medal) {
      if (medal.complete) c.drawImage(medal.canvas, cx - 1, by + 3, 18, 18);
      cx += mw;
    }
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff';
    c.fillText(who!, cx, by + 12.5);
    cx += ww;
    if (lv) {
      c.font = '600 11px "Outfit Variable", system-ui, sans-serif';
      c.fillStyle = T?.[2] ?? GREEN;
      c.fillText(lv, cx, by + 12.5);
      cx += wl;
      c.font = '700 12px "Outfit Variable", system-ui, sans-serif';
    }
    c.fillStyle = GREEN;
    c.fillText(tail, cx, by + 12.5);
    c.restore();
  }

  private multiplier(f: Frame, crashed: boolean) {
    const c = this.ctx;
    const size = Math.round(Math.min(this.w * 0.15, (this.h - this.ins.top - this.ins.bottom) * 0.24, 104));
    const cy = this.midY(0.32);
    this.pulse = Math.max(0, this.pulse - 0.04);
    const ps = 1 + 0.16 * Math.sin(this.pulse * Math.PI) * this.pulse;
    c.save();
    c.translate(this.w / 2, cy);
    c.scale(ps, ps);
    c.translate(-this.w / 2, -cy);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 ${size}px "Outfit Variable", system-ui, sans-serif`;
    // soft glow pass, then the crisp text
    c.shadowColor = crashed ? 'rgba(255,77,109,0.7)' : f.m >= 10 ? 'rgba(255,210,58,0.7)' : 'rgba(123,92,255,0.8)';
    c.shadowBlur = 22;
    c.fillStyle = crashed ? RED : '#ffffff';
    c.fillText(`${f.m.toFixed(2)}×`, this.w / 2, cy);
    c.shadowBlur = 0;
    if (crashed) {
      // dark outline so the red reads over the fireball
      c.lineJoin = 'round';
      c.lineWidth = Math.max(4, size * 0.09);
      c.strokeStyle = 'rgba(20,6,30,0.85)';
      c.strokeText(`${f.m.toFixed(2)}×`, this.w / 2, cy);
    }
    c.fillText(`${f.m.toFixed(2)}×`, this.w / 2, cy);
    if (crashed) {
      c.font = `800 ${Math.round(size * 0.22)}px "Outfit Variable", system-ui, sans-serif`;
      c.lineWidth = Math.max(3, size * 0.05);
      c.strokeStyle = 'rgba(20,6,30,0.85)';
      c.strokeText('FLEW AWAY', this.w / 2, cy + size * 0.66);
      c.fillStyle = 'rgba(255,255,255,0.95)';
      c.fillText('FLEW AWAY', this.w / 2, cy + size * 0.66);
    }
    c.restore();
  }

  private countdown(f: Frame) {
    const c = this.ctx;
    const size = Math.round(Math.min(this.w * 0.055, 28));
    const cy = this.midY(0.34);
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 ${Math.round(size * 0.55)}px "Outfit Variable", system-ui, sans-serif`;
    c.fillStyle = 'rgba(240,242,244,0.7)';
    c.fillText('NEXT ROUND IN', this.w / 2, cy - size * 0.9);
    c.font = `800 ${size * 1.6}px "Outfit Variable", system-ui, sans-serif`;
    c.fillStyle = '#fff';
    c.shadowColor = 'rgba(123,92,255,0.8)';
    c.shadowBlur = 24;
    c.fillText(`${f.secondsLeft.toFixed(1)}s`, this.w / 2, cy + size * 0.35);
    c.shadowBlur = 0;
    const bw = Math.min(280, this.w * 0.5), bh = 9, bx = this.w / 2 - bw / 2, by = cy + size * 1.5;
    c.fillStyle = 'rgba(255,255,255,0.14)';
    c.beginPath();
    c.roundRect(bx, by, bw, bh, 4.5);
    c.fill();
    // the bar is our holographic foil, drifting slowly, with a soft white sheen and no coloured glow
    const fill = Math.max(bh, bw * f.countdown);
    if (HOLO.complete && HOLO.naturalWidth) {
      const pat = c.createPattern(HOLO, 'repeat')!;
      const drift = (performance.now() / 40) % HOLO.naturalWidth;
      pat.setTransform(new DOMMatrix().translate(bx - drift, by - 60).scale(0.35));
      c.fillStyle = pat;
    } else c.fillStyle = '#d9dcff';
    c.beginPath();
    c.roundRect(bx, by, fill, bh, 4.5);
    c.fill();
    const sheen = c.createLinearGradient(0, by, 0, by + bh);
    sheen.addColorStop(0, 'rgba(255,255,255,.55)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    c.fillStyle = sheen;
    c.fill();
    c.restore();
  }
}
