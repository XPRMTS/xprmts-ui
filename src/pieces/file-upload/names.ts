/**
 * Long names, shortened in the middle: "shapes-from-the-sec…ra-04.png". A browser shortens only at the end, and leaves up to a
 * letter's width open there. So the first part of a name is cut exactly behind its last letter that fits. The whole name stays
 * in the page, for a screen reader and for copying.
 */
export function fitNames(root: HTMLElement, list: HTMLElement, signal: AbortSignal, widened: () => void): { fit(rows: Iterable<HTMLElement>): void } {
  const view = root.ownerDocument.defaultView!;

  /** Reads only: how wide the first part may be, or nothing where the whole name fits. */
  function widthOf(name: HTMLElement): number | undefined {
    const [head, tail] = partsOf(name);
    const text = head.firstChild;
    if (!text || !tail.textContent) return undefined;
    const range = root.ownerDocument.createRange();
    const wide = (letters: number): number => {
      range.setStart(text, 0);
      range.setEnd(text, letters);
      return range.getBoundingClientRect().width;
    };
    const [room, end, dots] = [name.getBoundingClientRect().width, tail.getBoundingClientRect().width, tail.hasAttribute("data-xpui-cut") ? 0 : DOTS];
    const length = text.textContent!.length;
    if (wide(length) + end - (tail.hasAttribute("data-xpui-cut") ? DOTS : 0) <= room) return undefined;
    let [fits, over] = [1, length];
    while (over - fits > 1) {
      const middle = (fits + over) >> 1;
      if (wide(middle) + end + dots <= room) fits = middle;
      else over = middle;
    }
    return wide(fits);
  }

  function fit(rows: Iterable<HTMLElement>): void {
    if (!root.ownerDocument.createRange) return; // a page without a layout
    const found = Array.from(rows, (row) => row.querySelector<HTMLElement>(".xpui-file-upload__name")!).map((name) => [name, widthOf(name)] as const);
    for (const [name, width] of found) {
      const [head, tail] = partsOf(name);
      head.style.setProperty("--xpui-file-upload-head", width === undefined ? "none" : `${width}px`);
      tail.toggleAttribute("data-xpui-cut", width !== undefined);
    }
  }

  // again only where the list has another width: never while a line opens, which changes its height alone
  let last = 0;
  if (view.ResizeObserver) {
    const see = new view.ResizeObserver(([entry]) => {
      const { width } = entry!.contentRect;
      if (width === last) return;
      last = width;
      widened();
      fit(list.querySelectorAll<HTMLElement>(".xpui-file-upload__row"));
    });
    see.observe(list);
    signal.addEventListener("abort", () => see.disconnect());
  }
  return { fit };
}

const partsOf = (name: HTMLElement): readonly [head: HTMLElement, tail: HTMLElement] => [name.querySelector<HTMLElement>(".xpui-file-upload__head")!, name.querySelector<HTMLElement>(".xpui-file-upload__tail")!];

/** The width of "…" in the face of a name, in px. The stylesheet gives it exactly this place. */
const DOTS = 13;
