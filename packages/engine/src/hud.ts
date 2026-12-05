import { gsap } from 'gsap';
import { Container, Graphics, Text, type TextStyleOptions } from 'pixi.js';
import type { Fx } from './fx.js';
import type { SpeedPreset, WinTier } from './presets.js';

const FONT = 'Inter, system-ui, -apple-system, Segoe UI, Arial, sans-serif';

export const style = (size: number, fill: number | string = 0xffffff, strokeColor = 0x1a0633, extra: Partial<TextStyleOptions> = {}): TextStyleOptions => ({
  fontFamily: FONT,
  fontWeight: '900',
  fontSize: size,
  fill,
  stroke: { color: strokeColor, width: Math.max(2, Math.round(size / 7)), join: 'round' },
  dropShadow: { color: 0x000000, alpha: 0.55, blur: 6, distance: 4, angle: Math.PI / 2 },
  align: 'center',
  ...extra,
});

export type MoneyFormat = (betMultiple: number) => string;

/** Running win display above the board. */
export class WinCounter extends Container {
  private caption = new Text({ text: '', style: style(30, 0xffe9a8) });
  private value = new Text({ text: '', style: style(64, 0xffffff) });
  private shown = 0;
  private tween?: gsap.core.Tween;

  constructor(private fmt: MoneyFormat) {
    super();
    this.caption.anchor.set(0.5, 1);
    this.value.anchor.set(0.5, 0);
    this.caption.y = -2;
    this.addChild(this.caption, this.value);
    this.set(0);
  }

  set(x: number, label = 'WIN') {
    this.tween?.kill();
    this.shown = x;
    this.render(label);
  }

  countTo(x: number, seconds: number, label = 'WIN') {
    this.tween?.kill();
    const o = { v: this.shown };
    this.tween = gsap.to(o, {
      v: x,
      duration: Math.max(0.05, seconds),
      ease: 'power1.out',
      onUpdate: () => {
        this.shown = o.v;
        this.render(label);
      },
    });
    gsap.fromTo(this.value.scale, { x: 1.18, y: 1.18 }, { x: 1, y: 1, duration: 0.35, ease: 'back.out(3)' });
    return this.tween;
  }

  private render(label: string) {
    this.caption.text = this.shown > 0 ? label : '';
    this.value.text = this.shown > 0 ? this.fmt(this.shown) : '';
  }
}

/** Centered pop-in message ("FREE SPINS", "+5", "x25", …). */
export class Banner extends Container {
  private bg = new Graphics();
  private title = new Text({ text: '', style: style(110, 0xffd54f, 0x3a0a00) });
  private sub = new Text({ text: '', style: style(46, 0xffffff) });

  constructor(private w: number, private h: number) {
    super();
    this.bg.rect(0, 0, w, h).fill({ color: 0x000000, alpha: 0.55 });
    this.title.anchor.set(0.5);
    this.sub.anchor.set(0.5);
    this.title.position.set(w / 2, h / 2 - 30);
    this.sub.position.set(w / 2, h / 2 + 70);
    this.addChild(this.bg, this.title, this.sub);
    this.visible = false;
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.bg.clear().rect(-w * 2, -h * 2, w * 5, h * 5).fill({ color: 0x000000, alpha: 0.55 });
    this.title.position.set(w / 2, h / 2 - 30);
    this.sub.position.set(w / 2, h / 2 + 70);
  }

  async show(title: string, sub = '', hold = 1.4, dim = true) {
    this.title.text = title;
    this.sub.text = sub;
    this.bg.visible = dim;
    this.visible = true;
    this.alpha = 0;
    await gsap
      .timeline()
      .to(this, { alpha: 1, duration: 0.18 })
      .fromTo(this.title.scale, { x: 0.2, y: 0.2 }, { x: 1, y: 1, duration: 0.55, ease: 'back.out(2.4)' }, 0)
      .fromTo(this.sub, { alpha: 0 }, { alpha: 1, duration: 0.3 }, 0.3)
      .to(this, { alpha: 0, duration: 0.25 }, `+=${hold}`)
      .then();
    this.visible = false;
  }
}

