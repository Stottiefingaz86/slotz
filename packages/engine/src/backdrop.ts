import { gsap } from 'gsap';
import { BlurFilter, Container, FillGradient, Graphics, Sprite, Texture, type Ticker } from 'pixi.js';
import { jagged, type P } from './arcs';

/**
 * Procedural storm scene behind the game, in screen space: layered sky,
 * drifting cloud banks, mesa silhouettes and lightning that lights the sky.
 * A painted background (AI art) can replace the sky, clouds and hills;
 * lightning still plays on top of it.
 */
export interface BackdropPalette {
  sky: [number, number];
  skyFeature: [number, number];
  cloud: number;
  hills: [number, number, number];
  bolt: number;
}

const grad = (a: number, b: number) =>
  new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: a }, { offset: 1, color: b }], textureSpace: 'local' });

/** Deterministic pseudo-random so the skyline is stable across resizes. */
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** A soft rain streak: transparent at the top, bright at the leading end. */
let dropTex: Texture | undefined;
const rainDrop = () => {
  if (dropTex) return dropTex;
  const c = document.createElement('canvas');
  c.width = 6;
  c.height = 96;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 96);
  g.addColorStop(0, 'rgba(200,230,255,0)');
  g.addColorStop(0.7, 'rgba(210,235,255,0.55)');
  g.addColorStop(1, 'rgba(240,250,255,1)');
  x.fillStyle = g;
  x.fillRect(2, 0, 2, 96);
  return (dropTex = Texture.from(c));
};

type Drop = Sprite & { z: number; v: number };

/**
 * Wind-driven rain: a pool of streaks in screen space, nearer drops longer,
 * faster and brighter. Used twice: a dense layer behind the game and a sparse
 * one in front of it.
 */
export class Rain extends Container {
  private drops: Drop[] = [];
  private w = 1;
  private h = 1;
  /** 0..1, how heavy the rain is */
  intensity = 1;
  slant = 0.2;

  constructor(ticker: Ticker, private count: number, private near: [number, number] = [0.35, 1], private bright = 1) {
    super();
    const tex = rainDrop();
    for (let i = 0; i < count; i++) {
      const d = new Sprite(tex) as Drop;
      d.anchor.set(0.5, 1);
      this.reset(d, true);
      this.addChild(d);
      this.drops.push(d);
    }
    ticker.add((t) => this.tick(Math.min(0.05, t.deltaMS / 1000)));
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.drops.forEach((d) => this.reset(d, true));
  }

  private reset(d: Drop, anywhere = false) {
    const [a, b] = this.near;
    d.z = a + Math.random() * (b - a);
    const len = this.h * (0.035 + 0.06 * d.z);
    d.height = len;
    d.width = 3 * (0.5 + d.z);
    d.alpha = (0.1 + 0.32 * d.z) * this.bright;
    d.rotation = this.slant;
    d.v = this.h * (1.4 + 1.6 * d.z);
    d.x = Math.random() * (this.w + this.h * 0.4);
    d.y = anywhere ? Math.random() * this.h : -Math.random() * this.h * 0.2;
  }

  private tick(dt: number) {
    const visible = Math.round(this.count * Math.max(0, Math.min(1, this.intensity)));
    const sx = Math.sin(this.slant);
    const sy = Math.cos(this.slant);
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i]!;
      d.visible = i < visible;
      if (!d.visible) continue;
      d.x -= d.v * sx * dt;
      d.y += d.v * sy * dt;
      if (d.y - d.height > this.h || d.x < -40) this.reset(d);
    }
  }
}

export class StormBackdrop extends Container {
  private sky = new Graphics();
  private skyFeature = new Graphics();
  private painted?: Sprite;
  private clouds = new Container();
  private hills = new Graphics();
  private glowBand = new Graphics();
  private flash = new Graphics();
  private bolts = new Container();
  readonly rain: Rain;
  /** called on every strike with its x (screen space) */
  onStrike?: (x: number, power: number) => void;
  private w = 1;
  private h = 1;
  private nextBolt = 2;
  private feature = false;
  calm = false;

