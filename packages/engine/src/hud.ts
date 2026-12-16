import { gsap } from 'gsap';
import { BlurFilter, Container, FillGradient, Graphics, Sprite, Text, type Texture, type TextStyleOptions } from 'pixi.js';
import { lighten, type Fx } from './fx.js';
import type { SpeedPreset, WinTier } from './presets.js';

export const FONT = '"Outfit Variable", Outfit, Inter, system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
/** Display face for coin values, jackpots and big headlines; a game can set its own (e.g. a slab serif). */
export const fonts = { display: FONT, /** face for win amounts and big-win headlines (defaults to display) */ numbers: '' };

/** Clean gold fill for win text: white crown easing into warm gold (no hard bevel line). */
export const goldFill = () =>
  new FillGradient({
    type: 'linear',
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
    colorStops: [
      { offset: 0, color: 0xffffff },
      { offset: 0.45, color: 0xffeab0 },
      { offset: 1, color: 0xffbe3d },
    ],
    textureSpace: 'local',
  });

/** Win type in the number face: flat-ish gold, a hairline dark edge and a soft lift shadow. */
export const winStyle = (size: number, extra: Partial<TextStyleOptions> = {}): TextStyleOptions => ({
  fontFamily: fonts.numbers || fonts.display,
  fontWeight: '800',
  fontSize: size,
  fill: goldFill(),
  stroke: { color: 0x1c0d02, width: Math.max(2, Math.round(size / 18)), join: 'round' },
  dropShadow: { color: 0x000000, alpha: 0.5, blur: Math.round(size / 6), distance: Math.round(size / 22), angle: Math.PI / 2 },
  align: 'center',
  letterSpacing: 0,
  ...extra,
});

/** Display text: heavy weight, thin outline, soft shadow (no cartoon strokes). */
export const style = (size: number, fill: number | string = 0xffffff, strokeColor = 0x14062b, extra: Partial<TextStyleOptions> = {}): TextStyleOptions => ({
  fontFamily: fonts.display,
  fontWeight: '800',
  fontSize: size,
  fill,
  stroke: { color: strokeColor, width: Math.max(1, Math.round(size / 14)), join: 'round' },
  dropShadow: { color: 0x000000, alpha: 0.45, blur: Math.round(size / 5), distance: Math.round(size / 18), angle: Math.PI / 2 },
  align: 'center',
  ...extra,
});

/** UI text: clean, no outline. */
const ui = (size: number, fill: number, weight: TextStyleOptions['fontWeight'] = '800', spacing = 0): TextStyleOptions => ({
  fontFamily: FONT,
  fontWeight: weight,
  fontSize: size,
  fill,
  letterSpacing: spacing,
  align: 'center',
});

/** blend two 0xRRGGBB colours */
const lerpColor = (a: number, b: number, t: number) => {
  const ch = (sh: number) => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t) << sh;
  return ch(16) | ch(8) | ch(0);
};

export type MoneyFormat = (betMultiple: number) => string;

const MUTED = 0xbfb3dd;

/**
 * Status plate above the board: one glass capsule that shows the win and,
 * during free spins, a spins segment. `row` lays segments side by side,
 * `stack` puts spins above the win (narrow side columns in landscape).
 */
export class WinCounter extends Container {
  private bg = new Graphics();
  private glow: Sprite;
  private caption = new Text({ text: 'WIN', style: ui(22, MUTED, '700', 4) });
  private value = new Text({ text: '', style: ui(58, 0xffffff) });
  private spinsCaption = new Text({ text: 'FREE SPINS', style: ui(22, MUTED, '700', 4) });
  private spinsValue = new Text({ text: '', style: ui(58, 0xffd36e) });
  private shown = 0;
  private heading = 'WIN';
  private spins: number | null = null;
  private tween?: gsap.core.Tween;
  private mode: 'row' | 'stack' = 'row';
  private w = 600;

  constructor(private fmt: MoneyFormat, glowTex: Texture, private idle = '') {
    super();
    this.glow = new Sprite(glowTex);
    this.glow.anchor.set(0.5);
    this.glow.blendMode = 'add';
    this.glow.tint = 0xffc46b;
    this.glow.alpha = 0;
    for (const t of [this.caption, this.value, this.spinsCaption, this.spinsValue]) t.anchor.set(0.5);
    this.addChild(this.glow, this.bg, this.spinsCaption, this.spinsValue, this.caption, this.value);
    this.render();
  }

