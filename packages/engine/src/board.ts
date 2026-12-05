import { gsap } from 'gsap';
import { Container, Graphics, Sprite, type Texture, type Ticker } from 'pixi.js';
import type { Fx } from './fx.js';
import type { SpeedPreset } from './presets.js';
import { SYMBOL_SIZE, symbolColor, type SymbolArt } from './symbolArt.js';

export interface Pos { col: number; row: number }

const GRAVITY = 9800; // design px / s²
const SPRING_K = 560;
const SPRING_D = 17;

/** A symbol: art + glow, with spring-driven squash/stretch and a charge-up state. */
export class SymbolView extends Container {
  readonly glow: Sprite;
  readonly art: Sprite;
  cell = '';
  private base = 1;
  private sx = 1;
  private sy = 1;
  private vsx = 0;
  private vsy = 0;
  charge = 0;

  constructor(private assets: SymbolArt, cell: string, private size: number) {
    super();
    this.glow = new Sprite(assets.glow());
    this.glow.anchor.set(0.5);
    this.glow.blendMode = 'add';
    this.glow.alpha = 0;
    this.glow.width = this.glow.height = size * 1.5;
    this.art = new Sprite();
    this.art.anchor.set(0.5);
    this.addChild(this.glow, this.art);
    this.setCell(cell);
  }

  setCell(cell: string) {
    this.cell = cell;
    this.art.texture = this.assets.get(cell);
    this.base = (this.size * 0.94) / (this.art.texture.width || SYMBOL_SIZE);
    this.glow.tint = symbolColor(cell);
    this.applyScale();
  }

  /** Landing impact: squash proportional to impact speed. */
  impact(speed: number) {
    const k = Math.min(0.34, speed / 9000);
    this.vsy -= k * 26;
    this.vsx += k * 20;
  }

  tick(dt: number) {
    const ax = -SPRING_K * (this.sx - 1) - SPRING_D * this.vsx;
    const ay = -SPRING_K * (this.sy - 1) - SPRING_D * this.vsy;
    this.vsx += ax * dt;
    this.vsy += ay * dt;
    this.sx += this.vsx * dt;
    this.sy += this.vsy * dt;
    if (this.charge > 0) {
      const j = this.charge * 7;
      this.art.x = (Math.random() - 0.5) * j;
      this.art.rotation = (Math.random() - 0.5) * 0.06 * this.charge;
    }
    this.applyScale();
  }

  private applyScale() {
    const c = 1 + this.charge * 0.14;
    this.art.scale.set(this.base * this.sx * c, this.base * this.sy * c);
    // squash anchored at the bottom edge
    this.art.y = (1 - this.sy) * this.size * 0.46;
  }

  private shine?: Sprite;
  private shineMask?: Sprite;

  /** Diagonal light band sweeping across the symbol, clipped to its art. */
  sweep(band: Texture, delay = 0, duration = 0.5) {
    if (!this.shine) {
      this.shineMask = new Sprite();
      this.shineMask.anchor.set(0.5);
      this.shine = new Sprite(band);
      this.shine.anchor.set(0.5);
      this.shine.blendMode = 'add';
      this.shine.rotation = 0.42;
      this.shine.mask = this.shineMask;
      this.addChild(this.shineMask, this.shine);
    }
    const m = this.shineMask!;
    const sh = this.shine!;
    m.texture = this.art.texture;
    m.scale.copyFrom(this.art.scale);
    m.position.copyFrom(this.art.position);
    sh.height = this.size * 1.6;
    sh.width = this.size * 0.55;
    sh.visible = true;
    sh.alpha = 0.9;
    gsap.killTweensOf(sh);
    gsap.fromTo(sh, { x: -this.size * 0.85 }, { x: this.size * 0.85, delay, duration, ease: 'power2.inOut', onComplete: () => { sh.visible = false; } });
  }

