/**
 * Tycoon Street: the printed ticket for the property-set scratch card. Same ticket, foil and latex
 * as Emerald Fortune (shared helpers), in a board-game palette: red banner header with a latent
 * topographic foil, a mint board, navy ink, and the eight street colours.
 */
import { SET_COLOURS, SET_RENT, STREETS, type SetColour, type SetsPanel } from '../../../packages/platform/src/scratchSets.js';
import {
  FONT_CAP, FONT_NUM, H, PERF_Y, W, brushStamp, canvas, contourInto, framePath, guilloche, latexTexture, money, prng, punch, rr, shapePath,
  type Area, type Shape,
} from '../../emerald-fortune/client/print.js';

export { W, H, PERF_Y, brushStamp, canvas, latexTexture, money, punch, shapePath, type Area, type Shape };

export const SET_HEX: Record<SetColour, string> = {
  brown: '#8b4a2b', lightblue: '#9fd8ef', pink: '#d63c96', orange: '#f39021', red: '#e1261c', yellow: '#fbe320', green: '#1fb25a', darkblue: '#0d4fa3',
};
const LIGHT = new Set<SetColour>(['lightblue', 'yellow']);
export const SET_NAME: Record<SetColour, string> = {
  brown: 'Brown', lightblue: 'Light blue', pink: 'Pink', orange: 'Orange', red: 'Red', yellow: 'Yellow', green: 'Green', darkblue: 'Dark blue',
};
const NAVY = '#0b1f4d';
const RED = '#c8102e';
const GOLD = '#f2c230';

/** the ticket's inks: deep red stock, flat gold frames, cream panels, navy tabs */
const T = {
  stock: ['#9e0c1e', '#c8102e', '#a50d22', '#7c0918'], ray: ['rgba(255,210,190,.06)', 'rgba(60,0,8,.05)'], glow: 'rgba(255,190,160,.32)', gu: ['#ffd7c8', '#ffe7a0'], weave: 'rgba(255,210,190,.06)',
  frame: GOLD, panel: '#fbf6e4', well: '#fbf6e4', tab: NAVY, tabEdge: GOLD, tabInk: '#fff', ink: NAVY,
  foot: '#fff3ee', footDim: 'rgba(255,240,235,.9)', pill: GOLD, pillInk: NAVY, ribbon: GOLD, ribbonEnd: NAVY, ribbonInk: NAVY, seal: '#7a1020', multInk: RED,
} as const;

// ------------------------------------------------------------------ layout
export const RENT_PANEL = { x: 28, y: 280, w: 376, h: 164 };
export const MULT_PANEL = { x: 416, y: 280, w: 156, h: 164 };
export const DEED_PANEL = { x: 28, y: 462, w: 544, h: 412 };
const MULT = { cx: MULT_PANEL.x + MULT_PANEL.w / 2, cy: MULT_PANEL.y + 98, r: 50 };

/** "reveal all" order: the multiplier, then the deeds row by row */
export const REVEAL_GROUPS = [[0], [1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12]];

export function areas(): Area[] {
  const out: Area[] = [{ id: 'm', shape: { kind: 'circle', cx: MULT.cx, cy: MULT.cy, r: MULT.r }, box: { x: MULT.cx - MULT.r, y: MULT.cy - MULT.r, w: MULT.r * 2, h: MULT.r * 2 } }];
  const gx = DEED_PANEL.x + 16, gy = DEED_PANEL.y + 34, gw = DEED_PANEL.w - 32, gap = 8;
  const cw = (gw - gap * 2) / 3, ch = (DEED_PANEL.h - 34 - 14 - gap * 3) / 4;
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 3; c++) {
      const x = gx + c * (cw + gap), y = gy + r * (ch + gap);
      out.push({ id: 's' + (r * 3 + c), shape: { kind: 'rect', x, y, w: cw, h: ch, r: 8 }, box: { x, y, w: cw, h: ch } });
    }
  return out;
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

