import { gsap } from 'gsap';
import { BlurFilter, Container, FillGradient, Graphics, Sprite, Text, TilingSprite, type Texture, type Ticker } from 'pixi.js';
import { fonts } from './hud.js';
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
  /** formats a coin's x-bet value for its live label (set by the game) */
  static fmt: (x: number) => string = (x) => `${x}×`;
  /** share of the cell a symbol fills: lows sit smaller so the premium symbols lead */
  static fit: (cell: string) => number = () => 0.94;
  private valueText?: Text;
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
    this.base = (this.size * SymbolView.fit(cell)) / (this.art.texture.width || SYMBOL_SIZE);
    this.glow.tint = symbolColor(cell);
    this.updateLabel();
    this.applyScale();
  }

  private updateLabel() {
    const cash = /^C:\d/.test(this.cell);
    const coll = this.cell.startsWith('K:');
    if (!cash && !coll) {
      if (this.valueText) this.valueText.visible = false;
      return;
    }
    if (!this.valueText) {
      // chunky embossed gold numerals, like the premium buffalo games
      this.valueText = new Text({
        text: '',
        style: {
          fontFamily: fonts.display,
          fontWeight: '400',
          fontSize: 46,
          fill: new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xfffbe0 }, { offset: 0.45, color: 0xffd23f }, { offset: 1, color: 0xd98200 }], textureSpace: 'local' }),
          stroke: { color: 0x3a1a00, width: 7, join: 'round' },
          dropShadow: { color: 0x000000, alpha: 0.55, blur: 3, distance: 3, angle: Math.PI / 2 },
          align: 'center',
        },
      });
      this.valueText.anchor.set(0.5);
      this.addChild(this.valueText);
    }
    const v = Number(this.cell.slice(2));
    const l = this.valueText;
    l.visible = true;
    if (coll && v === 0) {
      l.text = 'STAMPEDE';
      l.style.fontSize = 24;
      l.style.stroke = { color: 0x062a66, width: 5, join: 'round' };
    } else {
      l.text = SymbolView.fmt(v);
      l.style.fontSize = l.text.length > 6 ? 34 : l.text.length > 4 ? 40 : 50;
      l.style.stroke = { color: coll ? 0x062a66 : 0x3a1a00, width: 7, join: 'round' };
    }
    l.y = 4;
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
    if (this.valueText) this.valueText.scale.set((this.size / 200) * this.sx, (this.size / 200) * this.sy);
    // squash anchored at the bottom edge
    this.art.y = (1 - this.sy) * this.size * 0.46;
  }

  private shine?: Sprite;
  private shineMask?: Sprite;

  /** Diagonal light band sweeping across the symbol, clipped to its art. */
  sweep(band: Texture, delay = 0, duration = 0.5, tint = 0xffffff) {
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
    sh.tint = tint;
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

type ReelItem = { v: SymbolView; base: number };
type ReelCol = { strip: ReelItem[]; st: { off: number }; spinning: boolean; tick: () => void; started: Promise<void> };
type ReelSpin = { cols: ReelCol[]; t0: number };

export class Board extends Container {
  readonly symbols = new Container();
  readonly highlight = new Graphics();
  readonly beams = new Graphics();
  private grid: SymbolView[][] = [];
  private bodies: Body[] = [];
  private pool: SymbolView[] = [];
  /** symbols shown blurring past in anticipation streams */
  streamIds = ['L1', 'L2', 'L3', 'L4', 'L5', 'H1', 'H2', 'H3', 'H4'];
  /** where win energy flies to, in board space (set by the game) */
  energyTarget?: () => { x: number; y: number };
  /** called when the first energy from a pop reaches the target */
  onEnergyArrive?: () => void;
  private colLights: Graphics[] = [];
  /** reel frame colours: metal rim, back panel and reel wells (top, bottom) */
  static frame = { rim: [0xffe9a8, 0x9a5e0c] as [number, number], panel: [0x1a2a4c, 0x0c1528] as [number, number], well: [0x22355e, 0x14203d] as [number, number], glass: 1 };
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
    const fr = Board.frame;
    const lg = (a: number, c: number) =>
      new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: a }, { offset: 1, color: c }], textureSpace: 'local' });
    const frame = new Graphics()
      // drop shadow
      .roundRect(-30, -20, w + 60, h + 64, 46)
      .fill({ color: 0x000000, alpha: 0.4 })
      // metal rim with a bevel
      .roundRect(-26, -26, w + 52, h + 52, 44)
      .fill(lg(fr.rim[0], fr.rim[1]))
      .roundRect(-20, -20, w + 40, h + 40, 38)
      .fill(lg(fr.rim[1], fr.rim[0]))
      .roundRect(-16, -16, w + 32, h + 32, 34)
      .fill({ color: 0x000000, alpha: 0.6 })
      .roundRect(-14, -14, w + 28, h + 28, 32)
      .fill({ fill: lg(fr.panel[0], fr.panel[1]), alpha: fr.glass } as never);
    frame.alpha = 1;
    for (let c = 0; c < cols; c++) {
      frame.roundRect(c * cellSize + 6, 6, cellSize - 12, h - 12, 24).fill(lg(fr.well[0], fr.well[1])); // wells
    }
    // studs on the rim
    for (const [sx, sy] of [[-23, -23], [w + 23, -23], [-23, h + 23], [w + 23, h + 23], [w / 2, -23], [w / 2, h + 23]] as [number, number][]) {
      frame.circle(sx, sy, 7).fill(lg(0xffffff, fr.rim[1])).circle(sx, sy, 7).stroke({ color: 0x000000, width: 1.5, alpha: 0.4 });
    }
    this.addChild(frame);
    this.frameGfx = frame;
    for (let c = 0; c < cols; c++) {
      const light = new Graphics();
      light.rect(c * cellSize + 4, -16, cellSize - 8, h + 32).fill({ color: 0xffffff });
      light.tint = 0xffc400;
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

  private frameGfx!: Graphics;
  private frameArt?: Sprite;
  private reelArt?: Sprite;

  /**
   * Painted reel frame drawn over the board edge. `inset` is how far the art's
   * opening sits inside the image (fraction of width/height) so the opening lines up with the reels.
   */
  setFrameArt(tex: Texture, inset = { x: 0.06, y: 0.075 }) {
    this.frameArt = new Sprite(tex);
    const w = this.pixelWidth;
    const h = this.pixelHeight;
    this.frameArt.width = w / (1 - inset.x * 2);
    this.frameArt.height = h / (1 - inset.y * 2);
    this.frameArt.position.set(-this.frameArt.width * inset.x, -this.frameArt.height * inset.y);
    this.addChildAt(this.frameArt, this.getChildIndex(this.symbols) + 1);
    this.frameArt.eventMode = 'none';
    // the drawn metal rim is replaced by the painted one
    this.frameGfx.visible = false;
  }

  /**
   * Frame built from painted parts: a beam repeated along each side (rotated
   * for the posts), corner pieces and an optional crest centred on the top.
   * Built in code so it always fits the reels exactly.
   */
  setBeamFrame(beam: Texture, opts: { corner?: Texture; crest?: Texture; thickness?: number; tile?: boolean } = {}) {
    const T = opts.thickness ?? Math.round(this.cellSize * 0.3);
    const w = this.pixelWidth;
    const h = this.pixelHeight;
    const layer = new Container();
    layer.eventMode = 'none';
    // soft shadow the frame casts outward, and an inner shadow over the reel edge for depth
    const shade = new Graphics()
      .roundRect(-T - 14, -T - 6, w + T * 2 + 28, h + T * 2 + 26, 24)
      .fill({ color: 0x000000, alpha: 0.35 });
    // the shadow goes under everything, never over the symbols
    this.addChildAt(shade, 0);
    const inner = new Graphics();
    for (let i = 0; i < 8; i++) inner.rect(-i, -i, w + i * 2, h + i * 2).stroke({ color: 0x000000, width: 1, alpha: 0.09 * (8 - i) });
    // one stretched beam per side (no tiling seams); posts are the same beam turned upright
    const side = (len: number, x: number, y: number, rot: number) => {
      // tile: repeat the beam at its own proportions (block patterns); else stretch one beam (wood grain)
      const k = T / beam.height;
      const s = opts.tile ? new TilingSprite({ texture: beam, width: len, height: T }) : new Sprite(beam);
      if (s instanceof TilingSprite) {
        s.tileScale.set(k);
        const tw = beam.width * k;
        s.tilePosition.x = (len - tw * Math.max(1, Math.round(len / tw))) / 2;
      } else {
        s.width = len;
        s.height = T;
      }
      s.rotation = rot;
      s.position.set(x, y);
      layer.addChild(s);
    };
    side(h + T * 2, 0, -T, Math.PI / 2);
    side(h + T * 2, w + T, -T, Math.PI / 2);
    side(w + T * 2, -T, -T, 0);
    side(w + T * 2, -T, h, 0);
    // thin gold inner trim where wood meets reels
    layer.addChild(new Graphics().rect(-3, -3, w + 6, h + 6).stroke({ color: 0xd9b25a, width: 3, alpha: 0.9 }));
    const cs = T * 1.05;
    for (const [cx, cy] of [[-T / 2, -T / 2], [w + T / 2, -T / 2], [-T / 2, h + T / 2], [w + T / 2, h + T / 2]] as [number, number][]) {
      if (!opts.corner) continue;
      const c = new Sprite(opts.corner);
      c.anchor.set(0.5);
      c.width = c.height = cs;
      c.position.set(cx, cy);
      layer.addChild(c);
    }
    if (opts.crest) {
      const c = new Sprite(opts.crest);
      c.anchor.set(0.5, 0.86);
      c.scale.set((w * 0.24) / opts.crest.width);
      c.position.set(w / 2, -T * 0.15);
      layer.addChild(c);
    }
    this.addChildAt(layer, this.getChildIndex(this.symbols) + 1);
    this.addChildAt(inner, this.getChildIndex(this.symbols) + 1);
  }

  /**
   * Frame of carved stone blocks round the reels (the look of the wheel's stone rim):
   * one row of big blocks of varied length with chamfered edges, light from the top
   * left, mortar joints and the odd crack. Inside it runs a gold band: a painted strip
   * repeated at its own proportions (`band`), or a shaded gold bar if none is given.
   */
  setStoneFrame(opts: { thickness?: number; band?: Texture; bandFrac?: number } = {}) {
    const T = opts.thickness ?? Math.round(this.cellSize * 0.44);
    const b = Math.round(T * (opts.bandFrac ?? 0.34));
    const S = T - b;
    const w = this.pixelWidth;
    const h = this.pixelHeight;
    const layer = new Container();
    layer.eventMode = 'none';
    const shadow = new Graphics().roundRect(-T - 14, -T - 6, w + T * 2 + 28, h + T * 2 + 26, 24).fill({ color: 0x000000, alpha: 0.42 });
    this.addChildAt(shadow, 0);
    const g = new Graphics();
    layer.addChild(g);
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const tones = [0xb8a47e, 0xa99671, 0xc2ae88, 0xa18d68];
    const tint = (c: number, k: number) => {
      const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
      return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
    };
    // mortar bed under the stone ring
    g.rect(-T, -T, w + T * 2, S).rect(-T, h + b, w + T * 2, S).rect(-T, -b, S, h + b * 2).rect(w + b, -b, S, h + b * 2).fill(0x3a3024);
    const block = (x: number, y: number, bw: number, bh: number, lit: number) => {
      const gap = 2.5;
      x += gap; y += gap; bw -= gap * 2; bh -= gap * 2;
      const tone = tones[Math.floor(rnd() * tones.length)]!;
      const fill = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 1, y: 1 }, colorStops: [{ offset: 0, color: tint(tone, lit * 1.1) }, { offset: 1, color: tint(tone, lit * 0.74) }], textureSpace: 'local' });
      const ch = Math.min(bw, bh) * 0.1;
      g.poly([x + ch, y, x + bw - ch, y, x + bw, y + ch, x + bw, y + bh - ch, x + bw - ch, y + bh, x + ch, y + bh, x, y + bh - ch, x, y + ch]).fill(fill).stroke({ color: 0x2c2418, width: 2.5, alpha: 0.85, join: 'round' });
      // bevel: light top and left lips, dark bottom and right
      g.moveTo(x + ch, y + 3).lineTo(x + bw - ch, y + 3).stroke({ color: 0xfff6e0, width: 3.5, alpha: 0.42 });
      g.moveTo(x + 3, y + ch).lineTo(x + 3, y + bh - ch).stroke({ color: 0xfff6e0, width: 3, alpha: 0.28 });
      g.moveTo(x + ch, y + bh - 3).lineTo(x + bw - ch, y + bh - 3).stroke({ color: 0x000000, width: 3.5, alpha: 0.28 });
      g.moveTo(x + bw - 3, y + ch).lineTo(x + bw - 3, y + bh - ch).stroke({ color: 0x000000, width: 3, alpha: 0.22 });
      // a crack or two, and a chip off a corner now and then
      const cracks = rnd() < 0.55 ? 1 : rnd() < 0.5 ? 2 : 0;
      for (let k2 = 0; k2 < cracks; k2++) {
        let cx = x + bw * (0.15 + rnd() * 0.7);
        let cy = y + bh * (0.1 + rnd() * 0.3);
        g.moveTo(cx, cy);
        for (let k = 0; k < 3; k++) {
          cx += (rnd() - 0.5) * Math.min(bw, bh) * 0.35;
          cy += bh * 0.15;
          g.lineTo(cx, cy);
        }
        g.stroke({ color: 0x5a4a36, width: 1.8, alpha: 0.7 });
      }
      if (rnd() < 0.3) g.poly([x + bw - ch, y, x + bw - ch - bh * 0.18, y, x + bw - ch, y + bh * 0.16]).fill({ color: 0x3a3024, alpha: 0.8 });
    };
    // runs of big blocks, each one to two times as long as the ring is thick
    const run = (len: number, place: (o: number, l: number) => void) => {
      let o = 0;
      while (o < len - 1) {
        let l = S * (1.15 + rnd() * 0.9);
        if (len - o < l * 1.5) l = len - o;
        place(o, l);
        o += l;
      }
    };
    run(w + b * 2, (o, l) => block(-b + o, -T, l, S, 1.08));
    run(w + b * 2, (o, l) => block(-b + o, h + b, l, S, 0.8));
    run(h + b * 2, (o, l) => block(-T, -b + o, S, l, 0.98));
    run(h + b * 2, (o, l) => block(w + b, -b + o, S, l, 0.86));
    for (const [x, y, lit] of [[-T, -T, 1.12], [w + b, -T, 1.0], [-T, h + b, 0.9], [w + b, h + b, 0.8]] as [number, number, number][]) block(x, y, S, S, lit);
    // the gold band round the inside edge
    const band = new Container();
    if (opts.band) {
      const tex = opts.band;
      const k = b / tex.height;
      const strip = (len: number, x: number, y: number, rot: number) => {
        const t = new TilingSprite({ texture: tex, width: len, height: b });
        t.tileScale.set(k);
        t.tilePosition.x = (len - tex.width * k * Math.max(1, Math.round(len / (tex.width * k)))) / 2;
        t.rotation = rot;
        t.position.set(x, y);
        band.addChild(t);
      };
      strip(w + b * 2, -b, -b, 0);
      strip(w + b * 2, -b, h, 0);
      strip(h, 0, 0, Math.PI / 2);
      strip(h, w + b, 0, Math.PI / 2);
    } else {
      const bar = new Graphics();
      const grad = (x0: number, y0: number, x1: number, y1: number) =>
        new FillGradient({ type: 'linear', start: { x: x0, y: y0 }, end: { x: x1, y: y1 }, colorStops: [{ offset: 0, color: 0xffe39a }, { offset: 0.45, color: 0xe0a32c }, { offset: 1, color: 0x8a5208 }], textureSpace: 'local' });
      bar.poly([-b, -b, w + b, -b, w, 0, 0, 0]).fill(grad(0, 0, 0, 1));
      bar.poly([-b, h + b, w + b, h + b, w, h, 0, h]).fill(grad(0, 1, 0, 0));
      bar.poly([-b, -b, 0, 0, 0, h, -b, h + b]).fill(grad(0, 0, 1, 0));
      bar.poly([w + b, -b, w, 0, w, h, w + b, h + b]).fill(grad(1, 0, 0, 0));
      band.addChild(bar);
    }
    // dark seams either side of the band so it sits into the stone
    band.addChild(new Graphics().rect(-b, -b, w + b * 2, h + b * 2).stroke({ color: 0x2a1a08, width: 2.5, alpha: 0.9 }).rect(0, 0, w, h).stroke({ color: 0x2a1a08, width: 2, alpha: 0.9 }));
    layer.addChild(band);
    const inner = new Graphics();
    for (let i = 0; i < 8; i++) inner.rect(-i, -i, w + i * 2, h + i * 2).stroke({ color: 0x000000, width: 1, alpha: 0.09 * (8 - i) });
    this.addChildAt(layer, this.getChildIndex(this.symbols) + 1);
    this.addChildAt(inner, this.getChildIndex(this.symbols) + 1);
  }

  /**
   * Slim gilded frame in the Wheel of Power manner: a polished gold outer bar, a
   * blue-steel channel, a fine gold inner edge, and stepped gold brackets on the
   * corners (optionally a painted ornament on each top corner).
   */
  setGildedFrame(opts: { scale?: number; cornerArt?: Texture; cornerAnchor?: [number, number]; cornerArm?: number } = {}) {
    const k = opts.scale ?? this.cellSize / 200;
    const w = this.pixelWidth;
    const h = this.pixelHeight;
    const gOut = 11 * k;
    const ch = 15 * k;
    const gIn = 5 * k;
    const F = gOut + ch + gIn;
    this.frameOuter = F;
    const layer = new Container();
    layer.eventMode = 'none';
    this.addChildAt(new Graphics().roundRect(-F - 12, -F - 4, w + F * 2 + 24, h + F * 2 + 22, 18).fill({ color: 0x000000, alpha: 0.4 }), 0);
    const g = new Graphics();
    layer.addChild(g);
    // one mitred ring from inset a (outer) to inset b (inner), shaded across its width
    const ring = (a: number, b: number, stops: { offset: number; color: number }[]) => {
      const x0 = -a, y0 = -a, x1 = w + a, y1 = h + a;
      const i0 = -b, j0 = -b, i1 = w + b, j1 = h + b;
      const grad = (sx: number, sy: number, ex: number, ey: number) => new FillGradient({ type: 'linear', start: { x: sx, y: sy }, end: { x: ex, y: ey }, colorStops: stops, textureSpace: 'local' });
      g.poly([x0, y0, x1, y0, i1, j0, i0, j0]).fill(grad(0, 0, 0, 1));
      g.poly([x0, y1, x1, y1, i1, j1, i0, j1]).fill(grad(0, 1, 0, 0));
      g.poly([x0, y0, i0, j0, i0, j1, x0, y1]).fill(grad(0, 0, 1, 0));
      g.poly([x1, y0, i1, j0, i1, j1, x1, y1]).fill(grad(1, 0, 0, 0));
    };
    const GOLD_STOPS = [
      { offset: 0, color: 0x7a4606 },
      { offset: 0.18, color: 0xfff0b8 },
      { offset: 0.45, color: 0xf2c04a },
      { offset: 0.8, color: 0xc0801a },
      { offset: 1, color: 0x6a3a04 },
    ];
    ring(F, F - gOut, GOLD_STOPS);
    ring(F - gOut, gIn, [
      { offset: 0, color: 0x0b2236 },
      { offset: 0.35, color: 0x2b7aa3 },
      { offset: 0.55, color: 0x3f9cc6 },
      { offset: 1, color: 0x0f3350 },
    ]);
    ring(gIn, 0, [
      { offset: 0, color: 0x6a3a04 },
      { offset: 0.4, color: 0xffd76a },
      { offset: 1, color: 0x8a5208 },
    ]);
    // dark seams between the strips
    for (const r of [F, F - gOut, gIn, 0]) g.rect(-r, -r, w + r * 2, h + r * 2).stroke({ color: 0x241400, width: 1.6 * k, alpha: 0.9 });
    // soft light sweeps gliding along the blue channel (masked to it, under the brackets)
    {
      const mid = gIn + ch / 2;
      const x0 = -mid, y0 = -mid, x1 = w + mid, y1 = h + mid;
      const per = 2 * (x1 - x0) + 2 * (y1 - y0);
      const at = (u: number) => {
        let d = (((u % 1) + 1) % 1) * per;
        if (d < x1 - x0) return { x: x0 + d, y: y0, rot: 0 };
        if ((d -= x1 - x0) < y1 - y0) return { x: x1, y: y0 + d, rot: Math.PI / 2 };
        if ((d -= y1 - y0) < x1 - x0) return { x: x1 - d, y: y1, rot: Math.PI };
        d -= x1 - x0;
        return { x: x0, y: y1 - d, rot: -Math.PI / 2 };
      };
      const mask = new Graphics();
      const o = F - gOut, i = gIn;
      mask.rect(-o, -o, w + o * 2, h + o * 2).fill(0xffffff).rect(-i, -i, w + i * 2, h + i * 2).cut();
      const sweeps = new Container();
      sweeps.blendMode = 'add';
      sweeps.mask = mask;
      const wash = new Graphics().rect(-o, -o, w + o * 2, h + o * 2).fill({ color: 0x5fc8ff }).rect(-i, -i, w + i * 2, h + i * 2).cut();
      sweeps.addChild(wash);
      this.frameWash = wash;
      for (let n = 0; n < 2; n++) {
        const glow = new Sprite(this.fx.tex.glow);
        glow.anchor.set(0.5);
        glow.width = ch * 16;
        glow.height = ch * 1.5;
        glow.tint = 0x8fdcff;
        const core = new Sprite(this.fx.tex.glow);
        core.anchor.set(0.5);
        core.width = ch * 6;
        core.height = ch * 0.8;
        sweeps.addChild(glow, core);
        this.frameSweeps.push({ glow, core, u: n / 2, at });
      }
      layer.addChild(mask, sweeps);
    }
    // stepped gold brackets on the corners
    const bracket = (sx: number, sy: number, big: boolean) => {
      const c = new Graphics();
      const A = (big ? 124 : 92) * k;
      const t = (big ? 24 : 19) * k;
      const o = -F - 7 * k;
      const fill = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 1, y: 1 }, colorStops: [{ offset: 0, color: 0xfff0b8 }, { offset: 0.35, color: 0xf2c04a }, { offset: 1, color: 0x8a5208 }], textureSpace: 'local' });
      // outer L with a stepped notch, then a smaller nested L
      const L = (x: number, y: number, a: number, th: number, step: number) => [
        x, y, x + a, y, x + a, y + th - step, x + a - step, y + th, x + th, y + th, x + th, y + a - step, x + th - step, y + a, x, y + a,
      ];
      c.poly(L(o + 3 * k, o + 4 * k, A, t, 4 * k)).fill({ color: 0x000000, alpha: 0.35 });
      c.poly(L(o, o, A, t, 4 * k)).fill(fill).stroke({ color: 0x241400, width: 1.8 * k, join: 'miter' });
      c.moveTo(o + 3 * k, o + 3 * k).lineTo(o + A - 3 * k, o + 3 * k).moveTo(o + 3 * k, o + 3 * k).lineTo(o + 3 * k, o + A - 3 * k).stroke({ color: 0xfff6d0, width: 2 * k, alpha: 0.85 });
      const o2 = o + t + 3 * k;
      c.poly(L(o2, o2, A * 0.58, t * 0.55, 2.5 * k)).fill(fill).stroke({ color: 0x241400, width: 1.5 * k, join: 'miter' });
      // a small cut gem where the arms meet
      const gx = o + t * 0.5;
      const gy = o + t * 0.5;
      const r = t * 0.32;
      c.poly([gx, gy - r, gx + r, gy, gx, gy + r, gx - r, gy]).fill({ color: 0x3f9cc6 }).stroke({ color: 0x241400, width: 1.2 * k });
      c.poly([gx, gy - r, gx + r * 0.45, gy - r * 0.1, gx - r * 0.45, gy - r * 0.1]).fill({ color: 0xbfeaff, alpha: 0.8 });
      c.scale.set(sx, sy);
      c.position.set(sx < 0 ? w : 0, sy < 0 ? h : 0);
      layer.addChild(c);
    };
    if (opts.cornerArt) {
      // painted bracket (drawn for the top-left): its inside corner pinned to the reel
      // corner, arms a little wider than the frame bars; mirrored for the other corners
      const tex = opts.cornerArt;
      const [ax, ay] = opts.cornerAnchor ?? [0.41, 0.374];
      const arm = opts.cornerArm ?? tex.width * 0.12;
      const sc = (F * 0.98) / arm;
      for (const [sx, sy, big] of [[1, 1, 1], [-1, 1, 1], [1, -1, 0.8], [-1, -1, 0.8]] as [number, number, number][]) {
        const sp = new Sprite(tex);
        sp.anchor.set(ax, ay);
        sp.scale.set(sc * big * sx, sc * big * sy);
        sp.position.set(sx < 0 ? w : 0, sy < 0 ? h : 0);
        layer.addChild(sp);
      }
    } else {
      bracket(1, 1, true);
      bracket(-1, 1, true);
      bracket(1, -1, false);
      bracket(-1, -1, false);
    }
    const inner = new Graphics();
    for (let i = 0; i < 8; i++) inner.rect(-i, -i, w + i * 2, h + i * 2).stroke({ color: 0x000000, width: 1, alpha: 0.09 * (8 - i) });
    this.addChildAt(layer, this.getChildIndex(this.symbols) + 1);
    this.addChildAt(inner, this.getChildIndex(this.symbols) + 1);
  }

  /** Painted backing behind the symbols (stretched over the reel area). */
  setReelArt(tex: Texture) {
    this.reelArt = new Sprite(tex);
    this.reelArt.width = this.pixelWidth + 20;
    this.reelArt.height = this.pixelHeight + 20;
    this.reelArt.position.set(-10, -10);
    this.addChildAt(this.reelArt, 0);
    // the painted backing replaces the drawn panel and wells
    this.frameGfx.visible = false;
  }

  /** thickness of the drawn frame outside the reels (0 when none) */
  frameOuter = 0;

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

  /** symbols that glint while idle (gems): a star now and then, and a slow light sweep */
  sparkleIds = new Set<string>();
  private glintT = 0.6;
  private sweepT = 2;

  /** premium symbols whose gold frames catch a light sweep while idle */
  shineIds = new Set<string>();
  private shineT = 1.2;

  private idleShine(dt: number) {
    if (!this.shineIds.size) return;
    this.shineT -= dt;
    if (this.shineT > 0) return;
    this.shineT = 2.2 + Math.random() * 0.9;
    let i = 0;
    this.grid.forEach((col, c) => col.forEach((v, r) => {
      if (!this.shineIds.has(v.cell) || v.alpha < 0.97 || v.filters?.length || Math.abs(v.y - this.cellY(r)) > 1 || Math.abs(v.x - this.cellX(c)) > 1) return;
      const d = i++ * 0.08;
      v.sweep(this.fx.tex.band, d, 0.75, 0xfff0c0);
      gsap.delayedCall(d + 0.55, () => this.fx.sparkle(v.x + this.cellSize * 0.36, v.y + this.cellSize * 0.36, 0xffe08a, 1, this.cellSize * 0.05, 0.9));
    }));
  }

  /** symbols wrapped in a fire orb (the bolt skull) */
  auraIds = new Set<string>();
  private auraT = 0;
  private emberT = 0;

  private tickAura(dt: number) {
    if (!this.auraIds.size) return;
    this.auraT += dt;
    this.emberT -= dt;
    const spawn = this.emberT <= 0;
    if (spawn) this.emberT = 0.035;
    const S = this.cellSize;
    this.grid.forEach((col) => col.forEach((v) => {
      const on = this.auraIds.has(v.cell);
      let a = (v as SymbolView & { aura?: Container }).aura;
      if (!on) {
        if (a) a.visible = false;
        return;
      }
      if (!a) {
        a = new Container();
        const orb = new Sprite(this.fx.tex.glow);
        orb.anchor.set(0.5);
        orb.tint = 0xff4a10;
        orb.width = orb.height = S * 1.7;
        const hot = new Sprite(this.fx.tex.glow);
        hot.anchor.set(0.5);
        hot.tint = 0xffb040;
        hot.width = hot.height = S * 0.95;
        const r1 = new Sprite(this.fx.tex.flameRing);
        r1.anchor.set(0.5);
        r1.width = r1.height = S * 1.38;
        const r2 = new Sprite(this.fx.tex.flameRing);
        r2.anchor.set(0.5);
        r2.width = r2.height = S * 1.22;
        r2.rotation = 0.6;
        r2.tint = 0xffd080;
        a.addChild(orb, hot, r1, r2);
        a.blendMode = 'add';
        a.alpha = 0;
        v.addChildAt(a, 0);
        (v as SymbolView & { aura?: Container }).aura = a;
      }
      a.visible = true;
      // only fully lit once the skull has settled in its cell
      const settled = v.alpha > 0.97;
      a.alpha += ((settled ? 1 : 0.55) - a.alpha) * Math.min(1, dt * 6);
      const t = this.auraT + v.x * 0.01;
      const [orb, hot, r1, r2] = a.children as Sprite[];
      const fl = 0.85 + 0.1 * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 17.1);
      orb!.alpha = 0.8 * fl;
      hot!.alpha = 0.35 + 0.15 * Math.sin(t * 5.1);
      r1!.rotation = t * 0.9;
      r2!.rotation = 0.6 - t * 1.3;
      const sc1 = (S * 1.38 / this.fx.tex.flameRing.width) * (1 + 0.04 * Math.sin(t * 9));
      r1!.scale.set(sc1);
      r2!.scale.set((S * 1.22 / this.fx.tex.flameRing.width) * (1 + 0.05 * Math.sin(t * 11 + 1)));
      r1!.alpha = 1 * fl;
      r2!.alpha = 0.85;
      if (spawn && settled && a.alpha > 0.6) {
        const ang = Math.random() * Math.PI * 2;
        const rr = S * (0.36 + Math.random() * 0.1);
        this.fx.ember(v.x + Math.cos(ang) * rr, v.y + Math.sin(ang) * rr * 0.9, Math.random() < 0.5 ? 0xffa030 : 0xff6a10, S / 200);
      }
    }));
  }

  private idleGlints(dt: number) {
    this.tickAura(dt);
    this.idleShine(dt);
    if (!this.sparkleIds.size) return;
    this.glintT -= dt;
    this.sweepT -= dt;
    if (this.glintT > 0 && this.sweepT > 0) return;
    // only settled, full-alpha gems in their cells (not while reels spin or wins dim them)
    const gems: SymbolView[] = [];
    this.grid.forEach((col, c) => col.forEach((v, r) => {
      if (this.sparkleIds.has(v.cell) && v.alpha > 0.97 && !v.filters?.length && Math.abs(v.y - this.cellY(r)) < 1 && Math.abs(v.x - this.cellX(c)) < 1) gems.push(v);
    }));
    if (this.glintT <= 0) {
      this.glintT = 0.22 + Math.random() * 0.35;
      const v = gems[Math.floor(Math.random() * gems.length)];
      if (v) this.fx.sparkle(v.x, v.y - this.cellSize * 0.04, symbolColor(v.cell), 1, this.cellSize * 0.24, 0.78);
    }
    if (this.sweepT <= 0) {
      this.sweepT = 1.6 + Math.random() * 1.8;
      const v = gems[Math.floor(Math.random() * gems.length)];
      if (v) v.sweep(this.fx.tex.band, 0, 0.9);
    }
  }

  /** light sweeps around the gilded frame's blue channel */
  private frameSweeps: { glow: Sprite; core: Sprite; u: number; at: (u: number) => { x: number; y: number; rot: number } }[] = [];
  private frameWash?: Graphics;
  private lampT = 0;
  /** sweep speed multiplier (raised while the reels spin) */
  lampSpeed = 1;

  private tickLamps(dt: number) {
    if (!this.frameSweeps.length) return;
    this.lampT += dt * this.lampSpeed;
    if (this.frameWash) this.frameWash.alpha = 0.05 + 0.05 * (0.5 + 0.5 * Math.sin(this.lampT * 1.6));
    for (const sw of this.frameSweeps) {
      const p = sw.at(sw.u + this.lampT * 0.07);
      for (const sp of [sw.glow, sw.core]) { sp.position.set(p.x, p.y); sp.rotation = p.rot; }
      sw.glow.alpha = 1;
      sw.core.alpha = 0.85;
    }
  }

  private update(dt: number) {
    if (dt <= 0) return;
    this.tickLamps(dt);
    for (const v of this.symbols.children as SymbolView[]) v.tick(dt);
    this.idleGlints(dt);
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
    if (this.spinStyle === 'reels') return this.spinReels(cells, speed, hooks, anticipationFrom);
    // the old board already fell away while we waited for the result (prespin)
    this.pre = null;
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
              try { hooks.onLand?.(c, r, cell, impact); } catch (e) { console.error('[board] landing hook failed', e); }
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
   * Start the spin the moment the player presses, before the server has answered: drop boards let the old symbols fall
   * away, reels wind up and spin. `drop()` then lands the result (reels keep spinning until it arrives, so the wait
   * for the server is hidden in the spin). `abortPrespin()` puts the old board back if the round never starts.
   */
  prespin(speed: SpeedPreset) {
    if (this.pre || !this.grid.length) return;
    const prev = this.grid.map((col) => col.map((v) => v.cell));
    if (this.spinStyle === 'reels') {
      this.pre = { prev, reels: this.startReels(speed) };
      return;
    }
    const H = this.pixelHeight;
    const g = speed.gravity;
    for (const v of this.grid.flat()) {
      const col = Math.floor(v.x / this.cellSize);
      this.bodies.push({ v, col, target: Infinity, vy: 0, delay: col * speed.columnStagger * 0.5, g: g * 1.1, bounces: 0, landed: true, settled: false, killY: H + this.cellSize });
    }
    this.clearHighlight();
    this.grid = [];
    this.pre = { prev };
  }
  /** the round didn't start (an error, not enough balance): the board as it was */
  async abortPrespin(speed: SpeedPreset) {
    const pre = this.pre;
    if (!pre) return;
    if (pre.reels) return void (await this.spinReels(pre.prev, speed, {}, -1));
    this.pre = null;
    await this.drop(pre.prev, speed);
  }
  private pre: { prev: string[][]; reels?: ReelSpin } | null = null;

  /** every column winds up and spins on fillers, until spinReels() gives it a result to stop on */
  private startReels(speed: SpeedPreset): ReelSpin {
    const S = this.cellSize;
    const H = this.pixelHeight;
    const V = S * 11;
    const ids = this.streamIds.filter((id) => this.assets.get(id)) as string[];
    const filler = () => ids[Math.floor(Math.random() * ids.length)] ?? this.grid[0]?.[0]?.cell ?? '';
    this.clearHighlight();
    gsap.to(this, { lampSpeed: 3.5, duration: 0.25, overwrite: 'auto' });
    // self-heal: anything left on the reels that isn't part of the board (a spin cut short) goes now
    const live = new Set(this.grid.flat());
    for (const ch of [...this.symbols.children]) if (ch instanceof SymbolView && !live.has(ch)) { gsap.killTweensOf(ch); gsap.killTweensOf(ch.scale); this.recycle(ch); }
    for (const v of live) { gsap.killTweensOf(v.scale); v.filters = []; }
    const kick = 0.22;
    const t0 = performance.now();
    const cols: ReelCol[] = Array.from({ length: this.cols }, (_, c) => {
      const strip: ReelItem[] = (this.grid[c] ?? []).map((v, r) => { v.reset(); return { v, base: this.cellY(r) }; });
      if (!strip.length) for (let r = 0; r < this.rows; r++) { const v = this.make(filler()); v.x = this.cellX(c); strip.push({ v, base: this.cellY(r) }); }
      for (let i = 1; i <= 2; i++) { const v = this.make(filler()); v.x = this.cellX(c); strip.push({ v, base: this.cellY(0) - i * S }); }
      const n = strip.length;
      const col: ReelCol = { strip, st: { off: 0 }, spinning: true, tick: () => undefined, started: Promise.resolve() };
      const place = () => { for (const it of strip) it.v.y = it.base + col.st.off; };
      const wrap = () => {
        for (const it of strip) if (it.base + col.st.off > H + S * 0.5 + 16) { it.base -= n * S; it.v.setCell(filler()); }
      };
      let vel = 0;
      let blurred = false;
      col.tick = () => {
        if (!col.spinning) return;
        const dt = Math.min(0.05, gsap.ticker.deltaRatio() / 60);
        vel = Math.min(V, vel + V * dt * 5);
        if (!blurred && vel > V * 0.45) { blurred = true; for (const it of strip) it.v.filters = [this.stripBlur]; }
        col.st.off += vel * dt;
        wrap();
        place();
      };
      // 1. wind-up: the strip pulls back up before it lets go; 2. then it spins until it's told where to stop
      col.started = (async () => {
        await wait(c * speed.columnStagger * 0.6);
        await new Promise<void>((res) => gsap.to(col.st, { off: -S * kick, duration: 0.16, ease: 'power2.out', onUpdate: place, onComplete: res }));
        if (col.spinning) gsap.ticker.add(col.tick);
      })();
      return col;
    });
    return { cols, t0 };
  }

  /** 'drop' = falling stacks (Hacksaw style); 'reels' = classic spinning reel strips (BGaming style) */
  spinStyle: 'drop' | 'reels' = 'drop';
  private stripBlur = new BlurFilter({ strengthX: 0, strengthY: 9, quality: 2 });

  /**
   * Classic reel spin: every column kicks up, spins as a blurred strip, then
   * stops left to right; the result rides in on the strip and settles with a
   * bounce. Columns >= anticipationFrom spin on, lit, before they stop.
   */
  private async spinReels(
    cells: string[][],
    speed: SpeedPreset,
    hooks: { onLand?: (c: number, r: number, cell: string, impact: number) => void; onAnticipate?: (col: number) => void },
    anticipationFrom: number,
  ) {
    const S = this.cellSize;
    const ids = this.streamIds.filter((id) => this.assets.get(id)) as string[];
    const filler = () => ids[Math.floor(Math.random() * ids.length)] ?? cells[0]![0]!;
    const V = S * 11; // strip speed, px/s: fast, but symbols still read as they stream
    const firstStop = 0.1 + speed.dropDuration * 2;
    const stagger = speed.columnStagger * 2.6;
    // spinning already (the player pressed while we asked the server), or start now
    const spin = this.pre?.reels ?? this.startReels(speed);
    this.pre = null;
    // when the result is here: each column stops at its usual time from the press, or a beat after now if the
    // answer took longer (so a slow server just means a longer spin, never a pause)
    const since = (performance.now() - spin.t0) / 1000;
    const late = Math.max(0, since - firstStop + 0.25);
    // a landing hook that throws must not leave a reel half stopped
    const safe = (f: () => void) => { try { f(); } catch (e) { console.error('[board] reel hook failed', e); } };

    type Item = ReelItem;
    let antDelay = 0;
    const done = cells.map(async (col, c) => {
      const rc = spin.cols[c]!;
      const strip: Item[] = rc.strip;
      const st = rc.st;
      const anticipating = anticipationFrom >= 0 && c >= anticipationFrom && speed.anticipation > 0;
      if (anticipating) antDelay += speed.anticipation;
      const stopAt = firstStop + late + c * stagger + antDelay;
      await rc.started;
      if (anticipating) {
        const light = this.colLights[c]!;
        light.tint = 0xffc400;
        const hot = Math.max(0, stopAt - speed.anticipation - (performance.now() - spin.t0) / 1000);
        gsap.delayedCall(hot, () => {
          safe(() => hooks.onAnticipate?.(c));
          gsap.to(light, { alpha: 0.3, duration: 0.2 });
          gsap.to(light, { alpha: 0.18, duration: 0.2, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 0.2 });
          for (let i = 0; i < 6; i++) gsap.delayedCall(i * 0.16, () => this.fx.sparkle(this.cellX(c) + (i % 2 ? -1 : 1) * S * 0.46, this.pixelHeight * (0.15 + 0.7 * Math.random()), 0xffc400, 1, 20, 0.8));
        });
      }
      const elapsed = (performance.now() - spin.t0) / 1000;
      await wait(Math.max(0.05, stopAt - elapsed));
      rc.spinning = false;
      gsap.ticker.remove(rc.tick);
      // 3. stop: re-base the strip to offset 0, stack the result right above it, ride everything down
      for (const it of strip) it.base += st.off;
      st.off = 0;
      const top = Math.min(...strip.map((it) => it.base));
      const D = this.cellY(this.rows - 1) - (top - S);
      const finals: Item[] = col.map((cell, r) => {
        const v = this.make(cell);
        v.x = this.cellX(c);
        v.filters = [this.stripBlur];
        return { v, base: this.cellY(r) - D };
      });
      this.grid[c] = finals.map((it) => it.v); // landing hooks see the new views
      // one filler rides above the result so the slam past the stop shows no gap
      const cap = this.make(filler());
      cap.x = this.cellX(c);
      cap.filters = [this.stripBlur];
      strip.push({ v: cap, base: this.cellY(0) - S - D });
      const all = [...strip, ...finals];
      const placeAll = () => { for (const it of all) it.v.y = it.base + st.off; };
      placeAll();
      const tween = (vars: gsap.TweenVars) => new Promise<void>((res) => gsap.to(st, { ...vars, onUpdate: placeAll, onComplete: res }));
      // a. the result rides in at full speed
      const slam = S * 0.2;
      const coast = D - S * 0.35;
      await tween({ off: coast, duration: coast / V, ease: 'none' });
      // b. brakes hard and slams past its stop (velocity matched: quad-out starts at 2·dist/dur)
      for (const it of all) it.v.filters = [];
      await tween({ off: D + slam, duration: (2 * (D + slam - coast)) / V, ease: 'power1.out' });
      // c. lands: squash, hooks (bottom row hits hard enough to shake the camera), rebound and settle
      finals.forEach((it) => it.v.impact(6800));
      col.forEach((cell, r) => safe(() => hooks.onLand?.(c, r, cell, r === this.rows - 1 ? 7600 : 4800)));
      await tween({ off: D, duration: 0.34, ease: 'back.out(2.4)' });
      for (const it of strip) { it.v.filters = []; this.recycle(it.v); }
      finals.forEach((it, r) => { it.v.y = this.cellY(r); it.v.filters = []; });
      if (anticipating) {
        const light = this.colLights[c]!;
        gsap.killTweensOf(light);
        gsap.to(light, { alpha: 0, duration: 0.3 });
      }
      return finals.map((it) => it.v);
    });
    this.grid = await Promise.all(done);
    gsap.to(this, { lampSpeed: 1, duration: 0.8, overwrite: 'auto' });
  }

  /**
   * A waiting column streams motion-blurred symbols from `start` until it lands
   * at `land`; its spotlight is dim while queued and blazes when it is next.
   */
  private anticipate(c: number, start: number, land: number, speed: SpeedPreset, onStart?: (col: number) => void) {
    const light = this.colLights[c]!;
    light.tint = 0xffc400;
    const ids = this.streamIds;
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
        .fill({ color, alpha: 0.1 });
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
          gsap.to(v, { alpha: 0.92, duration: 0.2 });
          v.art.tint = 0xbcc0ca;
        }
      }),
    );
    await wait(speed.winHold);
  }

  /** Back to normal after a win: full brightness, winners settle back to size. */
  undim() {
    this.grid.flat().forEach((v) => {
      gsap.to(v, { alpha: 1, duration: 0.2 });
      v.art.tint = 0xffffff;
      if (v.scale.x !== 1) gsap.to(v.scale, { x: 1, y: 1, duration: 0.25, ease: 'power2.out' });
      if (!this.lockSet.has(this.grid.findIndex((col) => col.includes(v)) * 100 + this.grid.find((col) => col.includes(v))!.indexOf(v))) gsap.to(v.glow, { alpha: 0, duration: 0.25 });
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

  // ------------------------------------------------------------ ways collect / wilds

  /** Fly win energy from winning cells into the target without removing them. */
  /** how a won amount travels to the win plate: glowing energy, or gold coins */
  winFlight: 'energy' | 'coins' = 'energy';
  /** called as each coin lands in the plate */
  onCoinLand?: () => void;

  /** Coins hop off each winning symbol and drop into the win plate. */
  sendCoins(positions: Pos[], perSymbol = 3) {
    const target = this.energyTarget;
    if (!target) return;
    let arrived = false;
    const arrive = () => {
      if (arrived) return;
      arrived = true;
      this.onEnergyArrive?.();
    };
    const per = positions.length > 9 ? 2 : perSymbol;
    const k = this.cellSize / 200;
    positions.forEach((p, i) => {
      gsap.delayedCall(i * 0.06, () => {
        const x = this.cellX(p.col);
        const y = this.cellY(p.row);
        this.fx.bloom(x, y, 0xffd23f, 0.6, 0.6);
        this.fx.coinFly(x, y, per, target, arrive, this.onCoinLand, 0.8, k);
      });
    });
  }

  sendEnergy(positions: Pos[]) {
    if (this.winFlight === 'coins') return this.sendCoins(positions);
    const target = this.energyTarget;
    if (!target) return;
    let arrived = false;
    const arrive = () => {
      if (arrived) return;
      arrived = true;
      this.onEnergyArrive?.();
    };
    const step = Math.max(1, Math.ceil(positions.length / 18));
    positions.forEach((p, i) => {
      if (i % step) return;
      const v = this.viewAt(p);
      this.fx.energy(this.cellX(p.col), this.cellY(p.row), symbolColor(v?.cell ?? ''), 1, target, arrive, 0.5 + Math.random() * 0.15);
    });
  }

  /** Expanding wilds: lightning runs down each reel turning it wild (coins stay). */
  async expandWilds(cols: number[], grid: string[][], speed: SpeedPreset) {
    const k = Math.max(0.45, speed.celebrationScale);
    for (const c of cols) {
      const light = this.colLights[c]!;
      light.tint = 0x4cc9ff;
      gsap.fromTo(light, { alpha: 0.55 }, { alpha: 0, duration: 0.7 * k });
      this.fx.streak(this.cellX(c), -this.cellSize * 0.5, this.fx.tex.glow, 5200, this.pixelHeight + this.cellSize, 0.9);
      grid[c]!.forEach((cell, r) => {
        const v = this.grid[c]?.[r];
        if (!v || v.cell === cell) return;
        gsap.delayedCall(r * 0.07 * k, () => {
          v.setCell(cell);
          this.fx.bloom(v.x, v.y, 0x4cc9ff, 0.7, 0.8);
          this.fx.sparkle(v.x, v.y, 0x9be7ff, 2, this.cellSize * 0.4);
          gsap.fromTo(v.scale, { x: 1.25, y: 1.25 }, { x: 1, y: 1, duration: 0.4, ease: 'back.out(3)' });
        });
      });
    }
    await wait((0.3 + this.rows * 0.07) * k + 0.15);
  }

  // ------------------------------------------------------------ hold & win

  readonly locks = new Graphics();
  private lockSet = new Set<number>();

  private drawLocks() {
    const pad = 8;
    this.locks.clear();
    for (let c = 0; c < this.cols; c++)
      for (let r = 0; r < this.rows; r++) {
        const x = c * this.cellSize + pad;
        const y = r * this.cellSize + pad;
        const s = this.cellSize - pad * 2;
        if (this.lockSet.has(c * 100 + r)) this.locks.roundRect(x, y, s, s, 26).fill({ color: 0xffc23d, alpha: 0.14 }).stroke({ color: 0xffd36e, width: 3, alpha: 0.8 });
        else this.locks.roundRect(x, y, s, s, 26).fill({ color: 0x000000, alpha: 0.28 }).stroke({ color: 0x4cc9ff, width: 2, alpha: 0.22 });
      }
  }

  /** Clear everything but the coins and lock them in place. */
  async enterHold(coins: Pos[]) {
    if (!this.locks.parent) this.addChildAt(this.locks, this.getChildIndex(this.symbols));
    this.lockSet = new Set(coins.map((p) => p.col * 100 + p.row));
    this.clearHighlight();
    this.undim();
    this.locks.alpha = 0;
    this.drawLocks();
    gsap.to(this.locks, { alpha: 1, duration: 0.4 });
    this.grid.forEach((col, c) =>
      col.forEach((v, r) => {
        if (this.lockSet.has(c * 100 + r)) {
          gsap.to(v.glow, { alpha: 0.5, duration: 0.3 });
          return;
        }
        gsap.to(v, { alpha: 0, duration: 0.3, delay: (c + r) * 0.02, onComplete: () => { v.setCell('_'); v.alpha = 1; } });
      }),
    );
    await wait(0.5);
  }

  /** A respin: empty cells shimmer, then new coins slam into place. */
  async respin(landed: { pos: Pos; cell: string }[], speed: SpeedPreset, onCoin?: (cell: string) => void) {
    const k = Math.max(0.4, speed.celebrationScale);
    // shimmer across the empty cells
    for (let c = 0; c < this.cols; c++)
      for (let r = 0; r < this.rows; r++) {
        if (this.lockSet.has(c * 100 + r)) continue;
        if (Math.random() < 0.35) gsap.delayedCall(Math.random() * 0.25 * k, () => this.fx.sparkle(this.cellX(c), this.cellY(r), 0x4cc9ff, 1, this.cellSize * 0.3, 0.6));
      }
    await wait(0.42 * k);
    landed.forEach((l, i) => {
      const v = this.viewAt(l.pos);
      if (!v) return;
      gsap.delayedCall(i * 0.09 * k, () => {
        v.setCell(l.cell);
        v.alpha = 0;
        const ty = this.cellY(l.pos.row);
        gsap.fromTo(v, { y: ty - this.cellSize * 0.7, alpha: 0 }, { y: ty, alpha: 1, duration: 0.22, ease: 'power3.in', onComplete: () => {
          v.impact(5200);
          this.fx.bloom(v.x, v.y, symbolColor(l.cell), 0.8, 0.9);
          this.fx.sparkle(v.x, v.y, symbolColor(l.cell), 3, this.cellSize * 0.45);
          gsap.to(v.glow, { alpha: 0.5, duration: 0.3 });
          onCoin?.(l.cell);
        } });
        this.lockSet.add(l.pos.col * 100 + l.pos.row);
      });
    });
    await wait((landed.length ? landed.length * 0.09 * k + 0.35 : 0.1) + 0.1);
    this.drawLocks();
  }

  /** Misses on a bolt respin: a faint ✕ per cell, cleared when the respin ends. */
  private crosses = new Graphics();
  private reelBlur = new BlurFilter({ strengthX: 0, strengthY: 16, quality: 3 });

  /**
   * Bolt respin: every open cell runs its own mini reel, cells stop one at a
   * time (reading order), a landed bolt slams in, a miss leaves an ✕. The last
   * open cell spins longer when `tense` (it could lift the wheel tier).
   */
  async respinCells(
    landed: Pos[],
    missed: Pos[],
    bolt: string,
    pool: string[],
    speed: SpeedPreset,
    opts: { tense?: boolean; onBolt?: (p: Pos) => void; onStop?: (p: Pos, hit: boolean) => void } = {},
  ) {
    if (!this.crosses.parent) this.addChild(this.crosses);
    const k = Math.max(0.45, speed.celebrationScale);
    const open = [...landed.map((p) => ({ p, hit: true })), ...missed.map((p) => ({ p, hit: false }))].sort((a, b) => a.p.row - b.p.row || a.p.col - b.p.col);
    // shuffle stop order a little so hits are not always last
    const order = open.sort(() => Math.random() - 0.5);
    this.crosses.clear();
    const spinners = order.map(({ p }) => {
      const v = this.viewAt(p)!;
      v.alpha = 1;
      let t = 0;
      // a mini reel: symbols stream down under a vertical motion blur
      v.filters = [this.reelBlur];
      const tick = () => {
        t++;
        if (t % 3 === 0) v.setCell(pool[Math.floor(Math.random() * pool.length)]!);
        v.y = this.cellY(p.row) + ((t * 23) % 30) - 15;
        v.alpha = 0.7;
      };
      gsap.ticker.add(tick);
      return { p, v, stop: () => { gsap.ticker.remove(tick); v.filters = []; } };
    });
    await wait(0.45 * k);
    for (let i = 0; i < order.length; i++) {
      const { p, hit } = order[i]!;
      const sp = spinners[i]!;
      const last = i === order.length - 1;
      if (last && opts.tense) {
        // hold the last cell: glow, slow down, then decide
        this.fx.bloom(this.cellX(p.col), this.cellY(p.row), 0xffd23f, 1.2, 1.4);
        gsap.fromTo(sp.v.scale, { x: 1, y: 1 }, { x: 1.08, y: 1.08, duration: 0.25, yoyo: true, repeat: 5 });
        await wait(1.5 * k);
      }
      sp.stop();
      sp.v.y = this.cellY(p.row);
      sp.v.alpha = 1;
      if (hit) {
        sp.v.setCell(bolt);
        gsap.fromTo(sp.v, { y: this.cellY(p.row) - this.cellSize * 0.5 }, { y: this.cellY(p.row), duration: 0.18, ease: 'power3.in', onComplete: () => {
          sp.v.impact(5600);
          this.fx.bloom(sp.v.x, sp.v.y, 0xffd23f, 1.1, 1.0);
          this.fx.sparkle(sp.v.x, sp.v.y, 0xfff1a8, 5, this.cellSize * 0.5);
          gsap.to(sp.v.glow, { alpha: 0.6, duration: 0.3 });
          opts.onBolt?.(p);
        } });
        this.lockSet.add(p.col * 100 + p.row);
      } else {
        sp.v.setCell('_');
        const x = this.cellX(p.col);
        const y = this.cellY(p.row);
        const r = this.cellSize * 0.17;
        // a carved stone ✕: dark bevel, grey face, light edge
        const X = (dx: number, dy: number, w: number, color: number, alpha: number) =>
          this.crosses.moveTo(x - r + dx, y - r + dy).lineTo(x + r + dx, y + r + dy).moveTo(x + r + dx, y - r + dy).lineTo(x - r + dx, y + r + dy).stroke({ color, width: w, alpha, cap: 'round' });
        X(0, 5, 26, 0x000000, 0.45);
        X(0, 0, 24, 0x2c2a36, 1);
        X(0, 0, 16, 0x6e6a7c, 1);
        X(-2, -3, 5, 0xb8b4c8, 0.7);
      }
      opts.onStop?.(p, hit);
      await wait((hit ? 0.28 : 0.16) * k);
    }
    this.drawLocks();
    await wait(0.25 * k);
  }

  clearCrosses() {
    gsap.to(this.crosses, { alpha: 0, duration: 0.2, onComplete: () => { this.crosses.clear(); this.crosses.alpha = 1; } });
  }

  /** Lock bolts in place for a respin (like enterHold, without the coin glow). */
  async enterRespin(bolts: Pos[]) {
    await this.enterHold(bolts);
  }

  /** optional: a game draws its own payline (wheel games crackle it with electricity) */
  lineFx?: (positions: Pos[], color: number) => void;

  /** Draw a payline through cell centres. */
  drawLine(positions: Pos[], color: number) {
    if (positions.length < 2) return;
    if (this.lineFx) {
      this.lineFx(positions, color);
      return;
    }
    const pts = positions.map((p) => [this.cellX(p.col), this.cellY(p.row)] as const);
    const ext = this.cellSize * 0.42;
    const [x0, y0] = pts[0]!;
    const [x1, y1] = pts[1]!;
    const [xa, ya] = pts[pts.length - 2]!;
    const [xb, yb] = pts[pts.length - 1]!;
    const n0 = Math.hypot(x1 - x0, y1 - y0) || 1;
    const n1 = Math.hypot(xb - xa, yb - ya) || 1;
    const path = [[x0 - ((x1 - x0) / n0) * ext, y0 - ((y1 - y0) / n0) * ext], ...pts, [xb + ((xb - xa) / n1) * ext, yb + ((yb - ya) / n1) * ext]];
    const flat = path.flat();
    this.beams.poly(flat, false).stroke({ color, width: 26, alpha: 0.22, join: 'round', cap: 'round' });
    this.beams.poly(flat, false).stroke({ color, width: 10, alpha: 0.9, join: 'round', cap: 'round' });
    this.beams.poly(flat, false).stroke({ color: 0xffffff, width: 3, alpha: 0.9, join: 'round', cap: 'round' });
  }

  /** Stampede collector: energy from every other coin streams into it. */
  async collect(pos: Pos, value: number, speed: SpeedPreset) {
    const target = { x: this.cellX(pos.col), y: this.cellY(pos.row) };
    const v = this.viewAt(pos);
    let n = 0;
    for (const key of this.lockSet) {
      const c = Math.floor(key / 100);
      const r = key % 100;
      if (c === pos.col && r === pos.row) continue;
      this.fx.energy(this.cellX(c), this.cellY(r), symbolColor(this.grid[c]![r]!.cell), 1, () => target, undefined, 0.5 + n++ * 0.03);
    }
    await wait(0.6 + Math.min(0.6, n * 0.03));
    if (v) {
      v.setCell(`K:${value}`);
      this.fx.bloom(v.x, v.y, 0x4cc9ff, 1.3, 1);
      this.fx.sparkle(v.x, v.y, 0x9be7ff, 6, this.cellSize * 0.6, 1.1);
      gsap.fromTo(v.scale, { x: 1.35, y: 1.35 }, { x: 1, y: 1, duration: 0.5, ease: 'back.out(3)' });
    }
    await wait(0.45 * Math.max(0.5, speed.celebrationScale));
  }

  /** Coins on the board in reading order (top-left first). */
  heldCoins(): { pos: Pos; view: SymbolView }[] {
    const out: { pos: Pos; view: SymbolView }[] = [];
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) if (this.lockSet.has(c * 100 + r)) out.push({ pos: { col: c, row: r }, view: this.grid[c]![r]! });
    return out;
  }

  exitHold() {
    this.lockSet.clear();
    gsap.to(this.locks, { alpha: 0, duration: 0.3, onComplete: () => this.locks.clear() });
    this.grid.flat().forEach((v) => gsap.to(v.glow, { alpha: 0, duration: 0.3 }));
  }

  centroid(positions: Pos[]) {
    const x = positions.reduce((a, p) => a + this.cellX(p.col), 0) / positions.length;
    const y = positions.reduce((a, p) => a + this.cellY(p.row), 0) / positions.length;
    return { x, y };
  }
}

export const wait = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000));
