import { Container, Sprite, Texture, Ticker } from 'pixi.js';

interface P {
  s: Sprite;
  vx: number;
  vy: number;
  vr: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  scale0: number;
  spinY: boolean;
}

/** Pooled sprite particles: bursts, fountains and showers with no allocations per frame. */
export class Particles extends Container {
  private live: P[] = [];
  private pool: Sprite[] = [];

  constructor(ticker: Ticker) {
    super();
    ticker.add((t) => this.update(t.deltaMS / 1000));
  }

  private take(tex: Texture): Sprite {
    const s = this.pool.pop() ?? new Sprite();
    s.texture = tex;
    s.anchor.set(0.5);
    s.alpha = 1;
    s.visible = true;
    s.blendMode = 'normal';
    this.addChild(s);
    return s;
  }

  /** Radial burst, e.g. when a symbol pops. */
  burst(x: number, y: number, tex: Texture, opts: { count?: number; speed?: number; tint?: number; scale?: number; additive?: boolean } = {}) {
    const n = opts.count ?? 14;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (opts.speed ?? 520) * (0.4 + Math.random() * 0.8);
      const s = this.take(tex);
      s.tint = opts.tint ?? 0xffffff;
      if (opts.additive) s.blendMode = 'add';
      s.position.set(x, y);
      const sc = (opts.scale ?? 0.6) * (0.5 + Math.random() * 0.8);
      this.live.push({ s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, vr: (Math.random() - 0.5) * 12, life: 0, maxLife: 0.5 + Math.random() * 0.45, gravity: 900, drag: 2.2, scale0: sc, spinY: false });
    }
  }

  /** Upward fountain (coins on big wins). */
  fountain(x: number, y: number, tex: Texture, count: number, spread = 900) {
    for (let i = 0; i < count; i++) {
      const s = this.take(tex);
      s.tint = 0xffffff;
      s.position.set(x + (Math.random() - 0.5) * 80, y);
      const sc = 0.8 + Math.random() * 0.9;
      this.live.push({
        s,
        vx: (Math.random() - 0.5) * spread,
        vy: -(1100 + Math.random() * 900),
        vr: (Math.random() - 0.5) * 6,
        life: -Math.random() * 0.6, // staggered start
        maxLife: 2.2 + Math.random() * 0.8,
        gravity: 1700,
        drag: 0.3,
        scale0: sc,
        spinY: true,
      });
    }
  }

  /** Slow drifting motes for ambience. */
  drift(width: number, height: number, tex: Texture, tint: number) {
    const s = this.take(tex);
    s.tint = tint;
    s.blendMode = 'add';
    s.position.set(Math.random() * width, height + 20);
    this.live.push({ s, vx: (Math.random() - 0.5) * 30, vy: -(40 + Math.random() * 60), vr: 0, life: 0, maxLife: 6 + Math.random() * 6, gravity: 0, drag: 0, scale0: 0.15 + Math.random() * 0.35, spinY: false });
  }

  private update(dt: number) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i]!;
      p.life += dt;
      if (p.life < 0) {
        p.s.visible = false;
        continue;
      }
      p.s.visible = true;
      const k = p.life / p.maxLife;
      if (k >= 1) {
        this.removeChild(p.s);
        this.pool.push(p.s);
        this.live.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.vx *= 1 - p.drag * dt;
      p.vy *= 1 - p.drag * dt * 0.5;
      p.s.x += p.vx * dt;
      p.s.y += p.vy * dt;
      p.s.rotation += p.vr * dt;
      const fade = k > 0.7 ? 1 - (k - 0.7) / 0.3 : Math.min(1, p.life * 8);
      p.s.alpha = fade;
      if (p.spinY) {
        p.s.scale.set(p.scale0 * Math.abs(Math.cos(p.life * 9)), p.scale0);
      } else p.s.scale.set(p.scale0 * (1 - k * 0.5));
    }
  }
}
