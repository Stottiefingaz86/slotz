import { gsap } from 'gsap';
import { Container, FillGradient, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { fonts } from './hud.js';

export type WheelSkin = 'super' | 'mega' | 'ultra' | 'max';

/** display names and colours per tier (ours: Storm, Lightning, Tempest, Surge) */
export const WHEEL_SKINS: Record<WheelSkin, { name: string; a: number; b: number; rim: number; glow: number; text: [number, number] }> = {
  super: { name: 'STORM', a: 0x0f6f8f, b: 0x0b4f6e, rim: 0x5fe3ff, glow: 0x4cc9ff, text: [0xfffbe0, 0xffcf4a] },
  mega: { name: 'LIGHTNING', a: 0x5a2aa8, b: 0x3d1b7d, rim: 0xc49bff, glow: 0xb388ff, text: [0xfffbe0, 0xffcf4a] },
  ultra: { name: 'TEMPEST', a: 0xa8172f, b: 0x74101f, rim: 0xff9a8a, glow: 0xff5d6c, text: [0xfffbe0, 0xffd76a] },
  max: { name: 'SURGE', a: 0x1a1a24, b: 0x0c0c12, rim: 0xffd166, glow: 0xffc23d, text: [0xfff6d0, 0xffb800] },
};

const TAU = Math.PI * 2;
const GOLD = 0xe0a32c;
const GOLD_MID = 0xc88a1c;
const GOLD_DARK = 0x8a5208;
const GOLD_LIGHT = 0xffe39a;

/**
 * A prize wheel drawn in code. Segments are equal slices; the outcome is fixed
 * by the book and the wheel only presents it: spinTo() lands the chosen slice
 * under the pointer after full turns and a slow tease past the neighbours.
 * The pointer sits at `pointerAngle` (radians, 0 = 3 o'clock, π = 9 o'clock).
 */
export class PrizeWheel extends Container {
  private disc = new Container();
  private slices = new Graphics();
  private labels = new Container();
  private rim = new Graphics();
  private studs = new Graphics();
  private hub = new Container();
  private pointer = new Container();
  private hiGlow = new Graphics();
  private outerGlow: Sprite;
  private values: number[] = [];
  skin: WheelSkin = 'super';
  private lastTick = 0;
  private bulbs = new Graphics();
  private tickFlash = new Graphics();
  private spinning = false;
  private holdIdle = false;
  private lightMode: 'idle' | 'spin' | 'win' = 'idle';
  private sideBolts: Graphics[] = [];
  private flick!: Container;
  private lastRot = 0;
  private t = 0;
  private rimArt?: Sprite;
  private rimArtOffset = 0;
  /** outer radius of the rim as drawn (the painted rim reaches further than the drawn one) */
  rimOuter = 0;
  /** idle drift speed, radians per second */
  idleSpeed = 0.12;

  constructor(
    readonly radius: number,
    private pointerAngle = Math.PI,
    glowTex: Texture,
    private onTick?: () => void,
  ) {
    super();
    this.outerGlow = new Sprite(glowTex);
    this.outerGlow.anchor.set(0.5);
    this.outerGlow.blendMode = 'add';
    this.outerGlow.width = this.outerGlow.height = radius * 3;
    this.outerGlow.alpha = 0.35;
    this.disc.addChild(this.slices, this.hiGlow, this.labels, this.studs);
    this.tickFlash.blendMode = 'add';
    this.addChild(this.outerGlow, this.disc, this.rim, this.bulbs, this.hub, this.pointer, this.tickFlash);
    this.drawRim();
    this.drawHub();
    this.drawPointer();
    gsap.ticker.add(this.tick);
  }

  /** slow idle turn + chasing rim lights */
  private tick = (_time: number, dtMs: number) => {
    const dt = Math.min(0.05, dtMs / 1000);
    this.t += dt;
    if (!this.spinning && !this.holdIdle) this.disc.rotation += this.idleSpeed * dt;
    this.drawBulbs();
    // side bolts crackle
    this.sideBolts.forEach((b, i) => (b.alpha = 0.75 + 0.25 * Math.sin(this.t * (9 + i * 4)) * Math.sin(this.t * 23 + i)));
    // fast turns smear the numbers
    const w = dt > 0 ? Math.abs(this.disc.rotation - this.lastRot) / dt : 0;
    this.lastRot = this.disc.rotation;
    this.labels.alpha = Math.max(0.3, Math.min(1, 1.25 - w / 14));
  };

  /** gentle shimmer on the gold ring (replaces rim bulbs) */
  private drawBulbs() {
    const g = this.bulbs;
    g.clear();
    const r = this.radius * 0.825;
    const speed = this.lightMode === 'spin' ? 3.2 : this.lightMode === 'win' ? 6 : 0.6;
    const head = (this.t * speed) % TAU;
    for (let k = 0; k < 2; k++) {
      const a0 = head + k * Math.PI;
      g.moveTo(Math.cos(a0) * r, Math.sin(a0) * r).arc(0, 0, r, a0, a0 + 0.5).stroke({ color: 0xfff6cc, width: this.radius * 0.012, alpha: this.lightMode === 'win' ? 0.9 : 0.45, cap: 'round' });
    }
  }

  /** move the pointer (radians, 0 = 3 o'clock, π/2 = 6 o'clock, π = 9 o'clock) */
  setPointerAngle(a: number) {
    if (a === this.pointerAngle) return;
    this.pointerAngle = a;
    if (this.rimArt) this.rimArt.rotation = a + this.rimArtOffset;
    this.pointer.removeChildren().forEach((c) => c.destroy());
    this.drawPointer();
  }

  /**
   * Swap the drawn stone rim for a painted one (transparent centre).
   * `inner` is the opening's radius as a fraction of the ring's outer radius;
   * the opening is laid just inside the slice edge, so the ring reaches past
   * the drawn rim. `markAngle` is where the art's fixed ornaments sit (radians):
   * the ring is turned so they face away from the pointer.
   */
  setRimArt(tex: Texture, inner: number, markAngle = 0) {
    const ri = this.radius * 0.79;
    const ro = ri / inner;
    this.rimArt = new Sprite(tex);
    this.rimArt.anchor.set(0.5);
    this.rimArt.width = this.rimArt.height = ro * 2;
    this.rimArtOffset = Math.PI - markAngle;
    this.rimArt.rotation = this.pointerAngle + this.rimArtOffset;
    this.addChildAt(this.rimArt, this.getChildIndex(this.rim));
    this.rim.visible = false;
    this.bulbs.visible = false;
    this.rimOuter = ro;
  }

  /** let the wheel drift again after a win */
  resumeIdle() {
    this.holdIdle = false;
    this.lightMode = 'idle';
    this.hiGlow.clear();
  }

  /** Re-skin for a tier and show its values. */
  setTier(skin: WheelSkin, values: number[], animate = false) {
    const apply = () => {
      this.skin = skin;
      this.values = values;
      this.drawSlices();
      this.drawRim();
      this.outerGlow.tint = WHEEL_SKINS[skin].glow;
    };
    if (!animate) return apply();
    // flash white, swap, settle
    // the wheel blows out to a white silhouette, pops, then cools into the new skin
    const flash = new Graphics().circle(0, 0, Math.max(this.radius * 1.04, this.rimOuter)).fill({ color: 0xffffff });
    flash.alpha = 0;
    this.addChild(flash);
    const s = this.scale.x;
    gsap
      .timeline({ onComplete: () => flash.destroy() })
      .to(flash, { alpha: 1, duration: 0.14, ease: 'power2.in', onComplete: apply })
      .to(this.scale, { x: s * 1.1, y: s * 1.1, duration: 0.16, ease: 'power2.out' }, 0.1)
      .to(this.scale, { x: s, y: s, duration: 0.5, ease: 'back.out(2.5)' }, 0.28)
      .to(flash, { alpha: 0, duration: 0.65, ease: 'power2.out' }, 0.32);
  }

  private sliceAngle(i: number) {
    return (i + 0.5) * (TAU / this.values.length);
  }

  private drawSlices() {
    const n = this.values.length;
    const R = this.radius * 0.8;
    const sk = WHEEL_SKINS[this.skin];
    const step = TAU / n;
    this.slices.clear();
    this.studs.clear();
    this.labels.removeChildren().forEach((c) => c.destroy());
    for (let i = 0; i < n; i++) {
      const a0 = i * step;
      const a1 = a0 + step;
      const zero = this.values[i] === 0;
      // the top prize sits on charcoal, as in the genre; zeros are dark too
      const top = !zero && this.values[i] === Math.max(...this.values) && new Set(this.values).size > 1;
      const base = zero ? 0x2a2a36 : top ? 0x33373f : i % 2 ? sk.a : sk.b;
      const g = new FillGradient({
        type: 'radial',
        center: { x: 0.5, y: 0.5 },
        innerRadius: 0,
        outerCenter: { x: 0.5, y: 0.5 },
        outerRadius: 0.5,
        colorStops: [
          { offset: 0, color: shade(base, 0.7) },
          { offset: 0.5, color: shade(base, 0.95) },
          { offset: 0.92, color: shade(base, 1.08) },
          { offset: 1, color: shade(base, 0.85) },
        ],
        textureSpace: 'local',
      });
      this.slices.moveTo(0, 0).arc(0, 0, R, a0, a1).lineTo(0, 0).fill(g);
      // an inset panel edge in each slice: a lighter line just inside its borders
      {
        const pad = R * 0.05;
        const da = pad / (R * 0.6);
        const ri = R * 0.26;
        const ro = R * 0.94;
        const ea = a0 + da;
        const eb = a1 - da;
        this.slices
          .moveTo(Math.cos(ea) * ri, Math.sin(ea) * ri)
          .lineTo(Math.cos(ea) * ro, Math.sin(ea) * ro)
          .arc(0, 0, ro, ea, eb)
          .lineTo(Math.cos(eb) * ri, Math.sin(eb) * ri)
          .stroke({ color: top || zero ? 0x9aa3b3 : shade(base, 1.7), width: R * 0.012, alpha: 0.45, join: 'round' });
      }
      // value, reading outward along the slice
      const mid = (a0 + a1) / 2;
      const v = this.values[i]!;
      const long = String(v).length > 3;
      const t = new Text({
        text: zero ? '✕' : `${v.toLocaleString('en')}×`,
        style: {
          fontFamily: fonts.display,
          fontSize: Math.round(this.radius * (long ? 0.15 : String(v).length > 2 ? 0.18 : 0.21)),
          fill: zero
            ? 0x9a9ab0
            : new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xfff6b0 }, { offset: 0.55, color: 0xffd23a }, { offset: 1, color: 0xf09a00 }], textureSpace: 'local' }),
          stroke: { color: 0x2a1000, width: Math.round(this.radius * 0.03), join: 'round' },
          dropShadow: { color: 0x000000, alpha: 0.55, blur: 2, distance: Math.round(this.radius * 0.015), angle: Math.PI / 2 },
          letterSpacing: -1,
        },
      });
      t.anchor.set(0.5);
      // big, and out toward the rim, so they read even with the wheel half tucked away
      const maxW = R * 0.44;
      if (t.width > maxW) t.scale.set(maxW / t.width);
      t.position.set(Math.cos(mid) * R * 0.7, Math.sin(mid) * R * 0.7);
      t.rotation = mid;
      this.labels.addChild(t);
    }
    // bevelled gold bars between the slices (lit edge, groove, face, shaded edge) with a domed stud
    const w = R * 0.04;
    const r0 = this.radius * 0.17;
    const stud = new FillGradient({
      type: 'radial',
      center: { x: 0.36, y: 0.32 },
      innerRadius: 0,
      outerCenter: { x: 0.5, y: 0.5 },
      outerRadius: 0.5,
      colorStops: [
        { offset: 0, color: 0xfff3c4 },
        { offset: 0.35, color: 0xf2c04a },
        { offset: 0.8, color: 0xb87a14 },
        { offset: 1, color: 0x7a4a06 },
      ],
      textureSpace: 'local',
    });
    for (let i = 0; i < n; i++) {
      const a = i * step;
      const c = Math.cos(a);
      const s2 = Math.sin(a);
      const nx = -s2;
      const ny = c;
      // a strip across the bar's width, from offset f0 to f1 (in units of w, +1 = lit edge)
      const strip = (f0: number, f1: number, ra = r0, rb = R) => [
        c * ra + nx * w * f0, s2 * ra + ny * w * f0,
        c * rb + nx * w * f0, s2 * rb + ny * w * f0,
        c * rb + nx * w * f1, s2 * rb + ny * w * f1,
        c * ra + nx * w * f1, s2 * ra + ny * w * f1,
      ];
      // soft shadow cast onto the slices
      this.studs.poly(strip(-1.9, 1.2)).fill({ color: 0x000000, alpha: 0.18 });
      this.studs.poly(strip(-1.45, 1.05)).fill({ color: 0x000000, alpha: 0.22 });
      // outline, then the bevel bands
      this.studs.poly(strip(-1.12, 1.12)).fill({ color: 0x3a2000 });
      this.studs.poly(strip(-1, 1)).fill({ color: GOLD_DARK });
      this.studs.poly(strip(-0.55, 0.62)).fill({ color: GOLD });
      this.studs.poly(strip(-0.1, 0.4)).fill({ color: 0xf0b83c, alpha: 0.8 });
      this.studs.poly(strip(0.5, 0.62)).fill({ color: 0x7a4a06, alpha: 0.85 });
      this.studs.poly(strip(0.62, 1)).fill({ color: GOLD_LIGHT });
      this.studs.poly(strip(0.8, 0.92)).fill({ color: 0xfff6d8, alpha: 0.7 });
      // domed stud: shadow, dark collar, gold dome, glint
      const sr = w * 1.45;
      const sx = c * R * 0.6;
      const sy = s2 * R * 0.6;
      this.studs.circle(sx + sr * 0.12, sy + sr * 0.22, sr * 1.08).fill({ color: 0x000000, alpha: 0.4 });
      this.studs.circle(sx, sy, sr).fill({ color: 0x3a2000 });
      this.studs.circle(sx, sy, sr * 0.88).fill({ color: GOLD_DARK });
      this.studs.circle(sx, sy, sr * 0.72).fill(stud).stroke({ color: 0x5a3500, width: Math.max(1, sr * 0.08) });
      this.studs.ellipse(sx - sr * 0.22, sy - sr * 0.26, sr * 0.24, sr * 0.15).fill({ color: 0xffffff, alpha: 0.75 });
    }
    // inner shadow ring for depth
    this.slices.circle(0, 0, R).stroke({ color: 0x000000, width: R * 0.07, alpha: 0.3 });
  }

  /** stone outer ring, then a gold band, like a carved temple wheel */
  private drawRim() {
    const r = this.radius;
    const rIn = r * 0.835;
    this.rim.clear();
    // drop shadow and mortar
    // drop shadow and mortar, as rings (the slices show through the middle)
    this.rim.circle(4, 8, (r + rIn) / 2).stroke({ width: r - rIn + r * 0.04, color: 0x000000, alpha: 0.35 });
    this.rim.circle(0, 0, (r + rIn) / 2).stroke({ width: r - rIn, color: 0x3a3024 });
    const blocks = 22;
    const gap = 0.018;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < blocks; i++) {
      const a0 = (i / blocks) * TAU + gap;
      const a1 = ((i + 1) / blocks) * TAU - gap;
      const ro = r * (0.975 - rnd() * 0.02);
      const ri = rIn + r * 0.012;
      const tone = [0xb8a47e, 0xa99671, 0xc2ae88, 0xa18d68][i % 4]!;
      const poly: number[] = [];
      const steps = 6;
      for (let k = 0; k <= steps; k++) {
        const a = a0 + ((a1 - a0) * k) / steps;
        poly.push(Math.cos(a) * ro, Math.sin(a) * ro);
      }
      for (let k = steps; k >= 0; k--) {
        const a = a0 + ((a1 - a0) * k) / steps;
        poly.push(Math.cos(a) * ri, Math.sin(a) * ri);
      }
      // light from the top-left: blocks facing it are brighter
      const mid = (a0 + a1) / 2;
      const lit = 0.82 + 0.28 * Math.max(0, -Math.cos(mid - Math.PI * 0.25 - Math.PI));
      const stone = new FillGradient({
        type: 'linear',
        start: { x: 0, y: 0 },
        end: { x: 1, y: 1 },
        colorStops: [{ offset: 0, color: shade(tone, lit * 1.08) }, { offset: 1, color: shade(tone, lit * 0.78) }],
        textureSpace: 'local',
      });
      this.rim.poly(poly).fill(stone).stroke({ color: 0x2c2418, width: 2, alpha: 0.85, join: 'round' });
      // bevel: bright outer lip, dark inner lip
      this.rim.moveTo(Math.cos(a0 + 0.01) * (ro - r * 0.012), Math.sin(a0 + 0.01) * (ro - r * 0.012)).arc(0, 0, ro - r * 0.012, a0 + 0.01, a1 - 0.01).stroke({ color: 0xfff6e0, width: r * 0.012, alpha: 0.45 });
      this.rim.moveTo(Math.cos(a0 + 0.01) * (ri + r * 0.012), Math.sin(a0 + 0.01) * (ri + r * 0.012)).arc(0, 0, ri + r * 0.012, a0 + 0.01, a1 - 0.01).stroke({ color: 0x000000, width: r * 0.014, alpha: 0.25 });
      // cracks and chips
      const cracks = 1 + Math.floor(rnd() * 2);
      for (let c = 0; c < cracks; c++) {
        const ca = a0 + (a1 - a0) * (0.2 + rnd() * 0.6);
        let cr = ri + (ro - ri) * (0.2 + rnd() * 0.3);
        let x = Math.cos(ca) * cr;
        let y = Math.sin(ca) * cr;
        this.rim.moveTo(x, y);
        for (let k = 0; k < 3; k++) {
          cr += r * 0.03;
          const aa = ca + (rnd() - 0.5) * 0.06;
          x = Math.cos(aa) * cr;
          y = Math.sin(aa) * cr;
          this.rim.lineTo(x, y);
        }
        this.rim.stroke({ color: 0x5a4a36, width: 1.6, alpha: 0.7 });
      }
    }
    // gold band between stone and slices
    this.rim.circle(0, 0, rIn).stroke({ width: r * 0.05, color: GOLD });
    this.rim.circle(0, 0, rIn - r * 0.012).stroke({ width: r * 0.014, color: GOLD_DARK, alpha: 0.8 });
    this.rim.circle(0, 0, rIn + r * 0.025).stroke({ width: 2, color: 0x4a2a00 });
    this.rim.circle(0, 0, rIn - r * 0.025).stroke({ width: 2, color: 0x4a2a00 });
    this.rim.circle(0, 0, rIn + r * 0.01).stroke({ width: 1.5, color: 0xfff1b8, alpha: 0.8 });
    this.outerGlow.alpha = 0.25;
  }

  private hubEmblem?: Texture;

  /** Put painted art (e.g. the game's emblem) in the hub, inside the gold key ring. */
  setHubEmblem(tex: Texture) {
    this.hubEmblem = tex;
    this.hub.removeChildren().forEach((c) => c.destroy());
    this.drawHub();
  }

  private drawHub() {
    const r = this.radius;
    const g = new Graphics();
    const R = r * (this.hubEmblem ? 0.33 : 0.22);
    g.circle(0, 0, R * 1.08).fill({ color: 0x000000, alpha: 0.45 });
    g.circle(0, 0, R).fill(goldGrad(0.3)).stroke({ color: 0x3a1d00, width: 4 });
    // meander (greek key) band
    const ro = R * 0.92;
    const ri = R * 0.66;
    g.circle(0, 0, (ro + ri) / 2).stroke({ width: ro - ri, color: 0x8a5208 });
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const w = TAU / n;
      const p = (rr: number, aa: number) => [Math.cos(aa) * rr, Math.sin(aa) * rr] as const;
      const r1 = ri + (ro - ri) * 0.18;
      const r2 = ri + (ro - ri) * 0.82;
      const rm = (r1 + r2) / 2;
      const pts = [p(r1, a + w * 0.1), p(r2, a + w * 0.1), p(r2, a + w * 0.75), p(rm, a + w * 0.75), p(rm, a + w * 0.4)];
      g.moveTo(pts[0]![0], pts[0]![1]);
      for (const q of pts.slice(1)) g.lineTo(q[0], q[1]);
      g.stroke({ color: 0xffe9a0, width: r * 0.012, join: 'miter' });
    }
    g.circle(0, 0, ro).stroke({ color: 0x3a1d00, width: 2 });
    g.circle(0, 0, ri).stroke({ color: 0x3a1d00, width: 2 });
    if (this.hubEmblem) {
      // a dark well inside the key ring, the emblem set into it
      g.circle(0, 0, ri * 0.98).fill({ color: 0x120a1e }).stroke({ color: 0x3a1d00, width: 3 });
      this.hub.addChild(g);
      const e = new Sprite(this.hubEmblem);
      e.anchor.set(0.5);
      e.width = e.height = ri * 2.7;
      this.hub.addChild(e);
      return;
    }
    // dome
    g.circle(0, 0, ri * 0.92).fill(goldGrad(1.2)).stroke({ color: 0x3a1d00, width: 3 });
    g.circle(0, 0, ri * 0.7).fill({ color: 0x0b1a33 }).stroke({ color: 0xffe08a, width: 3 });
    const s = r * 0.0095;
    g.poly([2, -9, -5, 1, 0, 1, -2, 9, 5, -1, 0, -1].map((v) => v * s)).fill({ color: 0xffd23f }).stroke({ color: 0xfff6c8, width: 2 });
    g.ellipse(-ri * 0.3, -ri * 0.45, ri * 0.35, ri * 0.15).fill({ color: 0xffffff, alpha: 0.18 });
    this.hub.addChild(g);
  }

  private pointerTex?: Texture;
  private pointerArtTip: [number, number] = [0.5, 1];

  /** painted ticker, drawn pointing down; `tip` is its point as fractions of the image */
  setPointerArt(tex: Texture, tip: [number, number] = [0.5, 1]) {
    this.pointerTex = tex;
    this.pointerArtTip = tip;
    this.pointer.removeChildren().forEach((c) => c.destroy());
    this.drawPointer();
  }

  private drawPointer() {
    const r = this.radius;
    const a = this.pointerAngle;
    // flanking lightning bolts on the stone ring, either side of the pointer (static, they flicker)
    this.sideBolts = [];
    for (const side of [-1, 1]) {
      const b = new Graphics();
      const s = r * 0.017;
      const shape = [4, -11, -6, 1, -0.5, 1, -4, 12, 8, -2, 2, -2].map((v) => v * s);
      b.poly(shape.map((v, k) => v + (k % 2 ? 3 : 2))).fill({ color: 0x000000, alpha: 0.4 });
      b.poly(shape).fill({ color: GOLD }).stroke({ color: 0x4a2a00, width: 2.5, join: 'round' });
      const ang = a + side * 0.4;
      b.position.set(Math.cos(ang) * r * 1.02, Math.sin(ang) * r * 1.02);
      b.rotation = ang + Math.PI / 2 + side * 0.35;
      this.pointer.addChild(b);
      this.sideBolts.push(b);
    }
    // painted ticker: drawn pointing down with its tip at pointerArtTip; turned so the tip faces the centre
    if (this.pointerTex) {
      const c = new Container();
      const sp = new Sprite(this.pointerTex);
      sp.anchor.set(this.pointerArtTip[0], this.pointerArtTip[1]);
      sp.rotation = -Math.PI / 2;
      const span = r * 0.6;
      sp.scale.set(span / this.pointerTex.width);
      // soft drop shadow so it sits on the rim
      const sh = new Sprite(this.pointerTex);
      sh.anchor.copyFrom(sp.anchor);
      sh.rotation = sp.rotation;
      sh.scale.copyFrom(sp.scale);
      sh.tint = 0x000000;
      sh.alpha = 0.45;
      sh.position.set(-r * 0.012, r * 0.018);
      c.addChild(sh, sp);
      c.position.set(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74);
      c.rotation = a + Math.PI;
      this.pointer.addChild(c);
      this.flick = c;
      return;
    }
    // the ticker: a gold shield pointing into the wheel, with wings spread along the rim
    // (local +x points at the wheel centre; the tip sits at the origin)
    const g = new Graphics();
    const L = r * 0.3;
    const W = r * 0.12;
    const shield = (k: number) => [
      0, 0,
      -L * 0.42 * k, -W * k,
      -L * 0.9 * k, -W * 0.92 * k,
      -L * 1.02 * k, -W * 0.55 * k,
      -L * 1.06 * k, 0,
      -L * 1.02 * k, W * 0.55 * k,
      -L * 0.9 * k, W * 0.92 * k,
      -L * 0.42 * k, W * k,
    ];
    // wings first, so the shield sits on top
    for (const side of [-1, 1]) {
      for (let i = 3; i >= 0; i--) {
        const bx = -L * (0.62 + i * 0.07);
        const by = side * W * 0.7;
        const ex = -L * (0.78 + i * 0.12);
        const ey = side * (W + r * (0.07 + i * 0.045));
        const nx = (ey - by) * 0.22;
        const ny = -(ex - bx) * 0.22;
        const feather = [bx, by, (bx + ex) / 2 + nx, (by + ey) / 2 + ny, ex, ey, (bx + ex) / 2 - nx * 0.6, (by + ey) / 2 - ny * 0.6];
        g.poly(feather.map((v, k) => v + (k % 2 ? 3 : 2))).fill({ color: 0x000000, alpha: 0.3 });
        g.poly(feather).fill({ color: i % 2 ? GOLD : GOLD_MID }).stroke({ color: 0x4a2a00, width: 2, join: 'round' });
        g.moveTo(bx, by).lineTo((bx + ex * 2) / 3, (by + ey * 2) / 3).stroke({ color: 0x9a6010, width: 1.4 });
      }
    }
    g.poly(shield(1).map((v, k) => v + (k % 2 ? 4 : 3))).fill({ color: 0x000000, alpha: 0.4 });
    g.poly(shield(1)).fill({ color: GOLD }).stroke({ color: 0x3a1d00, width: 3, join: 'round' });
    g.poly([0, 0, -L * 0.42, W, -L * 0.9, W * 0.92, -L * 1.02, W * 0.55, -L * 1.06, 0]).fill({ color: GOLD_DARK, alpha: 0.55 });
    g.poly(shield(0.82).map((v, k) => v + (k % 2 ? 0 : -L * 0.06))).stroke({ color: 0xfff1b8, width: 2, alpha: 0.75, join: 'round' });
    // jewel with the bolt emblem
    const jx = -L * 0.66;
    g.ellipse(jx, 0, W * 0.5, W * 0.5).fill({ color: 0x3a1d00 });
    g.ellipse(jx, 0, W * 0.42, W * 0.42).fill(new FillGradient({ type: 'radial', center: { x: 0.4, y: 0.35 }, innerRadius: 0, outerCenter: { x: 0.5, y: 0.5 }, outerRadius: 0.5, colorStops: [{ offset: 0, color: 0x9fe8ff }, { offset: 0.5, color: 0x1f7ad6 }, { offset: 1, color: 0x0a2a5a }], textureSpace: 'local' }));
    const bs = r * 0.0045;
    const emblem = new Graphics().poly([2, -9, -5, 1, 0, 1, -2, 9, 5, -1, 0, -1].map((v) => v * bs)).fill({ color: 0xffd23f }).stroke({ color: 0x5a3000, width: 1.2 });
    emblem.position.set(jx, 0);
    emblem.rotation = -(a + Math.PI);
    g.addChild(emblem);
    g.ellipse(jx - W * 0.15, -W * 0.18, W * 0.14, W * 0.08).fill({ color: 0xffffff, alpha: 0.7 });
    g.position.set(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
    g.rotation = a + Math.PI;
    g.scale.set(1.15);
    this.pointer.addChild(g);
    this.flick = g;
  }

  /** tip of the pointer, in the wheel's parent space */
  pointerTip(out = 0.86) {
    const a = this.pointerAngle;
    return { x: this.x + Math.cos(a) * this.radius * out * this.scale.x, y: this.y + Math.sin(a) * this.radius * out * this.scale.y };
  }

  /** burst of light at the pointer (arcs arriving, wins) */
  flarePointer(strength = 1) {
    const a = this.pointerAngle;
    const x = Math.cos(a) * this.radius * 0.95;
    const y = Math.sin(a) * this.radius * 0.95;
    const f = new Graphics();
    f.blendMode = 'add';
    f.circle(x, y, this.radius * 0.12 * strength).fill({ color: 0xffffff, alpha: 0.9 }).circle(x, y, this.radius * 0.28 * strength).fill({ color: 0x9fe3ff, alpha: 0.35 });
    this.addChild(f);
    gsap.fromTo(f.scale, { x: 0.5, y: 0.5 }, { x: 1.2, y: 1.2, duration: 0.35, ease: 'power2.out' });
    gsap.to(f, { alpha: 0, duration: 0.45, delay: 0.1, onComplete: () => f.destroy() });
    gsap.fromTo(this.flick.scale, { x: 1.4, y: 1.4 }, { x: 1.15, y: 1.15, duration: 0.45, ease: 'back.out(3)' });
  }

  /**
   * The winning value lifts off the wheel: a copy of its label, placed in the
   * wheel's parent space at the pointer, for the caller to fly away.
   */
  liftValue(index: number) {
    const src = this.labels.children[index] as Text | undefined;
    const t = new Text({ text: src?.text ?? '', style: src?.style.clone() });
    t.anchor.set(0.5);
    const p = this.pointerTip(0.62);
    t.position.set(p.x, p.y);
    t.scale.set(this.scale.x);
    if (src) src.alpha = 0.25;
    return t;
  }

  /** current slice under the pointer */
  private sliceUnderPointer() {
    const n = this.values.length;
    const rel = (((this.pointerAngle - this.disc.rotation) % TAU) + TAU) % TAU;
    return Math.floor(rel / (TAU / n)) % n;
  }

  /**
   * Spin and land slice `index` under the pointer, like a heavy wheel: a short
   * wind-up against the spin, a push up to speed, then a steady friction slow-down
   * (velocity falls linearly, so the last slices crawl past the pointer), a touch
   * of overshoot and a rock back onto the slice. The pointer flicks on every peg.
   */
  spinTo(index: number, opts: { turns?: number; duration?: number } = {}) {
    const n = this.values.length;
    const step = TAU / n;
    const turns = opts.turns ?? 3;
    const duration = opts.duration ?? 6.2;
    // land a little off-centre so it reads as physical
    const jitter = (Math.random() - 0.5) * step * 0.45;
    const target = this.pointerAngle - this.sliceAngle(index) + jitter;
    const start = this.disc.rotation;
    let end = target - TAU * turns;
    while (end > start - TAU * turns) end -= TAU;
    const total = start - end; // radians to travel (the wheel turns negative)
    const windUp = Math.min(0.22, step * 0.35);
    const accel = 0.6;
    const decel = Math.max(2.4, duration - 1.7);
    const overshoot = Math.min(step * 0.12, 0.08);
    // peak speed so the push and the slow-down cover the distance with matched velocity
    const travel = total + overshoot;
    const omega = (2 * travel) / (decel + accel);
    const pushDist = (omega * accel) / 2;
    this.hiGlow.clear();
    this.lastTick = this.sliceUnderPointer();
    const flick = this.flick;
    this.spinning = true;
    this.holdIdle = true;
    this.lightMode = 'spin';
    const tipX = Math.cos(this.pointerAngle) * this.radius * 0.84;
    const tipY = Math.sin(this.pointerAngle) * this.radius * 0.84;
    let last = start;
    let lastT = performance.now();
    const onUpdate = () => {
      const now = performance.now();
      const speed = Math.abs(this.disc.rotation - last) / Math.max(0.001, (now - lastT) / 1000);
      last = this.disc.rotation;
      lastT = now;
      const sl = this.sliceUnderPointer();
      if (sl !== this.lastTick) {
        this.lastTick = sl;
        // the slower the wheel, the harder the peg kicks the pointer
        const kick = Math.min(0.42, 0.14 + 1.6 / Math.max(2, speed));
        gsap.killTweensOf(flick);
        gsap.fromTo(flick, { rotation: this.pointerAngle + Math.PI - kick }, { rotation: this.pointerAngle + Math.PI, duration: 0.12 + kick * 0.5, ease: 'back.out(3)' });
        this.tickFlash.clear().circle(tipX, tipY, this.radius * 0.07).fill({ color: 0xffe9a8, alpha: 0.9 }).circle(tipX, tipY, this.radius * 0.14).fill({ color: 0xffc23d, alpha: 0.25 });
        gsap.killTweensOf(this.tickFlash);
        gsap.fromTo(this.tickFlash, { alpha: 1 }, { alpha: 0, duration: 0.2 });
        this.onTick?.();
      }
    };
    return new Promise<void>((resolve) => {
      gsap
        .timeline({
          onComplete: () => {
            this.disc.rotation = ((this.disc.rotation % TAU) + TAU) % TAU;
            this.spinning = false;
            this.lightMode = 'win';
            resolve();
          },
        })
        // wind-up: pulled back against the spin, a beat of stillness
        .to(this.disc, { rotation: start + windUp, duration: 0.32, ease: 'power2.out', onUpdate })
        .to(this.disc, { rotation: start - pushDist, duration: accel + 0.08, ease: 'power2.in', onUpdate }, '+=0.06')
        // friction: constant deceleration (quad out) down to just past the slice
        .to(this.disc, { rotation: end - overshoot, duration: decel, ease: 'power2.out', onUpdate })
        // the peg pushes it back onto the slice
        .to(this.disc, { rotation: end, duration: 0.55, ease: 'sine.inOut', onUpdate });
      gsap.fromTo(this.outerGlow, { alpha: 0.9 }, { alpha: 0.35, duration: duration, ease: 'power2.in' });
    });
  }

  /** Light the winning slice and pop its value. */
  highlight(index: number) {
    const n = this.values.length;
    const R = this.radius * 0.8;
    const step = TAU / n;
    const a0 = index * step;
    this.hiGlow.clear();
    this.hiGlow.moveTo(0, 0).arc(0, 0, R, a0, a0 + step).lineTo(0, 0).fill({ color: 0xffffff, alpha: 0.28 });
    this.hiGlow.moveTo(0, 0).arc(0, 0, R, a0, a0 + step).lineTo(0, 0).stroke({ color: 0xfff1b8, width: 6 });
    this.hiGlow.blendMode = 'add';
    gsap.fromTo(this.hiGlow, { alpha: 0 }, { alpha: 1, duration: 0.25, repeat: 5, yoyo: true });
    const label = this.labels.children[index];
    if (label) gsap.fromTo(label.scale, { x: 1, y: 1 }, { x: 1.35, y: 1.35, duration: 0.35, yoyo: true, repeat: 3, ease: 'sine.inOut' });
    gsap.fromTo(this.outerGlow, { alpha: 1 }, { alpha: 0.4, duration: 1.4 });
    // light rays bursting out of the winning slice, past the rim
    const rays = new Graphics();
    rays.blendMode = 'add';
    const mid = this.disc.rotation + a0 + step / 2;
    for (let i = 0; i < 9; i++) {
      const a = mid + (i - 4) * step * 0.12;
      const len = this.radius * (1.25 + (i % 3) * 0.12);
      rays.moveTo(Math.cos(a) * this.radius * 0.3, Math.sin(a) * this.radius * 0.3).lineTo(Math.cos(a) * len, Math.sin(a) * len).stroke({ color: 0xfff1b8, width: this.radius * 0.025, alpha: 0.5, cap: 'round' });
    }
    this.addChild(rays);
    gsap.fromTo(rays.scale, { x: 0.6, y: 0.6 }, { x: 1.15, y: 1.15, duration: 0.9, ease: 'power2.out' });
    gsap.fromTo(rays, { alpha: 1 }, { alpha: 0, duration: 1.1, ease: 'power2.in', onComplete: () => rays.destroy() });
  }

  clearHighlight() {
    this.hiGlow.clear();
    for (const c of this.labels.children) c.alpha = 1;
    this.resumeIdle();
  }

  override destroy(o?: Parameters<Container['destroy']>[0]) {
    gsap.ticker.remove(this.tick);
    super.destroy(o);
  }

  /** where energy from the board should fly to (wheel-local centre) */
  get hubPoint() {
    return { x: this.x, y: this.y };
  }
}

/** gold gradient whose highlight angle varies with `k`, so neighbouring parts don't look stamped */
function goldGrad(k = 0) {
  const t = 0.5 + 0.5 * Math.sin(k * 1.7);
  return new FillGradient({
    type: 'linear',
    start: { x: t * 0.3, y: 0 },
    end: { x: 1 - t * 0.3, y: 1 },
    colorStops: [
      { offset: 0, color: 0xfff3c0 },
      { offset: 0.3, color: 0xf6c544 },
      { offset: 0.62, color: 0xb0700c },
      { offset: 1, color: 0xf2c04a },
    ],
    textureSpace: 'local',
  });
}

function shade(c: number, k: number) {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * k));
  const b = Math.min(255, Math.round((c & 255) * k));
  return (r << 16) | (g << 8) | b;
}
