import { startMonitoring } from './monitor.js';

// every game client loads this module: start error monitoring here, tagged with the game's folder
startMonitoring(`game:${location.pathname.split('/').filter(Boolean)[1] ?? 'unknown'}`);

/**
 * Inside the casino on a phone the game fills the screen, so a swipe on the game never reaches the page around it.
 * This hands vertical swipes the game doesn't use on to the casino: once the game's own page can't scroll any further
 * that way (or it doesn't scroll at all), the casino scrolls instead, down to tournaments, stats and game info, and
 * back up. Taps, and swipes that start on something that drags (a scratch card, a slider), are left alone.
 */
export function chainScroll(skip: (t: Element) => boolean = () => false) {
  if (window.parent === window) return;
  chainWheel();
  if (!matchMedia('(pointer: coarse)').matches) return;
  let y = 0, last = 0, lastT = 0, v = 0, on = false, chained = false;
  const root = document.scrollingElement ?? document.documentElement;
  const atBottom = () => root.scrollTop + innerHeight >= root.scrollHeight - 2;
  const atTop = () => root.scrollTop <= 0;
  const send = (data: Record<string, unknown>) => window.parent.postMessage({ type: 'slotmaker:scroll', ...data }, '*');
  addEventListener('touchstart', (e) => {
    const t = e.target as Element;
    on = e.touches.length === 1 && !skip(t) && !t.closest('input, textarea, select, [type=range], [data-no-scroll]');
    chained = false;
    y = last = e.touches[0]!.clientY;
    lastT = performance.now();
    v = 0;
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (!on) return;
    const cy = e.touches[0]!.clientY;
    const dy = last - cy;
    const now = performance.now();
    v = dy / Math.max(1, now - lastT);
    last = cy;
    lastT = now;
    // only once it's clearly a vertical swipe, and only past the game's own scroll
    if (!chained && Math.abs(cy - y) < 10) return;
    if ((dy > 0 && atBottom()) || (dy < 0 && atTop())) {
      chained = true;
      send({ dy });
    }
  }, { passive: true });
  addEventListener('touchend', () => {
    if (on && chained && Math.abs(v) > 0.2) send({ fling: v });
    on = chained = false;
  }, { passive: true });
}

/** something between the pointer and the page that would scroll this way itself (a list, a panel) */
function scrollsItself(t: Element | null, dy: number) {
  for (let el = t; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight + 1) continue;
    const oy = getComputedStyle(el).overflowY;
    if (oy !== 'auto' && oy !== 'scroll') continue;
    if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
  }
  return false;
}

/** mouse wheel and trackpad (a narrow window, a tablet with a mouse): scroll the casino page once the game can't */
let wheeling = false;
function chainWheel() {
  if (wheeling) return;
  wheeling = true;
  const root = document.scrollingElement ?? document.documentElement;
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    if (scrollsItself(e.target as Element, dy)) return;
    if (dy > 0 ? root.scrollTop + innerHeight < root.scrollHeight - 2 : root.scrollTop > 0) return;
    window.parent.postMessage({ type: 'slotmaker:scroll', dy }, '*');
  }, { passive: true });
}
