/**
 * Light mode. The shimmer rule below runs on every screen; the rest is on by itself on phones and tablets (touch
 * screens), and for anyone who asks their device for less motion.
 *
 * Endless shimmer and foil effects are the costly kind: each frame they repaint (background, glow, filter), which keeps a
 * phone's graphics busy and warm for as long as the page is open. Here they play when they appear, twice, then rest.
 * Effects that only move or fade (transform, opacity) are cheap and keep running, and so do the small working signs
 * (spinners, loading bars, live dots). With reduced motion asked for, the endless decorative ones don't play at all.
 * Nothing needs listing: any new endless effect is judged by what it animates.
 *
 * `?lite=1` turns the phone savings on on a computer (to check how a phone sees it), `?lite=0` turns all of it off.
 */
const q = new URLSearchParams(location.search).get('lite');
const TOUCH = matchMedia('(hover: none) and (pointer: coarse)').matches;
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
export const LITE = q === '1' || (q !== '0' && (TOUCH || CALM.matches));
/** the shimmer rule (play twice, then rest) is for every screen, desktop too: performance comes first everywhere.
 *  LITE adds the phone-only savings on top (the html.lite class, the Home lightning drawn at 1x) */
const TAME = q !== '0';

/** what an effect may animate and still count as cheap (the browser moves it without repainting) */
const CHEAP = new Set(['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity', 'translate', 'scale', 'rotate']);
/** working signs, never stopped: a spinner or a live dot standing still would look broken */
const KEEP = /spin|busy|load|net-bar|live|dot|beat|pulse|sk-|skel|caret|blink|typing/i;
/** how many times a costly endless effect plays before it rests */
const PLAYS = 2;

function tame(a: Animation) {
  if (!(a instanceof CSSAnimation) || KEEP.test(a.animationName)) return;
  const fx = a.effect as KeyframeEffect | null;
  if (!fx || fx.getComputedTiming().iterations !== Infinity) return;
  if (CALM.matches) return fx.updateTiming({ iterations: 0 });
  const costly = fx.getKeyframes().some((k) => Object.keys(k).some((p) => !CHEAP.has(p)));
  if (costly) fx.updateTiming({ iterations: PLAYS });
}

export function startLite() {
  if (!TAME) return;
  if (LITE) document.documentElement.classList.add('lite');
  // every CSS effect announces itself when it starts (new cards included), so it is caught the moment it begins
  document.addEventListener(
    'animationstart',
    (e) => {
      const host = e.target as Element;
      const pseudo = e.pseudoElement || null;
      for (const a of host.getAnimations({ subtree: true })) {
        if (a instanceof CSSAnimation && a.animationName === e.animationName && ((a.effect as KeyframeEffect)?.pseudoElement ?? null) === pseudo) tame(a);
      }
    },
    true,
  );
  // effects already running before this loaded
  for (const a of document.getAnimations()) tame(a);
  // drawn SVG shimmer (the holo icons): let it run a few seconds, then hold still
  let queued = false;
  const svgs = () => {
    queued = false;
    document.querySelectorAll<SVGSVGElement>('svg:not([data-lite])').forEach((s) => {
      if (!s.querySelector('animate, animateTransform, animateMotion')) return;
      s.dataset.lite = '1';
      if (CALM.matches) return s.pauseAnimations();
      setTimeout(() => s.isConnected && s.pauseAnimations(), 6000);
    });
  };
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(svgs);
  }).observe(document.documentElement, { childList: true, subtree: true });
  svgs();
}
