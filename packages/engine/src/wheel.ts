import { gsap } from 'gsap';
import { Container, FillGradient, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { fonts } from './hud.js';

export type WheelSkin = 'super' | 'mega' | 'ultra' | 'max';

/** display names and colours per tier (ours: Storm, Thunder, Tempest, Surge) */
export const WHEEL_SKINS: Record<WheelSkin, { name: string; a: number; b: number; rim: number; glow: number; text: [number, number] }> = {
  super: { name: 'STORM', a: 0x0f6f8f, b: 0x0b4f6e, rim: 0x5fe3ff, glow: 0x4cc9ff, text: [0xfffbe0, 0xffcf4a] },
  mega: { name: 'THUNDER', a: 0x5a2aa8, b: 0x3d1b7d, rim: 0xc49bff, glow: 0xb388ff, text: [0xfffbe0, 0xffcf4a] },
  ultra: { name: 'TEMPEST', a: 0xa8172f, b: 0x74101f, rim: 0xff9a8a, glow: 0xff5d6c, text: [0xfffbe0, 0xffd76a] },
  max: { name: 'SURGE', a: 0x1a1a24, b: 0x0c0c12, rim: 0xffd166, glow: 0xffc23d, text: [0xfff6d0, 0xffb800] },
};

const TAU = Math.PI * 2;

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
    this.addChild(this.outerGlow, this.disc, this.rim, this.hub, this.pointer);
    this.drawRim();
    this.drawHub();
    this.drawPointer();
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
    const flash = new Graphics().circle(0, 0, this.radius * 1.02).fill({ color: 0xffffff });
    flash.alpha = 0;
    flash.blendMode = 'add';
    this.addChild(flash);
    gsap
      .timeline({ onComplete: () => flash.destroy() })
      .to(flash, { alpha: 0.85, duration: 0.12, onComplete: apply })
      .to(flash, { alpha: 0, duration: 0.5, ease: 'power2.out' });
    gsap.fromTo(this.scale, { x: 1.06, y: 1.06 }, { x: 1, y: 1, duration: 0.6, ease: 'back.out(2.5)', delay: 0.1 });
  }

  private sliceAngle(i: number) {
    return (i + 0.5) * (TAU / this.values.length);
  }

  private drawSlices() {
    const n = this.values.length;
    const R = this.radius * 0.9;
    const sk = WHEEL_SKINS[this.skin];
    const step = TAU / n;
    this.slices.clear();
    this.studs.clear();
    this.labels.removeChildren().forEach((c) => c.destroy());
    for (let i = 0; i < n; i++) {
      const a0 = i * step;
      const a1 = a0 + step;
      const zero = this.values[i] === 0;
      const base = zero ? 0x2a2a36 : i % 2 ? sk.a : sk.b;
      const g = new FillGradient({
        type: 'radial',
        center: { x: 0.5, y: 0.5 },
        innerRadius: 0,
        outerCenter: { x: 0.5, y: 0.5 },
        outerRadius: 0.5,
        colorStops: [
          { offset: 0, color: shade(base, 0.55) },
          { offset: 0.6, color: base },
          { offset: 1, color: shade(base, 1.25) },
        ],
        textureSpace: 'local',
      });
      this.slices.moveTo(0, 0).arc(0, 0, R, a0, a1).lineTo(0, 0).fill(g);
      // separator
      this.slices.moveTo(0, 0).lineTo(Math.cos(a0) * R, Math.sin(a0) * R).stroke({ color: 0xffe3a0, width: 3, alpha: 0.75 });
      // gold stud on the rim at each separator
      this.studs.circle(Math.cos(a0) * R * 0.985, Math.sin(a0) * R * 0.985, this.radius * 0.028).fill({ color: 0xffe08a }).stroke({ color: 0x7a4a00, width: 2 });
      // value, reading outward along the slice
      const mid = (a0 + a1) / 2;
      const v = this.values[i]!;
      const t = new Text({
        text: zero ? '✕' : `${v.toLocaleString('en')}×`,
        style: {
          fontFamily: fonts.display,
          fontSize: Math.round(this.radius * (String(v).length > 3 ? 0.13 : 0.16)),
          fill: zero
            ? 0x8a8aa0
            : new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: sk.text[0] }, { offset: 1, color: sk.text[1] }], textureSpace: 'local' }),
          stroke: { color: 0x200c00, width: 6, join: 'round' },
          dropShadow: { color: 0x000000, alpha: 0.6, blur: 3, distance: 3, angle: Math.PI / 2 },
        },
      });
      t.anchor.set(0.5);
      t.position.set(Math.cos(mid) * R * 0.66, Math.sin(mid) * R * 0.66);
      t.rotation = mid;
      this.labels.addChild(t);
    }
    // inner shadow ring for depth
    this.slices.circle(0, 0, R).stroke({ color: 0x000000, width: R * 0.08, alpha: 0.25 });
  }

  private drawRim() {
    const r = this.radius;
    const sk = WHEEL_SKINS[this.skin];
    const gold = new FillGradient({
      type: 'linear',
      start: { x: 0, y: 0 },
      end: { x: 1, y: 1 },
      colorStops: [
        { offset: 0, color: 0xfff1b8 },
        { offset: 0.35, color: 0xf2b731 },
        { offset: 0.6, color: 0x9a5c08 },
        { offset: 1, color: 0xffd76a },
      ],
      textureSpace: 'local',
    });
    this.rim.clear();
    this.rim.circle(0, 0, r).stroke({ width: r * 0.12, color: 0x000000, alpha: 0.35 });
    this.rim.circle(0, 0, r * 0.955).stroke({ width: r * 0.1, fill: gold });
    this.rim.circle(0, 0, r * 0.9).stroke({ width: 4, color: sk.rim, alpha: 0.9 });
    this.rim.circle(0, 0, r * 1.005).stroke({ width: 3, color: 0x2a1600, alpha: 0.9 });
  }

  private drawHub() {
    const r = this.radius;
    const g = new Graphics();
    const gold = new FillGradient({ type: 'radial', center: { x: 0.4, y: 0.35 }, innerRadius: 0, outerCenter: { x: 0.5, y: 0.5 }, outerRadius: 0.5, colorStops: [{ offset: 0, color: 0xfff3c4 }, { offset: 0.55, color: 0xf0b02a }, { offset: 1, color: 0x7a4300 }], textureSpace: 'local' });
    g.circle(0, 0, r * 0.2).fill({ color: 0x000000, alpha: 0.4 });
    g.circle(0, 0, r * 0.18).fill(gold).stroke({ color: 0x3a1d00, width: 4 });
    g.circle(0, 0, r * 0.13).fill({ color: 0x0b1a33 }).stroke({ color: 0xffe08a, width: 3 });
    // lightning bolt emblem
    const s = r * 0.0105;
    g.poly([2, -9, -5, 1, 0, 1, -2, 9, 5, -1, 0, -1].map((v) => v * s)).fill({ color: 0xffd23f }).stroke({ color: 0xfff6c8, width: 2 });
    this.hub.addChild(g);
  }

  private drawPointer() {
    const r = this.radius;
    const g = new Graphics();
    // a gold arrowhead sitting on the rim, pointing at the wheel centre
    const L = r * 0.24;
    const W = r * 0.1;
    const gold = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xfff1b8 }, { offset: 0.5, color: 0xf2b731 }, { offset: 1, color: 0x8a5000 }], textureSpace: 'local' });
    g.poly([L * 0.15, 0, -L, -W, -L * 0.82, 0, -L, W]).fill({ color: 0x000000, alpha: 0.35 });
    g.poly([0, 0, -L, -W, -L * 0.8, 0, -L, W]).fill(gold).stroke({ color: 0x3a1d00, width: 3, join: 'round' });
    g.circle(-L * 0.78, 0, W * 0.45).fill({ color: 0xffe9a8 }).stroke({ color: 0x5a3000, width: 2 });
    // place at the rim, pointing inward
    const a = this.pointerAngle;
    g.position.set(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86);
    g.rotation = a + Math.PI;
    g.pivot.set(0, 0);
    this.pointer.addChild(g);
  }

  /** current slice under the pointer */
  private sliceUnderPointer() {
    const n = this.values.length;
    const rel = (((this.pointerAngle - this.disc.rotation) % TAU) + TAU) % TAU;
    return Math.floor(rel / (TAU / n)) % n;
  }

  /**
   * Spin and land slice `index` under the pointer. Full turns, a long ease-out,
   * and a pointer flick at every slice boundary.
   */
  spinTo(index: number, opts: { turns?: number; duration?: number } = {}) {
    const n = this.values.length;
    const turns = opts.turns ?? 5;
    const duration = opts.duration ?? 6.2;
    // land slightly off-centre so it reads as physical
    const jitter = (Math.random() - 0.5) * (TAU / n) * 0.5;
    const target = this.pointerAngle - this.sliceAngle(index) + jitter;
    const start = this.disc.rotation;
    let end = target - TAU * turns;
    while (end > start - TAU * turns) end -= TAU;
    this.hiGlow.clear();
    this.lastTick = this.sliceUnderPointer();
    const flick = this.pointer.children[0]!;
    return new Promise<void>((resolve) => {
      gsap.to(this.disc, {
        rotation: end,
        duration,
        ease: 'power4.out',
        onUpdate: () => {
          const s = this.sliceUnderPointer();
          if (s !== this.lastTick) {
            this.lastTick = s;
            gsap.killTweensOf(flick);
            gsap.fromTo(flick, { rotation: this.pointerAngle + Math.PI - 0.22 }, { rotation: this.pointerAngle + Math.PI, duration: 0.18, ease: 'back.out(3)' });
            this.onTick?.();
          }
        },
        onComplete: () => {
          this.disc.rotation = ((this.disc.rotation % TAU) + TAU) % TAU;
          resolve();
        },
      });
      gsap.fromTo(this.outerGlow, { alpha: 0.9 }, { alpha: 0.35, duration, ease: 'power2.in' });
    });
  }

  /** Light the winning slice and pop its value. */
  highlight(index: number) {
    const n = this.values.length;
    const R = this.radius * 0.9;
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
  }

  clearHighlight() {
    this.hiGlow.clear();
  }

  /** where energy from the board should fly to (wheel-local centre) */
  get hubPoint() {
    return { x: this.x, y: this.y };
  }
}

function shade(c: number, k: number) {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * k));
  const b = Math.min(255, Math.round((c & 255) * k));
  return (r << 16) | (g << 8) | b;
}
