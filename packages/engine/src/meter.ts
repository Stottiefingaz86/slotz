import { gsap } from 'gsap';
import { Container, Graphics, Text } from 'pixi.js';
import { fonts } from './hud.js';
import { WHEEL_SKINS, type WheelSkin } from './wheel.js';


/**
 * Bolt level meter: one pip per bolt collected, grouped by wheel tier.
 * Vertical beside the reels (landscape, filling bottom to top) or a horizontal
 * bar under them (portrait, filling left to right). Tier names light as they're
 * reached.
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

  /**
   * A slim gilded pill (matching the reel frame): flat segments that light in their
   * tier's colour, a thin gold rule between tiers, and the tier names set beside it.
   */
  constructor(
    len: number,
    private tiers: { id: WheelSkin; minBolts: number }[],
    readonly orientation: 'vertical' | 'horizontal' = 'vertical',
    private cells = 9,
  ) {
    super();
    const vert = orientation === 'vertical';
    const th = vert ? len * 0.105 : len * 0.075;
    const labH = vert ? 0 : th * 0.9;
    this.length = len;
    this.thickness = th + labH;
    const [px, py, pw, ph] = vert ? [-th / 2, 0, th, len] : [0, labH, len, th];
    const r = th / 2;
    const B = Math.max(3, th * 0.07);
    // drop shadow, gold rim, dark navy well, a hairline inside the rim
    this.plate.roundRect(px - B + 3, py - B + 6, pw + B * 2, ph + B * 2, r + B).fill({ color: 0x000000, alpha: 0.35 });
    this.plate.roundRect(px - B, py - B, pw + B * 2, ph + B * 2, r + B).fill({ color: 0xd9a645 });
    this.plate.roundRect(px - B, py - B, pw + B * 2, ph + B * 2, r + B).stroke({ width: 1.5, color: 0x5a3608 });
    this.plate.roundRect(px, py, pw, ph, r).fill({ color: 0x0a1424 });
    this.plate.roundRect(px + 3, py + 3, pw - 6, ph - 6, r - 3).stroke({ width: 1, color: 0xd9a645, alpha: 0.22 });
    this.silhouette.roundRect(px - B - 6, py - B - 6, pw + B * 2 + 12, ph + B * 2 + 12, r + B + 6).fill({ color: 0xffffff });
    this.silhouette.alpha = 0;
    this.silhouette.blendMode = 'add';
    this.addChild(this.plate);

    const spans = tiers.map((t, i) => ({ ...t, to: (tiers[i + 1]?.minBolts ?? cells + 1) - 1, from: i ? t.minBolts : 1 }));
    const pad = th * 0.16;
    const gap = th * 0.08;
    const tierGap = th * 0.22;
    const inner = (vert ? ph : pw) - pad * 2 - gap * (cells - spans.length) - tierGap * (spans.length - 1);
    const pipL = inner / cells;
    const pipT = th - pad * 2;
    this.pipSize = vert ? { w: pipT, h: pipL } : { w: pipL, h: pipT };
    const rules = new Graphics();
    let at = pad;
    spans.forEach((t, si) => {
      const start = at;
      for (let b = t.from; b <= t.to; b++) {
        const c = at + pipL / 2;
        if (vert) this.addPip(0, py + ph - c);
        else this.addPip(px + c, py + th / 2);
        at += pipL + (b < t.to ? gap : 0);
      }
      const mid = (start + at) / 2;
      const sk = WHEEL_SKINS[t.id];
      const size = Math.round(vert ? len * 0.026 : th * 0.38);
      const text = new Text({
        text: sk.name,
        style: { fontFamily: fonts.numbers || fonts.display, fontWeight: '700', fontSize: size, fill: sk.glow, letterSpacing: Math.round(size * 0.12), dropShadow: { color: 0x000000, alpha: 0.7, blur: 3, distance: 1, angle: Math.PI / 2 } },
      });
      const tick = new Graphics();
      if (vert) {
        // name to the outside of the column, a short tick pointing at its segments
        text.anchor.set(1, 0.5);
        text.position.set(px - B - size * 0.9, py + ph - mid);
        tick.moveTo(px - B - size * 0.6, 0).lineTo(px - B - 2, 0).stroke({ color: sk.glow, width: 2 });
        tick.position.set(0, py + ph - mid);
      } else {
        // names sit over the start of their tier; the last one hugs the end of the bar
        const last = si === spans.length - 1;
        text.anchor.set(last ? 1 : 0, 1);
        text.position.set(last ? px + pw - pad : px + start, py - B - size * 0.25);
      }
      this.addChild(tick, text);
      this.labels.push({ text, tier: t.id, from: t.from, tab: tick });
      if (si < spans.length - 1) {
        const rpos = at + tierGap / 2;
        if (vert) rules.moveTo(px + pad * 0.6, py + ph - rpos).lineTo(px + pw - pad * 0.6, py + ph - rpos);
        else rules.moveTo(px + rpos, py + pad * 0.6).lineTo(px + rpos, py + th - pad * 0.6);
        at += tierGap;
      }
    });
    rules.stroke({ color: 0xd9a645, width: 2, alpha: 0.7 });
    this.addChild(rules);
    this.addChild(this.silhouette);
    this.set(0, false);
  }

  private addPip(x: number, y: number) {
    const p = new Graphics();
    p.position.set(x, y);
    this.addChild(p);
    this.pips.push(p);
  }

  set(count: number, animate = true) {
    const prev = this.count;
    this.count = count;
    const { w, h } = this.pipSize;
    this.pips.forEach((p, i) => {
      const on = i < count;
      const sk = WHEEL_SKINS[this.tierOf(i + 1)];
      p.clear();
      const rad = Math.min(w, h) * 0.22;
      if (on) {
        // flat lit segment with a soft bloom and a crisp top highlight
        p.roundRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, rad + 5).fill({ color: sk.glow, alpha: 0.22 });
        p.roundRect(-w / 2, -h / 2, w, h, rad).fill({ color: sk.glow });
        p.roundRect(-w / 2 + 2, -h / 2 + 2, w - 4, Math.max(2, Math.min(w, h) * 0.12), rad * 0.5).fill({ color: 0xffffff, alpha: 0.45 });
      } else {
        p.roundRect(-w / 2, -h / 2, w, h, rad).fill({ color: 0x15233a });
        p.roundRect(-w / 2, -h / 2, w, h, rad).stroke({ color: sk.glow, width: 1, alpha: 0.18 });
      }
      if (on && animate && i >= prev) {
        gsap.fromTo(p.scale, { x: 1.35, y: 1.35 }, { x: 1, y: 1, duration: 0.4, ease: 'back.out(3)', delay: (i - prev) * 0.08 });
        gsap.fromTo(p, { alpha: 0.2 }, { alpha: 1, duration: 0.25, delay: (i - prev) * 0.08 });
      }
    });
    for (const l of this.labels) {
      const lit = count >= l.from;
      l.tab.alpha = lit ? 1 : 0.35;
      l.text.alpha = lit ? 1 : 0.45;
      if (lit && animate && prev < l.from) {
        const s = l.text.scale.x;
        gsap.fromTo(l.text.scale, { x: s * 1.4, y: s * 1.4 }, { x: s, y: s, duration: 0.5, ease: 'back.out(3)' });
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
