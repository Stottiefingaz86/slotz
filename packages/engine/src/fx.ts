import { Container, Graphics, Sprite, Texture, Ticker, type Renderer } from 'pixi.js';

/**
 * Layered burst effects driven by one ticker, fully pooled:
 *  - flash: additive glow pop
 *  - ring: expanding shockwave
 *  - shards: coloured debris with gravity, spin and floor bounce
 *  - sparks: additive streaks that stretch along their velocity
 *  - coins: physics coins that bounce on a floor line
 */

interface Item {
  s: Sprite;
  kind: 'flash' | 'ring' | 'shard' | 'spark' | 'coin' | 'mote';
  t: number;
  life: number;
  vx: number;
  vy: number;
  vr: number;
  g: number;
  drag: number;
  s0: number;
  s1: number;
  floor?: number;
  bounces?: number;
}

export class FxTextures {
  glow: Texture;
  ring: Texture;
  shard: Texture;
  spark: Texture;
  coin: Texture;
  constructor(r: Renderer) {
    const bake = (g: Graphics) => {
      const t = r.generateTexture({ target: g, resolution: 1, antialias: true });
      g.destroy();
      return t;
    };
    const glow = new Graphics();
    for (let i = 16; i > 0; i--) glow.circle(64, 64, i * 4).fill({ color: 0xffffff, alpha: 0.045 });
    this.glow = bake(glow);
    this.ring = bake(new Graphics().circle(64, 64, 56).stroke({ color: 0xffffff, width: 10 }).circle(64, 64, 50).stroke({ color: 0xffffff, width: 4, alpha: 0.5 }));
    this.shard = bake(new Graphics().poly([0, 0, 22, 6, 8, 26]).fill(0xffffff).poly([0, 0, 22, 6, 12, 10]).fill({ color: 0x000000, alpha: 0.18 }));
    this.spark = bake(new Graphics().ellipse(32, 6, 32, 5).fill(0xffffff).ellipse(32, 6, 14, 3).fill(0xffffff));
    const coin = new Graphics();
    coin.circle(28, 28, 26).fill(0xd99a00).circle(28, 26, 24).fill(0xffd54f).circle(28, 26, 15).stroke({ color: 0xfff6c2, width: 4 }).ellipse(20, 16, 8, 4).fill({ color: 0xffffff, alpha: 0.7 });
    this.coin = bake(coin);
  }
}

export class Fx extends Container {
  private items: Item[] = [];
  private pool: Sprite[] = [];
  timeScale = 1;

  constructor(ticker: Ticker, readonly tex: FxTextures) {
    super();
    ticker.add((t) => this.update((t.deltaMS / 1000) * this.timeScale));
  }

  private take(tex: Texture, add: boolean, tint = 0xffffff): Sprite {
    const s = this.pool.pop() ?? new Sprite();
    s.texture = tex;
    s.anchor.set(0.5);
    s.tint = tint;
    s.alpha = 1;
    s.rotation = 0;
    s.visible = true;
    s.blendMode = add ? 'add' : 'normal';
    this.addChild(s);
    return s;
  }

  private push(i: Partial<Item> & Pick<Item, 's' | 'kind' | 'life'>) {
    this.items.push({ t: 0, vx: 0, vy: 0, vr: 0, g: 0, drag: 0, s0: 1, s1: 1, ...i });
  }

  /** Symbol pop: flash + shockwave + shards + sparks, scaled by intensity (0–1+). */
  burst(x: number, y: number, color: number, intensity = 0.5) {
    const k = Math.max(0.2, intensity);
    const flash = this.take(this.tex.glow, true, color);
    flash.position.set(x, y);
    this.push({ s: flash, kind: 'flash', life: 0.32, s0: 1.2, s1: 3.2 + k * 1.5 });
    const ring = this.take(this.tex.ring, true, color);
    ring.position.set(x, y);
    this.push({ s: ring, kind: 'ring', life: 0.42, s0: 0.3, s1: 2 + k * 1.6 });
    const shards = Math.round(6 + 10 * k);
    for (let i = 0; i < shards; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (380 + Math.random() * 520) * (0.8 + k * 0.5);
      const s = this.take(this.tex.shard, false, i % 3 === 0 ? 0xffffff : color);
      s.position.set(x, y);
      s.rotation = Math.random() * 6;
      const sc = 0.7 + Math.random() * 0.9;
      this.push({ s, kind: 'shard', life: 0.7 + Math.random() * 0.4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 260, vr: (Math.random() - 0.5) * 18, g: 2600, drag: 1.4, s0: sc, s1: sc * 0.4 });
    }
    const sparks = Math.round(8 + 14 * k);
    for (let i = 0; i < sparks; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 700 + Math.random() * 900 * (0.7 + k);
      const s = this.take(this.tex.spark, true, i % 2 ? 0xffffff : color);
      s.position.set(x, y);
      this.push({ s, kind: 'spark', life: 0.28 + Math.random() * 0.25, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 900, drag: 4, s0: 0.9, s1: 0.2 });
    }
  }

