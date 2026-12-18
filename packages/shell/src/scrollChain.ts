/**
 * Inside the casino on a phone the game fills the screen, so a swipe on the game never reaches the page around it.
 * This hands vertical swipes the game doesn't use on to the casino: once the game's own page can't scroll any further
 * that way (or it doesn't scroll at all), the casino scrolls instead, down to tournaments, stats and game info, and
 * back up. Taps, and swipes that start on something that drags (a scratch card, a slider), are left alone.
 */
export function chainScroll(skip: (t: Element) => boolean = () => false) {
  if (window.parent === window || !matchMedia('(pointer: coarse)').matches) return;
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
