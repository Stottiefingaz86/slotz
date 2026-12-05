import { gsap } from 'gsap';
import { Container, FillGradient, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { FONT, fonts } from './hud.js';

export type JackpotTier = 'mini' | 'minor' | 'major' | 'grand';

const TIERS: { id: JackpotTier; label: string; top: number; bottom: number; rim: number }[] = [
  { id: 'mini', label: 'MINI', top: 0x5fe08a, bottom: 0x137a39, rim: 0xb9ffd0 },
  { id: 'minor', label: 'MINOR', top: 0x6fb6ff, bottom: 0x1546a8, rim: 0xcfe6ff },
  { id: 'major', label: 'MAJOR', top: 0xff6b6b, bottom: 0x8e0f1f, rim: 0xffd2cf },
  { id: 'grand', label: 'GRAND', top: 0xffe27a, bottom: 0xc46a00, rim: 0xfff4c2 },
];

const grad = (a: number, b: number) =>
  new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: a }, { offset: 1, color: b }], textureSpace: 'local' });

class Plaque extends Container {
  readonly bg = new Graphics();
  readonly glow: Sprite;
  readonly name_: Text;
  readonly value: Text;
  w = 200;
  h = 100;

  constructor(readonly tier: (typeof TIERS)[number], text: string, glowTex: Texture) {
    super();
    this.glow = new Sprite(glowTex);
    this.glow.anchor.set(0.5);
    this.glow.blendMode = 'add';
    this.glow.tint = tier.top;
    this.glow.alpha = 0;
    this.name_ = new Text({ text: tier.label, style: { fontFamily: FONT, fontWeight: '800', fontSize: 24, fill: 0xffffff, letterSpacing: 4, dropShadow: { color: 0x000000, alpha: 0.4, blur: 4, distance: 2, angle: Math.PI / 2 } } });
    this.value = new Text({ text, style: { fontFamily: fonts.display, fontWeight: fonts.display === FONT ? '800' : '400', fontSize: 40, fill: 0xffffff, stroke: { color: tier.bottom, width: 4, join: 'round' }, dropShadow: { color: 0x000000, alpha: 0.45, blur: 6, distance: 3, angle: Math.PI / 2 } } });
    this.name_.anchor.set(0.5);
    this.value.anchor.set(0.5);
    this.addChild(this.glow, this.bg, this.name_, this.value);
  }

  draw(w: number, h: number, big: boolean) {
    this.w = w;
    this.h = h;
    const t = this.tier;
    const r = Math.min(26, h / 2.6);
    this.bg
      .clear()
      .roundRect(-w / 2, -h / 2 + 5, w, h, r)
      .fill({ color: 0x000000, alpha: 0.35 })
      .roundRect(-w / 2, -h / 2, w, h, r)
      .fill(grad(t.rim, t.bottom))
      .roundRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, r - 3)
      .fill(grad(t.top, t.bottom))
      .roundRect(-w / 2 + 10, -h / 2 + 7, w - 20, h * 0.36, r - 6)
      .fill({ color: 0xffffff, alpha: 0.16 });
    this.name_.style.fontSize = big ? 28 : 22;
    this.value.style.fontSize = big ? 48 : 38;
    this.name_.y = -h * 0.2;
    this.value.y = h * 0.16;
    const max = w - 24;
    for (const tx of [this.name_, this.value]) {
      const nat = tx.width / (tx.scale.x || 1);
      tx.scale.set(nat > max ? max / nat : 1);
    }
    this.glow.width = w * 1.8;
    this.glow.height = h * 2.6;
  }
}

/**
 * Jackpot plaques shown above the reels at all times. `row` lays them out
 * left to right (portrait), `stack` top to bottom (landscape side column).
 */
export class JackpotBar extends Container {
  private plaques: Plaque[] = [];
  private shine?: gsap.core.Timeline;

  constructor(values: Record<JackpotTier, number>, glowTex: Texture, fmt: (x: number) => string) {
    super();
    for (const t of TIERS) {
      const p = new Plaque(t, fmt(values[t.id]), glowTex);
      this.plaques.push(p);
      this.addChild(p);
    }
  }

  layout(mode: 'row' | 'stack', width: number) {
    const [mini, minor, major, grand] = this.plaques as [Plaque, Plaque, Plaque, Plaque];
    if (mode === 'row') {
      const gap = 14;
      const gw = width * 0.32;
      const ow = (width - gw - gap * 3) / 3;
      const h = 104;
      grand.draw(gw, h + 14, true);
      for (const p of [mini, minor, major]) p.draw(ow, h, false);
      let x = -width / 2;
      for (const p of [mini, minor, major, grand]) {
        p.position.set(x + p.w / 2, p === grand ? -7 : 0);
        x += p.w + gap;
      }
    } else {
      const gap = 14;
      const h = 96;
      grand.draw(width, h + 16, true);
      for (const p of [major, minor, mini]) p.draw(width * 0.9, h, false);
      let y = 0;
      for (const p of [grand, major, minor, mini]) {
        p.position.set(0, y + p.h / 2);
        y += p.h + gap;
      }
      // centre the stack on the container origin
      const total = y - gap;
      for (const p of this.plaques) p.y -= total / 2;
    }
    this.idle();
  }

  /** Slow highlight that travels across the plaques, Grand last. */
  private idle() {
    this.shine?.kill();
    this.shine = gsap.timeline({ repeat: -1, repeatDelay: 2.5 });
    this.plaques.forEach((p, i) => {
      this.shine!.to(p.glow, { alpha: 0.35, duration: 0.25 }, i * 0.18).to(p.glow, { alpha: 0, duration: 0.5 }, i * 0.18 + 0.25);
    });
  }

  /** Celebrate a jackpot tier (coin landed or awarded). */
  hit(tier: JackpotTier) {
    const p = this.plaques.find((x) => x.tier.id === tier);
    if (!p) return;
    gsap.killTweensOf([p.glow, p.scale]);
    gsap.fromTo(p.glow, { alpha: 0.95 }, { alpha: 0, duration: 1.2, ease: 'power2.out' });
    gsap.fromTo(p.scale, { x: 1.14, y: 1.14 }, { x: 1, y: 1, duration: 0.6, ease: 'back.out(3)' });
  }
}
