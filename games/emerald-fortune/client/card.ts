/**
 * The live card. A holo trading-card treatment on a real ticket:
 *   - the card tilts in 3D towards the pointer (springs), idles with a slow sway;
 *   - a rainbow hologram (colour-dodge) lights the etched topographic lines on the green board,
 *     the silver frame, the logo face and the seal, sliding with the tilt;
 *   - a glare follows the light; the silver latex catches it like metal.
 * Nothing moves on its own except the gentle sway: no twinkles, no time-driven colour.
 *
 * Scratching works at any tilt: pointer positions are mapped through the card's exact 3D
 * transform (ray onto the card plane), so the coin lands where it looks like it lands.
 */
import { W, H, areas, brushStamp, canvas, holoMask, punch, latexTexture, printCard, printLatex, shapePath, type Area, type PrintSpec } from './print.js';

const GRID = 2; // coverage grid cell, card units
const GW = Math.ceil(W / GRID), GH = Math.ceil(H / GRID);
const AUTO_CLEAR = 0.58;
const PERSP = 1100;

type Flake = { x: number; y: number; vx: number; vy: number; r: number; a: number; va: number; life: number; tone: number; pts: number[] };
type Ring = { area: Area; t0: number; color: string; seed: number; delay: number };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; size: number };

export class CardView {
  readonly el: HTMLDivElement;
  private tilt: HTMLDivElement;
  private art: HTMLCanvasElement;
  private latex: HTMLCanvasElement;
  private ink: HTMLCanvasElement;
  private gloss: HTMLCanvasElement;
  private holo: HTMLDivElement;
  private topoA: HTMLDivElement;
  private topoB: HTMLDivElement;
  private glare: HTMLDivElement;
  private fx: HTMLCanvasElement;
  private tex: HTMLCanvasElement | null = null;
  private brushes: HTMLCanvasElement[] = [];
  private sc = 1.6;
  private grid = new Uint16Array(GW * GH);
  private areaCells: number[] = [];
  private areaLeft: number[] = [];
  private A = areas();
  private revealed = new Set<string>();
  private clearing = new Set<string>();
  private flakes: Flake[] = [];
  private sparks: Spark[] = [];
  private ringList: Ring[] = [];
  /** tilt: current angles, spring velocities, targets, pointer over the card */
  private t = { rx: 0, ry: 0, vx: 0, vy: 0, tx: 0, ty: 0, px: 0.5, py: 0.35, hover: false };
  private dev = { x: 0, y: 0, at: 0 };
  private M = new DOMMatrix();
  private active = false;
  private down = false;
  private last: { x: number; y: number } | null = null;
  private raf = 0;
  private lastGloss = 0;
  onReveal: (id: string) => void = () => undefined;
  onScratch: (amount: number, speed: number) => void = () => undefined;