// ------------------------------------------------------------------ the logo
const LOGO = { y1: 112, y2: 182 };
function logoText(c: CanvasRenderingContext2D, mode: 'base' | 'mask' | 'cut') {
  c.save();
  c.textAlign = 'center';
  const lines: [string, number, number][] = [['TYCOON', LOGO.y1, 88], ['STREET', LOGO.y2, 70]];
  for (const [s, y, size] of lines) {
    c.font = `${size}px ${FONT_NUM}`;
    c.save();
    c.translate(W / 2, y);
    c.rotate(-0.03);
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
      c.fillStyle = 'rgba(40,0,8,.5)';
      c.filter = 'blur(6px)';
      c.fillText(s, 3, 12);
      c.filter = 'none';
      for (let i = 9; i > 0; i--) {
        c.fillStyle = i > 6 ? '#050f2a' : NAVY;
        c.fillText(s, 0, i);
      }
      c.lineJoin = 'round';
      c.strokeStyle = GOLD;
      c.lineWidth = 12;
      c.strokeText(s, 0, 0);
      c.strokeStyle = NAVY;
      c.lineWidth = 4.5;
      c.strokeText(s, 0, 0);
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

const SEAL = { cx: 522, cy: 206, r: 46 };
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
  c.fillText('TOP PRIZE', 0, -13);
  c.font = `20px ${FONT_NUM}`;
  c.fillText('10,000×', 0, 10);
  c.font = `800 12px ${FONT_CAP}`;
  c.fillText('YOUR STAKE', 0, 27);
  c.restore();
}

// ------------------------------------------------------------------ the card
export interface PrintSpec {
  panels: SetsPanel[];
  mult: number;
  stake: number;
  cur: string;
  odds: string;
  brand?: HTMLImageElement;
  seed: number;
}

export function printCard(k: HTMLCanvasElement, sc: number, p: PrintSpec) {
  const c = k.getContext('2d')!;
  c.setTransform(sc, 0, 0, sc, 0, 0);
  const rnd = prng(p.seed);
  void rnd;
  c.save();
  rr(c, 0, 0, W, H, 6);
  c.clip();
  // card stock: deep red, a light burst behind the logo, security guilloche and weave
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, T.stock[0]);
  bg.addColorStop(0.28, T.stock[1]);
  bg.addColorStop(0.62, T.stock[2]);
  bg.addColorStop(1, T.stock[3]);
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(W / 2, 150);
  for (let i = 0; i < 36; i++) {
    c.rotate((Math.PI * 2) / 36);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-22, -620);
    c.lineTo(22, -620);
    c.closePath();
    c.fillStyle = T.ray[i % 2 ? 0 : 1];
    c.fill();
  }
  c.restore();
  const glow = c.createRadialGradient(W / 2, 150, 10, W / 2, 150, 330);
  glow.addColorStop(0, T.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, 520);
  guilloche(c, W / 2, 150, 300, 37, 82, 0.13, T.gu[0], 0.6);
  guilloche(c, W / 2, 150, 210, 23, 60, 0.1, T.gu[1], 0.6);
  for (let y = 420; y < H; y += 9) {
    c.beginPath();
    for (let x = -10; x <= W + 10; x += 6) c.lineTo(x, y + Math.sin(x / 38 + y / 50) * 4);
    c.strokeStyle = T.weave;
    c.lineWidth = 0.8;
    c.stroke();
  }

  // silver foil frame
  c.save();
  framePath(c, 0, 0, W, PERF_Y, 6, 9);
  const fr = c.createLinearGradient(0, 0, W, PERF_Y);
  fr.addColorStop(0, '#f2f5f7');
  fr.addColorStop(0.3, '#9aa6ae');
  fr.addColorStop(0.55, '#e9eef1');
  fr.addColorStop(0.8, '#8f9ba3');
  fr.addColorStop(1, '#eef2f4');
  c.fillStyle = fr;
  c.fill('evenodd');
  c.restore();

  // brand
  if (p.brand?.naturalWidth) {
    const bw2 = 74, bh = (bw2 * p.brand.naturalHeight) / p.brand.naturalWidth;
    c.save();
    rr(c, 20, 20, bw2 + 16, bh + 12, 8);
    c.fillStyle = '#fff';
    c.fill();
    c.filter = 'brightness(0) saturate(100%)';
    c.globalAlpha = 0.85;
    c.drawImage(p.brand, 28, 26, bw2, bh);
    c.restore();
  }
  logoText(c, 'base');
  // ribbon
  c.save();
  c.translate(W / 2 - 24, 222);
  c.rotate(-0.02);
  const rw = 300, rh = 36;
  c.fillStyle = T.ribbonEnd;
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
  c.fillStyle = T.ribbon;
  c.fill();
  c.textAlign = 'center';
  c.font = `24px ${FONT_NUM}`;
  c.fillStyle = T.ribbonInk;
  c.fillText('WIN UP TO 10,000×', 0, 9);
  c.restore();
  // seal
  c.save();
  sealPath(c, 3);
  c.fillStyle = T.seal;
  c.fill();
  c.restore();
  sealPath(c);
  c.fillStyle = '#d9dee2';
  c.fill();
  sealText(c, NAVY);

  // ---------------------------------------------------------------- panels
  const panel = (x: number, y: number, w: number, h: number, title: string) => {
    c.save();
    rr(c, x, y, w, h, 16);
    c.fillStyle = T.frame;
    c.fill();
    rr(c, x + 4, y + 4, w - 8, h - 8, 12);
    c.fillStyle = T.panel;
    c.fill();
    c.restore();
    c.save();
    c.font = `18px ${FONT_NUM}`;
    const tw = c.measureText(title).width + 30;
    rr(c, x + 16, y - 12, tw, 30, 9);
    c.fillStyle = T.tab;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = T.tabEdge;
    c.stroke();
    c.fillStyle = T.tabInk;
    c.fillText(title, x + 31, y + 10);
    c.restore();
  };
  panel(RENT_PANEL.x, RENT_PANEL.y, RENT_PANEL.w, RENT_PANEL.h, 'RENT TABLE');
  panel(MULT_PANEL.x, MULT_PANEL.y, MULT_PANEL.w, MULT_PANEL.h, 'MULTIPLIER');
  panel(DEED_PANEL.x, DEED_PANEL.y, DEED_PANEL.w, DEED_PANEL.h, 'YOUR DEEDS');

  {
    const A0 = areas();
    const f = A0[1]!.box, l = A0[12]!.box;
    rr(c, f.x - 8, f.y - 8, l.x + l.w - f.x + 16, l.y + l.h - f.y + 16, 12);
    c.fillStyle = T.well;
    c.fill();
  }
  // rent table: complete set → rent at your stake
  const order = [...SET_COLOURS].reverse();
  order.forEach((s, i) => {
    const col = i < 4 ? 0 : 1, row = i % 4;
    const x = RENT_PANEL.x + 16 + col * 178, y = RENT_PANEL.y + 30 + row * 32;
    rr(c, x, y + 1, 40, 26, 6);
    c.fillStyle = SET_HEX[s];
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(11,31,77,.45)';
    c.stroke();
    c.fillStyle = T.ink;
    c.font = `26px ${FONT_NUM}`;
    c.textAlign = 'left';
    fitText(c, money(SET_RENT[s] * p.stake, p.cur), x + 50, y + 24, 118);
  });
  c.font = `800 11.5px ${FONT_CAP}`;
  c.fillStyle = 'rgba(11,31,77,.7)';
  c.textAlign = 'center';
  c.font = `800 15px ${FONT_CAP}`;
  c.fillText('× YOUR WIN', MULT_PANEL.x + MULT_PANEL.w / 2, MULT_PANEL.y + 38);

  // under the latex: the multiplier
  const A = areas();
  const m = A[0]!.shape as Extract<Shape, { kind: 'circle' }>;
  c.save();
  c.beginPath();
  c.arc(m.cx, m.cy, m.r, 0, Math.PI * 2);
  c.fillStyle = '#fff';
  c.fill();
  c.textAlign = 'center';
  c.fillStyle = T.multInk;
  c.font = `46px ${FONT_NUM}`;
  c.fillText(`×${p.mult}`, m.cx, m.cy + 16);
  c.restore();
  // under the latex: the deeds
  for (let i = 0; i < 12; i++) {
    const a = A[1 + i]!.shape as Extract<Shape, { kind: 'rect' }>;
    const d = p.panels[i]!;
    c.save();
    rr(c, a.x, a.y, a.w, a.h, a.r);
    c.fillStyle = '#fff';
    c.fill();
    c.clip();
    c.fillStyle = SET_HEX[d.colour];
    c.fillRect(a.x, a.y, a.w, 28);
    c.fillStyle = LIGHT.has(d.colour) ? NAVY : '#fff';
    c.font = `800 15px ${FONT_CAP}`;
    c.textAlign = 'center';
    c.fillText(`${d.street + 1} OF 3`, a.x + a.w / 2, a.y + 20);
    c.fillStyle = NAVY;
    c.font = `800 22px ${FONT_CAP}`;
    const nm = STREETS[d.colour][d.street]!.toUpperCase().split(' ');
    const half = Math.ceil(nm.length / 2);
    fitText(c, nm.slice(0, half).join(' '), a.x + a.w / 2, a.y + 56, a.w - 14);
    if (nm.length > 1) fitText(c, nm.slice(half).join(' '), a.x + a.w / 2, a.y + 80, a.w - 14);
    c.restore();
    c.save();
    rr(c, a.x + 0.5, a.y + 0.5, a.w - 1, a.h - 1, a.r);
    c.strokeStyle = 'rgba(11,31,77,.25)';
    c.stroke();
    c.restore();
  }

  // ---------------------------------------------------------------- rules and odds
  c.save();
  c.textAlign = 'left';
  c.fillStyle = T.foot;
  c.font = `800 17px ${FONT_CAP}`;
  c.fillText('Find all 3 streets of a colour to win its RENT.', 30, 900);
  c.fillText('The MULTIPLIER multiplies your whole win.', 30, 920);
  rr(c, 30, 934, 232, 36, 18);
  c.fillStyle = T.pill;
  c.fill();
  c.fillStyle = T.pillInk;
  c.font = `19px ${FONT_NUM}`;
  c.textAlign = 'center';
  c.fillText('12 DEEDS TO WIN!', 146, 959);
  c.textAlign = 'right';
  c.font = `800 15px ${FONT_CAP}`;
  c.fillStyle = T.footDim;
  c.fillText('ODDS OF WINNING', W - 30, 945);
  c.font = `22px ${FONT_NUM}`;
  c.fillStyle = T.foot;
  c.fillText(`1 IN ${p.odds}`, W - 30, 969);
  c.restore();

  c.restore(); // card clip
  c.save();
  rr(c, 0.6, 0.6, W - 1.2, H - 1.2, 6);
  c.strokeStyle = 'rgba(255,255,255,.35)';
  c.lineWidth = 1.2;
  c.stroke();
  c.restore();
  punch(c);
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
    const b = a.box;
    const g = c.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    g.addColorStop(0, 'rgba(255,255,255,.22)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(0,0,0,.14)');
    c.fillStyle = g;
    c.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
    c.fillStyle = 'rgba(45,50,58,.5)';
    c.textAlign = 'center';
    if (a.shape.kind === 'circle') {
      c.font = `800 17px ${FONT_CAP}`;
      c.fillText('SCRATCH', a.shape.cx, a.shape.cy + 6);
    } else {
      c.font = `800 16px ${FONT_CAP}`;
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

/** frame, logo face and seal in full foil; latent topographic lines on the red banner */
export function holoMask(sc: number, part: 'frame' | 'topoA' | 'topoB') {
  const k = canvas(W * sc, H * sc);
  const c = k.getContext('2d')!;
  if (part === 'frame') {
    c.setTransform(sc, 0, 0, sc, 0, 0);
    c.fillStyle = '#fff';
    framePath(c, 0, 0, W, PERF_Y, 6, 9);
    c.fill('evenodd');
    logoText(c, 'mask');
    sealPath(c);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    sealText(c, '#000');
    c.globalCompositeOperation = 'source-over';
    punch(c);
    return k;
  }
  contourInto(c, k.width, k.height, sc, part === 'topoA' ? 211 : 733, part === 'topoA' ? 200 : 140, part === 'topoA' ? 22 : 30);
  c.setTransform(sc, 0, 0, sc, 0, 0);
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  for (const P of [RENT_PANEL, MULT_PANEL, DEED_PANEL]) {
    rr(c, P.x - 2, P.y - 14, P.w + 4, P.h + 16, 16);
    c.fill();
  }
  rr(c, 28, 932, 236, 40, 20);
  c.fill();
  rr(c, 18, 18, 104, 56, 10);
  c.fill();
  c.save();
  c.translate(W / 2 - 24, 222);
  c.rotate(-0.02);
  c.fillRect(-182, -22, 364, 50);
  c.restore();
  logoText(c, 'cut');
  sealPath(c, 4);
  c.fill();
  c.restore();
  punch(c);
  return k;
}
