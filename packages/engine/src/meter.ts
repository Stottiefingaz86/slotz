import { gsap } from 'gsap';
import { Container, FillGradient, Graphics, Text } from 'pixi.js';
import { fonts } from './hud.js';
import { WHEEL_SKINS, type WheelSkin } from './wheel.js';

const goldH = () =>
  new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 1, y: 0 }, colorStops: [{ offset: 0, color: 0x8a5a10 }, { offset: 0.5, color: 0xffd76a }, { offset: 1, color: 0x8a5a10 }], textureSpace: 'local' });
const goldV = () =>
  new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xffe9a8 }, { offset: 0.5, color: 0xd99a1e }, { offset: 1, color: 0x7a4a08 }], textureSpace: 'local' });

/**
 * Bolt level meter: one pip per bolt collected, grouped by wheel tier.
 * Vertical beside the reels (landscape, filling bottom to top) or a horizontal
 * bar under them (portrait, filling left to right). Laurel ends, tier labels
 * that light as they're reached, and a white "materialise" entrance.
 */
export class LevelMeter extends Container {
  private plate = new Graphics();
  private silhouette = new Graphics();
  private pips: Graphics[] = [];
  private pipSize = { w: 0, h: 0 };
  private labels: { text: Text; tier: WheelSkin; from: number; tab: Graphics }[] = [];
  count = 0;
  /** size along the long axis, for layout */
  readonly length: number;
  readonly thickness: number;

  constructor(
    len: number,
    private tiers: { id: WheelSkin; minBolts: number }[],
    readonly orientation: 'vertical' | 'horizontal' = 'vertical',
    private cells = 9,
  ) {
    super();
    const vert = orientation === 'vertical';
    const th = vert ? len * 0.15 : len * 0.16;
    this.length = len;
    this.thickness = th;
    // plate: dark well inside a gold rim, origin at top-centre (vertical) or top-left (horizontal)
    const [px, py, pw, ph] = vert ? [-th / 2, 0, th, len] : [0, 0, len, th];
    this.plate.roundRect(px - 6, py - 6, pw + 12, ph + 12, th * 0.28).fill({ color: 0x000000, alpha: 0.4 });
    this.plate.roundRect(px, py, pw, ph, th * 0.24).fill({ color: 0x07101f, alpha: 0.92 }).stroke({ width: 7, fill: vert ? goldH() : goldV() });
    this.plate.roundRect(px + 7, py + 7, pw - 14, ph - 14, th * 0.18).stroke({ width: 2, color: 0xffe9a8, alpha: 0.35 });
    this.silhouette.roundRect(px - 10, py - 10, pw + 20, ph + 20, th * 0.3).fill({ color: 0xffffff });
    this.silhouette.alpha = 0;
    this.silhouette.blendMode = 'add';
    this.addChild(this.plate);
    this.drawLaurels(vert, th, len);

    const spans = tiers.map((t, i) => ({ ...t, to: (tiers[i + 1]?.minBolts ?? cells + 1) - 1, from: i ? t.minBolts : 1 }));
    if (vert) {
      const top = len * 0.04;
      const usable = len * 0.92;
      const gap = usable * 0.02;
      const lab = len * 0.08;
      const pipH = (usable - gap * cells - spans.length * lab) / cells;
      this.pipSize = { w: th * 0.64, h: pipH };
      let y = top + usable;
      let n = 0;
      for (const t of spans) {
        for (let b = n + 1; b <= t.to; b++) {
          y -= pipH + gap;
          this.addPip(0, y + pipH / 2);
          n = b;
        }
        y -= lab;
        this.addLabel(t.id, t.minBolts, 0, y + lab * 0.5, th * 0.92, lab * 0.78, Math.round(len * 0.03));
      }
    } else {
      // labels across the top, pips in one row below
      const pad = len * 0.03;
      const usable = len - pad * 2;
      const gap = usable * 0.012;
      const pipW = (usable - gap * (cells - 1)) / cells;
      const labH = th * 0.34;
      const pipH = th * 0.42;
      this.pipSize = { w: pipW, h: pipH };
      const rowY = th * 0.4 + pipH / 2 + th * 0.04;
      for (let i = 0; i < cells; i++) this.addPip(pad + i * (pipW + gap) + pipW / 2, rowY);
      for (const t of spans) {
        const a = pad + (t.from - 1) * (pipW + gap);
        const b = pad + t.to * (pipW + gap) - gap;
        this.addLabel(t.id, t.minBolts, (a + b) / 2, th * 0.06 + labH / 2, b - a, labH, Math.round(th * 0.24));
      }
    }
    this.addChild(this.silhouette);
    this.set(0, false);
  }

  private addPip(x: number, y: number) {
    const p = new Graphics();
    p.position.set(x, y);
    this.addChild(p);
    this.pips.push(p);
  }