  /** ribbon: a banner with folded ends and display type (wheel games) */
  private ribbon = false;
  private goldSet = false;

  configure(mode: 'row' | 'stack', width: number, opts: { ribbon?: boolean } = {}) {
    this.mode = mode;
    this.w = width;
    this.ribbon = !!opts.ribbon;
    for (const t of [this.caption, this.value]) t.style.fontFamily = this.ribbon ? fonts.display : t.style.fontFamily;
    this.render();
  }

  setSpins(n: number | null, caption = 'FREE SPINS') {
    const changed = (n === null) !== (this.spins === null);
    this.spins = n;
    this.spinsCaption.text = caption;
    this.render();
    if (n !== null && !changed) gsap.fromTo(this.spinsValue.scale, { x: 1.35, y: 1.35 }, { x: 1, y: 1, duration: 0.45, ease: 'back.out(3)' });
  }

  set(x: number, label = 'WIN') {
    this.tween?.kill();
    // ribbon wins leave with a pop instead of vanishing
    if (this.ribbon && x <= 0 && this.shown > 0 && this.spins === null) {
      this.shown = 0;
      this.heading = label;
      gsap.killTweensOf([this.value.scale, this.caption, this.value]);
      gsap.to(this.value.scale, { x: 1.15, y: 1.15, duration: 0.18, ease: 'power2.out' });
      gsap.to([this.value, this.caption], {
        alpha: 0,
        duration: 0.2,
        ease: 'power2.in',
        onComplete: () => {
          this.value.alpha = this.caption.alpha = 1;
          this.value.scale.set(1);
          this.render();
        },
      });
      return;
    }
    this.shown = x;
    this.heading = label;
    this.render();
  }

  /** told when a count-up starts (for its sound) */
  onCount?: (seconds: number) => void;

  countTo(x: number, seconds: number, label = 'WIN') {
    this.tween?.kill();
    if (x > this.shown) this.onCount?.(Math.max(0.05, seconds));
    this.heading = label;
    if (this.ribbon && this.shown <= 0 && x > 0) {
      // pop in: the plate punches up from small, the caption drops in behind it
      gsap.killTweensOf([this.value.scale, this.caption, this.value]);
      this.value.alpha = this.caption.alpha = 1;
      gsap.fromTo(this.value.scale, { x: 0.4, y: 0.4 }, { x: 1, y: 1, duration: 0.45, ease: 'back.out(2.6)' });
      gsap.fromTo(this.caption, { alpha: 0, y: this.caption.y + 14 }, { alpha: 1, y: this.caption.y, duration: 0.3, ease: 'power2.out' });
    }
    const o = { v: this.shown };
    this.tween = gsap.to(o, {
      v: x,
      duration: Math.max(0.05, seconds),
      ease: 'power2.out',
      onUpdate: () => {
        this.shown = o.v;
        this.render();
      },
    });
    return this.tween;
  }

  /** Light hit when win energy arrives. */
  pulse(strength = 1) {
    gsap.killTweensOf(this.glow);
    gsap.fromTo(this.glow, { alpha: 0.55 * strength }, { alpha: 0, duration: 0.6, ease: 'power2.out' });
    gsap.fromTo(this.value.scale, { x: 1 + 0.12 * strength, y: 1 + 0.12 * strength }, { x: 1, y: 1, duration: 0.45, ease: 'back.out(3)' });
  }