  constructor(ticker: Ticker, private glowTex: Texture, private pal: BackdropPalette) {
    super();
    this.skyFeature.alpha = 0;
    this.flash.alpha = 0;
    this.flash.blendMode = 'add';
    this.bolts.blendMode = 'add';
    this.glowBand.blendMode = 'add';
    this.rain = new Rain(ticker, 300, [0.2, 0.75], 0.9);
    this.addChild(this.sky, this.skyFeature, this.flash, this.clouds, this.glowBand, this.bolts, this.hills, this.rain);
    for (let i = 0; i < 9; i++) {
      const c = new Sprite(glowTex);
      c.anchor.set(0.5);
      c.tint = pal.cloud;
      c.alpha = 0.55;
      (c as Sprite & { speed: number }).speed = 6 + Math.random() * 14;
      this.clouds.addChild(c);
    }
    ticker.add((t) => this.tick(t.deltaMS / 1000));
  }

  private paintedTall?: Texture;
  private paintedWide?: Texture;

  /** Swap the procedural sky for a painted background (cover-fit); optional tall version for portrait screens. */
  setPainted(tex: Texture, tall?: Texture) {
    this.paintedWide = tex;
    this.paintedTall = tall;
    this.painted = new Sprite(tex);
    this.painted.anchor.set(0.5);
    this.addChildAt(this.painted, 2);
    this.clouds.visible = false;
    this.hills.visible = false;
    this.glowBand.visible = false;
    this.resize(this.w, this.h);
  }

  setFeature(on: boolean) {
    this.feature = on;
    gsap.to(this.skyFeature, { alpha: on ? 1 : 0, duration: 0.8 });
    if (on) this.nextBolt = 0.3;
    gsap.to(this.rain, { intensity: on ? 1 : 0.75, duration: 1.2 });
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.sky.clear().rect(0, 0, w, h).fill(grad(this.pal.sky[0], this.pal.sky[1]));
    this.skyFeature.clear().rect(0, 0, w, h).fill(grad(this.pal.skyFeature[0], this.pal.skyFeature[1]));
    // fades to black: additive, so there is no hard lower edge
    this.flash.clear().rect(0, 0, w, h).fill(grad(0x9fd8ff, 0x000000));
    // soft horizon glow
    this.glowBand.clear().ellipse(w / 2, h * 0.7, w * 0.7, h * 0.16).fill({ color: this.pal.bolt, alpha: 0.07 });
    if (this.painted) {
      this.painted.texture = h > w * 1.1 && this.paintedTall ? this.paintedTall : this.paintedWide!;
      const s = Math.max(w / this.painted.texture.width, h / this.painted.texture.height);
      this.painted.scale.set(s);
      this.painted.position.set(w / 2, h / 2);
    }
    this.clouds.children.forEach((c, i) => {
      const s = c as Sprite;
      const r = seeded(i * 97 + 13);
      s.position.set(r() * w, h * (0.05 + r() * 0.35));
      s.width = w * (0.5 + r() * 0.6);
      s.height = h * (0.12 + r() * 0.12);
    });
    this.drawHills();
    this.rain.resize(w, h);
  }

  private drawHills() {
    const { w, h } = this;
    const g = this.hills.clear();
    const layers: [number, number, number][] = [
      [0.72, 0.1, this.pal.hills[0]],
      [0.8, 0.08, this.pal.hills[1]],
      [0.88, 0.06, this.pal.hills[2]],
    ];
    layers.forEach(([base, amp, color], li) => {
      const r = seeded(31 + li * 7);
      const pts: number[] = [0, h];
      let x = 0;
      let y = h * base;
      pts.push(0, y);
      while (x < w) {
        // mesas: flat tops with steep sides, mixed with rolling ridges
        const mesa = r() < 0.35;
        const run = w * (mesa ? 0.06 + r() * 0.1 : 0.04 + r() * 0.08);
        const ny = h * (base - r() * amp);
        if (mesa) {
          pts.push(x + run * 0.15, ny, x + run * 0.85, ny);
        } else pts.push(x + run * 0.5, (y + ny) / 2 - h * 0.01 * r());
        x += run;
        y = h * (base - r() * amp * 0.4);
        pts.push(x, y);
      }
      pts.push(w, h);
      g.poly(pts).fill(color);
    });
  }

  private tick(dt: number) {
    for (const c of this.clouds.children as (Sprite & { speed: number })[]) {
      c.x += c.speed * dt;
      if (c.x - c.width / 2 > this.w) c.x = -c.width / 2;
    }
    if (this.calm) return;
    this.nextBolt -= dt;
    if (this.nextBolt <= 0) {
      this.strike();
      this.nextBolt = this.feature ? 0.9 + Math.random() * 1.8 : 2.2 + Math.random() * 3.5;
      // now and then a second bolt right behind the first
      if (Math.random() < 0.3) gsap.delayedCall(0.18 + Math.random() * 0.25, () => this.strike(undefined, 0.7));
    }
  }