  private addLabel(tier: WheelSkin, from: number, x: number, y: number, w: number, h: number, size: number) {
    const sk = WHEEL_SKINS[tier];
    const tab = new Graphics().roundRect(-w / 2, -h / 2, w, h, h * 0.3).fill({ color: sk.b, alpha: 0.9 }).stroke({ color: 0xffd76a, width: 2, alpha: 0.8 });
    tab.position.set(x, y);
    tab.alpha = 0.45;
    const text = new Text({ text: sk.name, style: { fontFamily: fonts.display, fontSize: size, fill: 0xfff1c0, letterSpacing: 1, stroke: { color: 0x2a1400, width: 4 } } });
    text.anchor.set(0.5);
    text.position.set(x, y);
    if (text.width > w * 0.9) text.scale.set((w * 0.9) / text.width);
    this.addChild(tab, text);
    this.labels.push({ text, tier, from, tab });
  }

  /** gold laurel sprigs at both ends of the plate */
  private drawLaurels(vert: boolean, th: number, len: number) {
    const g = new Graphics();
    const leaf = (cx: number, cy: number, rot: number, s: number) => {
      const c = Math.cos(rot);
      const sn = Math.sin(rot);
      const pts: number[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const lx = Math.cos(a) * s;
        const ly = Math.sin(a) * s * 0.38;
        pts.push(cx + lx * c - ly * sn, cy + lx * sn + ly * c);
      }
      g.poly(pts).fill(goldV()).stroke({ color: 0x5a3200, width: 1.5 });
    };
    const sprig = (x: number, y: number, dir: number, s: number) => {
      // a fan of leaves curling away from the plate
      for (let i = 0; i < 5; i++) {
        const a = dir + (i - 2) * 0.42;
        leaf(x + Math.cos(a) * s * 0.9, y + Math.sin(a) * s * 0.9, a, s * (0.95 - Math.abs(i - 2) * 0.12));
      }
      g.circle(x, y, s * 0.32).fill(goldV()).stroke({ color: 0x5a3200, width: 2 });
    };
    if (vert) {
      sprig(0, -th * 0.05, -Math.PI / 2, th * 0.42);
      sprig(0, len + th * 0.05, Math.PI / 2, th * 0.42);
    } else {
      sprig(-th * 0.05, th / 2, Math.PI, th * 0.36);
      sprig(len + th * 0.05, th / 2, 0, th * 0.36);
    }
    this.addChild(g);
  }

  set(count: number, animate = true) {
    const prev = this.count;
    this.count = count;
    const { w, h } = this.pipSize;
    this.pips.forEach((p, i) => {
      const on = i < count;
      const sk = WHEEL_SKINS[this.tierOf(i + 1)];
      p.clear();
      p.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.25)
        .fill({ color: on ? sk.glow : sk.b, alpha: on ? 1 : 0.4 })
        .stroke({ color: on ? 0xffffff : sk.rim, width: 2, alpha: on ? 0.95 : 0.35 });
      if (on) p.roundRect(-w * 0.38, -h * 0.4, w * 0.76, h * 0.22, h * 0.1).fill({ color: 0xffffff, alpha: 0.45 });
      if (on && animate && i >= prev) {
        gsap.fromTo(p.scale, { x: 1.6, y: 1.6 }, { x: 1, y: 1, duration: 0.45, ease: 'back.out(3)', delay: (i - prev) * 0.08 });
        gsap.fromTo(p, { alpha: 0.2 }, { alpha: 1, duration: 0.25, delay: (i - prev) * 0.08 });
      }
    });
    for (const l of this.labels) {
      const lit = count >= l.from;
      l.tab.alpha = lit ? 1 : 0.45;
      l.text.alpha = lit ? 1 : 0.55;
      if (lit && animate && prev < l.from) {
        const s = l.text.scale.x;
        gsap.fromTo(l.text.scale, { x: s * 1.8, y: s * 1.8 }, { x: s, y: s, duration: 0.6, ease: 'back.out(3)' });
        gsap.fromTo(l.tab.scale, { x: 1.3, y: 1.3 }, { x: 1, y: 1, duration: 0.5, ease: 'back.out(3)' });
      }
    }
  }

  /** entrance: a white silhouette that pops and cools into the meter */
  materialise() {
    gsap.killTweensOf([this, this.silhouette]);
    this.alpha = 1;
    this.visible = true;
    const s = this.scale.x;
    gsap.timeline()
      .set(this.silhouette, { alpha: 1 })
      .fromTo(this.scale, { x: s * 0.85, y: s * 0.85 }, { x: s, y: s, duration: 0.45, ease: 'back.out(2.5)' }, 0)
      .to(this.silhouette, { alpha: 0, duration: 0.7, ease: 'power2.out' }, 0.18);
  }

  hide() {
    gsap.killTweensOf(this);
    gsap.to(this, { alpha: 0, duration: 0.35 });
  }

  private tierOf(bolt: number): WheelSkin {
    let t = this.tiers[0]!.id;
    for (const x of this.tiers) if (bolt >= x.minBolts) t = x.id;
    return t;
  }

  /** where an arc from the reels should land (world coords of the plate centre) */
  get centre() {
    const vert = this.orientation === 'vertical';
    return { x: this.x + (vert ? 0 : (this.length / 2) * this.scale.x), y: this.y + (vert ? this.length / 2 : this.thickness / 2) * this.scale.y };
  }
}
