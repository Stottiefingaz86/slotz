/**
 * The printed ticket: everything that is ink on card stock (artwork, panels, the numbers and prizes
 * under the latex, rules, barcode), the latex coating with its topographic contour print, and the
 * masks for the holographic foil. All drawn in card units (600 × 1000) on canvases at device scale.
 */
import { numberCaption, type ScratchSpot } from '../../../packages/platform/src/scratch.js';
import * as D from './deco.js';

export const W = 600;
export const H = 1000;
/** bottom of the printed face (no stub: the card is one piece) */
export const PERF_Y = H;

export type Shape = { kind: 'circle'; cx: number; cy: number; r: number } | { kind: 'rect'; x: number; y: number; w: number; h: number; r: number };
export interface Area { id: string; shape: Shape; box: { x: number; y: number; w: number; h: number } }

// ------------------------------------------------------------------ layout
export const WIN_PANEL = { x: 28, y: 278, w: 544, h: 132 };
export const YOUR_PANEL = { x: 28, y: 424, w: 544, h: 456 };
const ROWS = 5;
const COLS = 3;

/** "reveal all" order: groups scratched together, by index into areas() */
export const REVEAL_GROUPS = [[0, 1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12], [13, 14, 15], [16, 17, 18]];

export function areas(): Area[] {
  const out: Area[] = [];
  for (let i = 0; i < 4; i++) {
    const cx = WIN_PANEL.x + 36 + (WIN_PANEL.w - 72) * ((i + 0.5) / 4);
    const cy = WIN_PANEL.y + 78;
    const r = 43;
    out.push({ id: 'w' + i, shape: { kind: 'circle', cx, cy, r }, box: { x: cx - r, y: cy - r, w: r * 2, h: r * 2 } });
  }
  const gx = YOUR_PANEL.x + 16, gy = YOUR_PANEL.y + 42, gw = YOUR_PANEL.w - 32, gap = 8;
  const cw = (gw - gap * (COLS - 1)) / COLS;
  const ch = 76;
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const x = gx + c * (cw + gap), y = gy + r * (ch + gap);
      out.push({ id: 's' + (r * COLS + c), shape: { kind: 'rect', x, y, w: cw, h: ch, r: 10 }, box: { x, y, w: cw, h: ch } });
    }
  return out;
}