  /** Push the next ambient strike back so strikes don't bunch up. */
  holdOff(sec: number) {
    this.nextBolt = Math.max(this.nextBolt, sec);
  }

  /**
   * One lightning strike: a fractal bolt (midpoint displacement, ~130 kinks)
   * that tapers as it falls, forks into thinner fading branches, and glows
   * through a blur; plus a sky flash. power 0..1 scales it.
   */
  strike(x = this.w * (0.06 + Math.random() * 0.88), power = 1) {
    const c = new Container();
    c.blendMode = 'add';
    const glowG = new Graphics();
    glowG.filters = [new BlurFilter({ strength: Math.max(6, this.w / 220), quality: 2 })];
    const core = new Graphics();
    c.addChild(glowG, core);
    this.bolts.addChild(c);
    const g = c;
    const W = Math.max(1.4, this.w / 760) * (0.7 + 0.3 * power);
    const bolt = (a: P, angle: number, length: number, width: number, alpha: number, depth: number) => {
      const b = { x: a.x + Math.cos(angle) * length, y: a.y + Math.sin(angle) * length };
      const pts = jagged(a, b, 0.13, 7);
      const n = pts.length;
      const chunks = 5;
      for (let k = 0; k < chunks; k++) {
        const seg = pts.slice(Math.floor((k * (n - 1)) / chunks), Math.floor(((k + 1) * (n - 1)) / chunks) + 1);
        const flat = seg.flatMap((p) => [p.x, p.y]);
        const t = 1 - k / chunks;
        const w = width * (0.35 + 0.65 * t);
        const al = alpha * (0.45 + 0.55 * t);
        glowG.poly(flat, false).stroke({ color: this.pal.bolt, width: w * 9, alpha: 0.32 * al, join: 'round', cap: 'round' });
        core.poly(flat, false).stroke({ color: this.pal.bolt, width: w * 2.4, alpha: 0.55 * al, join: 'round', cap: 'round' });
        core.poly(flat, false).stroke({ color: 0xffffff, width: w, alpha: al, join: 'round', cap: 'round' });
      }
      if (depth <= 0) return;
      const forks = 1 + Math.floor(Math.random() * (depth > 1 ? 3 : 2));
      for (let i = 0; i < forks; i++) {
        const at = 0.12 + Math.random() * 0.6;
        const p = pts[Math.floor(at * (n - 1))]!;
        const side = Math.random() < 0.5 ? -1 : 1;
        bolt(p, angle + side * (0.3 + Math.random() * 0.55), length * (0.2 + Math.random() * 0.3) * (1 - at * 0.5), width * 0.5, alpha * 0.65, depth - 1);
      }
    };
    const angle = Math.PI / 2 + (Math.random() - 0.5) * 0.45;
    bolt({ x, y: -this.h * 0.02 }, angle, this.h * (0.38 + Math.random() * 0.3), W, 1, 2);
    // the cloud lights up where the bolt leaves it
    const glow = new Sprite(this.glowTex);
    glow.anchor.set(0.5);
    glow.blendMode = 'add';
    glow.tint = 0xcfeeff;
    glow.position.set(x, this.h * 0.04);
    glow.width = this.w * 0.55;
    glow.height = this.h * 0.4;
    this.bolts.addChild(glow);
    gsap.timeline({ onComplete: () => glow.destroy() })
      .set(glow, { alpha: 0.9 * power })
      .to(glow, { alpha: 0.3, duration: 0.06 })
      .to(glow, { alpha: 0.8 * power, duration: 0.05 })
      .to(glow, { alpha: 0, duration: 0.8, ease: 'power2.out' });
    gsap.timeline({ onComplete: () => g.destroy({ children: true }) })
      .set(g, { alpha: 1 })
      .to(g, { alpha: 0.15, duration: 0.05 })
      .to(g, { alpha: 1, duration: 0.04 })
      .to(g, { alpha: 0.3, duration: 0.07 })
      .to(g, { alpha: 0.9, duration: 0.04 })
      .to(g, { alpha: 0, duration: 0.55 });
    gsap.killTweensOf(this.flash);
    gsap.timeline()
      .set(this.flash, { alpha: 0.22 * power })
      .to(this.flash, { alpha: 0.06 * power, duration: 0.05 })
      .to(this.flash, { alpha: 0.16 * power, duration: 0.05 })
      .to(this.flash, { alpha: 0, duration: 0.7 });
    this.onStrike?.(x, power);
  }
}
