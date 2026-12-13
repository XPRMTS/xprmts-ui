/**
 * Tells a piece when it is on the screen and when it is not, so that what only matters to someone who looks (a breathing shape,
 * a wait) stops when nobody can. It begins as seen: where the browser cannot tell, it counts as seen all the time.
 */
export function watchSeen(root: HTMLElement, signal: AbortSignal, change: (isSeen: boolean) => void): void {
  const view = root.ownerDocument.defaultView;
  if (!view?.IntersectionObserver) return;
  const sight = new view.IntersectionObserver((entries) => change(entries.at(-1)!.isIntersecting));
  sight.observe(root);
  signal.addEventListener("abort", () => sight.disconnect());
}
