import { gsap } from 'gsap';
import { Container, FillGradient, Graphics, Text } from 'pixi.js';
import { fonts } from './hud.js';
import { WHEEL_SKINS, type WheelSkin } from './wheel.js';

/**
 * Vertical bolt meter beside the reels: one pip per bolt collected, grouped by
 * wheel tier (bottom to top). Lights tier by tier as bolts lock.
 */
export class LevelMeter extends Container {
  private plate = new Graphics();
  private pips: Graphics[] = [];
  private pipSize = { w: 0, h: 0 };
  private labels: { text: Text; tier: WheelSkin; from: number }[] = [];
  count = 0;

  constructor(private h: number, private tiers: { id: WheelSkin; minBolts: number }[], private cells = 9) {
    super();
    const w = h * 0.15;
    const gold = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 1, y: 0 }, colorStops: [{ offset: 0, color: 0x8a5a10 }, { offset: 0.5, color: 0xffd76a }, { offset: 1, color: 0x8a5a10 }], textureSpace: 'local' });
    this.plate.roundRect(-w / 2, 0, w, h, w * 0.3).fill({ color: 0x07101f, alpha: 0.88 }).stroke({ width: 6, fill: gold });
    this.addChild(this.plate);
    const top = h * 0.04;
    const usable = h * 0.92;
    const gap = usable * 0.02;
    // tiers sized by their bolt span
    const spans = tiers.map((t, i) => ({ ...t, to: (tiers[i + 1]?.minBolts ?? cells + 1) - 1 }));
    const lab = h * 0.08;
    const pipH = (usable - gap * cells - spans.length * lab) / cells;
    this.pipSize = { w: w * 0.64, h: pipH };
    let y = top + usable;
    let n = 0;
    for (const t of spans) {
      const sk = WHEEL_SKINS[t.id];
      for (let b = n + 1; b <= t.to; b++) {
        y -= pipH + gap;
        const p = new Graphics();
        p.position.set(0, y + pipH / 2);
        p.roundRect(-w * 0.32, -pipH / 2, w * 0.64, pipH, 6).fill({ color: sk.b, alpha: 0.35 }).stroke({ color: sk.rim, width: 2, alpha: 0.35 });
        this.addChild(p);
        this.pips.push(p);
        n = b;
      }
      // tier label above its pips
      y -= lab;
      const text = new Text({ text: sk.name, style: { fontFamily: fonts.display, fontSize: Math.round(h * 0.03), fill: 0x8090b0, letterSpacing: 1, stroke: { color: 0x000000, width: 4 } } });
      text.anchor.set(0.5);
      text.position.set(0, y + lab * 0.5);
      // keep long names inside the plate
      const maxW = w * 1.05;
      if (text.width > maxW) text.scale.set(maxW / text.width);
      this.addChild(text);
      this.labels.push({ text, tier: t.id, from: t.minBolts });
    }
  }

  set(count: number, animate = true) {
    const prev = this.count;
    this.count = count;
    this.pips.forEach((p, i) => {
      const on = i < count;
      const tier = this.tierOf(i + 1);
      const sk = WHEEL_SKINS[tier];
      const { w, h } = this.pipSize;
      p.clear();
      p.roundRect(-w / 2, -h / 2, w, h, 6)
        .fill({ color: on ? sk.glow : sk.b, alpha: on ? 1 : 0.35 })
        .stroke({ color: on ? 0xffffff : sk.rim, width: 2, alpha: on ? 0.9 : 0.35 });
      if (on && animate && i >= prev) gsap.fromTo(p.scale, { x: 1.5, y: 1.5 }, { x: 1, y: 1, duration: 0.45, ease: 'back.out(3)', delay: (i - prev) * 0.08 });
    });
    for (const l of this.labels) {
      const lit = count >= l.from;
      l.text.style.fill = lit ? WHEEL_SKINS[l.tier].glow : 0x8090b0;
      if (lit && animate && prev < l.from) gsap.fromTo(l.text.scale, { x: 1.8, y: 1.8 }, { x: 1, y: 1, duration: 0.6, ease: 'back.out(3)' });
    }
  }

  private tierOf(bolt: number): WheelSkin {
    let t = this.tiers[0]!.id;
    for (const x of this.tiers) if (bolt >= x.minBolts) t = x.id;
    return t;
  }

  /** world-ish point of a pip, for energy trails */
  pipPoint(i: number) {
    const p = this.pips[Math.max(0, Math.min(this.pips.length - 1, i))]!;
    return { x: this.x + p.x * this.scale.x, y: this.y + p.y * this.scale.y };
  }
}
