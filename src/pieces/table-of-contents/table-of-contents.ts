import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export const defaults = {
  /** A selector for the container whose headings are the list and whose words are counted. Empty takes the list in the markup. */
  from: "",
  headings: "h2, h3",
  /** An adult reading something that is not hard: the usual figure, written down once. */
  wordsPerMinute: 230,
};

/** Where the words are counted from: a reader is "at" the last of these that has reached the reading line. */
const BLOCKS = "p, li, h1, h2, h3, h4, h5, h6, pre, blockquote, td, th, dd, dt, figcaption, div";
const UNITS = "h1, h2, h3, h4, h5, h6, p, li, pre, blockquote";

export const wordsOf = (text: string): number => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

/** Says nothing when there is nothing to say, and never a time it did not count. */
export function minutesLeft(words: number, wordsPerMinute: number): string {
  if (!(words > 0) || !(wordsPerMinute > 0)) return "";
  const minutes = Math.round(words / wordsPerMinute);
  return minutes < 1 ? "Under a minute left" : `About ${minutes} min left`;
}

/**
 * The last part whose top is above the line, where `topOf(i)` is a part's top or nothing for a part with no box (`display: none`).
 * Tops rise in page order, so it is a search. A part with no box says nothing: the search looks at the nearest one before it.
 */
export function lastAbove(count: number, topOf: (index: number) => number | undefined, line: number): number {
  let low = -1;
  let high = count - 1;
  while (low < high) {
    const start = (low + high + 1) >> 1;
    let middle = start;
    let top = topOf(middle);
    while (top === undefined && middle > low + 1) top = topOf(--middle);
    if (top === undefined) low = start; // none of them has a box
    else if (top < line) low = middle;
    else high = middle - 1;
  }
  while (low >= 0 && topOf(low) === undefined) low--;
  return low;
}

export const slugOf = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "section";

