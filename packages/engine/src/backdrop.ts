import { gsap } from 'gsap';
import { Container, FillGradient, Graphics, Sprite, type Texture, type Ticker } from 'pixi.js';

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

export class StormBackdrop extends Container {
  private sky = new Graphics();
  private skyFeature = new Graphics();
  private painted?: Sprite;
  private clouds = new Container();
  private hills = new Graphics();
  private glowBand = new Graphics();
  private flash = new Graphics();
  private bolts = new Graphics();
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
    this.addChild(this.sky, this.skyFeature, this.flash, this.clouds, this.glowBand, this.bolts, this.hills);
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
    this.resize(this.w, this.h);
  }

  setFeature(on: boolean) {
    this.feature = on;
    gsap.to(this.skyFeature, { alpha: on ? 1 : 0, duration: 0.8 });
    if (on) this.nextBolt = 0.3;
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.sky.clear().rect(0, 0, w, h).fill(grad(this.pal.sky[0], this.pal.sky[1]));
    this.skyFeature.clear().rect(0, 0, w, h).fill(grad(this.pal.skyFeature[0], this.pal.skyFeature[1]));
    this.flash.clear().rect(0, 0, w, h * 0.75).fill(grad(0xbfe9ff, 0x0b2a55));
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
      this.nextBolt = this.feature ? 1.2 + Math.random() * 2.5 : 4 + Math.random() * 6;
    }
  }

  /** One lightning strike: forked bolt plus a sky flash. */
  strike(x = this.w * (0.1 + Math.random() * 0.8)) {
    const g = this.bolts.clear();
    const bottom = this.h * (0.45 + Math.random() * 0.25);
    const draw = (x0: number, y0: number, y1: number, width: number, depth: number) => {
      let x = x0;
      let y = y0;
      const pts: number[] = [x, y];
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        y = y0 + ((y1 - y0) * i) / steps;
        x += (Math.random() - 0.5) * this.w * 0.05;
        pts.push(x, y);
        if (depth > 0 && Math.random() < 0.18) draw(x, y, y + (y1 - y) * (0.3 + Math.random() * 0.4), width * 0.5, depth - 1);
      }
      g.poly(pts, false).stroke({ color: this.pal.bolt, width: width * 4, alpha: 0.25, join: 'round', cap: 'round' });
      g.poly(pts, false).stroke({ color: 0xffffff, width, alpha: 0.95, join: 'round', cap: 'round' });
    };
    draw(x, -10, bottom, Math.max(2, this.w / 500), 2);
    gsap.killTweensOf([this.bolts, this.flash]);
    gsap.timeline()
      .set(this.bolts, { alpha: 1 })
      .set(this.flash, { alpha: 0.32 })
      .to(this.bolts, { alpha: 0.2, duration: 0.06 })
      .to(this.bolts, { alpha: 1, duration: 0.04 })
      .to(this.flash, { alpha: 0.18, duration: 0.05 }, '<')
      .to(this.bolts, { alpha: 0, duration: 0.35 })
      .to(this.flash, { alpha: 0, duration: 0.6 }, '<');
  }
}
