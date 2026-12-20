/**
 * Where a game's winnings should fly: the balance the player can actually see. That's the game's own balance pill
 * when it shows; inside the casino on a phone the game hides it (the casino's game bar shows the balance), so then
 * it's the casino's pill above the game, mapped into the game's own coordinates (it sits above the frame, so a
 * flight there heads up and out of the game's top edge, right under it). The pill nudge works on either element.
 */
export function balanceTarget(own = '.hd .sm-balance, .sm-top .sm-balance'): { el: HTMLElement; rect: DOMRect } | null {
  for (const el of document.querySelectorAll<HTMLElement>(own)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return { el, rect: r };
  }
  try {
    const frame = window.frameElement as HTMLElement | null;
    if (!frame) return null;
    const doc = frame.ownerDocument;
    const fr = frame.getBoundingClientRect();
    // the frame may be drawn scaled (the mini player): map the casino's pixels into the game's
    const k = fr.width ? innerWidth / fr.width : 1;
    for (const el of doc.querySelectorAll<HTMLElement>('.player .pb-cur, .player .pc-cur, [data-wbar], .wbtn')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return { el, rect: new DOMRect((r.left - fr.left) * k, (r.top - fr.top) * k, r.width * k, r.height * k) };
    }
  } catch {
    /* another site's page: no way to see its balance */
  }
  return null;
}
