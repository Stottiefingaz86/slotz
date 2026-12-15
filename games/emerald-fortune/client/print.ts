/**
 * The printed ticket: everything that is ink on card stock (artwork, panels, the numbers and prizes
 * under the latex, rules, barcode), the latex coating with its topographic contour print, and the
 * masks for the holographic foil. All drawn in card units (600 × 1000) on canvases at device scale.
 */
import { numberCaption, prizeCaption, type ScratchSpot } from '../../../packages/platform/src/scratch.js';

export const W = 600;
export const H = 1060;
/** the tear line between the card and its stub */
export const PERF_Y = 986;

export type Shape = { kind: 'circle'; cx: number; cy: number; r: number } | { kind: 'rect'; x: number; y: number; w: number; h: number; r: number };
export interface Area { id: string; shape: Shape; box: { x: number; y: number; w: number; h: number } }

// ------------------------------------------------------------------ layout
export const WIN_PANEL = { x: 28, y: 278, w: 544, h: 132 };
export const YOUR_PANEL = { x: 28, y: 424, w: 544, h: 456 };
const ROWS = 5;
const COLS = 3;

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
function noiseFn(seed: number, period = 256) {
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
      let L = 0.69 + sheen * 0.09 + g - line * major * 0.2;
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
function guilloche(c: CanvasRenderingContext2D, cx: number, cy: number, R: number, r: number, d: number, alpha: number, color: string, lw = 0.7) {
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

function goldGrad(c: CanvasRenderingContext2D, y0: number, y1: number) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#fff4c2');
  g.addColorStop(0.35, '#f7cf55');
  g.addColorStop(0.62, '#c98a12');
  g.addColorStop(1, '#ffe38a');
  return g;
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
      c.fillStyle = 'rgba(0,20,10,.55)';
      c.filter = 'blur(6px)';
      c.fillText(s, 3, 12);
      c.filter = 'none';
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
  c.font = `700 12px ${FONT_CAP}`;
  c.fillText('TOP PRIZE', 0, -14);
  c.font = `21px ${FONT_NUM}`;
  c.fillText('10,000×', 0, 11);
  c.font = `700 11px ${FONT_CAP}`;
  c.fillText('YOUR STAKE', 0, 28);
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

/** the printed card (everything but the latex and the foil) */
export function printCard(k: HTMLCanvasElement, sc: number, p: PrintSpec) {
  const c = k.getContext('2d')!;
  c.setTransform(sc, 0, 0, sc, 0, 0);
  const rnd = prng(p.seed);

  // card stock
  c.save();
  rr(c, 0, 0, W, H, 6);
  c.clip();
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0d5a38');
  bg.addColorStop(0.28, '#0a7445');
  bg.addColorStop(0.6, '#08603a');
  bg.addColorStop(1, '#064a2c');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  // light burst behind the logo
  c.save();
  c.translate(W / 2, 150);
  for (let i = 0; i < 36; i++) {
    c.rotate((Math.PI * 2) / 36);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-22, -620);
    c.lineTo(22, -620);
    c.closePath();
    c.fillStyle = i % 2 ? 'rgba(160,255,200,.05)' : 'rgba(0,0,0,.035)';
    c.fill();
  }
  c.restore();
  const glow = c.createRadialGradient(W / 2, 150, 10, W / 2, 150, 330);
  glow.addColorStop(0, 'rgba(140,255,190,.35)');
  glow.addColorStop(1, 'rgba(140,255,190,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, 520);
  // security guilloche, all over
  guilloche(c, W / 2, 150, 300, 37, 82, 0.13, '#b8ffd8', 0.6);
  guilloche(c, W / 2, 150, 210, 23, 60, 0.1, '#ffe7a0', 0.6);
  for (let y = 420; y < H; y += 9) {
    c.beginPath();
    for (let x = -10; x <= W + 10; x += 6) c.lineTo(x, y + Math.sin(x / 38 + y / 50) * 4);
    c.strokeStyle = 'rgba(160,255,200,.06)';
    c.lineWidth = 0.8;
    c.stroke();
  }
  // gems and coins around the logo
  const deco: [number, number, number, number][] = DECO;
  for (const [x, y, s, a] of deco) emerald(c, x, y, s, s * 0.78, a);
  // Slotzi mark, top left, like the operator's logo on a shop ticket
  if (p.brand?.naturalWidth) {
    const bw = 74, bh = (bw * p.brand.naturalHeight) / p.brand.naturalWidth;
    c.save();
    rr(c, 14, 12, bw + 16, bh + 12, 8);
    c.fillStyle = 'rgba(255,255,255,.94)';
    c.shadowColor = 'rgba(0,0,0,.3)';
    c.shadowBlur = 6;
    c.fill();
    c.shadowBlur = 0;
    c.filter = 'brightness(0) saturate(100%)';
    c.globalAlpha = 0.85;
    c.drawImage(p.brand, 22, 18, bw, bh);
    c.restore();
  }
  // stake corner, like the price on a shop ticket
  c.save();
  rr(c, W - 112, 12, 98, 50, 8);
  c.fillStyle = '#fff';
  c.shadowColor = 'rgba(0,0,0,.3)';
  c.shadowBlur = 6;
  c.fill();
  c.shadowBlur = 0;
  c.textAlign = 'center';
  c.fillStyle = '#0b3b24';
  c.font = `700 10px ${FONT_CAP}`;
  c.fillText('STAKE', W - 63, 28);
  c.font = `24px ${FONT_NUM}`;
  fitText(c, money(p.stake, p.cur), W - 63, 54, 86);
  c.restore();

  logoText(c, 'base');
  // ribbon: WIN UP TO 10,000×
  c.save();
  c.translate(W / 2 - 30, 226);
  c.rotate(-0.02);
  const rw = 300, rh = 38;
  c.fillStyle = '#3b2200';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * (rw / 2 - 10), -rh / 2 + 8);
    c.lineTo(s * (rw / 2 + 26), -rh / 2 + 8);
    c.lineTo(s * (rw / 2 + 14), 4 + 8);
    c.lineTo(s * (rw / 2 + 26), rh / 2 + 8);
    c.lineTo(s * (rw / 2 - 10), rh / 2 + 8);
    c.closePath();
    c.fill();
  }
  rr(c, -rw / 2, -rh / 2, rw, rh, 6);
  c.fillStyle = goldGrad(c, -rh / 2, rh / 2);
  c.shadowColor = 'rgba(0,0,0,.35)';
  c.shadowBlur = 8;
  c.shadowOffsetY = 3;
  c.fill();
  c.shadowColor = 'transparent';
  c.textAlign = 'center';
  c.font = `25px ${FONT_NUM}`;
  c.fillStyle = '#0b3b24';
  c.fillText('WIN UP TO 10,000×', 0, 9);
  c.restore();
  // seal base (the foil goes on top) and its ink
  c.save();
  sealPath(c, 3);
  c.fillStyle = '#7a5200';
  c.shadowColor = 'rgba(0,0,0,.4)';
  c.shadowBlur = 8;
  c.fill();
  c.restore();
  sealPath(c);
  c.fillStyle = '#d9dee2';
  c.fill();
  sealText(c, '#06341f');

  // ---------------------------------------------------------------- play panels
  const panel = (x: number, y: number, w: number, h: number, title: string) => {
    c.save();
    rr(c, x, y, w, h, 16);
    c.fillStyle = goldGrad(c, y, y + h);
    c.shadowColor = 'rgba(0,0,0,.4)';
    c.shadowBlur = 12;
    c.shadowOffsetY = 4;
    c.fill();
    c.shadowColor = 'transparent';
    rr(c, x + 5, y + 5, w - 10, h - 10, 12);
    const pg = c.createLinearGradient(0, y, 0, y + h);
    pg.addColorStop(0, '#fffbea');
    pg.addColorStop(1, '#f3ecd0');
    c.fillStyle = pg;
    c.fill();
    c.clip();
    // watermark and fine waves, like the print under real latex
    c.globalAlpha = 0.5;
    for (let yy = y; yy < y + h; yy += 7) {
      c.beginPath();
      for (let xx = x; xx <= x + w; xx += 5) c.lineTo(xx, yy + Math.sin(xx / 22 + yy / 31) * 3);
      c.strokeStyle = 'rgba(200,170,90,.35)';
      c.lineWidth = 0.7;
      c.stroke();
    }
    c.font = `800 13px ${FONT_CAP}`;
    c.fillStyle = 'rgba(190,150,60,.22)';
    c.translate(x + w / 2, y + h / 2);
    c.rotate(-0.3);
    for (let yy = -h; yy < h; yy += 26) {
      let row = '';
      while (row.length < 120) row += 'SLOTZI   ';
      c.fillText(row, -w + ((yy / 26) % 2) * 30, yy);
    }
    c.restore();
    // title tab
    c.save();
    c.font = `20px ${FONT_NUM}`;
    const tw = c.measureText(title).width + 36;
    rr(c, x + 18, y - 12, tw, 32, 10);
    c.fillStyle = '#0b3b24';
    c.shadowColor = 'rgba(0,0,0,.3)';
    c.shadowBlur = 5;
    c.fill();
    c.shadowColor = 'transparent';
    c.lineWidth = 2;
    c.strokeStyle = '#f7cf55';
    c.stroke();
    c.fillStyle = '#fff';
    c.fillText(title, x + 36, y + 11);
    c.restore();
  };
  panel(WIN_PANEL.x, WIN_PANEL.y, WIN_PANEL.w, WIN_PANEL.h, 'WINNING NUMBERS');
  panel(YOUR_PANEL.x, YOUR_PANEL.y, YOUR_PANEL.w, YOUR_PANEL.h, 'YOUR NUMBERS');

  // what is printed under the latex
  const A = areas();
  const ink = '#14181c';
  for (let i = 0; i < 4; i++) {
    const s = A[i]!.shape as Extract<Shape, { kind: 'circle' }>;
    c.save();
    c.beginPath();
    c.arc(s.cx, s.cy, s.r, 0, Math.PI * 2);
    c.fillStyle = '#fff';
    c.fill();
    c.textAlign = 'center';
    c.fillStyle = ink;
    c.font = `38px ${FONT_NUM}`;
    c.fillText(String(p.winning[i]).padStart(2, '0'), s.cx, s.cy + 10);
    c.font = `700 12px ${FONT_CAP}`;
    c.fillStyle = '#5b6168';
    c.fillText(numberCaption(p.winning[i]!), s.cx, s.cy + 28);
    c.restore();
  }
  for (let i = 0; i < 15; i++) {
    const a = A[4 + i]!.shape as Extract<Shape, { kind: 'rect' }>;
    const sp = p.spots[i]!;
    c.save();
    rr(c, a.x, a.y, a.w, a.h, a.r);
    c.fillStyle = '#fff';
    c.fill();
    const cx = a.x + a.w / 2;
    c.textAlign = 'center';
    if (sp.kind === 'num') {
      c.fillStyle = ink;
      c.font = `32px ${FONT_NUM}`;
      c.fillText(String(sp.n).padStart(2, '0'), cx, a.y + 35);
      c.font = `700 9.5px ${FONT_CAP}`;
      c.fillStyle = '#7a8087';
      c.fillText(numberCaption(sp.n!), cx, a.y + 46);
    } else if (sp.kind === 'star') {
      star(c, cx - 26, a.y + 25, 15);
      c.font = `800 13px ${FONT_CAP}`;
      c.fillStyle = '#8a5300';
      c.textAlign = 'left';
      c.fillText('WIN', cx - 6, a.y + 23);
      c.fillText('PRIZE', cx - 6, a.y + 36);
      c.textAlign = 'center';
    } else {
      emerald(c, cx - 28, a.y + 26, 34, 27, 0, false);
      c.font = `800 13px ${FONT_CAP}`;
      c.fillStyle = '#0b5a36';
      c.textAlign = 'left';
      c.fillText('WIN ALL', cx - 6, a.y + 23);
      c.fillText('15 PRIZES', cx - 6, a.y + 36);
      c.textAlign = 'center';
    }
    // prize strip
    rr(c, a.x + 10, a.y + 52, a.w - 20, 18, 9);
    c.fillStyle = sp.kind === 'num' ? '#e8f5ec' : '#fff1c9';
    c.fill();
    c.fillStyle = '#0b4d2c';
    c.font = `15px ${FONT_NUM}`;
    fitText(c, money(sp.prize * p.stake, p.cur), cx, a.y + 66, a.w - 30);
    c.restore();
  }

  // ---------------------------------------------------------------- rules, odds and the stub
  c.save();
  c.textAlign = 'left';
  c.fillStyle = '#eafff3';
  c.font = `700 13.5px ${FONT_CAP}`;
  c.fillText('Match any of YOUR NUMBERS to any of the WINNING NUMBERS to win the PRIZE', 30, 905);
  c.fillText('shown for that number.  Find a ★ to win that PRIZE instantly.  Find a ◆ to win ALL 15 PRIZES!', 30, 922);
  rr(c, 30, 936, 232, 36, 18);
  c.fillStyle = goldGrad(c, 936, 972);
  c.fill();
  c.fillStyle = '#0b3b24';
  c.font = `19px ${FONT_NUM}`;
  c.textAlign = 'center';
  c.fillText('15 CHANCES TO WIN!', 146, 961);
  c.textAlign = 'right';
  c.font = `700 11px ${FONT_CAP}`;
  c.fillStyle = 'rgba(234,255,243,.75)';
  c.fillText('ODDS OF WINNING', W - 30, 948);
  c.font = `22px ${FONT_NUM}`;
  c.fillStyle = '#fff';
  c.fillText(`1 IN ${p.odds}`, W - 30, 972);
  // the stub: plain paper, barcode, serial, small print
  c.fillStyle = '#f7f5ee';
  c.fillRect(0, PERF_Y, W, H - PERF_Y);
  c.fillStyle = 'rgba(0,0,0,.035)';
  for (let y = PERF_Y + 4; y < H; y += 3) c.fillRect(0, y, W, 1);
  const bx = 30, by = PERF_Y + 14, bw = 230, bh = 34;
  c.fillStyle = '#111';
  let x = bx;
  while (x < bx + bw) {
    const w = 1 + Math.floor(rnd() * 3);
    if (rnd() > 0.42) c.fillRect(x, by, w, bh);
    x += w + (rnd() > 0.6 ? 1 : 0);
  }
  c.font = `600 11px ui-monospace, Menlo, monospace`;
  c.textAlign = 'left';
  c.fillText(p.serial, bx, by + bh + 14);
  c.textAlign = 'right';
  c.fillStyle = '#0b3b24';
  c.font = `15px ${FONT_NUM}`;
  c.fillText('EMERALD FORTUNE', W - 30, PERF_Y + 30);
  c.font = `700 10.5px ${FONT_CAP}`;
  c.fillStyle = '#5b6168';
  c.fillText('SLOTZI SCRATCH CARDS  ·  PROVABLY FAIR', W - 30, PERF_Y + 46);
  c.fillText('VOID IF TORN OR ALTERED  ·  KEEP THIS STUB', W - 30, PERF_Y + 60);
  c.restore();

  c.restore(); // card clip
  // the cut edge catches the light
  c.save();
  rr(c, 0.6, 0.6, W - 1.2, H - 1.2, 6);
  c.strokeStyle = 'rgba(255,255,255,.35)';
  c.lineWidth = 1.2;
  c.stroke();
  c.restore();
  punch(c);
}