  reset() {
    gsap.killTweensOf([this, this.scale, this.glow, this.art]);
    if (this.shine) {
      gsap.killTweensOf(this.shine);
      this.shine.visible = false;
    }
    this.alpha = 1;
    this.scale.set(1);
    this.sx = this.sy = 1;
    this.vsx = this.vsy = 0;
    this.charge = 0;
    this.art.x = 0;
    this.art.rotation = 0;
    this.art.tint = 0xffffff;
    this.glow.alpha = 0;
    this.applyScale();
  }
}

interface Body {
  v: SymbolView;
  col: number;
  target: number; // y; Infinity for outgoing
  vy: number;
  delay: number;
  g: number;
  bounces: number;
  landed: boolean;
  settled: boolean;
  onLand?: (impact: number) => void;
  resolve?: () => void;
  killY?: number;
}

export class Board extends Container {
  readonly symbols = new Container();
  readonly highlight = new Graphics();
  readonly beams = new Graphics();
  private grid: SymbolView[][] = [];
  private bodies: Body[] = [];
  private pool: SymbolView[] = [];
  /** where win energy flies to, in board space (set by the game) */
  energyTarget?: () => { x: number; y: number };
  /** called when the first energy from a pop reaches the target */
  onEnergyArrive?: () => void;
  private colLights: Graphics[] = [];
  timeScale = 1;

  constructor(
    ticker: Ticker,
    private assets: SymbolArt,
    readonly fx: Fx,
    readonly cols: number,
    readonly rows: number,
    readonly cellSize = 172,
  ) {
    super();
    const w = this.pixelWidth;
    const h = this.pixelHeight;
    const frame = new Graphics()
      .roundRect(-22, -22, w + 44, h + 44, 40)
      .fill({ color: 0xffd36e, alpha: 0.9 })
      .roundRect(-16, -16, w + 32, h + 32, 34)
      .fill({ color: 0x0b0620, alpha: 0.88 });
    for (let c = 0; c < cols; c++) {
      frame.roundRect(c * cellSize + 5, 5, cellSize - 10, h - 10, 22).fill({ color: 0xffffff, alpha: c % 2 ? 0.025 : 0.045 });
    }
    this.addChild(frame);
    for (let c = 0; c < cols; c++) {
      const light = new Graphics();
      light.rect(c * cellSize + 4, -16, cellSize - 8, h + 32).fill({ color: 0xffc400 });
      light.blendMode = 'add';
      light.alpha = 0;
      this.colLights.push(light);
      this.addChild(light);
    }
    const mask = new Graphics().roundRect(-14, -14, w + 28, h + 28, 30).fill(0xffffff);
    this.highlight.blendMode = 'add';
    this.beams.blendMode = 'add';
    this.addChild(mask, this.highlight, this.symbols, this.beams, fx);
    this.symbols.mask = mask;
    ticker.add((t) => this.update(Math.min(0.033, t.deltaMS / 1000) * this.timeScale));
  }

  get pixelWidth() { return this.cols * this.cellSize; }
  get pixelHeight() { return this.rows * this.cellSize; }
  cellX(c: number) { return c * this.cellSize + this.cellSize / 2; }
  cellY(r: number) { return r * this.cellSize + this.cellSize / 2; }
  viewAt(p: Pos) { return this.grid[p.col]?.[p.row]; }

  private make(cell: string): SymbolView {
    const v = this.pool.pop() ?? new SymbolView(this.assets, cell, this.cellSize);
    v.reset();
    v.setCell(cell);
    this.symbols.addChild(v);
    return v;
  }

  private recycle(v: SymbolView) {
    v.reset();
    this.symbols.removeChild(v);
    this.pool.push(v);
  }

  // ------------------------------------------------------------ physics