// ------------------------------------------------------------------ helpers
export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
/** a frame: outer rounded rect minus inner, for an even-odd fill */
export function framePath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, inset: number) {
  const sub = (x: number, y: number, w: number, h: number, r: number) => {
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  };
  c.beginPath();
  sub(x, y, w, h, r);
  sub(x + inset, y + inset, w - inset * 2, h - inset * 2, r);
}
export function shapePath(c: CanvasRenderingContext2D, s: Shape, grow = 0) {
  if (s.kind === 'circle') {
    c.beginPath();
    c.arc(s.cx, s.cy, s.r + grow, 0, Math.PI * 2);
  } else rr(c, s.x - grow, s.y - grow, s.w + grow * 2, s.h + grow * 2, s.r + grow);
}
export function canvas(w: number, h: number) {
  const k = document.createElement('canvas');
  k.width = Math.round(w);
  k.height = Math.round(h);
  return k;
}
/** small deterministic PRNG so a card prints the same way every time it is drawn */
export function prng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
/** 2D value noise with smooth interpolation, tileable over `period` */
export function noiseFn(seed: number, period = 256) {
  const r = prng(seed);
  const g = new Float32Array(period * period).map(() => r());
  const at = (x: number, y: number) => g[(((y % period) + period) % period) * period + (((x % period) + period) % period)]!;
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

export const FONT_NUM = '"Titan One", "Outfit Variable", sans-serif';
export const FONT_CAP = '"Barlow Condensed", "Outfit Variable", sans-serif';

export const money = (amount: number, cur: string) => {
  const v = amount >= 1000 ? amount.toLocaleString('en-US', { maximumFractionDigits: 0 }) : amount.toLocaleString('en-US', { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return cur.length <= 1 ? cur + v : `${v} ${cur}`;
};

// ------------------------------------------------------------------ latex texture
/**
 * The scratch-off coating: brushed silver with the topographic contour print real tickets carry
 * (iso-lines of a smooth noise field), fine grain and a faint SLOTZI micro text. Made once.
 */
export function latexTexture(scale: number) {
  const w = Math.round(W * scale), h = Math.round(H * scale);
  const k = canvas(w, h);
  const c = k.getContext('2d')!;
  const img = c.createImageData(w, h);
  const n1 = noiseFn(7, 256), n2 = noiseFn(19, 256), grain = noiseFn(31, 512);
  const f = new Float32Array(w * h);
  const s = 1 / (150 * scale);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x * s, v = y * s;
      f[y * w + x] = n1(u, v) * 0.62 + n1(u * 2.1 + 5, v * 2.1 + 9) * 0.26 + n2(u * 4.3, v * 4.3) * 0.12;
    }
  const LEVELS = 15;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const v = f[i]! * LEVELS;
      const gx = (f[i + (x < w - 1 ? 1 : 0)]! - f[i - (x > 0 ? 1 : 0)]!) * LEVELS;
      const gy = (f[i + (y < h - 1 ? w : 0)]! - f[i - (y > 0 ? w : 0)]!) * LEVELS;
      const gm = Math.max(1e-4, Math.hypot(gx, gy) * 0.5);
      const d = Math.abs(v - Math.round(v)) / gm; // distance to the nearest contour, in pixels
      const line = Math.max(0, 1 - Math.max(0, d - 0.35 * scale) / (0.9 * scale));
      const major = Math.round(v) % 5 === 0 ? 1 : 0.62;
      // brushed silver: soft large sheen + diagonal banding + grain
      const sheen = 0.5 + 0.5 * Math.sin((x * 0.9 + y * 0.45) / (w * 0.28));
      const g = (grain(x * 0.9, y * 0.9) - 0.5) * 0.09 + (grain(x * 0.11, y * 2.3) - 0.5) * 0.05;
      let L = 0.72 + sheen * 0.08 + g - line * major * 0.11;
      L = Math.min(1, Math.max(0, L));
      img.data[i * 4] = L * 255 * 0.985;
      img.data[i * 4 + 1] = L * 255 * 0.99;
      img.data[i * 4 + 2] = L * 255 * 1.02;
      img.data[i * 4 + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  // faint micro text
  c.save();
  c.scale(scale, scale);
  c.rotate(-0.38);
  c.font = `600 9px ${FONT_CAP}`;
  c.fillStyle = 'rgba(70,76,86,.16)';
  for (let y = -400; y < H + 400; y += 17) {
    let row = '';
    while (row.length < 260) row += 'SLOTZI · ';
    c.fillText(row, -500 + ((y / 17) % 2) * 22, y);
  }
  c.restore();
  return k;
}

/** a scratch brush: a coin edge, ragged, with a few specks of latex it misses */
export function brushStamp(scale: number, seed: number) {
  const r = 15 * scale;
  const sz = Math.ceil(r * 2 + 6);
  const k = canvas(sz, sz);
  const c = k.getContext('2d')!;
  const rnd = prng(seed);
  const img = c.createImageData(sz, sz);
  const n = noiseFn(seed * 13 + 1, 64);
  for (let y = 0; y < sz; y++)
    for (let x = 0; x < sz; x++) {
      const dx = (x - sz / 2) / r, dy = (y - sz / 2) / (r * 0.78);
      const a = Math.atan2(dy, dx);
      const edge = 0.82 + n(Math.cos(a) * 6 + 20, Math.sin(a) * 6 + 20) * 0.3;
      const d = Math.hypot(dx, dy);
      let al = d < edge - 0.08 ? 1 : d < edge ? (edge - d) / 0.08 : 0;
      if (al > 0 && n(x * 0.55, y * 0.55) > 0.86) al *= 0.25; // specks left behind
      img.data[(y * sz + x) * 4 + 3] = al * 255;
    }
  c.putImageData(img, 0, 0);
  void rnd;
  return k;
}

// ------------------------------------------------------------------ artwork pieces
export function guilloche(c: CanvasRenderingContext2D, cx: number, cy: number, R: number, r: number, d: number, alpha: number, color: string, lw = 0.7) {
  c.save();
  c.strokeStyle = color;
  c.globalAlpha = alpha;
  c.lineWidth = lw;
  c.beginPath();
  const turns = r / gcd(Math.round(R), Math.round(r));
  for (let t = 0; t <= Math.PI * 2 * turns + 0.01; t += 0.012) {
    const x = cx + (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
    const y = cy + (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
    if (t === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  c.restore();
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** a step-cut emerald, seen from above, with facets lit from the top left */
export function emerald(c: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, rot = 0, glow = true) {
  c.save();
  c.translate(cx, cy);
  c.rotate(rot);
  const k = Math.min(w, h) * 0.22;
  const o = [[-w / 2 + k, -h / 2], [w / 2 - k, -h / 2], [w / 2, -h / 2 + k], [w / 2, h / 2 - k], [w / 2 - k, h / 2], [-w / 2 + k, h / 2], [-w / 2, h / 2 - k], [-w / 2, -h / 2 + k]] as const;
  const t = 0.56;
  const inn = o.map(([x, y]) => [x * t, y * t] as const);
  if (glow) {
    c.shadowColor = 'rgba(40,255,160,.45)';
    c.shadowBlur = w * 0.35;
  }
  c.beginPath();
  o.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = '#063d25';
  c.fill();
  c.shadowBlur = 0;
  const shades = ['#3ee39a', '#1fbf78', '#0e8a52', '#0a6b3f', '#07502f', '#0b6a3e', '#13935a', '#2fd08a'];
  for (let i = 0; i < 8; i++) {
    const a = o[i]!, b = o[(i + 1) % 8]!, p = inn[(i + 1) % 8]!, q = inn[i]!;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.lineTo(p[0], p[1]);
    c.lineTo(q[0], q[1]);
    c.closePath();
    c.fillStyle = shades[i]!;
    c.fill();
  }
  const g = c.createLinearGradient(-w * 0.3, -h * 0.3, w * 0.3, h * 0.3);
  g.addColorStop(0, '#5ff0ae');
  g.addColorStop(0.45, '#17a866');
  g.addColorStop(1, '#0a6a3e');
  c.beginPath();
  inn.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = g;
  c.fill();
  // table shine
  c.globalCompositeOperation = 'screen';
  const s = c.createLinearGradient(-w * 0.3, -h * 0.3, 0, 0);
  s.addColorStop(0, 'rgba(255,255,255,.7)');
  s.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = s;
  c.fill();
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = 'rgba(210,255,235,.55)';
  c.lineWidth = Math.max(0.8, w * 0.012);
  c.beginPath();
  o.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.stroke();
  c.restore();
}

export function star(c: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  c.save();
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.46 : r;
    c.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  c.closePath();
  const g = c.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, '#fff3b0');
  g.addColorStop(0.45, '#ffc93c');
  g.addColorStop(1, '#d08a0c');
  c.fillStyle = g;
  c.lineJoin = 'round';
  c.lineWidth = r * 0.16;
  c.strokeStyle = '#7a4a00';
  c.stroke();
  c.fill();
  c.restore();
}

/** printed spot gold: one flat ink, the way a ticket is printed */
const GOLD = '#f2c230';
function goldGrad(_c: CanvasRenderingContext2D, _y0: number, _y1: number) {
  return GOLD;
}

/** fit a string into a width by condensing it */
function fitText(c: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number) {
  const m = c.measureText(s).width;
  if (m <= maxW) return c.fillText(s, x, y);
  c.save();
  c.translate(x, y);
  c.scale(maxW / m, 1);
  c.fillText(s, 0, 0);
  c.restore();
}

export const DECO: [number, number, number, number][] = [[62, 116, 44, -0.4], [560, 136, 26, 0.5], [86, 224, 24, 0.25], [150, 54, 16, 0.7], [440, 52, 14, -0.5]];

// ------------------------------------------------------------------ the logo
export const LOGO = { y1: 112, y2: 182 };
function logoText(c: CanvasRenderingContext2D, mode: 'base' | 'mask' | 'cut') {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const lines: [string, number, number][] = [['EMERALD', LOGO.y1, 84], ['FORTUNE', LOGO.y2, 64]];
  for (const [s, y, size] of lines) {
    c.font = `${size}px ${FONT_NUM}`;
    c.save();
    c.translate(W / 2, y);
    c.rotate(-0.035);
    if (mode === 'mask') {
      c.fillStyle = '#fff';
      c.fillText(s, 0, 0);
    } else if (mode === 'cut') {
      c.lineJoin = 'round';
      c.lineWidth = 18;
      c.strokeStyle = '#000';
      c.strokeText(s, 0, 0);
      c.fillStyle = '#000';
      for (let i = 1; i < 12; i += 2) c.fillText(s, 0, i);
    } else {
      // drop shadow and extrusion
      // soft drop shadow via shadowBlur (iOS Safari ignores canvas blur filters): the text is drawn
      // off to the side and only its shadow lands here
      c.save();
      c.shadowColor = 'rgba(0,20,10,.55)';
      // shadow offsets and blur are in canvas pixels, not the current transform's units
      const m = c.getTransform();
      c.shadowBlur = 12 * Math.abs(m.a);
      c.shadowOffsetX = (3 + 4000) * m.a;
      c.shadowOffsetY = 12 * m.d;
      c.fillStyle = '#000';
      c.fillText(s, -4000, 0);
      c.restore();
      for (let i = 9; i > 0; i--) {
        c.fillStyle = i > 6 ? '#021c10' : '#04331d';
        c.fillText(s, 0, i);
      }
      c.lineJoin = 'round';
      c.strokeStyle = goldGrad(c, -size, 8);
      c.lineWidth = 12;
      c.strokeText(s, 0, 0);
      c.strokeStyle = '#4a2d00';
      c.lineWidth = 4.5;
      c.strokeText(s, 0, 0);
      // chrome face: the hologram plays over it
      const ch = c.createLinearGradient(0, -size * 0.78, 0, 4);
      ch.addColorStop(0, '#ffffff');
      ch.addColorStop(0.42, '#d5dde2');
      ch.addColorStop(0.5, '#87939c');
      ch.addColorStop(0.56, '#e8eef1');
      ch.addColorStop(1, '#ffffff');
      c.fillStyle = ch;
      c.fillText(s, 0, 0);
    }
    c.restore();
  }
  c.restore();
}

/** the top-prize seal, scalloped, in foil; text stays ink so the foil mask cuts it out */
const SEAL = { cx: 520, cy: 212, r: 48 };
function sealPath(c: CanvasRenderingContext2D, grow = 0) {
  c.beginPath();
  const n = 22;
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const r = (i % 2 ? SEAL.r - 4 : SEAL.r) + grow;
    c.lineTo(SEAL.cx + Math.cos(a) * r, SEAL.cy + Math.sin(a) * r);
  }
  c.closePath();
}
function sealText(c: CanvasRenderingContext2D, color: string) {
  c.save();
  c.translate(SEAL.cx, SEAL.cy);
  c.rotate(0.14);
  c.textAlign = 'center';
  c.fillStyle = color;
  c.font = `800 13px ${FONT_CAP}`;
  c.fillText('TOP PRIZE', 0, -14);
  c.font = `21px ${FONT_NUM}`;
  c.fillText('10,000×', 0, 11);
  c.font = `800 12px ${FONT_CAP}`;
  c.fillText('YOUR STAKE', 0, 29);
  c.restore();
}

// ------------------------------------------------------------------ the card
export interface PrintSpec {
  winning: number[];
  spots: ScratchSpot[];
  /** stake in currency units, for the printed prizes */
  stake: number;
  cur: string;
  serial: string;
  odds: string;
  brand?: HTMLImageElement;
  coin?: HTMLImageElement;
  seed: number;
}

/** Emerald Fortune's inks: gold foil stamping on deep emerald stock */
export const INKS: D.Inks = {
  ink: '#e3c06c', hi: 'rgba(0,24,12,.6)', lo: 'rgba(255,255,255,.14)', title: ['#fff2c6', '#d4a446'],
  cell: ['#f6f8f1', '#e6efe1', '#f3f6ec'], wave: 'rgba(16,110,66,.22)', cellInk: '#0e2a1c', cellDim: 'rgba(14,70,44,.45)',
  body: '#e6f4ec', latexTopo: '#2c3136',
};
/** the emerald-cut gem, engraved: an octagon with its facets */
function gemEmblem(c: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  const oct = (iw: number, ih: number) => {
    const k = Math.min(iw, ih) * 0.28;
    c.beginPath();
    c.moveTo(cx - iw / 2 + k, cy - ih / 2); c.lineTo(cx + iw / 2 - k, cy - ih / 2); c.lineTo(cx + iw / 2, cy - ih / 2 + k);
    c.lineTo(cx + iw / 2, cy + ih / 2 - k); c.lineTo(cx + iw / 2 - k, cy + ih / 2); c.lineTo(cx - iw / 2 + k, cy + ih / 2);
    c.lineTo(cx - iw / 2, cy + ih / 2 - k); c.lineTo(cx - iw / 2, cy - ih / 2 + k); c.closePath();
  };
  D.stamp(c, INKS, () => {
    c.lineWidth = 1.3;
    oct(w, h);
    c.stroke();
    c.lineWidth = 0.7;
    oct(w * 0.62, h * 0.5);
    c.stroke();
    const ow = w / 2, oh = h / 2, iw = w * 0.31, ih = h * 0.25;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      c.beginPath();
      c.moveTo(cx + sx * iw, cy + sy * ih);
      c.lineTo(cx + sx * ow, cy + sy * oh);
      c.stroke();
    }
  });
}

/** the printed card (everything but the latex and the foil) */
export function printCard(k: HTMLCanvasElement, sc: number, p: PrintSpec) {
  const c = k.getContext('2d')!;
  c.setTransform(sc, 0, 0, sc, 0, 0);
  void prng(p.seed);
  const K = INKS;

  // deep emerald stock, a soft light behind the name, security guilloche and weave
  c.save();
  rr(c, 0, 0, W, H, 6);
  c.clip();
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b4f31');
  bg.addColorStop(0.3, '#0a6a40');
  bg.addColorStop(0.62, '#085634');
  bg.addColorStop(1, '#053f26');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  const glow = c.createRadialGradient(W / 2, 160, 10, W / 2, 160, 320);
  glow.addColorStop(0, 'rgba(150,255,200,.22)');
  glow.addColorStop(1, 'rgba(150,255,200,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, 520);
  guilloche(c, W / 2, 160, 300, 37, 82, 0.1, '#b8ffd8', 0.6);
  for (let y = 420; y < H; y += 9) {
    c.beginPath();
    for (let x = -10; x <= W + 10; x += 6) c.lineTo(x, y + Math.sin(x / 38 + y / 50) * 4);
    c.strokeStyle = 'rgba(160,255,200,.05)';
    c.lineWidth = 0.8;
    c.stroke();
  }
  D.sunburst(c, 'rgba(227,192,108,.16)');
  D.bevel(c, ['#fff0bf', '#7a4e10', '#3b2405', '#a6741f', '#fbe2a0']);
  D.decoFrame(c, K.ink, 16, 16, W - 32, H - 32, 14, 1.4);
  D.brandMark(c, p.brand, true);
  gemEmblem(c, W / 2, 74, 74, 46);
  D.nameText(c, K, 'EMERALD', 'FORTUNE', 'base', 66);
  D.flourish(c, K, 234);
  D.seal(c, K.ink);
  D.winLine(c, K, 266);

  // ---------------------------------------------------------------- engraved panels
  D.decoFrame(c, K.ink, WIN_PANEL.x, WIN_PANEL.y, WIN_PANEL.w, WIN_PANEL.h, 10, 1.2);
  D.heading(c, K, 'WINNING NUMBERS', W / 2, WIN_PANEL.y + 24);
  D.decoFrame(c, K.ink, YOUR_PANEL.x, YOUR_PANEL.y, YOUR_PANEL.w, YOUR_PANEL.h, 10, 1.2);
  D.heading(c, K, 'YOUR NUMBERS', W / 2, YOUR_PANEL.y + 27);

  // what is printed under the latex: security waves, numbers in the serif, a verification word under each
  const A = areas();
  for (let i = 0; i < 4; i++) {
    const s = A[i]!.shape as Extract<Shape, { kind: 'circle' }>;
    D.securityCell(c, K, s);
    c.save();
    c.textAlign = 'center';
    c.fillStyle = K.cellInk;
    c.font = `900 34px ${D.SERIF}`;
    c.fillText(String(p.winning[i]).padStart(2, '0'), s.cx, s.cy + 9);
    c.fillStyle = K.cellDim;
    D.spaced(c, numberCaption(p.winning[i]!), s.cx, s.cy + 25, `700 9px ${D.SERIF}`, 1.6);
    c.restore();
  }
  for (let i = 0; i < 15; i++) {
    const a = A[4 + i]!.shape as Extract<Shape, { kind: 'rect' }>;
    const sp = p.spots[i]!;
    D.securityCell(c, K, a);
    c.save();
    const cx = a.x + a.w / 2;
    c.textAlign = 'center';
    c.fillStyle = K.cellInk;
    if (sp.kind === 'num') {
      c.font = `900 25px ${D.SERIF}`;
      c.fillText(String(sp.n).padStart(2, '0'), cx, a.y + 27);
      c.fillStyle = K.cellDim;
      D.spaced(c, numberCaption(sp.n!), cx, a.y + 38, `700 7.5px ${D.SERIF}`, 1.4);
    } else if (sp.kind === 'star') {
      c.fillStyle = '#a8740f';
      star(c, cx - 30, a.y + 21, 11);
      c.fillStyle = K.cellInk;
      c.textAlign = 'left';
      D.spaced(c, 'WIN PRIZE', cx - 14, a.y + 26, `900 12px ${D.SERIF}`, 1);
      c.textAlign = 'center';
    } else {
      emerald(c, cx - 34, a.y + 21, 24, 19, 0, false);
      c.fillStyle = K.cellInk;
      c.textAlign = 'left';
      D.spaced(c, 'WIN ALL', cx - 16, a.y + 20, `900 12px ${D.SERIF}`, 1);
      D.spaced(c, '15 PRIZES', cx - 16, a.y + 33, `700 9px ${D.SERIF}`, 1);
      c.textAlign = 'center';
    }
    c.fillStyle = K.cellDim;
    c.fillRect(a.x + 18, a.y + 44, a.w - 36, 0.7);
    c.fillStyle = K.cellInk;
    c.font = `900 18px ${D.SERIF}`;
    fitText(c, money(sp.prize * p.stake, p.cur), cx, a.y + 63, a.w - 22);
    c.restore();
  }

  D.footer(c, K, ['Match any YOUR NUMBER to a WINNING NUMBER to win its PRIZE.', '★ wins its PRIZE instantly  ·  ◆ wins ALL 15 PRIZES'], '15 CHANCES TO WIN', p.odds);

  c.restore(); // card clip
  punch(c);
}

/** perforations: half-holes along the torn top and bottom edges, a row of holes on the tear line, notches at its ends */
export function punch(c: CanvasRenderingContext2D) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  for (let x = 7; x < W; x += 13) {
    c.beginPath();
    c.arc(x, -0.5, 4.2, 0, Math.PI * 2);
    c.arc(x, H + 0.5, 4.2, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** the latex coating over the scratch areas */
export function printLatex(k: HTMLCanvasElement, sc: number, tex: HTMLCanvasElement, flip: boolean) {
  const c = k.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, k.width, k.height);
  c.setTransform(sc, 0, 0, sc, 0, 0);
  for (const a of areas()) {
    c.save();
    shapePath(c, a.shape, 1.5);
    c.clip();
    c.save();
    if (flip) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    c.drawImage(tex, 0, 0, W, H);
    c.restore();
    // a soft bevel: lighter top-left, darker bottom-right
    const b = a.box;
    const g = c.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    g.addColorStop(0, 'rgba(255,255,255,.22)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(0,0,0,.14)');
    c.fillStyle = g;
    c.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
    // topographic lines etched into the latex
    c.globalAlpha = 0.14;
    c.drawImage(D.latexTopo(sc, INKS.latexTopo), 0, 0, W, H);
    // a printed mark on the latex
    c.globalAlpha = 0.5;
    c.fillStyle = 'rgba(60,66,74,.55)';
    c.textAlign = 'center';
    if (a.shape.kind === 'circle') {
      c.font = `900 28px ${D.SERIF}`;
      c.fillText('?', a.shape.cx, a.shape.cy + 10);
    } else {
      D.spaced(c, 'SCRATCH', b.x + b.w / 2, b.y + b.h / 2 + 4, `700 11px ${D.SERIF}`, 2);
    }
    c.restore();
    c.save();
    shapePath(c, a.shape, 1);
    c.strokeStyle = 'rgba(40,44,50,.4)';
    c.lineWidth = 1;
    c.stroke();
    c.restore();
  }
}

const w0 = (k: HTMLCanvasElement) => k.width;
const h0 = (k: HTMLCanvasElement) => k.height;
/** latent topographic lines (alpha only) of a smooth noise field */
export function contourInto(c: CanvasRenderingContext2D, w: number, h: number, sc: number, seed: number, period: number, LV: number) {
  const img = c.createImageData(w, h);
  const n1 = noiseFn(seed, 256);
  const f = new Float32Array(w * h);
  const s = 1 / (period * sc);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) f[y * w + x] = n1(x * s, y * s) * 0.7 + n1(x * s * 2.3 + 3, y * s * 2.3 + 7) * 0.3;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = f[i]! * LV;
      const gm = Math.max(1e-4, Math.hypot(f[i + 1]! - f[i - 1]!, f[i + w]! - f[i - w]!) * LV * 0.5);
      const d = Math.abs(v - Math.round(v)) / gm;
      const line = Math.max(0, 1 - Math.max(0, d - 0.85 * sc) / (1.1 * sc));
      img.data[i * 4 + 3] = Math.round(255 * line);
    }
  c.putImageData(img, 0, 0);
}

/**
 * Where the hologram shows, as alpha: etched topographic lines all over the green card (strong on
 * the lines, a faint film between them), the logo face, the seal and the silver frame.
 */
export function holoMask(sc: number, part: 'frame' | 'topoA' | 'topoB') {
  const k = canvas(W * sc, H * sc);
  const c = k.getContext('2d')!;
  if (part === 'frame') {
    c.setTransform(sc, 0, 0, sc, 0, 0);
    c.fillStyle = '#fff';
    framePath(c, 0, 0, W, PERF_Y, 6, 7);
    c.fill('evenodd');
    D.nameText(c, null, 'EMERALD', 'FORTUNE', 'mask', 66);
    punch(c);
    return k;
  }
  contourInto(c, w0(k), h0(k), sc, part === 'topoA' ? 101 : 577, part === 'topoA' ? 210 : 150, part === 'topoA' ? 22 : 30);
  c.setTransform(sc, 0, 0, sc, 0, 0);
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  // keep the print readable: no foil inside the panels, behind the name and win line, or under the footer
  for (const P of [WIN_PANEL, YOUR_PANEL]) {
    rr(c, P.x + 2, P.y + 2, P.w - 4, P.h - 4, 10);
    c.fill();
  }
  c.fillRect(28, 118, W - 56, 158);
  c.fillRect(28, 884, W - 56, 92);
  D.nameText(c, null, 'EMERALD', 'FORTUNE', 'cut', 66);
  c.restore();
  punch(c);
  return k;
}
