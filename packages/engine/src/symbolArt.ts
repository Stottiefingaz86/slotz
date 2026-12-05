import { Container, FillGradient, Graphics, Renderer, Text, Texture } from 'pixi.js';

/**
 * Procedural placeholder symbols. Real games swap these for AI-generated art
 * through the same texture keys; the engine never cares which it gets.
 */

export const SYMBOL_SIZE = 200;

type Pt = [number, number];

const lin = (top: number, bottom: number) =>
  new FillGradient({
    type: 'linear',
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
    colorStops: [
      { offset: 0, color: top },
      { offset: 1, color: bottom },
    ],
    textureSpace: 'local',
  });

function poly(g: Graphics, pts: Pt[]) {
  g.poly(pts.flat());
}

function regular(n: number, r: number, rot = -Math.PI / 2, cx = 100, cy = 100): Pt[] {
  return [...Array(n)].map((_, i) => {
    const a = rot + (i * Math.PI * 2) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}

function star(points: number, outer: number, inner: number, cx = 100, cy = 100): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

function gem(g: Graphics, shape: Pt[] | 'circle', top: number, bottom: number, edge: number) {
  if (shape === 'circle') g.circle(100, 100, 74);
  else poly(g, shape);
  g.fill(lin(top, bottom)).stroke({ color: edge, width: 7, alignment: 0 });
  // facet highlight
  g.ellipse(80, 70, 30, 16).fill({ color: 0xffffff, alpha: 0.38 });
  g.ellipse(72, 64, 10, 6).fill({ color: 0xffffff, alpha: 0.7 });
}

function badge(g: Graphics, top: number, bottom: number) {
  g.roundRect(18, 18, 164, 164, 34).fill(lin(0xfff3b0, 0xb8860b));
  g.roundRect(28, 28, 144, 144, 28).fill(lin(top, bottom));
  g.roundRect(28, 28, 144, 60, 28).fill({ color: 0xffffff, alpha: 0.14 });
}

const LOWS: Record<string, (g: Graphics) => void> = {
  L1: (g) => gem(g, regular(6, 76), 0xd58cff, 0x6a1bb3, 0x3d0a6e),
  L2: (g) => gem(g, regular(4, 80, 0), 0x8cffb5, 0x0f9a4a, 0x065228),
  L3: (g) => gem(g, 'circle', 0x8fd3ff, 0x1565c0, 0x0b3a75),
  L4: (g) => gem(g, regular(3, 84, -Math.PI / 2, 100, 112), 0xffd08a, 0xe0650b, 0x7a3300),
  L5: (g) => gem(g, regular(4, 78, Math.PI / 4), 0xff9ec7, 0xd81b60, 0x7a0a33),
};

const HIGHS: Record<string, (g: Graphics) => void> = {
  H1: (g) => {
    badge(g, 0xc62828, 0x5c0010);
    poly(g, [[48, 140], [52, 70], [78, 100], [100, 56], [122, 100], [148, 70], [152, 140]]);
    g.fill(lin(0xfff6c2, 0xd4a017)).stroke({ color: 0x6b4500, width: 5 });
    g.circle(100, 56, 9).fill(0xfff6c2);
  },
  H2: (g) => {
    badge(g, 0x7b1fa2, 0x2a0040);
    g.moveTo(100, 150).bezierCurveTo(30, 105, 45, 45, 100, 78).bezierCurveTo(155, 45, 170, 105, 100, 150);
    g.fill(lin(0xff8a9a, 0xc2185b)).stroke({ color: 0x4a0020, width: 5 });
  },
  H3: (g) => {
    badge(g, 0x00838f, 0x002f34);
    poly(g, star(5, 60, 26, 100, 104));
    g.fill(lin(0xfff9c4, 0xf9a825)).stroke({ color: 0x5d3a00, width: 5 });
  },
  H4: (g) => {
    badge(g, 0x1565c0, 0x061a40);
    poly(g, [[112, 44], [62, 112], [96, 112], [84, 158], [140, 86], [104, 86]]);
    g.fill(lin(0xfffde7, 0xffca28)).stroke({ color: 0x5d4000, width: 5 });
  },
};

function scatter(g: Graphics) {
  poly(g, star(12, 96, 62));
  g.fill({ color: 0xffd54f, alpha: 0.35 });
  poly(g, star(8, 84, 46));
  g.fill(lin(0xfff59d, 0xff8f00)).stroke({ color: 0x8d4b00, width: 5 });
  g.circle(100, 100, 40).fill(lin(0xff5252, 0x8e0000)).stroke({ color: 0xfff3b0, width: 5 });
}

const textStyle = (size: number, fill: number, stroke: number) => ({
  fontFamily: 'Inter, system-ui, -apple-system, Segoe UI, Arial, sans-serif',
  fontWeight: '900' as const,
  fontSize: size,
  fill,
  stroke: { color: stroke, width: Math.round(size / 6) },
});

function multiplierOrb(c: Container, value: number) {
  const hue = value >= 100 ? [0xff80ab, 0xc51162] : value >= 20 ? [0xffd180, 0xff6d00] : value >= 8 ? [0xb388ff, 0x6200ea] : [0x80d8ff, 0x0091ea];
  const g = new Graphics();
  poly(g, star(10, 92, 70));
  g.fill({ color: hue[0]!, alpha: 0.3 });
  g.circle(100, 100, 72).fill(lin(hue[0]!, hue[1]!)).stroke({ color: 0xffffff, width: 6 });
  g.ellipse(78, 66, 34, 16).fill({ color: 0xffffff, alpha: 0.4 });
  c.addChild(g);
  const t = new Text({ text: `x${value}`, style: textStyle(value >= 100 ? 50 : 60, 0xffffff, 0x2a0033) });
  t.anchor.set(0.5);
  t.position.set(100, 104);
  c.addChild(t);
}

/** Gold coin face (value is drawn live by the symbol view, so it follows the bet). */
function coinFace(c: Container, rim: number, top: number, bottom: number, label?: string, labelFill = 0xffffff) {
  const g = new Graphics();
  g.circle(100, 104, 82).fill({ color: 0x000000, alpha: 0.35 });
  g.circle(100, 100, 82).fill(lin(lighten(rim, 0.35), rim));
  g.circle(100, 100, 70).fill(lin(top, bottom));
  g.circle(100, 100, 60).stroke({ color: lighten(top, 0.45), width: 3, alpha: 0.7 });
  g.ellipse(76, 62, 30, 13).fill({ color: 0xffffff, alpha: 0.35 });
  c.addChild(g);
  if (label) {
    const t = new Text({ text: label, style: textStyle(label.length > 5 ? 30 : 36, labelFill, 0x2a1400) });
    t.anchor.set(0.5);
    t.position.set(100, 102);
    c.addChild(t);
  }
}

const lighten = (c: number, k: number) => {
  const ch = (s: number) => Math.round(((c >> s) & 0xff) + (255 - ((c >> s) & 0xff)) * k) << s;
  return ch(16) | ch(8) | ch(0);
};

function wild(c: Container) {
  const g = new Graphics();
  g.roundRect(14, 14, 172, 172, 36).fill(lin(0x9be7ff, 0x1b6fd1));
  g.roundRect(24, 24, 152, 152, 30).fill(lin(0x0d2c66, 0x061433));
  poly(g, [[116, 30], [62, 110], [96, 110], [82, 170], [142, 84], [106, 84], [124, 30]]);
  g.fill(lin(0xffffff, 0x7fdcff)).stroke({ color: 0x0b3a75, width: 4 });
  c.addChild(g);
  const t = new Text({ text: 'WILD', style: textStyle(40, 0xffffff, 0x062a66) });
  t.anchor.set(0.5);
  t.position.set(100, 150);
  c.addChild(t);
}

export class SymbolArt {
  private cache = new Map<string, Texture>();
  constructor(private renderer: Renderer) {}

  private overrides = new Map<string, Texture>();

  /** Use painted art for a symbol id ("H1", "W", "C", "C:mini", "K"…); coin values stay live labels. */
  override(id: string, tex: Texture) {
    this.overrides.set(id, tex);
    this.cache.delete(id);
  }

  /** Texture for a cell id ("H1", "S", "M:25", …). */
  get(cell: string): Texture {
    // every cash coin / collector shares one face; the value is a live label
    if (/^C:\d/.test(cell)) cell = 'C';
    else if (cell.startsWith('K:')) cell = 'K';
    const painted = this.overrides.get(cell);
    if (painted) return painted;
    let tex = this.cache.get(cell);
    if (tex) return tex;
    const c = new Container();
    // invisible frame so every texture is exactly SYMBOL_SIZE square
    c.addChild(new Graphics().rect(0, 0, SYMBOL_SIZE, SYMBOL_SIZE).fill({ color: 0, alpha: 0.001 }));
    if (cell === '_') {
      // empty cell (Hold & Win)
    } else if (cell.startsWith('M:')) multiplierOrb(c, Number(cell.slice(2)));
    else if (cell.startsWith('C:') || cell === 'C') {
      const v = cell.slice(2);
      if (v === 'mini') coinFace(c, 0x2e7d32, 0x9cf59f, 0x1b8a3a, 'MINI');
      else if (v === 'minor') coinFace(c, 0x1565c0, 0x9fd8ff, 0x1d5fc4, 'MINOR');
      else if (v === 'major') coinFace(c, 0xad1457, 0xff9fc6, 0xc2185b, 'MAJOR');
      else coinFace(c, 0xb07a00, 0xfff0a0, 0xe5a800);
    } else if (cell.startsWith('K:') || cell === 'K') coinFace(c, 0x0b5fa8, 0x8fe3ff, 0x1677d6);
    else if (cell === 'W') wild(c);
    else {
      const g = new Graphics();
      if (LOWS[cell]) LOWS[cell]!(g);
      else if (HIGHS[cell]) HIGHS[cell]!(g);
      else if (cell === 'S') scatter(g);
      else g.circle(100, 100, 60).fill(0x888888);
      c.addChild(g);
      if (cell === 'S') {
        const t = new Text({ text: 'BONUS', style: textStyle(26, 0xfff3b0, 0x4a0000) });
        t.anchor.set(0.5);
        t.position.set(100, 102);
        c.addChild(t);
      }
    }
    tex = this.renderer.generateTexture({ target: c, resolution: 1.5, antialias: true });
    c.destroy({ children: true });
    this.cache.set(cell, tex);
    return tex;
  }

  /** Soft round glow used behind winning symbols and particles. */
  glow(): Texture {
    return this.getCustom('__glow', () => {
      const g = new Graphics();
      for (let i = 10; i > 0; i--) g.circle(100, 100, i * 10).fill({ color: 0xffffff, alpha: 0.05 });
      return g;
    });
  }

  spark(): Texture {
    return this.getCustom('__spark', () => {
      const g = new Graphics();
      poly(g, star(4, 24, 5, 24, 24));
      g.fill(0xffffff);
      g.circle(24, 24, 6).fill(0xffffff);
      return g;
    });
  }

  coin(): Texture {
    return this.getCustom('__coin', () => {
      const g = new Graphics();
      g.circle(24, 24, 22).fill(lin(0xfff59d, 0xe0a800)).stroke({ color: 0x8d6200, width: 3 });
      g.circle(24, 24, 13).stroke({ color: 0xfff8d0, width: 3 });
      return g;
    });
  }

  private getCustom(key: string, draw: () => Container): Texture {
    let tex = this.cache.get(key);
    if (!tex) {
      const c = draw();
      tex = this.renderer.generateTexture({ target: c, resolution: 1, antialias: true });
      c.destroy({ children: true });
      this.cache.set(key, tex);
    }
    return tex;
  }
}

const COLORS: Record<string, number> = {
  L1: 0xb366ff, L2: 0x33d17a, L3: 0x42a5f5, L4: 0xff9800, L5: 0xff4f9a,
  H1: 0xffc107, H2: 0xff5c8a, H3: 0xffe066, H4: 0x64b5f6, S: 0xffb300, W: 0x4cc9ff,
};

/** Replace signature colours to match a game's painted art (glows, win plates, energy). */
export function setSymbolColors(map: Record<string, number>) {
  Object.assign(COLORS, map);
}

/** Signature colour per symbol (bursts, outlines, glows). Games override via config. */
export function symbolColor(cell: string): number {
  if (cell.startsWith('M:')) return 0xff80ff;
  if (cell.startsWith('K:')) return 0x4cc9ff;
  if (cell === 'C:mini') return 0x5be37a;
  if (cell === 'C:minor') return 0x5fb8ff;
  if (cell === 'C:major') return 0xff4d5e;
  if (cell.startsWith('C:')) return 0xffc23d;
  return COLORS[cell] ?? 0xfff1a8;
}
