import { gsap } from 'gsap';
import { Container, FillGradient, Graphics, Sprite, Text, TilingSprite, type Texture } from 'pixi.js';
import { fonts } from './hud.js';
import { WHEEL_SKINS, type WheelSkin } from './wheel.js';


/**
 * Bolt power bar, built like the genre's: a gilded case that tucks against the reel
 * frame, scroll caps at both ends with crests flaring outward (away from the reels),
 * each wheel tier a coloured band carrying its name in big letters, then that tier's
 * slots: short gold-framed glass bars that glow in the tier colour as bolts land.
 * Vertical beside the reels (fills bottom to top) or horizontal under them (left to right).
 */
export class LevelMeter extends Container {
  private silhouette = new Graphics();
  private pips: Graphics[] = [];
  private pipSize = { w: 0, h: 0 };
  private labels: { text: Text; tier: WheelSkin; from: number; tab: Graphics }[] = [];
  count = 0;
  /** size along the long axis, for layout */
  readonly length: number;
  readonly thickness: number;
  /** how far the ornaments reach past the case on the outer side (thickness units) */
  readonly reach = 0.6;

  constructor(
    len: number,
    private tiers: { id: WheelSkin; minBolts: number }[],
    readonly orientation: 'vertical' | 'horizontal' = 'vertical',
    private cells = 9,
    cap?: Texture,
    keyBand?: Texture,
  ) {
    super();
    const vert = orientation === 'vertical';
    const th = vert ? len * 0.24 : len * 0.17;
    this.length = len;
    this.thickness = th;
    // the case is drawn lying flat (u along, v across) and stood up for the vertical
    // meter; the outer side (away from the reels) is v = 0 when vertical, v = th when horizontal
    const outV = vert ? 0 : th;
    const outDir = vert ? -1 : 1;
    const P = th * 0.2; // scroll cap height
    const K = th * 0.13; // rail width
    const flat = new Container();
    // crests first so the scroll caps cover their cut edge; tilted and pushed outward
    if (cap) {
      const sc = (th * 1.3) / cap.width;
      const vc = th / 2 + outDir * th * 0.22;
      const tilt = 0.28 * (vert ? 1 : -1);
      for (const end of [0, 1]) {
        const e = new Sprite(cap);
        e.anchor.set(0.5, 1);
        e.scale.set(sc);
        e.rotation = end ? Math.PI / 2 - tilt : -Math.PI / 2 + tilt;
        e.position.set(end ? len - P * 0.45 : P * 0.45, vc);
        flat.addChild(e);
      }
    }
    const GOLD = [
      { offset: 0, color: 0x6a3a04 },
      { offset: 0.22, color: 0xfff0b8 },
      { offset: 0.5, color: 0xf2c04a },
      { offset: 0.8, color: 0xb87414 },
      { offset: 1, color: 0x5a3002 },
    ];
    const g = new Graphics();
    g.rect(P * 0.5 + 4, outDir < 0 ? 8 : -2, len - P + 2, th).fill({ color: 0x000000, alpha: 0.45 });
    g.rect(P, K, len - P * 2, th - K * 2).fill({ color: 0x080b18 });
    flat.addChild(g);
    // rails: the gold key strip, or plain gilding
    if (keyBand) {
      const ts = K / keyBand.height;
      for (const [y, flip] of [[0, false], [th - K, true]] as const) {
        const t = new TilingSprite({ texture: keyBand, width: len - P * 2, height: K });
        t.tileScale.set(ts);
        t.position.set(P, flip ? y + K : y);
        if (flip) t.scale.y = -1;
        flat.addChild(t);
      }
    } else {
      g.rect(P, 0, len - P * 2, K).fill({ color: 0xd9a645 });
      g.rect(P, th - K, len - P * 2, K).fill({ color: 0xd9a645 });
    }
    const edge = new Graphics();
    edge.rect(P, 0, len - P * 2, th).stroke({ color: 0x241400, width: 2.5 });
    edge.rect(P, K, len - P * 2, th - K * 2).stroke({ color: 0x241400, width: 2.5 });
    for (let i = 0; i < 7; i++) edge.rect(P + i, K + i, len - P * 2 - i * 2, th - K * 2 - i * 2).stroke({ color: 0x000000, width: 1, alpha: 0.1 * (7 - i) });
    // scroll caps: a gilded roll across each end with a volute curling at either side
    for (const u of [0, len - P]) {
      const ov = th * 0.06;
      const roll = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 1, y: 0 }, colorStops: GOLD, textureSpace: 'local' });
      edge.roundRect(u, -ov, P, th + ov * 2, P * 0.3).fill(roll).stroke({ color: 0x241400, width: 2.5 });
      for (const k of [0.3, 0.7]) edge.moveTo(u + P * k, -ov + P * 0.25).lineTo(u + P * k, th + ov - P * 0.25).stroke({ color: 0x6a3a04, width: 1.4, alpha: 0.7 });
      for (const v of [-ov, th + ov]) {
        const r = P * 0.62;
        const cx = u + P / 2;
        const disc = new FillGradient({ type: 'radial', center: { x: 0.38, y: 0.35 }, innerRadius: 0, outerCenter: { x: 0.5, y: 0.5 }, outerRadius: 0.5, colorStops: [{ offset: 0, color: 0xfff0b8 }, { offset: 0.5, color: 0xe2a838 }, { offset: 1, color: 0x7a4606 }], textureSpace: 'local' });
        edge.circle(cx, v, r).fill(disc).stroke({ color: 0x241400, width: 2.5 });
        // the curl
        edge.arc(cx, v, r * 0.62, 0.3, Math.PI * 1.6).stroke({ color: 0x5a3002, width: 2 });
        edge.arc(cx, v, r * 0.3, Math.PI * 0.8, Math.PI * 2.3).stroke({ color: 0x5a3002, width: 1.6 });
        edge.circle(cx, v, r * 0.12).fill({ color: 0x5a3002 });
      }
    }
    flat.addChild(edge);
    void outV;
    if (vert) {
      flat.rotation = -Math.PI / 2;
      flat.position.set(-th / 2, len);
    }
    this.addChild(flat);
    this.silhouette.rect(...(vert ? ([-th / 2 - 6, -6, th + 12, len + 12] as const) : ([-6, -6, len + 12, th + 12] as const))).fill({ color: 0xffffff });
    this.silhouette.alpha = 0;
    this.silhouette.blendMode = 'add';

    // layout along the case, bottom (or left) tier first
    const spans = tiers.map((t, i) => ({ ...t, to: (tiers[i + 1]?.minBolts ?? cells + 1) - 1, from: i ? t.minBolts : 1 }));
    const inset = P + th * 0.1;
    const usable = len - inset * 2;
    const well = th - K * 2;
    const gap = th * 0.035;
    const bandText = (sk: (typeof WHEEL_SKINS)[WheelSkin], size: number) =>
      new Text({
        text: sk.name,
        style: {
          fontFamily: fonts.display,
          fontSize: size,
          fill: new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xfff6b0 }, { offset: 0.55, color: 0xffd23a }, { offset: 1, color: 0xf09a00 }], textureSpace: 'local' }),
          stroke: { color: 0x2a1000, width: Math.max(3, Math.round(size * 0.14)), join: 'round' },
          letterSpacing: 1,
        },
      });
    // chunky bevelled gold frame round each glass bar
    const slotFrame = (fw: number, fh: number, x: number, y: number) => {
      const m = th * 0.035;
      const frame = new Graphics();
      const bevel = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xfff0b8 }, { offset: 0.35, color: 0xe7b446 }, { offset: 1, color: 0x8a5208 }], textureSpace: 'local' });
      frame.roundRect(-fw / 2 - m, -fh / 2 - m, fw + m * 2, fh + m * 2, m * 0.8).fill(bevel).stroke({ color: 0x2a1500, width: 2 });
      frame.rect(-fw / 2, -fh / 2, fw, fh).fill({ color: 0x05070f });
      frame.position.set(x, y);
      this.addChild(frame);
    };
    const band = (sk: (typeof WHEEL_SKINS)[WheelSkin], bw: number, bh: number, x: number, y: number) => {
      const g = new Graphics();
      g.rect(-bw / 2, -bh / 2, bw, bh).fill({ color: sk.b }).stroke({ color: 0x2a1500, width: 2 });
      g.rect(-bw / 2, -bh / 2, bw, bh * 0.4).fill({ color: sk.a, alpha: 0.7 });
      g.moveTo(-bw / 2, bh / 2 - 1).lineTo(bw / 2, bh / 2 - 1).stroke({ color: 0xe7b446, width: 2, alpha: 0.8 });
      g.position.set(x, y);
      return g;
    };
    if (vert) {
      // one column: each tier is its band, then its slots below it
      const bandL = th * 0.42;
      const slotL = (usable - bandL * spans.length - gap * (cells + spans.length - 1)) / cells - th * 0.07;
      const slotW = well * 0.78;
      const bandW = well;
      this.pipSize = { w: slotW, h: slotL };
      let u = inset;
      for (const t of spans) {
        const sk = WHEEL_SKINS[t.id];
        for (let b = t.from; b <= t.to; b++) {
          const y = len - (u + (slotL + th * 0.07) / 2);
          slotFrame(slotW, slotL, 0, y);
          this.addPip(0, y);
          u += slotL + th * 0.07 + gap;
        }
        const y = len - (u + bandL / 2);
        const g = band(sk, bandW, bandL, 0, y);
        const text = bandText(sk, Math.round(bandL * 0.78));
        text.anchor.set(0.5);
        text.position.set(0, y + bandL * 0.04);
        if (text.width > bandW * 0.9) text.scale.set((bandW * 0.9) / text.width);
        this.addChild(g, text);
        this.labels.push({ text, tier: t.id, from: t.from, tab: g });
        u += bandL + gap;
      }
    } else {
      // a bar: tier bands along the top, each spanning its slots, the glass row below
      const bandH = well * 0.4;
      const slotH = well - bandH - th * 0.16;
      const tierGap = th * 0.12;
      const slotL = (usable - gap * (cells - spans.length) - tierGap * (spans.length - 1)) / cells - th * 0.07;
      this.pipSize = { w: slotL, h: slotH };
      const bandY = K + bandH / 2;
      const slotY = K + bandH + th * 0.06 + slotH / 2 + th * 0.03;
      let u = inset;
      spans.forEach((t, si) => {
        const sk = WHEEL_SKINS[t.id];
        const start = u;
        for (let b = t.from; b <= t.to; b++) {
          const x = u + (slotL + th * 0.07) / 2;
          slotFrame(slotL, slotH, x, slotY);
          this.addPip(x, slotY);
          u += slotL + th * 0.07 + (b < t.to ? gap : 0);
        }
        const bw = u - start;
        const g = band(sk, bw, bandH, (start + u) / 2, bandY);
        const text = bandText(sk, Math.round(bandH * 0.8));
        text.anchor.set(0.5);
        text.position.set((start + u) / 2, bandY);
        if (text.width > bw * 0.92) text.scale.set((bw * 0.92) / text.width);
        this.addChild(g, text);
        this.labels.push({ text, tier: t.id, from: t.from, tab: g });
        if (si < spans.length - 1) u += tierGap;
      });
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

  set(count: number, animate = true) {
    const prev = this.count;
    this.count = count;
    const { w, h } = this.pipSize;
    this.pips.forEach((p, i) => {
      const on = i < count;
      const sk = WHEEL_SKINS[this.tierOf(i + 1)];
      p.clear();
      if (on) {
        // lit glass: bright in the tier colour, a glow spilling past the frame
        const body = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xffffff }, { offset: 0.2, color: sk.rim }, { offset: 0.7, color: sk.glow }, { offset: 1, color: sk.a }], textureSpace: 'local' });
        p.rect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12).fill({ color: sk.glow, alpha: 0.28 });
        p.rect(-w / 2, -h / 2, w, h).fill(body).stroke({ color: 0x1a0a00, width: 2 });
        p.rect(-w / 2 + 3, -h / 2 + 3, w - 6, Math.max(2, h * 0.14)).fill({ color: 0xffffff, alpha: 0.55 });
      } else {
        // unlit glass: deep tier colour, a faint sheen
        p.rect(-w / 2, -h / 2, w, h).fill({ color: sk.b }).stroke({ color: 0x1a0a00, width: 2 });
        p.rect(-w / 2, -h / 2, w, h).fill({ color: 0x000000, alpha: 0.3 });
        p.rect(-w / 2 + 3, -h / 2 + 3, w - 6, Math.max(2, h * 0.12)).fill({ color: 0xffffff, alpha: 0.12 });
      }
      if (on && animate && i >= prev) {
        gsap.fromTo(p.scale, { x: 1.3, y: 1.3 }, { x: 1, y: 1, duration: 0.4, ease: 'back.out(3)', delay: (i - prev) * 0.08 });
        gsap.fromTo(p, { alpha: 0.2 }, { alpha: 1, duration: 0.25, delay: (i - prev) * 0.08 });
      }
    });
    for (const l of this.labels) {
      const lit = count >= l.from;
      l.tab.alpha = lit ? 1 : 0.7;
      l.text.alpha = lit ? 1 : 0.55;
      if (lit && animate && prev < l.from) {
        const s = l.text.scale.x;
        gsap.fromTo(l.text.scale, { x: s * 1.4, y: s * 1.4 }, { x: s, y: s, duration: 0.5, ease: 'back.out(3)' });
      }
    }
  }

  /** entrance: a soft flash that pops and cools into the meter */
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