/** Full-screen tiered big-win celebration with skip-on-tap. */
export class BigWin extends Container {
  private bg = new Graphics();
  private rays = new Graphics();
  private title = new Text({ text: '', style: style(120, 0xffd54f, 0x3a0a00) });
  private amount = new Text({ text: '', style: style(96, 0xffffff) });
  private skip?: () => void;

  constructor(private w: number, private h: number, private fx: Fx, private fmt: MoneyFormat) {
    super();
    this.bg.rect(0, 0, w, h).fill({ color: 0x05010f, alpha: 0.78 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.rays.poly([0, 0, Math.cos(a - 0.09) * 1400, Math.sin(a - 0.09) * 1400, Math.cos(a + 0.09) * 1400, Math.sin(a + 0.09) * 1400]);
    }
    this.rays.fill({ color: 0xffd54f, alpha: 0.12 });
    this.rays.position.set(w / 2, h / 2 - 40);
    this.title.anchor.set(0.5);
    this.amount.anchor.set(0.5);
    this.title.position.set(w / 2, h / 2 - 110);
    this.amount.position.set(w / 2, h / 2 + 60);
    this.addChild(this.bg, this.rays, this.title, this.amount);
    this.visible = false;
    this.eventMode = 'static';
    this.on('pointertap', () => this.skip?.());
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.bg.clear().rect(-w * 2, -h * 2, w * 5, h * 5).fill({ color: 0x05010f, alpha: 0.78 });
    this.rays.position.set(w / 2, h / 2 - 40);
    this.title.position.set(w / 2, h / 2 - 110);
    this.amount.position.set(w / 2, h / 2 + 60);
  }

  async play(tiers: WinTier[], amountX: number, speed: SpeedPreset, onTier: (t: WinTier) => void) {
    this.visible = true;
    this.alpha = 0;
    gsap.to(this, { alpha: 1, duration: 0.25 });
    const spin = gsap.to(this.rays, { rotation: Math.PI * 2, duration: 18, repeat: -1, ease: 'none' });
    let skipped = false;
    const skipP = new Promise<void>((r) => (this.skip = () => { skipped = true; r(); }));
    // count through each tier in turn, escalating the headline
    let from = 0;
    for (let i = 0; i < tiers.length && !skipped; i++) {
      const t = tiers[i]!;
      const to = i === tiers.length - 1 ? amountX : Math.min(amountX, tiers[i + 1]!.minX);
      this.title.text = t.label;
      onTier(t);
      gsap.fromTo(this.title.scale, { x: 0.3, y: 0.3 }, { x: 1, y: 1, duration: 0.6, ease: 'elastic.out(1, 0.5)' });
      this.fx.coins(this.w / 2, this.h * 0.72, Math.round(26 + 54 * t.intensity), this.h * 0.86, 1300);
      this.fx.burst(this.w / 2, this.h / 2 - 110, 0xffd54f, 0.8 + t.intensity);
      const o = { v: from };
      const dur = (t.countup * speed.celebrationScale) / tiers.length + 0.4;
      await Promise.race([
        gsap.to(o, { v: to, duration: dur, ease: 'power1.inOut', onUpdate: () => (this.amount.text = this.fmt(o.v)) }).then(),
        skipP,
      ]);
      from = to;
    }
    this.amount.text = this.fmt(amountX);
    gsap.fromTo(this.amount.scale, { x: 1.3, y: 1.3 }, { x: 1, y: 1, duration: 0.5, ease: 'back.out(3)' });
    await Promise.race([new Promise((r) => setTimeout(r, 1300 * speed.celebrationScale + 300)), skipP]);
    await gsap.to(this, { alpha: 0, duration: 0.3 }).then();
    spin.kill();
    this.visible = false;
    this.skip = undefined;
  }
}
