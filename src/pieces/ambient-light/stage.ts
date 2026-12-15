/**
 * The library's start page card: a pointer that comes onto the card (a mouse or a pen) puts the other work in place of the
 * one there, once each time it comes, and the light follows the new work. A finger and the keyboard get the card at rest: it
 * never changes by itself and nothing loops. When the piece is let go, the first work is back.
 */
export function swapOnPointer(root: HTMLElement, picture: HTMLImageElement, signal: AbortSignal): () => void {
  const caption = root.querySelector<HTMLElement>(".xpui-ambient-light__name");
  let swapped = false;

  const trade = (element: Element, attribute: string, other: string): void => {
    const waiting = element.getAttribute(other);
    if (waiting === null) return;
    element.setAttribute(other, element.getAttribute(attribute) ?? "");
    element.setAttribute(attribute, waiting);
  };
  function swap(): void {
    if (picture.getAttribute("data-xpui-ambient-other-src") === null) return;
    trade(picture, "alt", "data-xpui-ambient-other-alt");
    trade(picture, "src", "data-xpui-ambient-other-src");
    const name = caption?.getAttribute("data-xpui-ambient-other-name");
    if (caption && name != null) {
      caption.setAttribute("data-xpui-ambient-other-name", caption.textContent ?? "");
      caption.textContent = name;
    }
    swapped = !swapped;
  }

  root.addEventListener("pointerenter", (event) => void (event.pointerType !== "touch" && swap()), { signal });
  signal.addEventListener("abort", () => void (swapped && swap()));
  return swap;
}
