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
const shadeDark = (c: number) => {
  const k = 0.32;
  return ((((c >> 16) & 255) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | ((c & 255) * k);
};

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
    const B = th * 0.11; // gold border thickness
    const rr = th * 0.22;
    this.plate.roundRect(px - B + 4, py - B + 8, pw + B * 2, ph + B * 2, rr + B).fill({ color: 0x000000, alpha: 0.45 });
    // gold frame: dark edge, gold body, bright lip, dark inner edge
    this.plate.roundRect(px - B, py - B, pw + B * 2, ph + B * 2, rr + B).fill(vert ? goldH() : goldV()).stroke({ width: 3, color: 0x3a1d00 });
    this.plate.roundRect(px - B + 4, py - B + 4, pw + B * 2 - 8, ph + B * 2 - 8, rr + B - 4).stroke({ width: 2, color: 0xfff1c0, alpha: 0.7 });
    // studs along the frame
    const nStud = vert ? 7 : 9;
    for (let i = 0; i < nStud; i++) {
      const t = (i + 0.5) / nStud;
      const [sx, sy] = vert ? [px - B / 2, py + ph * t] : [px + pw * t, py - B / 2];
      const [sx2, sy2] = vert ? [px + pw + B / 2, py + ph * t] : [px + pw * t, py + ph + B / 2];
      for (const [x, y] of [[sx, sy], [sx2, sy2]] as const) this.plate.circle(x, y, B * 0.22).fill({ color: 0x7a4a08 }).circle(x - 1, y - 1, B * 0.1).fill({ color: 0xfff1c0 });
    }
    // recess
    this.plate.roundRect(px, py, pw, ph, rr).fill({ color: 0x060b1a }).stroke({ width: 3, color: 0x2a1600 });
    this.plate.roundRect(px + 3, py + 3, pw - 6, ph * (vert ? 0.04 : 0.18), rr).fill({ color: 0x000000, alpha: 0.5 });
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
        this.addLabel(t.id, t.minBolts, 0, y + lab * 0.5, th * 1.08, lab * 0.86, Math.round(len * 0.034));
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
    const fill = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: sk.glow }, { offset: 0.5, color: sk.a }, { offset: 1, color: sk.b }], textureSpace: 'local' });
    const tab = new Graphics()
      .roundRect(-w / 2 + 2, -h / 2 + 4, w, h, h * 0.22).fill({ color: 0x000000, alpha: 0.5 })
      .roundRect(-w / 2, -h / 2, w, h, h * 0.22).fill(fill).stroke({ color: 0xffd76a, width: 3 })
      .roundRect(-w / 2 + 4, -h / 2 + 3, w - 8, h * 0.32, h * 0.15).fill({ color: 0xffffff, alpha: 0.22 });
    tab.position.set(x, y);
    tab.alpha = 0.45;
    const text = new Text({ text: sk.name, style: { fontFamily: fonts.display, fontSize: size, fill: new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xfff6c0 }, { offset: 1, color: 0xffc23d }], textureSpace: 'local' }), letterSpacing: 1, stroke: { color: 0x2a1000, width: 5, join: 'round' }, dropShadow: { color: 0x000000, alpha: 0.6, blur: 1, distance: 2, angle: Math.PI / 2 } } });
    text.anchor.set(0.5);
    text.position.set(x, y);
    if (text.width > w * 0.9) text.scale.set((w * 0.9) / text.width);
    this.addChild(tab, text);
    this.labels.push({ text, tier, from, tab });
  }

  /** gold laurel branches at both ends of the plate */
  private drawLaurels(vert: boolean, th: number, len: number) {
    const g = new Graphics();
    const leaf = (cx: number, cy: number, rot: number, size: number) => {
      const c = Math.cos(rot);
      const sn = Math.sin(rot);
      const pts: number[] = [];
      for (let i = 0; i <= 18; i++) {
        const t = (i / 18) * Math.PI * 2;
        // pointed leaf: wider near the base
        const lx = Math.cos(t) * size;
        const ly = Math.sin(t) * size * 0.34 * (1 - Math.cos(t) * 0.35);
        pts.push(cx + lx * c - ly * sn, cy + lx * sn + ly * c);
      }
      g.poly(pts).fill(goldV()).stroke({ color: 0x4a2600, width: 1.8 });
      g.moveTo(cx - c * size * 0.8, cy - sn * size * 0.8).lineTo(cx + c * size * 0.8, cy + sn * size * 0.8).stroke({ color: 0x8a5208, width: 1.2 });
    };
    /** two branches curling away from the plate end at (x, y), heading `dir` */
    const sprig = (x: number, y: number, dir: number, size: number) => {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const t = i / 4;
          const bend = dir + side * (0.55 + t * 0.9);
          const along = size * (0.3 + t * 1.25);
          const lx = x + Math.cos(dir + side * 0.45 * t) * along * 0.75 + Math.cos(bend) * size * 0.08;
          const ly = y + Math.sin(dir + side * 0.45 * t) * along * 0.75 + Math.sin(bend) * size * 0.08;
          leaf(lx + Math.cos(dir + side * Math.PI / 2) * size * 0.32, ly + Math.sin(dir + side * Math.PI / 2) * size * 0.32, bend, size * (0.42 - t * 0.08));
        }
      }
      g.circle(x, y, size * 0.26).fill(goldV()).stroke({ color: 0x4a2600, width: 2 });
      g.circle(x - size * 0.06, y - size * 0.07, size * 0.08).fill({ color: 0xffffff, alpha: 0.7 });
    };
    if (vert) {
      sprig(0, -th * 0.12, -Math.PI / 2, th * 0.55);
      sprig(0, len + th * 0.12, Math.PI / 2, th * 0.55);
    } else {
      sprig(-th * 0.1, th / 2, Math.PI, th * 0.5);
      sprig(len + th * 0.1, th / 2, 0, th * 0.5);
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
      const rad = Math.min(w, h) * 0.28;
      if (on) {
        const body = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xffffff }, { offset: 0.25, color: sk.glow }, { offset: 0.75, color: sk.a }, { offset: 1, color: sk.glow }], textureSpace: 'local' });
        p.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, rad + 4).fill({ color: sk.glow, alpha: 0.35 });
        p.roundRect(-w / 2, -h / 2, w, h, rad).fill(body).stroke({ color: 0x2a1600, width: 3 });
        p.roundRect(-w * 0.4, -h * 0.36, w * 0.8, h * 0.2, h * 0.1).fill({ color: 0xffffff, alpha: 0.6 });
      } else {
        p.roundRect(-w / 2, -h / 2, w, h, rad).fill({ color: shadeDark(sk.b) }).stroke({ color: 0x2a1600, width: 3 });
        p.roundRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, rad * 0.8).stroke({ color: sk.rim, width: 1.5, alpha: 0.25 });
      }
      if (on && animate && i >= prev) {
        gsap.fromTo(p.scale, { x: 1.6, y: 1.6 }, { x: 1, y: 1, duration: 0.45, ease: 'back.out(3)', delay: (i - prev) * 0.08 });
        gsap.fromTo(p, { alpha: 0.2 }, { alpha: 1, duration: 0.25, delay: (i - prev) * 0.08 });
      }
    });
    for (const l of this.labels) {
      const lit = count >= l.from;
      l.tab.alpha = lit ? 1 : 0.62;
      l.text.alpha = lit ? 1 : 0.7;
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
      .set(this.silhouette, { alpha: 0.35 })
      .fromTo(this.scale, { x: s * 0.85, y: s * 0.85 }, { x: s, y: s, duration: 0.45, ease: 'back.out(2.5)' }, 0)
      .to(this.silhouette, { alpha: 0, duration: 0.35, ease: 'power2.out' }, 0.05);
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
