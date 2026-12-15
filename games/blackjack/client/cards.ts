/** Card and chip markup. Everything scales from the --cw custom property (the card width). */
import { rankOf, RANKS, redCard, suitOf } from '../../../packages/platform/src/blackjack.js';

/** suit shapes in a 100 × 100 box */
const SUIT = [
  // spade
  '<path d="M50 5C61 25 94 39 94 62c0 14-10 22-22 22-8 0-14-4-18-10 1 10 5 16 12 21H34c7-5 11-11 12-21-4 6-10 10-18 10C16 84 6 76 6 62 6 39 39 25 50 5z"/>',
  // heart
  '<path d="M50 90C21 68 4 50 4 31 4 16 15 6 28 6c10 0 18 6 22 14C54 12 62 6 72 6c13 0 24 10 24 25 0 19-17 37-46 59z"/>',
  // diamond
  '<path d="M50 3Q67 27 89 50 67 73 50 97 33 73 11 50 33 27 50 3z"/>',
  // club
  '<circle cx="50" cy="28" r="21"/><circle cx="27" cy="58" r="21"/><circle cx="73" cy="58" r="21"/><path d="M46 52h8c0 20 4 32 13 43H33c9-11 13-23 13-43z"/>',
];
export const suitSvg = (s: number, cls = '') => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${SUIT[s]}</svg>`;

/** the face of a card: one big rank and its suit, nothing else */
export function faceHtml(c: number) {
  const r = rankOf(c), s = suitOf(c);
  return `<b class="rk${r === 9 ? ' ten' : ''}">${RANKS[r]}</b>${suitSvg(s, 'st')}`;
}

/** a card element: front and back faces in a 3D flip box, plus a glow ring for results */
export function cardEl(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'card';
  el.innerHTML = `<div class="shadow"></div><div class="flip"><div class="face front"></div><div class="face back"><i></i></div></div><div class="ring"></div><div class="sheen"><i></i></div>`;
  return el;
}
export function setFace(el: HTMLElement, c: number | null) {
  const front = el.querySelector<HTMLElement>('.front')!;
  if (c === null) {
    front.innerHTML = '';
    el.dataset.card = '';
    return;
  }
  if (el.dataset.card === String(c)) return;
  el.dataset.card = String(c);
  front.innerHTML = faceHtml(c);
  front.classList.toggle('red', redCard(c));
}

// ------------------------------------------------------------------ chips
/** chip colours by size, smallest first: value is a multiple of the table's base unit */
const CHIPS = [
  { v: 1, c: '#e9edf3', d: '#9aa3b2', ink: '#2a3140' },
  { v: 5, c: '#e5484d', d: '#8f1f23', ink: '#fff' },
  { v: 10, c: '#2f7bff', d: '#173f8f', ink: '#fff' },
  { v: 25, c: '#22b45f', d: '#0f6634', ink: '#fff' },
  { v: 100, c: '#1d222b', d: '#05070a', ink: '#fff' },
  { v: 500, c: '#f0b429', d: '#8a5e05', ink: '#2a1a00' },
];
/** up to `max` chips that make up `amount` (in base units), biggest at the bottom */
export function chipsFor(amount: number, max = 6) {
  const out: (typeof CHIPS)[number][] = [];
  let left = amount;
  for (let i = CHIPS.length - 1; i >= 0 && out.length < max; i--) {
    const ch = CHIPS[i]!;
    while (left >= ch.v - 1e-9 && out.length < max) {
      out.push(ch);
      left -= ch.v;
    }
  }
  if (!out.length) out.push(CHIPS[0]!);
  return out;
}
export function chipHtml(ch: { c: string; d: string; ink: string }, i: number) {
  return `<i class="chip" style="--c:${ch.c};--d:${ch.d};--k:${ch.ink};--i:${i}"><s></s></i>`;
}
/** a stack: the chips plus a value tag */
export function stackHtml(amountUnits: number, label: string) {
  return `<span class="stack">${chipsFor(amountUnits).map(chipHtml).join('')}</span><em>${label}</em>`;
}