  constructor(private stage: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'card';
    this.tilt = document.createElement('div');
    this.tilt.className = 'tilt';
    this.art = canvas(1, 1);
    this.latex = canvas(1, 1);
    this.ink = canvas(1, 1);
    this.gloss = canvas(1, 1);
    this.art.className = 'l-art';
    this.latex.className = 'l-latex';
    this.ink.className = 'l-ink';
    this.gloss.className = 'l-gloss';
    this.holo = document.createElement('div');
    this.holo.className = 'l-holo';
    this.topoA = document.createElement('div');
    this.topoA.className = 'l-holo l-topo a';
    this.topoB = document.createElement('div');
    this.topoB.className = 'l-holo l-topo b';
    this.glare = document.createElement('div');
    this.glare.className = 'l-glare';
    this.tilt.append(this.art, this.topoA, this.topoB, this.holo, this.latex, this.gloss, this.ink, this.glare);
    this.el.append(this.tilt);
    this.fx = canvas(1, 1);
    this.fx.className = 'fx';
    stage.append(this.el, this.fx);
    this.wire();
    this.layout();
    addEventListener('resize', () => this.layout());
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  private get cw() {
    return this.el.offsetWidth || 1;
  }
  private get ch() {
    return this.el.offsetHeight || 1;
  }
  /** css px per card unit */
  private get k() {
    return this.cw / W;
  }

  layout() {
    const r = this.stage.getBoundingClientRect();
    const cs = getComputedStyle(this.stage);
    const top = parseFloat(cs.paddingTop) || 0, bot = parseFloat(cs.paddingBottom) || 0;
    const pad = r.width < 560 ? 6 : 10;
    const h = Math.max(200, Math.min(r.height - top - bot - pad * 2, ((r.width - pad * 2) * H) / W));
    this.el.style.height = `${h}px`;
    this.el.style.width = `${(h * W) / H}px`;
    const d = Math.min(2, devicePixelRatio || 1);
    this.fx.width = Math.round(r.width * d);
    this.fx.height = Math.round(r.height * d);
    this.fx.style.width = `${r.width}px`;
    this.fx.style.height = `${r.height}px`;
  }

  async prepare() {
    const h = this.el.offsetHeight || 700;
    this.sc = Math.max(1.1, Math.min(2, (h * Math.min(2, devicePixelRatio || 1)) / H));
    for (const k of [this.art, this.latex, this.ink]) {
      k.width = Math.round(W * this.sc);
      k.height = Math.round(H * this.sc);
    }
    this.gloss.width = Math.round(W * this.sc * 0.5);
    this.gloss.height = Math.round(H * this.sc * 0.5);
    await new Promise((r) => setTimeout(r, 0));
    this.tex = latexTexture(Math.min(1.5, this.sc));
    this.brushes = [1, 2, 3, 4].map((s) => brushStamp(this.sc, s));
    const mk = async (part: 'frame' | 'topoA' | 'topoB', el: HTMLElement) => {
      const m = holoMask(Math.min(1.25, this.sc), part);
      const url = await new Promise<string>((res) => m.toBlob((b) => res(b ? URL.createObjectURL(b) : m.toDataURL()), 'image/png'));
      el.style.setProperty('--mask', `url(${url})`);
    };
    await mk('frame', this.holo);
    await mk('topoA', this.topoA);
    await mk('topoB', this.topoB);
    // the card's own outline (perforations included) for the glare
    const cm = canvas(W, H);
    const cc = cm.getContext('2d')!;
    cc.fillStyle = '#fff';
    cc.fillRect(0, 0, W, H);
    punch(cc);
    this.glare.style.setProperty('--mask-card', `url(${cm.toDataURL()})`);
  }

  print(p: PrintSpec) {
    const c = this.art.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.art.width, this.art.height);
    printCard(this.art, this.sc, p);
    printLatex(this.latex, this.sc, this.tex!, p.seed % 2 === 0);
    const ic = this.ink.getContext('2d')!;
    ic.setTransform(1, 0, 0, 1, 0, 0);
    ic.clearRect(0, 0, this.ink.width, this.ink.height);
    this.ringList = [];
    this.revealed.clear();
    this.clearing.clear();
    this.buildGrid();
    this.active = false;
    this.lastGloss = 0;
  }

  private buildGrid() {
    this.grid.fill(0);
    this.areaCells = this.A.map(() => 0);
    this.A.forEach((a, i) => {
      const b = a.box;
      for (let gy = Math.floor(b.y / GRID); gy <= Math.ceil((b.y + b.h) / GRID); gy++)
        for (let gx = Math.floor(b.x / GRID); gx <= Math.ceil((b.x + b.w) / GRID); gx++) {
          const x = gx * GRID + GRID / 2, y = gy * GRID + GRID / 2;
          const s = a.shape;
          const inside = s.kind === 'circle' ? Math.hypot(x - s.cx, y - s.cy) <= s.r : x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h;
          if (inside && gx < GW && gy < GH) {
            this.grid[gy * GW + gx] = i + 1;
            this.areaCells[i]!++;
          }
        }
    });
    this.areaLeft = [...this.areaCells];
  }