  private render() {
    const fs = this.spins !== null;
    const idle = this.shown <= 0 && !fs && !!this.idle && this.heading === 'WIN';
    this.caption.text = idle ? '' : this.heading;
    this.value.text = idle ? this.idle : this.fmt(Math.max(0, this.shown));
    this.value.style.fontSize = idle ? 34 : 58;
    this.value.style.fill = idle ? MUTED : 0xffffff;
    this.spinsCaption.visible = this.spinsValue.visible = fs;
    this.spinsValue.text = fs ? String(this.spins) : '';

    const r = 30;
    this.bg.clear();
    if (this.ribbon) {
      this.drawRibbon(idle);
      return;
    }
    if (this.mode === 'row') {
      const h = 132;
      const sw = fs ? 230 : 0;
      const w = this.w + sw;
      const x0 = -w / 2;
      this.bg.roundRect(x0, -h / 2, w, h, r).fill({ color: 0x0a0418, alpha: 0.62 }).stroke({ color: 0xffffff, width: 2, alpha: 0.12 });
      const cx = x0 + sw + this.w / 2;
      if (fs) {
        this.bg.rect(x0 + sw, -h / 2 + 22, 2, h - 44).fill({ color: 0xffffff, alpha: 0.14 });
        this.spinsCaption.position.set(x0 + sw / 2, -26);
        this.spinsValue.position.set(x0 + sw / 2, 18);
      }
      const centred = !this.caption.text;
      this.caption.position.set(cx, -26);
      this.value.position.set(cx, centred ? 0 : 18);
      this.glow.position.set(cx, 0);
      this.glow.width = this.w * 1.4;
      this.glow.height = h * 2.2;
    } else {
      const segH = 132;
      const h = fs ? segH * 2 : segH;
      const y0 = -h / 2;
      this.bg.roundRect(-this.w / 2, y0, this.w, h, r).fill({ color: 0x0a0418, alpha: 0.62 }).stroke({ color: 0xffffff, width: 2, alpha: 0.12 });
      let wy = 0;
      if (fs) {
        this.bg.rect(-this.w / 2 + 24, 0, this.w - 48, 2).fill({ color: 0xffffff, alpha: 0.14 });
        this.spinsCaption.position.set(0, -segH / 2 - 26);
        this.spinsValue.position.set(0, -segH / 2 + 18);
        wy = segH / 2;
      }
      const centred = !this.caption.text;
      this.caption.position.set(0, wy - 26);
      this.value.position.set(0, wy + (centred ? 0 : 18));
      this.glow.position.set(0, wy);
      this.glow.width = this.w * 1.5;
      this.glow.height = segH * 2.2;
    }
    // keep long amounts inside the plate
    const max = this.w - 48;
    const natural = this.value.width / (this.value.scale.x || 1);
    if (natural > max) this.value.style.fontSize = Math.floor((this.value.style.fontSize as number) * (max / natural));
  }

  /** no plate at all: just the amount in display type, only while there is a win */
  private drawRibbon(idle: boolean) {
    const g = this.bg;
    g.clear();
    if (idle) {
      this.caption.text = '';
      this.value.text = '';
      return;
    }
    if (fonts.numbers) {
      if (!this.goldSet) {
        this.goldSet = true;
        this.caption.style = winStyle(20, { fill: 0xffe7a0, letterSpacing: 5, fontWeight: '600', stroke: { color: 0x1c0d02, width: 4, join: 'round' } });
        this.value.style = winStyle(54);
      }
      this.value.style.fontSize = 54;
    } else {
      this.caption.style.fill = 0xffd36e;
      this.caption.style.fontSize = 24;
      this.caption.style.letterSpacing = 4;
      this.caption.style.stroke = { color: 0x1a0a00, width: 5, join: 'round' };
      this.value.style.fontSize = 58;
      this.value.style.fill = 0xffffff;
      this.value.style.stroke = { color: 0x1a0a00, width: 8, join: 'round' };
      this.value.style.dropShadow = { color: 0x000000, alpha: 0.6, blur: 4, distance: 4, angle: Math.PI / 2 };
    }
    const centred = !this.caption.text;
    this.caption.position.set(0, -30);
    this.value.position.set(0, centred ? 0 : 10);
    this.glow.position.set(0, 0);
    this.glow.width = this.w * 1.1;
    this.glow.height = 160;
    const max = this.w;
    const natural = this.value.width / (this.value.scale.x || 1);
    if (natural > max) this.value.style.fontSize = Math.floor((this.value.style.fontSize as number) * (max / natural));
  }

  /** Point (in this container's parent space) where win energy should land. */
  get target() {
    return { x: this.x + this.value.x, y: this.y + this.value.y };
  }
}

