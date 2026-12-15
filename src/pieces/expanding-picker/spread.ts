import { times } from "../../tokens/motion.ts";

const PER_PX = 0.5;
const LAST = times.leave;
const ACCENT = "data-xpui-accent";
const SNAP = "data-xpui-snap";

/** Puts on a new accent without a mix of the two on the way. */
export function wear(piece: Element, accent: string): void {
  piece.setAttribute(SNAP, "");
  piece.setAttribute(ACCENT, accent);
  void piece.getBoundingClientRect(); // the colours are settled before they may move again
  requestAnimationFrame(() => piece.removeAttribute(SNAP));
}

/**
 * Gives a page a new accent, piece by piece, outward from where it was chosen. At the end only `page` carries it. `pieces`
 * are the ones to see change on the way: the rest change with the page. Asked for less movement, all change together. Without
 * an accent, as for a thing with a colour of its own, nothing changes.
 */
export function spreadAccent(page: HTMLElement, accent: string | undefined, from: Element, pieces: Iterable<Element>, signal?: AbortSignal): void {
  if (!accent) return;
  const { left, top, width, height } = from.getBoundingClientRect();
  const still = page.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches ?? false;
  const all = still ? [] : [...pieces].filter((piece) => !piece.hasAttribute(ACCENT));
  const timers = all.map((piece) => {
    const box = piece.getBoundingClientRect();
    const distance = Math.hypot(box.left + box.width / 2 - left - width / 2, box.top + box.height / 2 - top - height / 2);
    return setTimeout(() => wear(piece, accent), Math.min(LAST, distance * PER_PX));
  });
  const finish = (): void => {
    for (const timer of timers) clearTimeout(timer);
    wear(page, accent);
    for (const piece of all) piece.removeAttribute(ACCENT);
  };
  if (all.length === 0) return finish();
  const last = setTimeout(finish, LAST);
  signal?.addEventListener("abort", () => {
    clearTimeout(last);
    finish();
  }, { once: true });
}
