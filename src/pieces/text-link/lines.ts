import { pointIn } from "../../behaviours/point.ts";
import { standsAt, type Cut, type Line, type Place, type Shape } from "./movement.ts";

/** What is laid over the link while it is touched: for every line of words the line under them, and a block. */
export interface Lines extends Shape {
  readonly blocks: readonly HTMLElement[];
  /** Whether it still lies on the words: they may have been broken again since. */
  fits(): boolean;
  placeOf(point: { readonly clientX: number; readonly clientY: number }): Place;
  draw(cuts: readonly (Cut | undefined)[]): void;
  remove(): void;
}

export interface Box {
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

/** Where the character right beside a link in the text around it stands, or nothing where a space or the edge of that text is. */
export function besideOf(link: Node, way: "previousSibling" | "nextSibling"): Box | undefined {
  for (let at: Node = link; ; ) {
    const next = at[way];
    if (next) {
      if (next.nodeType !== 8 /* comment */ && next.textContent) return characterOf(next, way === "nextSibling");
      at = next;
    } else {
      const around = at.parentElement;
      const display = around && around.ownerDocument.defaultView?.getComputedStyle(around).display;
      if (display !== "inline") return undefined;
      at = around!;
    }
  }
}

/** The first or the last one in there. */
function characterOf(node: Node, first: boolean): Box | undefined {
  let at = node;
  for (let inner: Node | null = node; inner; inner = first ? at.firstChild : at.lastChild) at = inner;
  const text = at.textContent ?? "";
  const i = first ? 0 : text.length - 1;
  if (at.nodeType !== 3 /* text */ || !/\S/.test(text.charAt(i))) return undefined;
  const letter = at.ownerDocument!.createRange();
  letter.setStart(at, i);
  letter.setEnd(at, i + 1);
  return letter.getBoundingClientRect();
}

/**
 * Whether something stands right beside a line of the link, on its left and on its right. It is looked at and not reckoned:
 * after Latin words in a text that runs to the left, a comma is on either side of them.
 */
export function sidesOf(line: Box, beside: readonly (Box | undefined)[]): readonly [left: boolean, right: boolean] {
  const stands = (isLeft: boolean): boolean =>
    beside.some((one) => one && middle(one) > line.top && middle(one) < line.bottom && one.left < line.left === isLeft);
  return [stands(true), stands(false)];
}

/** How far a block goes past the words on one side: up to the next word, and hardly at all where a comma or a bracket stands. */
export const reachOf = (type: number, beside: boolean): number => (beside ? type / 20 : Math.min(5, (type * 3) / 16));

/** What is seen of the line and of the block, as two clip-paths. */
export function clipsOf(cut: Cut | undefined, width: number): readonly [rule: string, block: string] {
  if (!cut) return ["none", "inset(100% 0 0)"];
  const { from, to, tall, gap } = cut;
  const [a, b] = [`${Math.max(0, from - gap)}px`, `${Math.min(width, Math.max(0, to + gap))}px`];
  return [
    `polygon(0 0, ${a} 0, ${a} 100%, ${b} 100%, ${b} 0, 100% 0, 100% 100%, 0 100%)`,
    `inset(calc(100% - ${tall}px) ${width - to}px 0 ${from}px round ${Math.min(4, tall / 2)}px)`,
  ];
}

/** A line that ends here may have broken a word, and then the browser drew a hyphen that is not in the text. */
const IN_A_WORD = /[\p{L}­]$/u;
const HYPHEN = "-";

/** What stands on each line, with the elements inside the link kept: the browser is asked where it broke the words. */
function contentOf(words: HTMLElement, lines: readonly Box[]): DocumentFragment[] {
  const page = words.ownerDocument;
  const letter = page.createRange();
  const breaks: (readonly [Node, number])[] = [[words, 0]];
  const texts = page.createTreeWalker(words, 4 /* text */);
  while (lines.length > 1 && texts.nextNode()) {
    const text = texts.currentNode as Text;
    for (let i = 0; i < text.length; i++) {
      letter.setStart(text, i);
      letter.setEnd(text, i + 1);
      const box = [...letter.getClientRects()].at(-1); // after a hyphen it also counts as the end of the line above
      if (box && box.width > 0 && nearestLine(lines, middle(box)) === breaks.length) breaks.push([text, i]);
    }
  }
  return breaks.map((start, line) => {
    const part = page.createRange();
    part.setStart(...start);
    part.setEnd(...(breaks[line + 1] ?? [words, words.childNodes.length]));
    const content = part.cloneContents();
    for (const copied of content.querySelectorAll("[id]")) copied.removeAttribute("id");
    return content;
  });
}

/** `before` and `after` are what stands right beside the link in the text. */
export function layLines(link: HTMLElement, words: HTMLElement, before?: Box, after?: Box): Lines {
  const page = link.ownerDocument;
  const add = (kind: string, parent: HTMLElement): HTMLElement => {
    const part = page.createElement("span");
    part.className = `xpui-text-link__${kind}`;
    return parent.appendChild(part);
  };
  const { fontSize, direction } = page.defaultView!.getComputedStyle(words);
  const type = parseFloat(fontSize);
  const toLeft = direction === "rtl";

  const seen = linesOf(words.getClientRects());
  const contents = contentOf(words, seen);
  const layer = add("lines", link);
  layer.ariaHidden = "true";
  // a page can scale or zoom what is around the link. Boxes are read in px of the screen and written in px of the link. The layer has
  // no size and hides what is in it meanwhile, or a phone would make room for the ruler and scroll. The ruler is this long because the
  // size of an element is told in whole px: from the words themselves the scale would be off
  const ruler = add("ruler", layer);
  layer.style.overflow = "hidden";
  Object.assign(ruler.style, { position: "absolute", left: "0", top: "0", width: "1000px", height: "1000px" });
  const own = ({ left, right, top, bottom }: Box): Box => {
    const [from, to] = [pointIn(ruler, { clientX: left, clientY: top }), pointIn(ruler, { clientX: right, clientY: bottom })];
    return { left: from.x, right: to.x, top: from.y, bottom: to.y };
  };

  const boxes = seen.map(own);
  const parts = boxes.map(({ left, right, top, bottom }, i) => {
    const rule = add("rule", layer);
    const block = add("block", layer);
    const copy = add("copy", block);
    copy.append(contents[i] ?? "");
    if (i < boxes.length - 1 && IN_A_WORD.test(copy.textContent)) copy.append(HYPHEN);
    Object.assign(rule.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    Object.assign(block.style, { left: `${left}px`, top: `${bottom}px`, width: `${right - left}px` });
    return { rule, block, copy, width: right - left };
  });
  const widthOf = (copy: HTMLElement): number => {
    const { left, right } = own(copy.getBoundingClientRect());
    return right - left;
  };
  // a word can also be broken without one, where nothing else fits
  const tooWide = parts.map(({ copy, width }) => widthOf(copy) > width + 1);
  parts.forEach(({ copy }, i) => tooWide[i] && copy.lastChild?.textContent === HYPHEN && copy.lastChild.remove());
  // the same words in the same type, so they are as wide, unless the column is set to both edges
  const spread = parts.map(({ copy, width }) => {
    const spaces = copy.textContent.trim().split(/\s+/).length - 1;
    const missing = width - widthOf(copy);
    return spaces > 0 && Math.abs(missing) > 0.5 ? missing / spaces : 0;
  });
  parts.forEach(({ copy }, i) => spread[i] && (copy.style.wordSpacing = `${spread[i]}px`));
  const lies = parts.map(({ copy }) => own(copy.getBoundingClientRect()));
  parts.forEach(({ copy }, i) => {
    copy.style.left = `${boxes[i]!.left - lies[i]!.left}px`;
    copy.style.top = `${boxes[i]!.bottom - lies[i]!.bottom}px`;
  });

  const tall = parts[0] ? own(parts[0].block.getBoundingClientRect()) : { top: 0, bottom: 0 };
  ruler.remove();
  layer.style.overflow = "";
  const now = (): DOMRect[] => parts.map(({ rule }) => rule.getBoundingClientRect());
  return {
    lines: parts.map(({ width }, i): Line => {
      const [left, right] = sidesOf(seen[i]!, [i === 0 ? before : undefined, i === parts.length - 1 ? after : undefined]);
      return { width, left: reachOf(type, left), right: reachOf(type, right) };
    }),
    type,
    tall: tall.bottom - tall.top,
    toLeft,
    blocks: parts.map(({ block }) => block),
    fits() {
      const [boxes, rules] = [linesOf(words.getClientRects()), now()];
      const close = (a: number, b: number): boolean => Math.abs(a - b) < 1;
      return boxes.length === rules.length && boxes.every((box, i) => close(box.left, rules[i]!.left) && close(box.right, rules[i]!.right) && close(box.bottom, rules[i]!.bottom));
    },
    placeOf({ clientX, clientY }) {
      const line = nearestLine(now(), clientY);
      return { line, x: pointIn(parts[line]!.rule, { clientX, clientY }).x };
    },
    draw(cuts) {
      parts.forEach(({ rule, block, width }, i) => {
        const cut = cuts[i];
        [rule.style.clipPath, block.style.clipPath] = clipsOf(cut, width) as [string, string];
        // a low piece only touches the tails of letters, and those stay in the ink of the text
        block.style.color = cut && cut.tall > standsAt(type) ? "" : "inherit";
      });
    },
    remove: () => layer.remove(),
  };
}