  setActive(on: boolean) {
    this.active = on;
    this.el.classList.toggle('live', on);
  }
  isRevealed(id: string) {
    return this.revealed.has(id);
  }
  get allRevealed() {
    return this.revealed.size === this.A.length;
  }

  // ---------------------------------------------------------------- 3D mapping
  /** the card's untransformed top-left in client px */
  private origin() {
    const s = this.stage.getBoundingClientRect();
    return { x: s.left + this.el.offsetLeft, y: s.top + this.el.offsetTop };
  }
  /** client px → card units, through the tilt (a ray onto the card plane) */
  private toCard(cx: number, cy: number) {
    const o = this.origin();
    const x = cx - o.x, y = cy - o.y;
    const m = this.M;
    const a1 = m.m11 - x * m.m14, b1 = m.m21 - x * m.m24, c1 = x * m.m44 - m.m41;
    const a2 = m.m12 - y * m.m14, b2 = m.m22 - y * m.m24, c2 = y * m.m44 - m.m42;
    const det = a1 * b2 - a2 * b1 || 1e-9;
    const u = (c1 * b2 - c2 * b1) / det, v = (a1 * c2 - a2 * c1) / det;
    return { x: (u / this.cw) * W, y: (v / this.ch) * H };
  }
  /** card units → stage px (for flakes and sparks) */
  private toStage(x: number, y: number) {
    const p = this.M.transformPoint(new DOMPoint((x / W) * this.cw, (y / H) * this.ch, 0, 1));
    return { x: this.el.offsetLeft + p.x / p.w, y: this.el.offsetTop + p.y / p.w };
  }

