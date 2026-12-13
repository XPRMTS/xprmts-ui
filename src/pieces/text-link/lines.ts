import type { Line } from "./swelling.ts";

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

const middle = ({ top, bottom }: Pick<Box, "top" | "bottom">): number => (top + bottom) / 2;

/** One box for each line of words. Words that run both ways come in several boxes on one line. */
export function linesOf(boxes: Iterable<Box>): Box[] {
  const lines: Box[] = [];
  for (const { left, right, top, bottom } of boxes) {
    if (right - left < 0.5) continue;
    const last = lines.at(-1);
    if (last && middle({ top, bottom }) < last.bottom && middle({ top, bottom }) > last.top) {
      lines[lines.length - 1] = { left: Math.min(left, last.left), right: Math.max(right, last.right), top: Math.min(top, last.top), bottom: Math.max(bottom, last.bottom) };
    } else lines.push({ left, right, top, bottom });
  }
  return lines;
}

export function nearestLine(lines: readonly Box[], y: number): number {
  const away = lines.map((line) => Math.abs(middle(line) - y));
  return away.indexOf(Math.min(...away));
}

/** Above the letters, inside the box a browser puts around them, as a share of the type. */
const AIR = 0.2;
/** What stays free between the swelling and whatever is below it, in px. */
const CLEAR = 1.5;

/** Between the line and the letters of a next line in the same type: `leading` is from one to the next, `letters` the browser's box around them, `below` from there to the line's lower edge. */
export const roomBelow = (type: number, leading: number, letters: number, below: number): number => Math.max(0, leading - letters - below + AIR * type - CLEAR);

/** What breaks the words into lines. */
export function blockAround(words: HTMLElement): HTMLElement {
  const view = words.ownerDocument.defaultView!;
  let around = words.parentElement!;
  while (around.parentElement && view.getComputedStyle(around).display === "inline") around = around.parentElement;
  return around;
}

/** The next thing on the page after a block, if it takes any room. */
function nextTo(block: Element): DOMRect | undefined {
  for (let at: Element | null = block; at; at = at.parentElement) {
    for (let next = at.nextElementSibling; next; next = next.nextElementSibling) {
      const box = next.getBoundingClientRect();
      if (box.height > 0) return box;
    }
  }
  return undefined;
}

export interface Lines {
  readonly lines: readonly Line[];
  readonly type: number;
  /** What the lines count from, on the screen. */
  readonly from: { readonly x: number; readonly y: number };
  /** How many px of the screen one of the link's own is: a page can scale what is around it. */
  readonly scale: number;
  /** Where a point of the screen is. Reads nothing from the page. */
  placeOf(point: { readonly clientX: number; readonly clientY: number }): { readonly line: number; readonly x: number };
}

/** From the browser's box around the letters down to the line, as in the stylesheet. */
const UNDER = 0.07;
const px = (text: string): number => parseFloat(text) || 0;
const RULER = 1000;

/**
 * Measures the link once, as its words are broken now. `layer` is empty, has no size and stands in the link: what is measured
 * counts from it. Nothing, where the link stands at an angle.
 */
export function measureLines(words: HTMLElement, layer: HTMLElement): Lines | undefined {
  const seen = linesOf(words.getClientRects());
  if (seen.length === 0) return undefined;
  const view = words.ownerDocument.defaultView!;
  const style = view.getComputedStyle(words);
  const type = px(style.fontSize);

  // a page can scale what is around the link. Boxes are read in px of the screen and drawn in px of the link
  const ruler = layer.ownerDocument.createElement("span");
  Object.assign(ruler.style, { position: "absolute", left: "0", top: "0", width: `${RULER}px`, height: "0" });
  layer.style.overflow = "hidden";
  layer.append(ruler);
  const base = ruler.getBoundingClientRect();
  ruler.remove();
  layer.style.overflow = "";
  const scale = base.width / RULER;
  if (!(scale > 0) || base.height > 1) return undefined;

  const padding = { left: px(style.paddingLeft), right: px(style.paddingRight), top: px(style.paddingTop), below: px(style.paddingBottom) };
  const thick = padding.below - type * UNDER;
  const toLeft = style.direction === "rtl";
  const leading = style.lineHeight === "normal" ? type * 1.2 : px(style.lineHeight);
  const around = blockAround(words);
  const floor = around.getBoundingClientRect().bottom;

  const lines = seen.map((box, i): Line => {
    // what the words keep free beside them is at the very beginning and at the very end, not where a line breaks
    const [first, last] = [i === 0, i === seen.length - 1];
    const height = (box.bottom - box.top) / scale;
    const toNext = last ? leading : (seen[i + 1]!.bottom - box.bottom) / scale;
    const isLowest = last && floor - box.bottom < (leading * scale) / 2;
    const beyond = isLowest ? ((nextTo(around)?.top ?? Infinity) - box.bottom) / scale - CLEAR : 0;
    return {
      left: (box.left - base.left) / scale + ((toLeft ? last : first) ? padding.left : 0),
      right: (box.right - base.left) / scale - ((toLeft ? first : last) ? padding.right : 0),
      top: (box.bottom - base.top) / scale - thick,
      bottom: (box.bottom - base.top) / scale,
      room: Math.max(beyond, roomBelow(type, toNext, height - padding.top - padding.below, padding.below)),
    };
  });
  return {
    lines,
    type,
    from: { x: base.left, y: base.top },
    scale,
    placeOf({ clientX, clientY }) {
      const line = nearestLine(seen, clientY);
      const { left, right } = lines[line]!;
      return { line, x: Math.min(right, Math.max(left, (clientX - base.left) / scale)) - left };
    },
  };
}