  private update(dt: number) {
    if (dt <= 0) return;
    for (const v of this.symbols.children as SymbolView[]) v.tick(dt);
    // bottom-most first per column so stacked bodies rest on the one below
    const byCol = new Map<number, Body[]>();
    for (const b of this.bodies) {
      let a = byCol.get(b.col);
      if (!a) byCol.set(b.col, (a = []));
      a.push(b);
    }
    for (const list of byCol.values()) {
      list.sort((a, b) => b.v.y - a.v.y);
      let below: Body | undefined;
      for (const b of list) {
        if (b.delay > 0) {
          b.delay -= dt;
          below = b;
          continue;
        }
        if (b.settled) {
          below = b;
          continue;
        }
        b.vy += GRAVITY * b.g * dt;
        b.v.y += b.vy * dt;
        if (b.killY !== undefined) {
          if (b.v.y > b.killY) {
            b.settled = true;
            this.recycle(b.v);
          }
          continue;
        }
        let floor = b.target;
        if (below && below.killY === undefined && below.v.y - this.cellSize < floor) floor = below.v.y - this.cellSize;
        if (b.v.y >= floor) {
          b.v.y = floor;
          if (floor < b.target - 0.5) {
            // resting on a body that is still moving: ride it
            b.vy = Math.min(b.vy, below?.vy ?? 0);
          } else {
            const impact = b.vy;
            if (!b.landed) {
              b.landed = true;
              b.onLand?.(impact);
            }
            if (impact > 520 && b.bounces < 2) {
              b.v.impact(impact);
              b.vy = -impact * (b.bounces ? 0.12 : 0.22);
              b.bounces++;
            } else {
              b.v.y = b.target;
              b.vy = 0;
              b.settled = true;
              b.resolve?.();
            }
          }
        }
        below = b;
      }
    }
    this.bodies = this.bodies.filter((b) => !b.settled);
  }

  private fall(v: SymbolView, col: number, target: number, opts: { delay: number; g: number; onLand?: (i: number) => void }) {
    return new Promise<void>((resolve) =>
      this.bodies.push({ v, col, target, vy: 0, delay: opts.delay, g: opts.g, bounces: 0, landed: false, settled: false, onLand: opts.onLand, resolve }),
    );
  }

  // ------------------------------------------------------------ drop / anticipation

  /**
   * Drop the old grid out and a new one in, as falling stacks.
   * Columns >= anticipationFrom stream motion-blurred symbols, light up and
   * land in slow motion.
   */
  async drop(
    cells: string[][],
    speed: SpeedPreset,
    hooks: { onLand?: (c: number, r: number, cell: string, impact: number) => void; onAnticipate?: (col: number) => void } = {},
    anticipationFrom = -1,
  ) {
    const H = this.pixelHeight;
    const g = speed.gravity;
    for (const v of this.grid.flat()) {
      const col = Math.floor(v.x / this.cellSize);
      this.bodies.push({ v, col, target: Infinity, vy: 0, delay: col * speed.columnStagger * 0.5, g: g * 1.1, bounces: 0, landed: true, settled: false, killY: H + this.cellSize });
    }
    this.clearHighlight();
    const clearLead = this.grid.length ? 0.12 / g : 0;
    const done: Promise<void>[] = [];
    let antDelay = 0;
    const antStart = clearLead + Math.max(0, anticipationFrom) * speed.columnStagger + 0.25;
    this.grid = cells.map((col, c) => {
      const anticipating = anticipationFrom >= 0 && c >= anticipationFrom && speed.anticipation > 0;
      if (anticipating) antDelay += speed.anticipation;
      const delay = clearLead + c * speed.columnStagger + antDelay;
      if (anticipating) this.anticipate(c, antStart, delay, speed, hooks.onAnticipate);
      return col.map((cell, r) => {
        const v = this.make(cell);
        v.x = this.cellX(c);
        v.y = this.cellY(r) - H - this.cellSize * 0.4;
        done.push(
          this.fall(v, c, this.cellY(r), {
            delay: delay + (this.rows - 1 - r) * speed.rowStagger,
            g: anticipating ? g * 0.42 : g,
            onLand: (impact) => {
              if (impact > 2600 && r === this.rows - 1) this.fx.dust(v.x, v.y + this.cellSize * 0.45, Math.min(1, impact / 7000));
              hooks.onLand?.(c, r, cell, impact);
            },
          }),
        );
        return v;
      });
    });
    await Promise.all(done);
    this.colLights.forEach((l) => gsap.to(l, { alpha: 0, duration: 0.3 }));
  }

