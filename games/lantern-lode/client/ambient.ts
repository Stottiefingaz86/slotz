import { Container, Sprite, type Texture, type Ticker } from 'pixi.js';

/** painted lanterns and crystals in each background: [u, v, size] as fractions of the image (found by colour) */
const SPOTS = {
  portrait: {
    lanterns: [[0.788, 0.197, 0.059], [0.275, 0.669, 0.057], [0.76, 0.671, 0.055], [0.255, 0.227, 0.052], [0.687, 0.321, 0.047], [0.351, 0.339, 0.045]],
    crystals: [[0.177, 0.809, 0.096], [0.886, 0.523, 0.094], [0.162, 0.316, 0.077], [0.862, 0.275, 0.071], [0.409, 0.172, 0.07], [0.228, 0.516, 0.064], [0.881, 0.822, 0.064], [0.106, 0.491, 0.06], [0.636, 0.119, 0.059], [0.643, 0.722, 0.045]],
  },
  landscape: {
    lanterns: [[0.238, 0.437, 0.026], [0.104, 0.371, 0.023], [0.411, 0.678, 0.019], [0.645, 0.679, 0.017], [0.654, 0.188, 0.016], [0.621, 0.308, 0.014], [0.44, 0.327, 0.014], [0.401, 0.218, 0.012]],
    crystals: [[0.945, 0.905, 0.062], [0.048, 0.852, 0.047], [0.796, 0.12, 0.041], [0.249, 0.129, 0.041], [0.14, 0.51, 0.038], [0.936, 0.529, 0.038], [0.082, 0.936, 0.03], [0.382, 0.82, 0.029], [0.983, 0.499, 0.028], [0.692, 0.521, 0.028]],
  },
};

type Mote = { s: Sprite; vx: number; vy: number; ph: number; a: number; size: number; front: boolean; dust: boolean };

/**
 * The mine breathes: warm glows flicker on every painted lantern, the crystals pulse cool,
 * out-of-focus bokeh drifts up through the lantern light (some big and soft in front of everything)
 * and fine dust floats in the air.
 */
export class Ambient {
  readonly back = new Container();
  readonly front = new Container();
  private lights: { s: Sprite; core?: Sprite; ph: number; base: number; kind: 'l' | 'c' }[] = [];
  private motes: Mote[] = [];
  private boost = 0;
  private W = 0;
  private H = 0;
  constructor(private glow: Texture, ticker: Ticker) {
    const warm = [0xffb04a, 0xffc970, 0xff9a3a];
    const cool = [0x6fdcff, 0x9fe9ff];
    const add = (front: boolean, dust: boolean) => {
      const s = new Sprite(glow);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      const isCool = !dust && Math.random() < 0.35;
      s.tint = (isCool ? cool : warm)[Math.floor(Math.random() * (isCool ? cool.length : warm.length))]!;
      const m: Mote = {
        s, front, dust,
        vx: (Math.random() - 0.5) * (dust ? 6 : 10),
        vy: -(dust ? 3 + Math.random() * 6 : 6 + Math.random() * 14),
        ph: Math.random() * 10,
        a: dust ? 0.35 + Math.random() * 0.45 : front ? 0.07 + Math.random() * 0.08 : 0.16 + Math.random() * 0.26,
        size: dust ? 3 + Math.random() * 3.5 : front ? 70 + Math.random() * 90 : 12 + Math.random() * 30,
      };
      (front ? this.front : this.back).addChild(s);
      this.motes.push(m);
    };
    for (let i = 0; i < 26; i++) add(false, false);
    for (let i = 0; i < 6; i++) add(true, false);
    for (let i = 0; i < 46; i++) add(false, true);
    let t = 0;
    ticker.add((tk) => {
      const dt = Math.min(0.05, tk.deltaMS / 1000);
      t += dt;
      this.boost = Math.max(0, this.boost - dt * 1.4);
      for (const l of this.lights) {
        const f = l.kind === 'l'
          ? 0.82 + 0.18 * (Math.sin(t * 6.1 + l.ph) * 0.5 + Math.sin(t * 11.7 + l.ph * 2) * 0.3 + Math.sin(t * 1.9 + l.ph) * 0.2)
          : 0.55 + 0.45 * Math.sin(t * 0.9 + l.ph);
        l.s.alpha = l.base * f * (1 + this.boost * (l.kind === 'l' ? 1.2 : 0.8));
        if (l.core) l.core.alpha = 0.5 * f;
      }
      for (const m of this.motes) {
        m.s.x += (m.vx + Math.sin(t * 0.7 + m.ph) * (m.dust ? 5 : 8)) * dt;
        m.s.y += m.vy * dt;
        m.s.alpha = m.a * (0.55 + 0.45 * Math.sin(t * (m.dust ? 2.3 : 1.1) + m.ph));
        if (m.s.y < -m.size || m.s.x < -m.size * 2 || m.s.x > this.W + m.size * 2) this.respawn(m, false);
      }
    });
  }
  /** a win: every lantern in the mine flares for a moment */
  flare(power: number) {
    this.boost = Math.min(1.4, Math.max(this.boost, power));
  }
  private respawn(m: Mote, anywhere: boolean) {
    m.s.x = Math.random() * this.W;
    m.s.y = anywhere ? Math.random() * this.H : this.H + m.size * (0.5 + Math.random());
    m.s.scale.set((m.size * 2) / 256);
  }
  /** place the lights over the painted lanterns and crystals of the background in use */
  layout(portrait: boolean, at: (u: number, v: number) => { x: number; y: number }, bgW: number, W: number, H: number) {
    this.W = W;
    this.H = H;
    for (const l of this.lights) {
      l.s.destroy();
      l.core?.destroy();
    }
    this.lights = [];
    const spots = portrait ? SPOTS.portrait : SPOTS.landscape;
    spots.lanterns.forEach(([u, v, s], i) => {
      const p = at(u!, v!);
      const g = new Sprite(this.glow);
      g.anchor.set(0.5);
      g.blendMode = 'add';
      g.tint = 0xff9c3a;
      g.position.set(p.x, p.y);
      g.scale.set((s! * bgW * 5.2) / 256);
      const c = new Sprite(this.glow);
      c.anchor.set(0.5);
      c.blendMode = 'add';
      c.tint = 0xffe3a6;
      c.position.set(p.x, p.y);
      c.scale.set((s! * bgW * 1.6) / 256);
      this.back.addChildAt(g, 0);
      this.back.addChildAt(c, 1);
      this.lights.push({ s: g, core: c, ph: i * 1.7, base: 0.55, kind: 'l' });
    });
    spots.crystals.forEach(([u, v, s], i) => {
      const p = at(u!, v!);
      const g = new Sprite(this.glow);
      g.anchor.set(0.5);
      g.blendMode = 'add';
      g.tint = 0x4fc8ff;
      g.position.set(p.x, p.y);
      g.scale.set((s! * bgW * 2.4) / 256);
      this.back.addChildAt(g, 0);
      this.lights.push({ s: g, ph: i * 2.3, base: 0.32, kind: 'c' });
    });
    for (const m of this.motes) this.respawn(m, true);
  }
}
