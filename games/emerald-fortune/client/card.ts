/**
 * The live card: stacked canvases (print · hologram · latex · ink marks) plus a stage overlay for
 * latex flakes. Handles scratching with a coin edge, coverage per scratch area, auto-clearing a
 * mostly scratched area, "reveal all", the moving hologram and the marker rings round winners.
 */
import { W, H, areas, brushStamp, canvas, foilMask, latexTexture, printCard, printLatex, shapePath, type Area, type PrintSpec } from './print.js';

const GRID = 2; // coverage grid cell, card units
const GW = Math.ceil(W / GRID), GH = Math.ceil(H / GRID);
const AUTO_CLEAR = 0.58;

type Flake = { x: number; y: number; vx: number; vy: number; r: number; a: number; va: number; life: number; tone: number; pts: number[] };
type Ring = { area: Area; t0: number; color: string; seed: number; delay: number };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; size: number };

export class CardView {
  readonly el: HTMLDivElement;
  private art: HTMLCanvasElement;
  private foil: HTMLCanvasElement;
  private latex: HTMLCanvasElement;
  private ink: HTMLCanvasElement;
  private gloss: HTMLCanvasElement;
  private sheenTmp: HTMLCanvasElement;
  private glitter: { x: number; y: number; a: number; ph: number; s: number; hue: number }[] = [];
  private fx: HTMLCanvasElement;
  private mask: HTMLCanvasElement;
  private rings: HTMLCanvasElement; // diffraction pattern for the hologram
  private tex: HTMLCanvasElement | null = null;
  private brushes: HTMLCanvasElement[] = [];
  private sc = 1.6;
  private grid = new Uint16Array(GW * GH); // area index + 1 for covered latex cells, 0 elsewhere
  private areaCells: number[] = [];
  private areaLeft: number[] = [];
  private A = areas();
  private revealed = new Set<string>();
  private clearing = new Set<string>();
  private flakes: Flake[] = [];
  private sparks: Spark[] = [];
  private ringList: Ring[] = [];
  private light = { x: 0.2, y: -0.3, tx: 0.2, ty: -0.3, hover: false };
  private active = false;
  private down = false;
  private last: { x: number; y: number } | null = null;
  private raf = 0;
  private lastFoil = 0;
  onReveal: (id: string) => void = () => undefined;
  onScratch: (amount: number, speed: number) => void = () => undefined;

  constructor(private stage: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'card';
    this.art = canvas(1, 1);
    this.foil = canvas(1, 1);
    this.latex = canvas(1, 1);
    this.ink = canvas(1, 1);
    this.art.className = 'l-art';
    this.foil.className = 'l-foil';
    this.latex.className = 'l-latex';
    this.ink.className = 'l-ink';
    this.gloss = canvas(1, 1);
    this.gloss.className = 'l-gloss';
    this.sheenTmp = canvas(1, 1);
    this.el.append(this.art, this.foil, this.latex, this.ink, this.gloss);
    this.fx = canvas(1, 1);
    this.fx.className = 'fx';
    this.mask = canvas(1, 1);
    this.rings = canvas(1, 1);
    stage.append(this.el, this.fx);
    this.wire();
    this.layout();
    addEventListener('resize', () => this.layout());
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  /** card units → css pixels */
  private get k() {
    return this.el.getBoundingClientRect().width / W;
  }

  /** fit the card into the stage; canvases keep their resolution, so a resize never loses scratches */
  layout() {
    const r = this.stage.getBoundingClientRect();
    const pad = r.width < 560 ? 10 : 26;
    const h = Math.max(200, Math.min(r.height - pad * 2, ((r.width - pad * 2) * H) / W));
    this.el.style.height = `${h}px`;
    this.el.style.width = `${(h * W) / H}px`;
    const d = Math.min(2, devicePixelRatio || 1);
    this.fx.width = Math.round(r.width * d);
    this.fx.height = Math.round(r.height * d);
    this.fx.style.width = `${r.width}px`;
    this.fx.style.height = `${r.height}px`;
  }

  /** one-time heavy setup: resolution, latex texture, brushes, foil mask and diffraction rings */
  async prepare() {
    const h = this.el.getBoundingClientRect().height || 700;
    this.sc = Math.max(1.1, Math.min(2, (h * Math.min(2, devicePixelRatio || 1)) / H));
    for (const k of [this.art, this.foil, this.latex, this.ink]) {
      k.width = Math.round(W * this.sc);
      k.height = Math.round(H * this.sc);
    }
    await new Promise((r) => setTimeout(r, 0));
    this.tex = latexTexture(Math.min(1.5, this.sc));
    this.brushes = [1, 2, 3, 4].map((s) => brushStamp(this.sc, s));
    this.mask = canvas(W * this.sc, H * this.sc);
    foilMask(this.mask, this.sc);
    const gs = 0.5;
    this.gloss.width = this.sheenTmp.width = Math.round(W * this.sc * gs);
    this.gloss.height = this.sheenTmp.height = Math.round(H * this.sc * gs);
    // glitter: points on the foil that flash as the light passes their angle
    const md = this.mask.getContext('2d')!.getImageData(0, 0, this.mask.width, this.mask.height).data;
    this.glitter = [];
    for (let tries = 0; tries < 6000 && this.glitter.length < 170; tries++) {
      const x = Math.random() * this.mask.width, y = Math.random() * this.mask.height * 0.3;
      if (md[((y | 0) * this.mask.width + (x | 0)) * 4 + 3]! < 90) continue;
      this.glitter.push({ x, y, a: Math.random() * Math.PI * 2, ph: Math.random(), s: (1.5 + Math.random() * 3.5) * this.sc, hue: [48, 90, 160, 190, 205][(Math.random() * 5) | 0]! });
    }
    // diffraction: fine concentric rings around a point off the card
    const rk = canvas(W * this.sc * 1.6, H * this.sc * 1.6);
    const rc = rk.getContext('2d')!;
    const cx = rk.width * 0.15, cy = -rk.height * 0.3;
    for (let r = 4, i = 0; r < rk.width * 2.2; r += 2.6 * this.sc, i++) {
      rc.beginPath();
      rc.arc(cx, cy, r, 0, Math.PI * 2);
      rc.strokeStyle = i % 2 ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.35)';
      rc.lineWidth = 1.3 * this.sc;
      rc.stroke();
    }
    this.rings = rk;
  }

