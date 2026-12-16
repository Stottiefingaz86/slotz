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
import * as D from '../../emerald-fortune/client/deco.js';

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
      // soft drop shadow via shadowBlur (iOS Safari ignores canvas blur filters): the text is drawn
      // off to the side and only its shadow lands here
      c.save();
      c.shadowColor = 'rgba(40,0,8,.5)';
      // shadow offsets and blur are in canvas pixels, not the current transform's units
      const m = c.getTransform();
      c.shadowBlur = 12 * Math.abs(m.a);
      c.shadowOffsetX = (3 + 4000) * m.a;
      c.shadowOffsetY = 12 * m.d;
      c.fillStyle = '#000';
      c.fillText(s, -4000, 0);
      c.restore();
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

/** Tycoon Street's inks: gold foil stamping on deep red stock */
const INKS: D.Inks = {
  ink: '#e8c46c', hi: 'rgba(40,0,6,.6)', lo: 'rgba(255,255,255,.14)', title: ['#fff2c6', '#d4a446'],
  cell: ['#fcf8ef', '#f2ead8', '#faf5ea'], wave: 'rgba(170,30,40,.18)', cellInk: '#2a0d10', cellDim: 'rgba(90,20,26,.5)',
  body: '#fbece6', latexTopo: '#2c3136',
};
/** an Art Deco skyline, engraved: three stepped towers */
function skyline(c: CanvasRenderingContext2D, cx: number, base: number) {
  D.stamp(c, INKS, () => {
    c.lineWidth = 1.2;
    const tower = (x: number, w: number, h: number) => {
      c.beginPath();
      c.moveTo(x - w / 2, base);
      c.lineTo(x - w / 2, base - h * 0.62);
      c.lineTo(x - w / 3, base - h * 0.62);
      c.lineTo(x - w / 3, base - h * 0.82);
      c.lineTo(x - w / 6, base - h * 0.82);
      c.lineTo(x, base - h);
      c.lineTo(x + w / 6, base - h * 0.82);
      c.lineTo(x + w / 3, base - h * 0.82);
      c.lineTo(x + w / 3, base - h * 0.62);
      c.lineTo(x + w / 2, base - h * 0.62);
      c.lineTo(x + w / 2, base);
      c.stroke();
      for (let yy = base - h * 0.55; yy < base - 4; yy += 6) {
        c.beginPath();
        c.moveTo(x - w / 4, yy);
        c.lineTo(x + w / 4, yy);
        c.stroke();
      }
    };
    tower(cx - 28, 22, 34);
    tower(cx + 28, 22, 34);
    tower(cx, 28, 50);
    c.beginPath();
    c.moveTo(cx - 52, base);
    c.lineTo(cx + 52, base);
    c.stroke();
  });
}

