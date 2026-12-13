/** How much the page gets back below an element that goes, beside its own height: its margin, or the gap of a column. */
export function roomBelow(root: HTMLElement, full: number): { readonly below: number; readonly own: number } {
  const moves = root.getAttribute("data-xpui-moving");
  root.removeAttribute("data-xpui-moving"); // on its way it has another height and another margin
  const own = parseFloat(root.ownerDocument.defaultView!.getComputedStyle(root).marginBlockEnd) || 0;
  const parent = root.parentElement;
  // one that isn't shown, as a hidden alert or a script, has no place to measure
  let next = root.nextElementSibling;
  while (next && next.getClientRects().length === 0) next = next.nextElementSibling;
  let below = 0;
  if (parent) {
    const scale = parent.getBoundingClientRect().width / parent.offsetWidth || 1;
    const reach = (): number => (next ? next.getBoundingClientRect().top - parent.getBoundingClientRect().top : parent.getBoundingClientRect().height) / scale;
    const isHidden = root.hasAttribute("hidden");
    root.removeAttribute("hidden");
    const withIt = reach();
    root.setAttribute("hidden", "");
    below = withIt - reach() - full;
    root.toggleAttribute("hidden", isHidden);
  }
  if (moves !== null) root.setAttribute("data-xpui-moving", moves);
  return { below, own };
}

const STOPS = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex^="-"])';

/** The focus goes to where it came from, or else to what stands next to it: after it, or before it where nothing follows. */
export function moveOn(root: HTMLElement, from: HTMLElement | null): void {
  const all = [...root.ownerDocument.querySelectorAll<HTMLElement>(`${STOPS}, .xpui-alert`)];
  const here = all.indexOf(root);
  const isOther = (one: HTMLElement): boolean => !root.contains(one);
  for (const one of [...(from ? [from] : []), ...all.slice(here + 1).filter(isOther), ...all.slice(0, here).reverse()]) {
    one.focus({ preventScroll: true }); // what can't be seen refuses
    if (root.ownerDocument.activeElement === one) return;
  }
}