  /** print a fresh card under fresh latex */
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

  // ---------------------------------------------------------------- scratching
  private toCard(e: PointerEvent) {
    const r = this.el.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  private wire() {
    const el = this.el;
    el.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      this.down = true;
      this.last = this.toCard(e);
      this.stamp(this.last.x, this.last.y, 0, 0);
    });
    el.addEventListener('pointermove', (e) => {
      const p = this.toCard(e);
      if (!this.down || !this.last || !this.active) return;
      const evs = (e.getCoalescedEvents?.() ?? [e]).map((q) => this.toCard(q));
      for (const q of evs) this.strokeTo(q.x, q.y);
      void p;
    });
    const up = () => {
      this.down = false;
      this.last = null;
      this.onScratch(0, 0);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    this.stage.addEventListener('pointermove', (e) => {
      const r = this.stage.getBoundingClientRect();
      this.light.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.light.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      this.light.hover = true;
    });
    this.stage.addEventListener('pointerleave', () => (this.light.hover = false));
  }
  private strokeTo(x: number, y: number) {
    const l = this.last!;
    const d = Math.hypot(x - l.x, y - l.y);
    const n = Math.max(1, Math.ceil(d / 3.5));
    for (let i = 1; i <= n; i++) this.stamp(l.x + ((x - l.x) * i) / n, l.y + ((y - l.y) * i) / n, (x - l.x) / n, (y - l.y) / n);
    this.last = { x, y };
  }
  /** erase one coin-edge stamp of latex; returns cells freed */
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
    // coverage: clear the grid cells under the stamp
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
    if (freed && !quiet) {
      const n = Math.min(3, Math.round(freed / 14 + Math.random() * 0.7));
      for (let i = 0; i < n; i++) this.flake(x, y, dx, dy);
      this.onScratch(freed, Math.hypot(dx, dy));
    }
    for (const ai of touched) this.checkArea(ai);
    return freed;
  }
  private checkArea(ai: number) {
    const a = this.A[ai]!;
    if (this.revealed.has(a.id) || this.clearing.has(a.id)) return;
    if (1 - this.areaLeft[ai]! / this.areaCells[ai]! >= AUTO_CLEAR) void this.clearArea(ai);
  }
  /** wipe what is left of an area's latex in a short fade, with a puff of flakes */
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
      await new Promise((r) => setTimeout(r, ms / steps));
    }
    // drop the area's remaining cells
    for (let i = 0; i < this.grid.length; i++) if (this.grid[i] === ai + 1) this.grid[i] = 0;
    this.areaLeft[ai] = 0;
    this.revealed.add(a.id);
    this.clearing.delete(a.id);
    this.onReveal(a.id);
  }

  /** scratch everything left, area by area with a coin, the way a person would */
  async revealAll(fast = false) {
    const groups = [[0, 1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12], [13, 14, 15], [16, 17, 18]];
    for (const g of groups) {
      const todo = g.filter((i) => !this.revealed.has(this.A[i]!.id));
      if (!todo.length) continue;
      if (fast) {
        await Promise.all(todo.map((i) => this.clearArea(i, 80)));
        continue;
      }
      await Promise.all(todo.map((i, k) => this.autoScratch(i, k * 40)));
    }
  }
  private async autoScratch(ai: number, delay: number) {
    await new Promise((r) => setTimeout(r, delay));
    const a = this.A[ai]!;
    const b = a.box;
    const rows = a.shape.kind === 'circle' ? 3 : 3;
    const pts: { x: number; y: number }[] = [];
    for (let r = 0; r <= rows; r++) {
      const y = b.y + 8 + ((b.h - 16) * r) / rows;
      pts.push({ x: r % 2 ? b.x + b.w - 6 : b.x + 6, y });
      pts.push({ x: r % 2 ? b.x + 6 : b.x + b.w - 6, y: y + (b.h - 16) / rows / 2 });
    }
    let prev = pts[0]!;
    const t0 = performance.now(), dur = 230;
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
  /** a hand-drawn marker ring round an area */
  ring(id: string, color = '#e0262b', delay = 0) {
    const area = this.A.find((a) => a.id === id);
    if (!area || this.ringList.some((r) => r.area === area && r.color === color)) return;
    this.ringList.push({ area, t0: performance.now(), color, seed: Math.random() * 1000, delay });
    const b = area.box;
    for (let i = 0; i < 14; i++) this.spark(b.x + b.w / 2, b.y + b.h / 2);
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
  /** a gold glow round an area (win-all) */
  glowAll() {
    for (let i = 4; i < this.A.length; i++) this.ring(this.A[i]!.id, '#d99a00', (i - 4) * 70);
  }

  // ---------------------------------------------------------------- particles
  private flake(x: number, y: number, dx: number, dy: number) {
    const k = this.k, r = this.el.getBoundingClientRect(), s = this.stage.getBoundingClientRect();
    const px = r.left - s.left + x * k, py = r.top - s.top + y * k;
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
      x: px, y: py,
      vx: (dx / sp) * (40 + Math.random() * 90) * k + (Math.random() - 0.5) * 70 * k,
      vy: (dy / sp) * (40 + Math.random() * 60) * k - (40 + Math.random() * 90) * k,
      r: (0.9 + Math.random() * 1.9) * k, a: Math.random() * 6, va: (Math.random() - 0.5) * 14, life: 1, tone: 0.62 + Math.random() * 0.3, pts,
    });
  }
  private spark(x: number, y: number) {
    const k = this.k, r = this.el.getBoundingClientRect(), s = this.stage.getBoundingClientRect();
    const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 160) * k;
    this.sparks.push({ x: r.left - s.left + x * k, y: r.top - s.top + y * k, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40 * k, life: 1, size: (2 + Math.random() * 3) * k });
  }
  /** a burst of gold sparks over the whole card */
  celebrate(n = 60) {
    for (let i = 0; i < n; i++) this.spark(W * (0.1 + Math.random() * 0.8), H * (0.3 + Math.random() * 0.55));
  }

  // ---------------------------------------------------------------- frame loop
  private prevT = performance.now();
  private loop(now: number) {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.prevT) / 1000);
    this.prevT = now;
    // light drifts on its own, and follows the pointer when it is over the table
    const L = this.light;
    if (!L.hover) {
      L.tx = Math.sin(now / 2300) * 0.7;
      L.ty = Math.cos(now / 3100) * 0.6 - 0.1;
    }
    L.x += (L.tx - L.x) * Math.min(1, dt * 4);
    L.y += (L.ty - L.y) * Math.min(1, dt * 4);
    if (now - this.lastFoil > 33 && this.tex) {
      this.lastFoil = now;
      this.drawFoil(now);
      this.drawGloss();
    }
    if (this.ringList.length) this.drawRings(now);
    this.drawFx(dt);
    this.el.style.setProperty('--lx', String(L.x));
    this.el.style.setProperty('--ly', String(L.y));
  }
  private drawFoil(now: number) {
    const c = this.foil.getContext('2d')!;
    const w = this.foil.width, h = this.foil.height;
    const L = this.light;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, w, h);
    // rainbow bands, angled and slid by the light
    const ang = 0.9 + L.x * 0.5;
    const len = Math.hypot(w, h);
    const ox = w / 2 + L.x * w * 0.35, oy = h / 2 + L.y * h * 0.35;
    const dx = Math.cos(ang) * len * 0.5, dy = Math.sin(ang) * len * 0.5;
    const g = c.createLinearGradient(ox - dx, oy - dy, ox + dx, oy + dy);
    const HUES = [48, 72, 110, 150, 178, 196, 212, 190, 160, 120, 80, 52];
    const shift = (L.x * 0.9 + L.y * 0.6 + now / 9000) % 1;
    for (let i = 0; i <= 18; i++) {
      const h = HUES[(i + Math.floor(shift * HUES.length) + HUES.length) % HUES.length]!;
      const silver = i % 4 === 3;
      g.addColorStop(i / 18, silver ? 'hsl(200 12% 86%)' : `hsl(${h} 88% ${i % 2 ? 68 : 56}%)`);
    }
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    // diffraction rings slide against the bands
    c.globalCompositeOperation = 'overlay';
    c.globalAlpha = 0.55;
    c.drawImage(this.rings, -w * 0.3 + L.x * w * 0.12, -h * 0.3 + L.y * h * 0.12);
    // specular band
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'screen';
    const sx = w * (0.5 + L.x * 0.6), sy = h * (0.25 + L.y * 0.3);
    const sg = c.createRadialGradient(sx, sy, 0, sx, sy, w * 0.45);
    sg.addColorStop(0, 'rgba(255,255,255,.75)');
    sg.addColorStop(0.35, 'rgba(255,255,255,.18)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sg;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(this.mask, 0, 0);
    // glitter flashes
    c.globalCompositeOperation = 'lighter';
    for (const g of this.glitter) {
      const t = Math.cos(g.a) * L.x + Math.sin(g.a) * L.y + now / 7000;
      const f = Math.abs(((t * 1.6 + g.ph) % 1 + 1) % 1 - 0.5) * 2; // 0 … 1
      const I = Math.pow(Math.max(0, 1 - f * 5), 2);
      if (I < 0.02) continue;
      const r = g.s * (0.6 + I * 1.6);
      const rg = c.createRadialGradient(g.x, g.y, 0, g.x, g.y, r * 2.2);
      rg.addColorStop(0, `hsla(${g.hue} 100% 92% / ${I})`);
      rg.addColorStop(1, `hsla(${g.hue} 100% 70% / 0)`);
      c.fillStyle = rg;
      c.fillRect(g.x - r * 2.2, g.y - r * 2.2, r * 4.4, r * 4.4);
      c.fillStyle = `rgba(255,255,255,${I * 0.9})`;
      c.fillRect(g.x - r * 2.6, g.y - 0.5 * this.sc, r * 5.2, 1 * this.sc);
      c.fillRect(g.x - 0.5 * this.sc, g.y - r * 2.6, 1 * this.sc, r * 5.2);
    }
    c.globalCompositeOperation = 'source-over';
  }

  /** the laminate's gloss sweeping over the card, and the latex catching the light like metal */
  private drawGloss() {
    const c = this.gloss.getContext('2d')!;
    const w = this.gloss.width, h = this.gloss.height;
    const L = this.light;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, w, h);
    // a long diagonal streak plus a soft broad highlight
    const u = 0.5 + L.x * 0.55 + L.y * 0.15;
    const g = c.createLinearGradient(0, 0, w, h * 0.55);
    const st = (o: number, a: number) => g.addColorStop(Math.min(1, Math.max(0, u + o)), `rgba(255,255,255,${a})`);
    st(-0.3, 0);
    st(-0.07, 0.07);
    st(-0.012, 0.3);
    st(0, 0.42);
    st(0.01, 0.16);
    st(0.06, 0.1);
    st(0.08, 0.02);
    st(0.11, 0.12);
    st(0.13, 0);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const rg = c.createRadialGradient(w * (0.5 + L.x * 0.4), h * (0.2 + L.y * 0.25), 0, w * (0.5 + L.x * 0.4), h * (0.2 + L.y * 0.25), w * 0.9);
    rg.addColorStop(0, 'rgba(255,255,255,.14)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = rg;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(this.art, 0, 0, w, h);
    // latex: brighter, narrower bands, only where latex is left
    const t = this.sheenTmp.getContext('2d')!;
    t.globalCompositeOperation = 'source-over';
    t.clearRect(0, 0, w, h);
    const v = 0.5 + L.x * 0.7 - L.y * 0.2;
    const lg = t.createLinearGradient(0, h * 0.25, w, h * 0.75);
    const ls = (o: number, a: number) => lg.addColorStop(Math.min(1, Math.max(0, v + o)), `rgba(255,255,255,${a})`);
    ls(-0.4, 0);
    ls(-0.12, 0.12);
    ls(-0.03, 0.5);
    ls(0, 0.62);
    ls(0.04, 0.3);
    ls(0.16, 0.06);
    ls(0.4, 0);
    t.fillStyle = lg;
    t.fillRect(0, 0, w, h);
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(this.latex, 0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
    c.drawImage(this.sheenTmp, 0, 0);
  }
  private drawFx(dt: number) {
    const c = this.fx.getContext('2d')!;
    const d = this.fx.width / (this.fx.getBoundingClientRect().width || 1);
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

  /** card in / out animations */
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