export function printCard(k: HTMLCanvasElement, sc: number, p: PrintSpec) {
  const c = k.getContext('2d')!;
  c.setTransform(sc, 0, 0, sc, 0, 0);
  void prng(p.seed);
  const K = INKS;
  c.save();
  rr(c, 0, 0, W, H, 6);
  c.clip();
  // deep red stock, a warm light behind the name, security guilloche and weave
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#8e0b1c');
  bg.addColorStop(0.3, '#b80f29');
  bg.addColorStop(0.62, '#9a0c21');
  bg.addColorStop(1, '#720817');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  const glow = c.createRadialGradient(W / 2, 160, 10, W / 2, 160, 320);
  glow.addColorStop(0, 'rgba(255,190,160,.22)');
  glow.addColorStop(1, 'rgba(255,190,160,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, 520);
  guilloche(c, W / 2, 160, 300, 37, 82, 0.1, '#ffd7c8', 0.6);
  for (let y = 420; y < H; y += 9) {
    c.beginPath();
    for (let x = -10; x <= W + 10; x += 6) c.lineTo(x, y + Math.sin(x / 38 + y / 50) * 4);
    c.strokeStyle = 'rgba(255,210,190,.05)';
    c.lineWidth = 0.8;
    c.stroke();
  }
  D.sunburst(c, 'rgba(232,196,108,.16)');
  D.bevel(c, ['#fff0bf', '#7a4e10', '#3b2405', '#a6741f', '#fbe2a0']);
  D.decoFrame(c, K.ink, 16, 16, W - 32, H - 32, 14, 1.4);
  D.brandMark(c, p.brand, true);
  skyline(c, W / 2, 96);
  D.nameText(c, K, 'TYCOON', 'STREET', 'base', 76);
  D.flourish(c, K, 234);
  D.seal(c, K.ink);
  D.winLine(c, K, 266);

  // ---------------------------------------------------------------- engraved panels
  for (const [P, t] of [[RENT_PANEL, 'RENT TABLE'], [MULT_PANEL, 'MULTIPLIER'], [DEED_PANEL, 'YOUR DEEDS']] as const) {
    D.decoFrame(c, K.ink, P.x, P.y, P.w, P.h, 10, 1.2);
    D.heading(c, K, t, P.x + P.w / 2, P.y + 25, P === MULT_PANEL ? 11 : 13);
  }
  // rent table: a flat colour chip and the rent at your stake, two columns
  const order = [...SET_COLOURS].reverse();
  order.forEach((st, i) => {
    const col = i < 4 ? 0 : 1, row = i % 4;
    const x = RENT_PANEL.x + 26 + col * 176, y = RENT_PANEL.y + 40 + row * 29;
    c.save();
    rr(c, x, y, 34, 20, 3);
    c.fillStyle = SET_HEX[st];
    c.fill();
    c.strokeStyle = K.ink;
    c.lineWidth = 1;
    c.stroke();
    c.textAlign = 'left';
    c.font = `900 20px ${D.SERIF}`;
    D.stamp(c, K, () => fitText(c, money(SET_RENT[st] * p.stake, p.cur), x + 44, y + 17, 112));
    c.restore();
  });
  c.save();
  c.textAlign = 'center';
  c.fillStyle = K.ink;
  D.spaced(c, '× YOUR WIN', MULT_PANEL.x + MULT_PANEL.w / 2, MULT_PANEL.y + 42, `700 9px ${D.SERIF}`, 2);
  c.restore();

  // under the latex: the multiplier
  const A = areas();
  {
    const m = A[0]!.shape as Extract<Shape, { kind: 'circle' }>;
    D.securityCell(c, K, m);
    c.save();
    c.textAlign = 'center';
    c.fillStyle = K.cellInk;
    c.font = `900 40px ${D.SERIF}`;
    c.fillText(`×${p.mult}`, m.cx, m.cy + 12);
    c.fillStyle = K.cellDim;
    D.spaced(c, ['', 'ONE', 'TWO', 'THREE', '', 'FIVE', '', '', '', '', 'TEN'][p.mult] ?? '', m.cx, m.cy + 28, `700 8px ${D.SERIF}`, 1.6);
    c.restore();
  }
  // under the latex: the deeds
  for (let i = 0; i < 12; i++) {
    const a = A[1 + i]!.shape as Extract<Shape, { kind: 'rect' }>;
    const d = p.panels[i]!;
    D.securityCell(c, K, a);
    c.save();
    rr(c, a.x, a.y, a.w, a.h, a.r);
    c.clip();
    c.fillStyle = SET_HEX[d.colour];
    c.fillRect(a.x, a.y, a.w, 24);
    c.fillStyle = LIGHT.has(d.colour) ? '#2a0d10' : '#fff';
    c.textAlign = 'center';
    D.spaced(c, `${d.street + 1} OF 3`, a.x + a.w / 2, a.y + 17, `700 11px ${D.SERIF}`, 2);
    c.fillStyle = K.cellInk;
    c.font = `900 17px ${D.SERIF}`;
    const nm = STREETS[d.colour][d.street]!.toUpperCase().split(' ');
    const half = Math.ceil(nm.length / 2);
    fitText(c, nm.slice(0, half).join(' '), a.x + a.w / 2, a.y + 50, a.w - 14);
    if (nm.length > 1) fitText(c, nm.slice(half).join(' '), a.x + a.w / 2, a.y + 70, a.w - 14);
    c.restore();
  }

  D.footer(c, K, ['Find all 3 streets of a colour to win its RENT.', 'The MULTIPLIER multiplies your whole win.'], '12 DEEDS TO WIN', p.odds);

  c.restore(); // card clip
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
    c.globalAlpha = 0.14;
    c.drawImage(D.latexTopo(sc, INKS.latexTopo), 0, 0, W, H);
    c.globalAlpha = 1;
    c.fillStyle = 'rgba(45,50,58,.5)';
    c.textAlign = 'center';
    if (a.shape.kind === 'circle') {
      D.spaced(c, 'SCRATCH', a.shape.cx, a.shape.cy + 5, `700 12px ${D.SERIF}`, 2);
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

/** foil on the bevel ring and the name; latent topographic lines on the stock, never on the print */
export function holoMask(sc: number, part: 'frame' | 'topoA' | 'topoB') {
  const k = canvas(W * sc, H * sc);
  const c = k.getContext('2d')!;
  if (part === 'frame') {
    c.setTransform(sc, 0, 0, sc, 0, 0);
    c.fillStyle = '#fff';
    framePath(c, 0, 0, W, PERF_Y, 6, 7);
    c.fill('evenodd');
    D.nameText(c, null, 'TYCOON', 'STREET', 'mask', 76);
    punch(c);
    return k;
  }
  contourInto(c, k.width, k.height, sc, part === 'topoA' ? 211 : 733, part === 'topoA' ? 200 : 140, part === 'topoA' ? 22 : 30);
  c.setTransform(sc, 0, 0, sc, 0, 0);
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  for (const P of [RENT_PANEL, MULT_PANEL, DEED_PANEL]) {
    rr(c, P.x + 2, P.y + 2, P.w - 4, P.h - 4, 10);
    c.fill();
  }
  c.fillRect(28, 118, W - 56, 158);
  c.fillRect(28, 884, W - 56, 92);
  D.nameText(c, null, 'TYCOON', 'STREET', 'cut', 76);
  c.restore();
  punch(c);
  return k;
}