/**
 * The list of a long page, with the one you are reading marked, and the minutes left from the words that are really there.
 * It watches the headings with one IntersectionObserver: nothing runs on a scroll, and no frame asks the page for a size.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const doc = root.ownerDocument;
  const view = doc.defaultView!;
  const make = <Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className?: string): HTMLElementTagNameMap[Tag] => {
    const element = doc.createElement(tag);
    if (className) element.className = className;
    return element;
  };
  const list = root.querySelector<HTMLElement>(".xpui-table-of-contents__list")!;
  const left = root.querySelector<HTMLElement>(".xpui-table-of-contents__left")!;
  const container = options.from ? doc.querySelector<HTMLElement>(options.from) : null;

  // the page's own headings, with an id given to the ones that have none
  const given: Element[] = [];
  const written = [...list.childNodes];
  const found = container ? [...container.querySelectorAll<HTMLElement>(options.headings)].filter((heading) => heading.textContent?.trim()) : [];
  if (found.length) {
    const first = Math.min(...found.map((heading) => Number(heading.tagName.slice(1)) || 2));
    list.replaceChildren(
      ...found.map((heading) => {
        if (!heading.id) {
          const base = slugOf(heading.textContent!);
          let id = base;
          for (let n = 2; doc.getElementById(id); n++) id = `${base}-${n}`;
          heading.id = id;
          given.push(heading);
        }
        const item = make("li");
        const link = make("a");
        link.href = `#${heading.id}`;
        link.textContent = heading.textContent!.trim();
        item.append(link);
        item.setAttribute("data-xpui-depth", String(Math.max(0, (Number(heading.tagName.slice(1)) || 2) - first)));
        return item;
      }),
    );
  }

  const links = [...list.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
  const linkOf = new Map<Element, number>();
  links.forEach((link, index) => {
    const target = doc.getElementById(link.getAttribute("href")!.slice(1));
    if (target && !linkOf.has(target)) linkOf.set(target, index);
  });
  const watched = new Set<Element>([...linkOf.keys(), ...(container?.querySelectorAll(UNITS) ?? [])]);
  const order = [...watched].sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1));
  // for each place in the page: the last chapter at or before it, and the last of the container's own parts
  let chapter = -1;
  let part = -1;
  const chapterAt = order.map((element) => (chapter = linkOf.get(element) ?? chapter));
  const partAt = order.map((element, index) => (part = container?.contains(element) ? index : part));

  // the slice: one mark in the accent that glides to the part being read, the only thing here that is not ink
  const slice = make("span", "xpui-table-of-contents__slice");
  slice.setAttribute("aria-hidden", "true");
  root.append(slice);
  const glide = createSprings({ root, motion, signal }, { y: 0, h: 0, on: 0 }, (now) => {
    for (const [name, value] of Object.entries(now)) root.style.setProperty(`--xpui-table-of-contents-${name}`, String(value));
  });

  let current = -2;
  let key = "";
  function place(index: number): void {
    const link = links[index];
    if (!link) return void glide.to({ on: 0 }, springs.turn);
    const box = { y: link.offsetTop, h: link.offsetHeight };
    if (glide.now.on === 0) glide.set(box);
    glide.to({ ...box, on: 1 }, springs.sheet);
  }

  /** Where the reading line has got: about nine reads, made when the observer says a part crossed it (or a scroll ended), never on a frame. */
  const reading = (): number => lastAbove(order.length, (index) => order[index]!.getClientRects()[0]?.top, view.innerHeight * 0.35);

  /** The words a reader can see, from the start of `start` to the end of the container: no script, style or noscript, and nothing with no box. */
  function wordsAfter(start: Element): number {
    const walk = doc.createTreeWalker(container!, 4); // text only
    walk.currentNode = start;
    let text = "";
    let block: Element | null = null;
    for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
      const parent = node.parentElement!;
      if (parent.closest("script, style, noscript, template") || !parent.getClientRects().length) continue;
      const own = parent.closest(BLOCKS);
      text += (own !== block ? " " : "") + node.data;
      block = own;
    }
    return wordsOf(text);
  }

  function highlight(index: number): void {
    if (index === current) return;
    links.forEach((one, i) => (i === index ? one.setAttribute("aria-current", "location") : one.removeAttribute("aria-current")));
    current = index;
    place(index);
  }

  function settle(): void {
    if (!order.length) return;
    const last = reading();
    let link = chapterAt[last] ?? -1;
    const atEnd = view.scrollY > 0 && view.innerHeight + view.scrollY >= doc.documentElement.scrollHeight - 2;
    if (atEnd && links.length) link = links.length - 1; // the last part may be too short to ever reach the line
    const now = `${link}/${atEnd ? "end" : last}`;
    if (now === key) return;
    key = now;
    highlight(link);
    let text = "";
    if (container && !atEnd) {
      const start = order[partAt[last] ?? -1] ?? container;
      text = minutesLeft(wordsAfter(start), options.wordsPerMinute);
    }
    left.textContent = text;
    left.hidden = !text;
  }

  // a part crossing the reading line (the upper third of the window) is the one thing that can change what is marked
  const sight = new view.IntersectionObserver(settle, { rootMargin: "0px 0px -65% 0px" });
  for (const element of order) sight.observe(element);
  view.addEventListener("scrollend", settle, { signal });

  // another width wraps the words differently, so the slice is measured again where it stands
  const sizes = new view.ResizeObserver(() => {
    const link = links[current];
    if (link) glide.set({ y: link.offsetTop, h: link.offsetHeight });
  });
  sizes.observe(list);

  signal.addEventListener("abort", () => {
    sight.disconnect();
    sizes.disconnect();
    slice.remove();
    list.replaceChildren(...written);
    for (const heading of given) heading.removeAttribute("id");
    for (const link of links) link.removeAttribute("aria-current");
    left.textContent = "";
    left.hidden = true;
    for (const name of ["y", "h", "on"]) root.style.removeProperty(`--xpui-table-of-contents-${name}`);
    if (!root.getAttribute("style")) root.removeAttribute("style");
  });

  return {
    /** For paged readers without document headings. A scrolling article owns its own position. */
    show(index: number): void {
      if (!signal.aborted && !order.length && links[index]) highlight(index);
    },
  };
});