  /**
   * A waiting column streams motion-blurred symbols from `start` until it lands
   * at `land`; its spotlight is dim while queued and blazes when it is next.
   */
  private anticipate(c: number, start: number, land: number, speed: SpeedPreset, onStart?: (col: number) => void) {
    const light = this.colLights[c]!;
    const ids = ['L1', 'L2', 'L3', 'L4', 'L5', 'H1', 'H2', 'H3', 'H4', 'S'];
    const t0 = performance.now();
    gsap.delayedCall(start, () => {
      onStart?.(c);
      gsap.to(light, { alpha: 0.07, duration: 0.2 });
      const spawn = () => {
        const elapsed = (performance.now() - t0) / 1000;
        if (elapsed > land - 0.05) return;
        const tex = this.assets.get(ids[Math.floor(Math.random() * ids.length)]!);
        this.fx.streak(this.cellX(c), -this.cellSize, tex, 4200, this.pixelHeight + this.cellSize * 2, 0.35);
        setTimeout(spawn, 48);
      };
      spawn();
    });
    // becomes the "next" column: spotlight up, edge sparks
    const hot = Math.max(start, land - speed.anticipation);
    gsap.delayedCall(hot, () => {
      gsap.killTweensOf(light);
      gsap.to(light, { alpha: 0.3, duration: 0.2 });
      gsap.to(light, { alpha: 0.18, duration: 0.2, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 0.2 });
      for (let i = 0; i < 5; i++) {
        gsap.delayedCall(i * 0.16, () => this.fx.sparkle(this.cellX(c) + (i % 2 ? -1 : 1) * this.cellSize * 0.46, this.pixelHeight * (0.15 + 0.7 * Math.random()), 0xffc400, 1, 20, 0.8));
      }
    });
    gsap.delayedCall(land + 0.25, () => {
      gsap.killTweensOf(light);
      gsap.to(light, { alpha: 0, duration: 0.3 });
    });
  }

  // ------------------------------------------------------------ wins / tumble

  clearHighlight() {
    this.highlight.clear();
    this.beams.clear();
  }

  /** Lift winners with a glow and a light sweep; dim and desaturate the rest. */
  async showWin(positions: Pos[], speed: SpeedPreset) {
    const win = new Set(positions.map((p) => p.col * 100 + p.row));
    this.highlight.clear();
    const pad = 8;
    for (const p of positions) {
      const color = symbolColor(this.viewAt(p)?.cell ?? '');
      this.highlight
        .roundRect(p.col * this.cellSize + pad, p.row * this.cellSize + pad, this.cellSize - pad * 2, this.cellSize - pad * 2, 28)
        .fill({ color, alpha: 0.16 });
    }
    this.highlight.alpha = 0;
    gsap.to(this.highlight, { alpha: 1, duration: 0.2 });
    const band = this.fx.tex.band;
    this.grid.forEach((col, c) =>
      col.forEach((v, r) => {
        if (win.has(c * 100 + r)) {
          const d = c * 0.035 + r * 0.02;
          gsap.to(v.glow, { alpha: 0.7, duration: 0.25, delay: d });
          gsap.fromTo(v.scale, { x: 1, y: 1 }, { x: 1.1, y: 1.1, duration: 0.35, delay: d, ease: 'back.out(3)' });
          v.sweep(band, d + 0.05, 0.45);
          gsap.delayedCall(d + 0.1, () => this.fx.sparkle(v.x, v.y, symbolColor(v.cell), 2, this.cellSize * 0.42, 0.7));
        } else {
          gsap.to(v, { alpha: 0.38, duration: 0.2 });
          v.art.tint = 0x8f86b4;
        }
      }),
    );
    await wait(speed.winHold);
  }

  undim() {
    this.grid.flat().forEach((v) => {
      gsap.to(v, { alpha: 1, duration: 0.2 });
      v.art.tint = 0xffffff;
    });
  }