  /** Small dust puff on hard landings. */
  dust(x: number, y: number, power: number) {
    const n = Math.round(2 + power * 4);
    for (let i = 0; i < n; i++) {
      const s = this.take(this.tex.glow, true, 0xd9c8ff);
      s.position.set(x + (Math.random() - 0.5) * 90, y);
      this.push({ s, kind: 'mote', life: 0.35, vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 120, drag: 3, s0: 0.35 * (0.6 + power), s1: 0.8 * (0.6 + power) });
    }
  }

  /** Physics coin shower that bounces on `floor`. */
  coins(x: number, y: number, count: number, floor: number, spread = 1100) {
    for (let i = 0; i < count; i++) {
      const s = this.take(this.tex.coin, false);
      s.position.set(x + (Math.random() - 0.5) * 120, y);
      const sc = 0.9 + Math.random() * 0.9;
      this.push({ s, kind: 'coin', life: 2.6 + Math.random(), t: -Math.random() * 0.9, vx: (Math.random() - 0.5) * spread, vy: -(1500 + Math.random() * 1100), vr: (Math.random() - 0.5) * 8, g: 3200, drag: 0.15, s0: sc, s1: sc, floor, bounces: 0 });
    }
  }

  /** Vertical motion-blur streak (anticipation streams). */
  streak(x: number, y: number, tex: Texture, vy: number, height: number, alpha = 0.55) {
    const s = this.take(tex, true);
    s.position.set(x, y);
    s.alpha = alpha;
    this.push({ s, kind: 'mote', life: height / vy, vy, s0: 0.8, s1: 0.8 });
    s.scale.set(0.8, 2.2);
  }

  private update(dt: number) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]!;
      it.t += dt;
      if (it.t < 0) {
        it.s.visible = false;
        continue;
      }
      it.s.visible = true;
      const k = it.t / it.life;
      if (k >= 1) {
        this.removeChild(it.s);
        this.pool.push(it.s);
        this.items.splice(i, 1);
        continue;
      }
      it.vy += it.g * dt;
      it.vx *= 1 - it.drag * dt;
      it.vy *= 1 - it.drag * dt * 0.5;
      it.s.x += it.vx * dt;
      it.s.y += it.vy * dt;
      it.s.rotation += it.vr * dt;
      const sc = it.s0 + (it.s1 - it.s0) * k;
      switch (it.kind) {
        case 'flash':
          it.s.scale.set(it.s0 + (it.s1 - it.s0) * easeOut(k));
          it.s.alpha = 1 - k;
          break;
        case 'ring':
          it.s.scale.set(it.s0 + (it.s1 - it.s0) * easeOut(k));
          it.s.alpha = (1 - k) * 0.9;
          break;
        case 'spark': {
          const sp = Math.hypot(it.vx, it.vy);
          it.s.rotation = Math.atan2(it.vy, it.vx);
          it.s.scale.set(Math.min(2.4, sp / 900) * sc, sc * 0.8);
          it.s.alpha = 1 - k;
          break;
        }
        case 'coin':
          if (it.floor !== undefined && it.s.y > it.floor && it.vy > 0) {
            it.s.y = it.floor;
            it.vy *= -0.42;
            it.vx *= 0.7;
            it.bounces = (it.bounces ?? 0) + 1;
          }
          it.s.scale.set(it.s0 * Math.abs(Math.cos(it.t * 10 + it.s0 * 7)), it.s0);
          it.s.alpha = k > 0.8 ? (1 - k) / 0.2 : 1;
          break;
        case 'mote':
          if (it.s.scale.y === 2.2) break; // streaks keep their shape
          it.s.scale.set(sc);
          it.s.alpha = (1 - k) * 0.6;
          break;
        default:
          it.s.scale.set(sc);
          it.s.alpha = k > 0.6 ? (1 - k) / 0.4 : 1;
      }
    }
  }
}

const easeOut = (k: number) => 1 - (1 - k) * (1 - k) * (1 - k);
