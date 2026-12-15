/** The accent a page has when it names none. */
export const FIRST = "black-blue";

/** The accent the page gives the chart: the nearest one named above it. */
export const ambientOf = (root: Element): string => root.closest("[data-xpui-accent]")?.getAttribute("data-xpui-accent") ?? FIRST;

/**
 * The colours of the marks of a chart. The first is the page's accent, the second a grey. The third and the fourth are other accents of
 * the library, chosen against the page's own so that all four are told apart, also by those who see colour weakly (delta E 2000 of
 * 13 or more under protan, deutan and tritan, and 3:1 on the ground, in light and dark). `null` is the chart's own colour of that mark.
 *
 *   page accent   third           fourth
 *   black-blue    its own deep    teal
 *   teal          its own deep    black-blue
 *   berry         its own deep    black-blue
 *   graphite      black-blue      none (a green of the chart's own)
 */
export function accentOf(ambient: string, k: number): string | null {
  if (k === 2) return ambient === "graphite" ? FIRST : null;
  if (k !== 3 || ambient === "graphite") return null;
  return ambient === "teal" || ambient === "berry" ? FIRST : "teal";
}

/**
 * Says which accent a mark has: the mark that has one of its own names it, and its tone is then `var(--xpui-accent)`, which that
 * accent sets. Returns what the tone is, or `null` where it is the chart's own colour of that mark. The piece writes the tone itself.
 */
export function accentFor(part: Element, k: number, ambient: string): string | null {
  const accent = accentOf(ambient, k);
  if (accent) part.setAttribute("data-xpui-accent", accent);
  else part.removeAttribute("data-xpui-accent");
  return accent ? "var(--xpui-accent)" : null;
}

/** Tells when the page changes its accent, so that the marks can choose again. Ends with `signal`. */
export function watchAccent(root: Element, signal: AbortSignal, changed: () => void): void {
  const own = root.ownerDocument;
  const Watcher = own.defaultView?.MutationObserver;
  if (!Watcher) return;
  let was = ambientOf(root);
  const watch = new Watcher(() => {
    const now = ambientOf(root);
    if (now === was) return;
    was = now;
    changed();
  });
  watch.observe(own.documentElement, { attributes: true, attributeFilter: ["data-xpui-accent"], subtree: true });
  signal.addEventListener("abort", () => watch.disconnect());
}