  /** Inhale → pop into light and energy → survivors fall under gravity → fresh symbols stack in. */
  async tumble(removed: Pos[], fill: string[][], speed: SpeedPreset, intensity = 0.5) {
    const rm = new Set(removed.map((p) => p.col * 100 + p.row));
    const popping = removed.map((p) => this.viewAt(p)).filter((v): v is SymbolView => !!v);
    const inhale = speed.removeDuration * 0.55;
    // inhale: symbols draw in and brighten
    await new Promise<void>((res) => {
      gsap.to(popping.map((v) => v.scale), { x: 0.9, y: 0.9, duration: inhale, ease: 'power2.in', onComplete: res });
      gsap.to(popping.map((v) => v.glow), { alpha: 1, duration: inhale });
    });
    // pop: light, motes and energy that flies into the win plate
    const target = this.energyTarget;
    let arrived = false;
    const arrive = () => {
      if (arrived) return;
      arrived = true;
      this.onEnergyArrive?.();
    };
    const perSymbol = popping.length > 14 ? 1 : 2;
    popping.forEach((v) => {
      const color = symbolColor(v.cell);
      this.fx.bloom(v.x, v.y, color, 0.55 + intensity * 0.25, 0.85);
      this.fx.motes(v.x, v.y, color, 4, 360 + intensity * 260, 0.8);
      if (target) this.fx.energy(v.x, v.y, color, perSymbol, target, arrive, 0.55 + Math.random() * 0.15);
      gsap.to(v.scale, { x: 1.28, y: 1.28, duration: 0.16, ease: 'power2.out' });
      gsap.to(v, { alpha: 0, duration: 0.14, delay: 0.03 });
    });
    this.highlight.clear();
    this.undim();
    await wait(0.14);
    const done: Promise<void>[] = [];
    this.grid = this.grid.map((col, c) => {
      const kept = col.filter((_, r) => !rm.has(c * 100 + r));
      col.filter((_, r) => rm.has(c * 100 + r)).forEach((v) => this.recycle(v));
      const fresh = (fill[c] ?? []).map((cell, i, arr) => {
        const v = this.make(cell);
        v.x = this.cellX(c);
        v.y = this.cellY(i - arr.length) - this.cellSize * 0.35;
        return v;
      });
      const next = [...fresh, ...kept];
      next.forEach((v, r) => {
        const ty = this.cellY(r);
        if (Math.abs(v.y - ty) < 0.5) return;
        done.push(this.fall(v, c, ty, { delay: c * speed.columnStagger * 0.35, g: speed.gravity }));
      });
      return next;
    });
    await Promise.all(done);
  }

  pulse(positions: Pos[]) {
    for (const p of positions) {
      const v = this.viewAt(p);
      if (!v) continue;
      gsap.timeline()
        .to(v.glow, { alpha: 1, duration: 0.1 })
        .to(v.scale, { x: 1.3, y: 1.3, duration: 0.14, ease: 'back.out(3)' }, 0)
        .to(v.scale, { x: 1, y: 1, duration: 0.5, ease: 'elastic.out(1, 0.35)' })
        .to(v.glow, { alpha: 0.25, duration: 0.5 }, '<');
    }
  }

  /** Energy beams linking scatters (anticipation / trigger). */
  linkScatters(positions: Pos[]) {
    this.beams.clear();
    if (positions.length < 2) return;
    const pts = positions.map((p) => [this.cellX(p.col), this.cellY(p.row)] as const);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i]!;
      const [x2, y2] = pts[i + 1]!;
      this.beams.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0xffc400, width: 14, alpha: 0.35 });
      this.beams.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0xfff3b0, width: 4, alpha: 0.9 });
    }
    this.beams.alpha = 0;
    gsap.to(this.beams, { alpha: 1, duration: 0.2 });
    gsap.to(this.beams, { alpha: 0.4, duration: 0.18, yoyo: true, repeat: 5, delay: 0.2 });
  }

  centroid(positions: Pos[]) {
    const x = positions.reduce((a, p) => a + this.cellX(p.col), 0) / positions.length;
    const y = positions.reduce((a, p) => a + this.cellY(p.row), 0) / positions.length;
    return { x, y };
  }
}

export const wait = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000));