/** perforations: half-holes along the torn top and bottom edges, a row of holes on the tear line, notches at its ends */
export function punch(c: CanvasRenderingContext2D) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  for (let x = 9; x < W; x += 12) {
    c.beginPath();
    c.arc(x, 0, 2.7, 0, Math.PI * 2);
    c.arc(x, H, 2.7, 0, Math.PI * 2);
    c.fill();
  }
  for (let x = 16; x < W - 10; x += 8) {
    c.beginPath();
    c.ellipse(x, PERF_Y, 2.2, 1.5, 0, 0, Math.PI * 2);
    c.fill();
  }
  for (const sx of [0, W]) {
    c.beginPath();
    c.moveTo(sx, PERF_Y - 6);
    c.lineTo(sx + (sx ? -7 : 7), PERF_Y);
    c.lineTo(sx, PERF_Y + 6);
    c.closePath();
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
    // a printed mark on the latex
    c.globalAlpha = 0.5;
    c.fillStyle = 'rgba(60,66,74,.55)';
    c.textAlign = 'center';
    if (a.shape.kind === 'circle') {
      c.font = `30px ${FONT_NUM}`;
      c.fillText('?', a.shape.cx, a.shape.cy + 11);
    } else {
      c.font = `800 12px ${FONT_CAP}`;
      c.fillText('SCRATCH', b.x + b.w / 2, b.y + b.h / 2 + 4);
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

/** white where the hologram shows: the logo face, the seal (minus its ink) and a thin frame */
export function foilMask(k: HTMLCanvasElement, sc: number) {
  const c = k.getContext('2d')!;
  c.setTransform(sc, 0, 0, sc, 0, 0);
  // the board: a sunburst foil behind the logo, fading out above the panels
  c.save();
  c.beginPath();
  c.rect(0, 0, W, 268);
  c.clip();
  c.translate(W / 2, 150);
  for (let i = 0; i < 48; i++) {
    c.rotate((Math.PI * 2) / 48);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-17, -560);
    c.lineTo(17, -560);
    c.closePath();
    c.fillStyle = i % 2 ? 'rgba(255,255,255,.62)' : 'rgba(255,255,255,.3)';
    c.fill();
  }
  c.restore();
  c.save();
  c.globalCompositeOperation = 'destination-out';
  const fade = c.createLinearGradient(0, 200, 0, 268);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  c.fillStyle = fade;
  c.fillRect(0, 200, W, 70);
  // keep the ink clear of the foil: logo outline, ribbon, stake, brand, gems
  logoText(c, 'cut');
  c.fillStyle = '#000';
  c.save();
  c.translate(W / 2 - 30, 226);
  c.rotate(-0.02);
  c.fillRect(-180, -22, 360, 50);
  c.restore();
  rr(c, W - 116, 8, 106, 58, 10);
  c.fill();
  rr(c, 10, 8, 100, 56, 10);
  c.fill();
  for (const [x, y, sz] of DECO) {
    c.beginPath();
    c.arc(x, y, sz * 0.62, 0, Math.PI * 2);
    c.fill();
  }
  sealPath(c, 4);
  c.fill();
  c.restore();
  // full foil: logo face, seal (minus its ink), frame
  logoText(c, 'mask');
  sealPath(c);
  c.fillStyle = '#fff';
  c.fill();
  c.globalCompositeOperation = 'destination-out';
  sealText(c, '#000');
  c.globalCompositeOperation = 'source-over';
  c.lineWidth = 3;
  c.strokeStyle = '#fff';
  rr(c, 7, 7, W - 14, PERF_Y - 14, 8);
  c.stroke();
  punch(c);
}
