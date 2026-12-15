import { COINS } from './coins.gen.js';
/** Inline SVG icon set for the shell (24×24, stroke-based, currentColor). */
// (HTML keeps the first of duplicate attributes, so a custom stroke-width replaces the default rather than following it)
const svg = (d: string, extra = '') =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" ${/stroke-width/.test(extra) ? '' : 'stroke-width="2" '}stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

export const icons = {
  home: svg('<path d="M15 21v-7a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v7"/><path d="M3 10a2 2 0 0 1 .71-1.53l7-6a2 2 0 0 1 2.58 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', 'stroke-width="1.8"'),
  menu: svg('<path d="M4 7h16M4 12h10M4 17h16"/>', 'stroke-width="1.8"'),
  soundOn: svg('<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.8"/>', 'stroke-width="1.8"'),
  soundOff: svg('<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="m22 9-6 6M16 9l6 6"/>', 'stroke-width="1.8"'),
  gift: svg('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>', 'stroke-width="1.9"'),
  coins: svg('<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M9 14v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-4c0-1.6-2.4-2.9-5.5-3"/>'),
  bolt: svg('<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>', 'stroke-width="1.8"'),
  spin: svg('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>', 'stroke-width="2.4"'),
  stop: svg('<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>'),
  auto: svg('<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>', 'stroke-width="1.8"'),
  book: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M9 8h7M9 12h5"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5v.01"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  music: svg('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  motion: svg('<path d="M3 12h4l3-8 4 16 3-8h4"/>'),
  hand: svg('<path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>'),
  keyboard: svg('<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  shield: svg('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>'),
  check: svg('<path d="m5 12 5 5 9-10"/>'),
  minus: svg('<path d="M5 12h14"/>', 'stroke-width="2"'),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2"'),
};

/** Currency coin badge (24×24). Known crypto get their brand colour; anything else a neutral letter coin. */
export function coin(currency: string) {
  const c = currency.toUpperCase();
  // real coin marks (centred paths, no text glyphs)
  if (COINS[c]) return `<svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">${COINS[c]}</svg>`;
  const wrap = (bg: string, inner: string) =>
    `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="${bg}"/>${inner}</svg>`;
  const glyph = (t: string, size = 13) =>
    `<text x="12" y="12.5" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-weight="800" font-size="${size}" fill="#fff">${t}</text>`;
  switch (c) {
    case 'USDT':
      return wrap('#26a17b', '<path d="M6.5 6.8h11v2.6h-4.1v1.3c2.6.15 4.5.7 4.5 1.35s-1.9 1.2-4.5 1.35V18h-2.8v-4.6c-2.6-.15-4.5-.7-4.5-1.35s1.9-1.2 4.5-1.35V9.4H6.5Zm4.1 4.6c-1.9.1-3.2.4-3.2.65 0 .3 2 .7 4.6.7s4.6-.4 4.6-.7c0-.25-1.3-.55-3.2-.65v1.1c-.45.03-.92.04-1.4.04s-.95-.01-1.4-.04Z" fill="#fff"/>');
    case 'USDC':
      return wrap('#2775ca', glyph('$', 14));
    case 'BTC':
      return wrap('#f7931a', glyph('₿', 14));
    case 'ETH':
      return wrap('#627eea', '<path d="M12 4.5 7.5 12 12 14.7 16.5 12Z" fill="#fff"/><path d="M12 15.6 7.5 12.9 12 19.5l4.5-6.6Z" fill="#fff" opacity=".75"/>');
    case 'SOL':
      return wrap('#111', '<path d="M7.5 8h8.5l-1.5 1.6H6ZM6 11.2h8.5l1.5 1.6H7.5ZM7.5 14.4h8.5l-1.5 1.6H6Z" fill="#14f195"/>');
    case 'LTC':
      return wrap('#345d9d', '<path d="M10.3 6.5h2.4l-1 3.9 1.9-.7-.4 1.4-1.9.7-.9 3.4h5.3l-.4 1.8H7.8l1.1-4.4-1.5.6.4-1.4 1.5-.6Z" fill="#fff"/>');
    case 'DOGE':
      return wrap('#c2a633', '<path d="M8.6 7h3.6c2.9 0 4.8 1.9 4.8 5s-1.9 5-4.8 5H8.6v-4.2H7.3v-1.6h1.3Zm2.2 1.9v2.3h2.2v1.6h-2.2v2.3h1.3c1.6 0 2.7-1.2 2.7-3.1s-1.1-3.1-2.7-3.1Z" fill="#fff"/>');
    case 'BCH':
      return wrap('#8dc351', glyph('₿', 14).replace('y="12.5"', 'y="12.5" transform="rotate(-14 12 12)"'));
    case 'XRP':
      return wrap('#23292f', '<path d="M7 7h2.1l2.9 2.8L14.9 7H17l-4 3.8a1.5 1.5 0 0 1-2 0Zm0 10h2.1l2.9-2.8 2.9 2.8H17l-4-3.8a1.5 1.5 0 0 0-2 0Z" fill="#fff"/>');
    case 'TRX':
      return wrap('#ef0027', '<path d="M6.5 7.2 16.8 9l-5.6 8.6Zm1.8 1 2.9 7.1.6-5.2Zm4.4 2-.5 4.6 3.4-5.3Zm-3.3-2 3.6 1.4 2.2-.6Z" fill="#fff"/>');
    default:
      return wrap('#4b4466', glyph(c.slice(0, 1) || '¤', 12));
  }
}