/** Amount tag pinned to a winning cluster. */
export class WinTag extends Container {
  constructor(text: string, color: number) {
    super();
    const t = new Text({ text, style: ui(40, 0xffffff) });
    t.anchor.set(0.5);
    const w = t.width + 52;
    const h = 72;
    const bg = new Graphics()
      .roundRect(-w / 2, -h / 2, w, h, h / 2)
      .fill({ color: 0x0a0418, alpha: 0.86 })
      .stroke({ color: lighten(color, 0.25), width: 3, alpha: 0.95 });
    this.addChild(bg, t);
  }
}

/** Centered pop-in message ("FREE SPINS", "+5", "x25", …). */
export class Banner extends Container {
  private bg = new Graphics();
  private title = new Text({ text: '', style: style(118, 0xffd36e, 0x2a0a00) });
  private sub = new Text({ text: '', style: ui(44, 0xffffff, '700', 6) });

  constructor(private w: number, private h: number) {
    super();
    this.title.anchor.set(0.5);
    this.sub.anchor.set(0.5);
    this.addChild(this.bg, this.title, this.sub);
    this.resize(w, h);
    this.visible = false;
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.bg.clear().rect(-w * 2, -h * 2, w * 5, h * 5).fill({ color: 0x05010f, alpha: 0.6 });
    this.title.position.set(w / 2, h / 2 - 30);
    this.sub.position.set(w / 2, h / 2 + 70);
  }

  async show(title: string, sub = '', hold = 1.4, dim = true) {
    this.title.text = title;
    this.sub.text = sub;
    this.bg.visible = dim;
    this.visible = true;
    this.alpha = 0;
    // long titles shrink to fit the screen width
    this.title.scale.set(1);
    const fit = Math.min(1, (this.w * 0.9) / Math.max(1, this.title.width));
    await gsap
      .timeline()
      .to(this, { alpha: 1, duration: 0.18 })
      .fromTo(this.title.scale, { x: 0.6 * fit, y: 0.6 * fit }, { x: fit, y: fit, duration: 0.5, ease: 'back.out(2.2)' }, 0)
      .fromTo(this.title, { y: this.h / 2 - 10 }, { y: this.h / 2 - 30, duration: 0.5, ease: 'power3.out' }, 0)
      .fromTo(this.sub, { alpha: 0, y: this.h / 2 + 90 }, { alpha: 1, y: this.h / 2 + 70, duration: 0.35, ease: 'power2.out' }, 0.2)
      .to(this, { alpha: 0, duration: 0.25 }, `+=${hold}`)
      .then();
    this.visible = false;
  }
}

/** Full-screen tiered big-win celebration with skip-on-tap. */
export class BigWin extends Container {
  private bg = new Graphics();
  private halo: Sprite;
  private rays = new Graphics();
  private title = new Text({ text: '', style: style(124, 0xffd36e, 0x2a0a00) });
  private amount = new Text({ text: '', style: ui(96, 0xffffff) });
  private skip?: () => void;
  /** painted hero standing behind the win text */
  private hero?: Sprite;
  /** darkness rising over the hero's lower body so the art never shows a hard edge */
  private floor = new Graphics();
  /** bottom edge of the visible screen, in layout units (below h when the screen is taller) */
  private viewBottom = 0;
  private fists: { x: number; y: number }[] | null = null;
  /** the game scene behind; blurred while the celebration plays so the hero stands out */
  backdrop?: Container;

  /** the visible screen extends past the layout box: the hero stands on the real bottom edge */
  setView(bottom: number) {
    if (Math.abs(bottom - this.viewBottom) < 1) return;
    this.viewBottom = bottom;
    if (this.hero) this.resize(this.w, this.h);
  }

  setHero(tex: Texture) {
    this.hero?.destroy();
    const h = new Sprite(tex);
    h.anchor.set(0.5, 1);
    this.hero = h;
    this.addChildAt(h, this.children.indexOf(this.rays) + 1);
    this.addChildAt(this.floor, this.children.indexOf(h) + 1);
    this.resize(this.w, this.h);
  }

