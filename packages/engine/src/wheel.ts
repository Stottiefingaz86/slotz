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
  private flick!: Graphics;
  private lastRot = 0;
  private t = 0;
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

  private drawBulbs() {
    const n = 28;
    const r = this.radius * 0.955;
    const g = this.bulbs;
    g.clear();
    const speed = this.lightMode === 'spin' ? 22 : this.lightMode === 'win' ? 0 : 3;
    const head = this.t * speed;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      let on: number;
      if (this.lightMode === 'win') on = (Math.floor(this.t * 8) + i) % 2 ? 1 : 0.15;
      else {
        // two bright heads chasing round the rim with soft tails
        const d = (((head - i) % (n / 2)) + n / 2) % (n / 2);
        on = Math.max(0.18, 1 - d / 4);
      }
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      g.circle(x, y, this.radius * 0.03).fill({ color: 0x3a2200, alpha: 0.9 });
      g.circle(x, y, this.radius * 0.022).fill({ color: on > 0.5 ? 0xfff6cc : 0xffc23d, alpha: 0.35 + on * 0.65 });
      if (on > 0.6) g.circle(x, y, this.radius * 0.045).fill({ color: 0xffe08a, alpha: (on - 0.6) * 0.5 });
    }
  }

  /** move the pointer (radians, 0 = 3 o'clock, π/2 = 6 o'clock, π = 9 o'clock) */
  setPointerAngle(a: number) {
    if (a === this.pointerAngle) return;
    this.pointerAngle = a;
    this.pointer.removeChildren().forEach((c) => c.destroy());
    this.drawPointer();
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
    const flash = new Graphics().circle(0, 0, this.radius * 1.04).fill({ color: 0xffffff });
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
    const a = this.pointerAngle;
    const gold = () => new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xfff1b8 }, { offset: 0.5, color: 0xf2b731 }, { offset: 1, color: 0x8a5000 }], textureSpace: 'local' });
    // flanking lightning bolts on the rim either side of the pointer (static, they flicker)
    this.sideBolts = [];
    for (const side of [-1, 1]) {
      const b = new Graphics();
      const s = r * 0.0125;
      b.poly([3, -10, -6, 2, 0, 2, -3, 12, 7, -2, 1, -2].map((v) => v * s)).fill(gold()).stroke({ color: 0x5a3000, width: 2, join: 'round' });
      const ang = a + side * 0.42;
      b.position.set(Math.cos(ang) * r * 1.03, Math.sin(ang) * r * 1.03);
      b.rotation = ang + Math.PI / 2 + side * 0.5;
      this.pointer.addChild(b);
      this.sideBolts.push(b);
    }
    // arrowhead biting into the slices, under a winged gold crest that sits on the rim
    const g = new Graphics();
    const L = r * 0.3;
    const W = r * 0.085;
    g.poly([0, 0, -L, -W, -L * 0.75, 0, -L, W]).fill({ color: 0x000000, alpha: 0.35 });
    g.poly([0, 0, -L, -W, -L * 0.78, 0, -L, W]).fill(gold()).stroke({ color: 0x3a1d00, width: 3, join: 'round' });
    // crest: wings + medallion
    const cx = -L * 1.02;
    for (const side of [-1, 1]) {
      const wing: number[] = [];
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        wing.push(cx - r * 0.02 - t * r * 0.1, side * (r * 0.05 + t * r * 0.17));
      }
      wing.push(cx - r * 0.18, side * r * 0.1, cx - r * 0.02, side * r * 0.02);
      g.poly(wing).fill(gold()).stroke({ color: 0x3a1d00, width: 2, join: 'round' });
      for (let f = 0; f < 3; f++) g.moveTo(cx - r * 0.04 - f * r * 0.035, side * (r * 0.06 + f * r * 0.04)).lineTo(cx - r * 0.1 - f * r * 0.03, side * (r * 0.05 + f * r * 0.035)).stroke({ color: 0x7a4300, width: 2 });
    }
    g.circle(cx, 0, r * 0.085).fill(gold()).stroke({ color: 0x3a1d00, width: 3 });
    g.circle(cx, 0, r * 0.05).fill({ color: 0x0b1a33 }).stroke({ color: 0xffe08a, width: 2 });
    const bs = r * 0.0055;
    // the bolt emblem sits at the medallion; shift it there
    const emblem = new Graphics().poly([2, -9, -5, 1, 0, 1, -2, 9, 5, -1, 0, -1].map((v) => v * bs)).fill({ color: 0xffd23f }).stroke({ color: 0xfff6c8, width: 1.5 });
    emblem.position.set(cx, 0);
    emblem.rotation = -(a + Math.PI);
    g.addChild(emblem);
    // place at the rim, pointing inward
    g.position.set(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86);
    g.rotation = a + Math.PI;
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
    gsap.fromTo(this.flick.scale, { x: 1.25, y: 1.25 }, { x: 1, y: 1, duration: 0.45, ease: 'back.out(3)' });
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
    const flick = this.flick;
    this.spinning = true;
    this.holdIdle = true;
    this.lightMode = 'spin';
    const tipX = Math.cos(this.pointerAngle) * this.radius * 0.84;
    const tipY = Math.sin(this.pointerAngle) * this.radius * 0.84;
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
            // spark where the pointer hits the pins
            this.tickFlash.clear().circle(tipX, tipY, this.radius * 0.07).fill({ color: 0xffe9a8, alpha: 0.9 }).circle(tipX, tipY, this.radius * 0.14).fill({ color: 0xffc23d, alpha: 0.25 });
            gsap.killTweensOf(this.tickFlash);
            gsap.fromTo(this.tickFlash, { alpha: 1 }, { alpha: 0, duration: 0.2 });
            this.onTick?.();
          }
        },
        onComplete: () => {
          this.disc.rotation = ((this.disc.rotation % TAU) + TAU) % TAU;
          this.spinning = false;
          this.lightMode = 'win';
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

function shade(c: number, k: number) {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * k));
  const b = Math.min(255, Math.round((c & 255) * k));
  return (r << 16) | (g << 8) | b;
}
