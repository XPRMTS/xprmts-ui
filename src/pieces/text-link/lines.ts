import type { Cut, Shape } from "./movement.ts";

/** A block goes this far past its words, and stops short of the next word: a space is a little over a quarter of the type. */
const besideOf = (type: number): number => Math.min(5, type / 4);

/** What is laid over the link while it is touched: for every line of words the line under them, and a block. */
export interface Lines extends Shape {
  readonly blocks: readonly HTMLElement[];
  /** Which line is under a point, and where its left end is on the screen. */
  at(y: number): { readonly line: number; readonly left: number };
  draw(cuts: readonly (Cut | undefined)[]): void;
  remove(): void;
}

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

/** A line that ends here may have broken a word, and then the browser drew a hyphen that is not in the text. */
const IN_A_WORD = /[\p{L}\u00ad]$/u;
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

export function layLines(root: HTMLElement, words: HTMLElement): Lines {
  const page = root.ownerDocument;
  const add = (kind: string, parent: HTMLElement): HTMLElement => {
    const part = page.createElement("span");
    part.className = `xpui-text-link__${kind}`;
    return parent.appendChild(part);
  };

  const type = page.defaultView!.getComputedStyle(words);
  const beside = besideOf(parseFloat(type.fontSize));
  const boxes = linesOf(words.getClientRects());
  const contents = contentOf(words, boxes);
  const layer = add("lines", root);
  layer.ariaHidden = "true";
  const from = layer.getBoundingClientRect();
  const parts = boxes.map(({ left, right, top, bottom }, i) => {
    const rule = add("rule", layer);
    const block = add("block", layer);
    const copy = add("copy", block);
    copy.append(contents[i] ?? "");
    const hyphen = i < boxes.length - 1 && IN_A_WORD.test(copy.textContent) ? HYPHEN : "";
    copy.append(hyphen);
    Object.assign(rule.style, { left: `${left - from.left}px`, top: `${top - from.top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    Object.assign(block.style, { left: `${left - from.left - beside}px`, top: `${bottom - from.top}px`, width: `${right - left + 2 * beside}px` });
    return { rule, block, copy };
  });
  // a word can also be broken without one, where nothing else fits
  const tooWide = parts.map(({ copy }, i) => copy.getBoundingClientRect().width > boxes[i]!.right - boxes[i]!.left + 1);
  parts.forEach(({ copy }, i) => tooWide[i] && copy.lastChild?.textContent === HYPHEN && copy.lastChild.remove());
  // the same words in the same type, so they are as wide, unless the column is set to both edges
  const spread = parts.map(({ copy }, i) => {
    const spaces = copy.textContent.trim().split(/\s+/).length - 1;
    const missing = boxes[i]!.right - boxes[i]!.left - copy.getBoundingClientRect().width;
    return spaces > 0 && Math.abs(missing) > 0.5 ? missing / spaces : 0;
  });
  parts.forEach(({ copy }, i) => spread[i] && (copy.style.wordSpacing = `${spread[i]}px`));
  const lies = parts.map(({ copy }) => copy.getBoundingClientRect());
  parts.forEach(({ copy }, i) => {
    copy.style.left = `${boxes[i]!.left - lies[i]!.left}px`;
    copy.style.top = `${boxes[i]!.bottom - lies[i]!.bottom}px`;
  });

  return {
    widths: boxes.map(({ left, right }) => right - left),
    tall: parts[0]?.block.offsetHeight ?? 0,
    toLeft: type.direction === "rtl",
    beside,
    blocks: parts.map(({ block }) => block),
    at(y) {
      const now = parts.map(({ rule }) => rule.getBoundingClientRect());
      const line = nearestLine(now, y);
      return { line, left: now[line]!.left };
    },
    draw(cuts) {
      parts.forEach(({ rule, block }, i) => {
        const cut = cuts[i];
        if (!cut) {
          rule.style.clipPath = "none";
          block.style.clipPath = "inset(100% 0 0)";
          return;
        }
        const { from, to, tall, gap } = cut;
        const [a, b] = [`${Math.max(0, from - gap)}px`, `min(100%, ${Math.max(0, to + gap)}px)`];
        rule.style.clipPath = `polygon(0 0, ${a} 0, ${a} 100%, ${b} 100%, ${b} 0, 100% 0, 100% 100%, 0 100%)`;
        block.style.clipPath = `inset(calc(100% - ${tall}px) calc(100% - ${to + beside}px) 0 ${from + beside}px round ${Math.min(4, tall / 2)}px)`;
      });
    },
    remove: () => layer.remove(),
  };
}