  constructor(private w: number, private h: number, private fx: Fx, private fmt: MoneyFormat) {
    super();
    this.halo = new Sprite(fx.tex.glow);
    this.halo.anchor.set(0.5);
    this.halo.blendMode = 'add';
    this.halo.tint = 0xffb43a;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const wdt = i % 2 ? 0.035 : 0.07;
      this.rays.poly([0, 0, Math.cos(a - wdt) * 1500, Math.sin(a - wdt) * 1500, Math.cos(a + wdt) * 1500, Math.sin(a + wdt) * 1500]);
    }
    this.rays.fill({ color: 0xffd36e, alpha: 0.035 });
    this.rays.blendMode = 'add';
    this.title.anchor.set(0.5);
    this.amount.anchor.set(0.5);
    if (fonts.numbers) {
      this.title.style = winStyle(112, { fontWeight: '900', dropShadow: { color: 0xff9a1a, alpha: 0.45, blur: 30, distance: 0, angle: 0 } });
      this.amount.style = winStyle(76, { fill: 0xffffff });
    }
    this.addChild(this.bg, this.halo, this.rays, this.title, this.amount);
    this.resize(w, h);
    this.visible = false;
    this.eventMode = 'static';
    this.on('pointertap', () => this.skip?.());
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.bg.clear().rect(-w * 2, -h * 2, w * 5, h * 5).fill({ color: 0x03010a, alpha: 0.9 });
    this.rays.position.set(w / 2, h / 2 - 40);
    this.halo.position.set(w / 2, h / 2 - 40);
    this.halo.width = this.halo.height = Math.min(w, h) * 1.6;
    this.title.position.set(w / 2, h / 2 - 110);
    this.amount.position.set(w / 2, h / 2 + 60);
    this.fists = null;
    if (this.hero) {
      const land = w > h;
      const bottom = Math.max(h, this.viewBottom) + 4;
      // the king fills the screen, his face in the upper half and clear of the text;
      // the win sits lower, over his beard and chest
      const top = land ? h * 0.03 : h * 0.05;
      const base = land ? bottom : h * 0.72;
      const tex = this.hero.texture;
      const sc = Math.max((base - top) / tex.height, land ? (w * 1.02) / tex.width : 0);
      this.hero.scale.set(sc);
      this.hero.position.set(w / 2, base);
      const hh = tex.height * sc;
      const hw = tex.width * sc;
      const heroTop = base - hh;
      this.title.position.set(w / 2, land ? h * 0.67 : h * 0.55);
      this.amount.position.set(w / 2, this.title.y + (land ? 150 : 140));
      this.rays.position.set(w / 2, heroTop + hh * 0.32);
      this.halo.position.set(w / 2, this.title.y + 40);
      // his fists, where the coins burst from (fractions of the painting)
      this.fists = [
        { x: w / 2 - hw * 0.4, y: heroTop + hh * 0.56 },
        { x: w / 2 + hw * 0.4, y: heroTop + hh * 0.56 },
      ];
      // the lower part of the art fades into the dark so its cut never shows
      const fadeTop = base - hh * (land ? 0.45 : 0.42);
      const grad = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 'rgba(5,1,15,0)' }, { offset: 0.5, color: 'rgba(5,1,15,0.72)' }, { offset: 0.85, color: 'rgba(5,1,15,1)' }, { offset: 1, color: 'rgba(5,1,15,1)' }], textureSpace: 'local' });
      this.floor.clear().rect(-w, fadeTop, w * 3, base - fadeTop + 2).fill(grad);
      if (!land) this.floor.rect(-w, base + 1, w * 3, h * 2).fill({ color: 0x05010f, alpha: 1 });
    }
  }

  /** told when the final amount lands (for its sound) */
  onLand?: () => void;

  async play(tiers: WinTier[], amountX: number, speed: SpeedPreset, onTier: (t: WinTier, stepSeconds: number, next?: WinTier) => void) {
    this.visible = true;
    this.alpha = 0;
    if (this.hero) {
      this.resize(this.w, this.h);
      const y = this.hero.y;
      this.hero.tint = 0xe2e6ff;
      gsap.fromTo(this.hero, { alpha: 0, y: y + 60 }, { alpha: 1, y, duration: 0.7, ease: 'power3.out' });
      gsap.fromTo(this.floor, { alpha: 0 }, { alpha: 1, duration: 0.4 });
    }
    gsap.to(this, { alpha: 1, duration: 0.25 });
    const spin = gsap.to(this.rays, { rotation: Math.PI * 2, duration: 24, repeat: -1, ease: 'none' });
    const breathe = gsap.fromTo(this.halo, { alpha: 0.12 }, { alpha: 0.22, duration: 1.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    // the scene behind goes soft
    const blur = new BlurFilter({ strength: 0, quality: 3 });
    const back = this.backdrop;
    if (back) {
      back.filters = [...(back.filters ?? []), blur];
      gsap.to(blur, { strength: 14, duration: 0.5, ease: 'power2.out' });
    }
    let skipped = false;
    const skipP = new Promise<void>((r) => (this.skip = () => { skipped = true; r(); }));
    let from = 0;
    const cx = this.w / 2;
    const cy = this.title.y;
    for (let i = 0; i < tiers.length && !skipped; i++) {
      const t = tiers[i]!;
      const to = i === tiers.length - 1 ? amountX : Math.min(amountX, tiers[i + 1]!.minX);
      this.title.text = t.label;
      onTier(t, (t.countup * speed.celebrationScale) / tiers.length + 0.4, tiers[i + 1]);
      if (this.hero) {
        // the hero surges with each tier: a bright flash that cools back to his moody tint
        const hero = this.hero;
        gsap.killTweensOf(hero.scale);
        const base = hero.scale.x;
        gsap.fromTo(hero.scale, { x: base * 1.04, y: base * 1.04 }, { x: base, y: base, duration: 0.6, ease: 'power2.out' });
        const c = { k: 1 };
        gsap.fromTo(c, { k: 1 }, { k: 0, duration: 0.7, ease: 'power2.out', onUpdate: () => (hero.tint = lerpColor(0xe2e6ff, 0xffffff, c.k * 0.8)) });
      }
      gsap.fromTo(this.title.scale, { x: 0.55, y: 0.55 }, { x: 1, y: 1, duration: 0.6, ease: 'back.out(2.5)' });
      this.fx.bloom(cx, cy, 0xffc46b, 1 + t.intensity * 0.5, 0.55);
      this.fx.sparkle(cx, cy, 0xffd36e, Math.round(6 + 8 * t.intensity), 300, 1.1);
      const n = Math.round(20 + 40 * t.intensity);
      if (this.fists) {
        // coins burst out of his fists and away from his face
        const [l, r] = this.fists as [{ x: number; y: number }, { x: number; y: number }];
        this.fx.coins(l.x, l.y, Math.ceil(n / 2), this.h * 1.1, 500, { bias: -350, lift: 0.75 });
        this.fx.coins(r.x, r.y, Math.ceil(n / 2), this.h * 1.1, 500, { bias: 350, lift: 0.75 });
      } else this.fx.coins(this.w / 2, this.h * 0.72, n, this.h * 0.86, 1300);
      const o = { v: from };
      const dur = (t.countup * speed.celebrationScale) / tiers.length + 0.4;
      const glints = setInterval(() => this.fx.sparkle(cx, this.amount.y, 0xffe7a8, 2, 320, 0.9), 140);
      await Promise.race([
        gsap.to(o, { v: to, duration: dur, ease: 'power1.inOut', onUpdate: () => (this.amount.text = this.fmt(o.v)) }).then(),
        skipP,
      ]);
      clearInterval(glints);
      from = to;
    }
    this.amount.text = this.fmt(amountX);
    this.onLand?.();
    gsap.fromTo(this.amount.scale, { x: 1.18, y: 1.18 }, { x: 1, y: 1, duration: 0.5, ease: 'back.out(3)' });
    this.fx.bloom(cx, this.amount.y, 0xffc46b, 1.4, 0.5);
    await Promise.race([new Promise((r) => setTimeout(r, 1300 * speed.celebrationScale + 300)), skipP]);
    await gsap.to(this, { alpha: 0, duration: 0.3 }).then();
    spin.kill();
    breathe.kill();
    if (back) back.filters = (back.filters ?? []).filter((f) => f !== blur);
    this.visible = false;
    this.skip = undefined;
  }
}