  // ---------------------------------------------------------------- input
  private wire() {
    const el = this.el;
    el.addEventListener('pointerdown', (e) => {
      this.aim(e.clientX, e.clientY);
      if (!this.active) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      this.down = true;
      this.last = this.toCard(e.clientX, e.clientY);
      this.stamp(this.last.x, this.last.y, 0, 0);
    });
    el.addEventListener('pointermove', (e) => {
      this.aim(e.clientX, e.clientY);
      if (!this.down || !this.last || !this.active) return;
      for (const q of e.getCoalescedEvents?.() ?? [e]) {
        const p = this.toCard(q.clientX, q.clientY);
        this.strokeTo(p.x, p.y);
      }
    });
    const up = (e: PointerEvent) => {
      this.down = false;
      this.last = null;
      this.onScratch(0, 0);
      if (e.pointerType !== 'mouse') this.t.hover = false;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', () => {
      if (!this.down) this.t.hover = false;
    });
    // phones that report tilt without asking (Android): the card follows the phone
    addEventListener('deviceorientation', (e) => {
      if (e.beta == null || e.gamma == null) return;
      this.dev = { x: Math.max(-1, Math.min(1, e.gamma / 25)), y: Math.max(-1, Math.min(1, (e.beta - 45) / 25)), at: performance.now() };
    });
  }
  /** point the tilt at a client position over the card */
  private aim(cx: number, cy: number) {
    const o = this.origin();
    this.t.px = Math.max(0, Math.min(1, (cx - o.x) / this.cw));
    this.t.py = Math.max(0, Math.min(1, (cy - o.y) / this.ch));
    this.t.hover = true;
  }

  // ---------------------------------------------------------------- scratching
  private strokeTo(x: number, y: number) {
    const l = this.last!;
    const d = Math.hypot(x - l.x, y - l.y);
    const n = Math.max(1, Math.ceil(d / 3.5));
    for (let i = 1; i <= n; i++) this.stamp(l.x + ((x - l.x) * i) / n, l.y + ((y - l.y) * i) / n, (x - l.x) / n, (y - l.y) / n);
    this.last = { x, y };
  }
  private stamp(x: number, y: number, dx: number, dy: number, quiet = false) {
    const c = this.latex.getContext('2d')!;
    const b = this.brushes[(Math.random() * this.brushes.length) | 0]!;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'destination-out';
    c.translate(x * this.sc, y * this.sc);
    c.rotate(Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.5);
    c.drawImage(b, -b.width / 2, -b.height / 2);
    c.restore();
    let freed = 0;
    const rx = 13, ry = 10;
    const touched = new Set<number>();
    for (let gy = Math.floor((y - ry) / GRID); gy <= Math.ceil((y + ry) / GRID); gy++)
      for (let gx = Math.floor((x - rx) / GRID); gx <= Math.ceil((x + rx) / GRID); gx++) {
        if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) continue;
        const i = gy * GW + gx;
        const a = this.grid[i]!;
        if (!a) continue;
        const cx = gx * GRID + GRID / 2 - x, cy = gy * GRID + GRID / 2 - y;
        if ((cx * cx) / (rx * rx) + (cy * cy) / (ry * ry) > 1) continue;
        this.grid[i] = 0;
        this.areaLeft[a - 1]!--;
        touched.add(a - 1);
        freed++;
      }
    if (freed) {
      this.lastGloss = 0; // the latex changed: redraw its shine
      if (!quiet) {
        const n = Math.min(3, Math.round(freed / 14 + Math.random() * 0.7));
        for (let i = 0; i < n; i++) this.flake(x, y, dx, dy);
        this.onScratch(freed, Math.hypot(dx, dy));
      }
    }
    for (const ai of touched) this.checkArea(ai);
    return freed;
  }
  private checkArea(ai: number) {
    const a = this.A[ai]!;
    if (this.revealed.has(a.id) || this.clearing.has(a.id)) return;
    if (1 - this.areaLeft[ai]! / this.areaCells[ai]! >= AUTO_CLEAR) void this.clearArea(ai);
  }
  private async clearArea(ai: number, ms = 220) {
    const a = this.A[ai]!;
    if (this.clearing.has(a.id) || this.revealed.has(a.id)) return;
    this.clearing.add(a.id);
    const c = this.latex.getContext('2d')!;
    const steps = Math.max(1, Math.round(ms / 40));
    for (let i = 0; i < 4; i++) this.flake(a.box.x + Math.random() * a.box.w, a.box.y + Math.random() * a.box.h, (Math.random() - 0.5) * 2, -1);
    for (let s = 0; s < steps; s++) {
      c.save();
      c.setTransform(this.sc, 0, 0, this.sc, 0, 0);
      shapePath(c, a.shape, 3);
      c.clip();
      c.globalCompositeOperation = 'destination-out';
      c.globalAlpha = s === steps - 1 ? 1 : 0.42;
      c.fillRect(a.box.x - 4, a.box.y - 4, a.box.w + 8, a.box.h + 8);
      c.restore();
      this.lastGloss = 0;
      await new Promise((r) => setTimeout(r, ms / steps));
    }
    for (let i = 0; i < this.grid.length; i++) if (this.grid[i] === ai + 1) this.grid[i] = 0;
    this.areaLeft[ai] = 0;
    this.revealed.add(a.id);
    this.clearing.delete(a.id);
    this.onReveal(a.id);
  }

  async revealAll(fast = false, quick = false) {
    const groups = [[0, 1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12], [13, 14, 15], [16, 17, 18]];
    for (const g of groups) {
      const todo = g.filter((i) => !this.revealed.has(this.A[i]!.id));
      if (!todo.length) continue;
      if (fast) {
        await Promise.all(todo.map((i) => this.clearArea(i, 80)));
        continue;
      }
      await Promise.all(todo.map((i, k) => this.autoScratch(i, quick ? 0 : k * 40, quick ? 110 : 230)));
    }
  }
  private async autoScratch(ai: number, delay: number, dur = 230) {
    await new Promise((r) => setTimeout(r, delay));
    const a = this.A[ai]!;
    const b = a.box;
    const rows = 3;
    const pts: { x: number; y: number }[] = [];
    for (let r = 0; r <= rows; r++) {
      const y = b.y + 8 + ((b.h - 16) * r) / rows;
      pts.push({ x: r % 2 ? b.x + b.w - 6 : b.x + 6, y });
      pts.push({ x: r % 2 ? b.x + 6 : b.x + b.w - 6, y: y + (b.h - 16) / rows / 2 });
    }
    let prev = pts[0]!;
    const t0 = performance.now();
    let done = 0;
    while (!this.revealed.has(a.id) && !this.clearing.has(a.id)) {
      const u = Math.min(1, (performance.now() - t0) / dur);
      const target = Math.floor(u * (pts.length - 1));
      while (done < target) {
        const p = pts[++done]!;
        const n = Math.ceil(Math.hypot(p.x - prev.x, p.y - prev.y) / 5);
        for (let i = 1; i <= n; i++) this.stamp(prev.x + ((p.x - prev.x) * i) / n, prev.y + ((p.y - prev.y) * i) / n, (p.x - prev.x) / n, (p.y - prev.y) / n, i % 2 === 0);
        prev = p;
      }
      if (u >= 1) {
        void this.clearArea(ai, 120);
        break;
      }
      await new Promise((r) => requestAnimationFrame(r));
    }
    while (!this.revealed.has(a.id)) await new Promise((r) => setTimeout(r, 30));
  }

  // ---------------------------------------------------------------- marks
  ring(id: string, color = '#e0262b', delay = 0) {
    const area = this.A.find((a) => a.id === id);
    if (!area || this.ringList.some((r) => r.area === area && r.color === color)) return;
    this.ringList.push({ area, t0: performance.now(), color, seed: Math.random() * 1000, delay });
    const b = area.box;
    for (let i = 0; i < 12; i++) this.spark(b.x + b.w / 2, b.y + b.h / 2);
  }
  private drawRings(now: number) {
    const c = this.ink.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.ink.width, this.ink.height);
    c.setTransform(this.sc, 0, 0, this.sc, 0, 0);
    for (const r of this.ringList) {
      const u = Math.min(1, Math.max(0, (now - r.t0 - r.delay) / 420));
      if (u <= 0) continue;
      const e = 1 - Math.pow(1 - u, 3);
      const b = r.area.box;
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const rx = b.w / 2 + 3, ry = b.h / 2 + 3;
      c.save();
      c.strokeStyle = r.color;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.globalAlpha = 0.9;
      c.lineWidth = 3.6;
      c.shadowColor = 'rgba(0,0,0,.25)';
      c.shadowBlur = 1.5;
      c.beginPath();
      const turns = 1.12 * e;
      const a0 = -2.2 + Math.sin(r.seed) * 0.4;
      for (let t = 0; t <= turns; t += 0.01) {
        const a = a0 + t * Math.PI * 2;
        const wob = 1 + Math.sin(a * 3 + r.seed) * 0.03 + t * 0.06;
        const x = cx + Math.cos(a) * rx * wob, y = cy + Math.sin(a) * ry * wob - t * 4;
        if (t === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
      c.restore();
    }
  }
  glowAll() {
    for (let i = 4; i < this.A.length; i++) this.ring(this.A[i]!.id, '#d99a00', (i - 4) * 70);
  }

  // ---------------------------------------------------------------- particles
  private flake(x: number, y: number, dx: number, dy: number) {
    const k = this.k;
    const p = this.toStage(x, y);
    if (this.flakes.length > 260) this.flakes.shift();
    const sp = Math.hypot(dx, dy) || 1;
    const pts: number[] = [];
    const n = 5 + ((Math.random() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = 0.55 + Math.random() * 0.6;
      pts.push(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    this.flakes.push({
      x: p.x, y: p.y,
      vx: (dx / sp) * (40 + Math.random() * 90) * k + (Math.random() - 0.5) * 70 * k,
      vy: (dy / sp) * (40 + Math.random() * 60) * k - (40 + Math.random() * 90) * k,
      r: (0.9 + Math.random() * 1.9) * k, a: Math.random() * 6, va: (Math.random() - 0.5) * 14, life: 1, tone: 0.62 + Math.random() * 0.3, pts,
    });
  }
  private spark(x: number, y: number) {
    const k = this.k;
    const p = this.toStage(x, y);
    const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 160) * k;
    this.sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40 * k, life: 1, size: (2 + Math.random() * 3) * k });
  }
  celebrate(n = 60) {
    for (let i = 0; i < n; i++) this.spark(W * (0.1 + Math.random() * 0.8), H * (0.3 + Math.random() * 0.5));
  }

  // ---------------------------------------------------------------- frame loop
  private prevT = performance.now();
  private loop(now: number) {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.prevT) / 1000);
    this.prevT = now;
    const T = this.t;
    // where the card points: the pointer over the card, the phone's tilt, or a slow sway
    let gx: number, gy: number;
    if (T.hover) {
      gx = (T.px - 0.5) * 2;
      gy = (T.py - 0.5) * 2;
    } else if (now - this.dev.at < 1500) {
      gx = this.dev.x;
      gy = this.dev.y;
    } else {
      gx = Math.sin(now / 2600) * 0.28;
      gy = Math.cos(now / 3400) * 0.2 - 0.1;
    }
    const amp = this.down ? 0.35 : 1; // steadier while scratching
    T.tx = -gy * 11 * amp;
    T.ty = gx * 15 * amp;
    const kS = 120, dS = 16; // spring
    T.vx += ((T.tx - T.rx) * kS - T.vx * dS) * dt;
    T.vy += ((T.ty - T.ry) * kS - T.vy * dS) * dt;
    T.rx += T.vx * dt;
    T.ry += T.vy * dt;
    const ox = this.cw / 2, oy = this.ch / 2;
    const P = new DOMMatrix();
    P.m34 = -1 / PERSP;
    this.M = new DOMMatrix().translateSelf(ox, oy).multiplySelf(P).rotateAxisAngleSelf(1, 0, 0, T.rx).rotateAxisAngleSelf(0, 1, 0, T.ry).translateSelf(-ox, -oy);
    this.tilt.style.transform = `perspective(${PERSP}px) rotateX(${T.rx.toFixed(3)}deg) rotateY(${T.ry.toFixed(3)}deg)`;
    // the light on the card, from the tilt
    const lx = 0.5 + T.ry / 30, ly = 0.5 - T.rx / 22;
    const s = this.tilt.style;
    s.setProperty('--mx', `${(lx * 100).toFixed(2)}%`);
    s.setProperty('--my', `${(ly * 100).toFixed(2)}%`);
    s.setProperty('--hx', `${(50 + (lx - 0.5) * 160).toFixed(2)}%`);
    s.setProperty('--hy', `${(50 + (ly - 0.5) * 160).toFixed(2)}%`);
    s.setProperty('--o', (0.5 + Math.min(1, Math.hypot(T.rx / 11, T.ry / 15)) * 0.5).toFixed(3));
    const side = Math.max(0, Math.min(1, 0.5 + (T.ry / 15) * 0.9 - (T.rx / 11) * 0.3));
    s.setProperty('--ta', (Math.pow(side, 1.4) * 1.05).toFixed(3));
    s.setProperty('--tb', (Math.pow(1 - side, 1.4) * 1.05).toFixed(3));
    if (this.tex && (this.lastGloss === 0 || now - this.lastGloss > 40)) {
      this.lastGloss = now;
      this.drawGloss(lx, ly);
    }
    if (this.ringList.length) this.drawRings(now);
    this.drawFx(dt);
  }
  /** the latex is holographic foil: a rainbow sheen and a bright reflection slide over it with the tilt */
  private drawGloss(lx: number, ly: number) {
    const c = this.gloss.getContext('2d')!;
    const w = this.gloss.width, h = this.gloss.height;
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, w, h);
    // rainbow bands, angled, sliding with the light
    const off = (lx - 0.5) * 1.6 + (ly - 0.5) * 0.8;
    const g = c.createLinearGradient(-w * 0.2, 0, w * 1.2, h * 0.6);
    const HUES = [0, 30, 55, 95, 150, 185, 210, 255, 290, 325];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      const hue = HUES[((Math.floor(u * 20 + off * 10) % HUES.length) + HUES.length) % HUES.length]!;
      g.addColorStop(u, i % 3 === 2 ? 'hsla(210 10% 75% / .45)' : `hsla(${hue} 80% 60% / .62)`);
    }
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    // fine diffraction grating, offset against the bands
    c.globalAlpha = 0.35;
    c.strokeStyle = '#fff';
    c.lineWidth = 1;
    const step = 3.2;
    const shift = ((lx * 37 + ly * 23) % step) * 2;
    c.beginPath();
    for (let x = -h + shift; x < w; x += step) {
      c.moveTo(x, 0);
      c.lineTo(x + h * 0.55, h);
    }
    c.stroke();
    // the bright reflection band
    c.globalAlpha = 1;
    const v = lx * 1.1 - 0.05 + (ly - 0.5) * 0.4;
    const sg = c.createLinearGradient(0, h * 0.25, w, h * 0.75);
    const st = (o: number, a: number) => sg.addColorStop(Math.min(1, Math.max(0, v + o)), `rgba(255,255,255,${a})`);
    st(-0.4, 0);
    st(-0.1, 0.25);
    st(-0.02, 0.9);
    st(0, 1);
    st(0.03, 0.55);
    st(0.14, 0.12);
    st(0.4, 0);
    c.fillStyle = sg;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(this.latex, 0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
  }
  private drawFx(dt: number) {
    const c = this.fx.getContext('2d')!;
    const d = this.fx.width / (parseFloat(this.fx.style.width) || 1);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.fx.width, this.fx.height);
    if (!this.flakes.length && !this.sparks.length) return;
    c.setTransform(d, 0, 0, d, 0, 0);
    const k = this.k || 1;
    const fh = this.fx.height / d;
    for (const f of this.flakes) {
      f.vy += 900 * k * dt;
      f.vx *= 1 - dt * 1.8;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.a += f.va * dt;
      f.life -= dt * 0.75;
      if (f.y > fh + 20) f.life = 0;
      c.save();
      c.translate(f.x, f.y);
      c.rotate(f.a);
      c.scale(f.r, f.r * (0.55 + Math.abs(Math.sin(f.a * 1.7)) * 0.45));
      c.beginPath();
      for (let i = 0; i < f.pts.length; i += 2) c.lineTo(f.pts[i]!, f.pts[i + 1]!);
      c.closePath();
      const v = Math.round(f.tone * 255);
      c.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6));
      const fg = c.createLinearGradient(0, -1, 0, 1);
      fg.addColorStop(0, `rgb(${Math.min(255, v + 30)},${Math.min(255, v + 32)},${Math.min(255, v + 36)})`);
      fg.addColorStop(1, `rgb(${v - 50},${v - 48},${v - 44})`);
      c.fillStyle = fg;
      c.fill();
      c.restore();
    }
    this.flakes = this.flakes.filter((f) => f.life > 0);
    c.globalCompositeOperation = 'lighter';
    for (const s of this.sparks) {
      s.vy += 380 * k * dt;
      s.vx *= 1 - dt * 1.2;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt * 1.1;
      const a = Math.max(0, s.life);
      const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size * 3);
      g.addColorStop(0, `rgba(255,236,160,${a})`);
      g.addColorStop(1, 'rgba(255,190,40,0)');
      c.fillStyle = g;
      c.fillRect(s.x - s.size * 3, s.y - s.size * 3, s.size * 6, s.size * 6);
    }
    c.globalCompositeOperation = 'source-over';
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  async dealOut() {
    this.el.classList.remove('in');
    this.el.classList.add('out');
    await new Promise((r) => setTimeout(r, 330));
  }
  async dealIn() {
    this.el.classList.remove('out');
    void this.el.offsetWidth;
    this.el.classList.add('in');
    await new Promise((r) => setTimeout(r, 480));
  }
  destroy() {
    cancelAnimationFrame(this.raf);
  }
}
