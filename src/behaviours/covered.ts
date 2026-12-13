import type { PieceContext } from "../core/runtime/index.ts";

/** What ties an element to the page, or tells a screen reader of it. A copy that is only looked at has none of it. */
const TIES = /^(?:id|role|tabindex|name|for|aria-.*)$/;
/** What changes how a row looks, besides its words. */
const LOOKS = ["class", "hidden", "data-xpui-searching"];

/**
 * A highlight that glides passes over words on its way to others. So it carries a second copy of them in its own ink: what it
 * covers changes colour exactly where it is covered, letter by letter, and every word can be read in every frame.
 *
 * One call: the list's rows, the highlight that lies over them, and a class for the copy. The copy keeps up with the rows by
 * itself, and can't be pressed, focused or read out. The stylesheet does the rest: the highlight cuts off what is outside it
 * (`overflow: hidden`), and the copy is moved by as much as the highlight, the other way, so that the two lie on each other to
 * the pixel.
 */
export function attachCovered({ signal }: Pick<PieceContext<object>, "signal">, rows: HTMLElement, highlight: HTMLElement, className: string): void {
  const copy = highlight.ownerDocument.createElement("span");
  copy.className = className;
  copy.setAttribute("inert", "");

  function write(): void {
    const made = [...rows.children].map((child) => child.cloneNode(true) as HTMLElement);
    for (const each of made.flatMap((child) => [child, ...child.querySelectorAll<HTMLElement>("*")])) {
      for (const name of each.getAttributeNames?.() ?? []) if (TIES.test(name)) each.removeAttribute(name);
      each.style?.removeProperty("opacity"); // words that the end of a list would cut are whole under the highlight
    }
    copy.replaceChildren(...made);
  }
  // it is told before the next frame is drawn, and once for everything that has changed
  const changes = new (highlight.ownerDocument.defaultView!.MutationObserver)(write);
  changes.observe(rows, { subtree: true, childList: true, characterData: true, attributeFilter: LOOKS });
  highlight.append(copy);
  write();

  signal.addEventListener("abort", () => {
    changes.disconnect();
    copy.remove();
  });
}
