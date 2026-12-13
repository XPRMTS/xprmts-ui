import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { readCss } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakePage } from "../../../test/support/page.ts";
import { html, render } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { coverage, drop, type Corner } from "./drop.ts";
import { linesOf, measureLines, nearestLine, roomBelow } from "./lines.ts";
import { textLinkMarkup } from "./markup.ts";
import { piece } from "./piece.ts";
import { lineShape, type SeenLine } from "./swelling.ts";
import { mount } from "./text-link.ts";

const sheet = readCss(readFileSync(new URL("text-link.css", import.meta.url), "utf8"));

let page: FakePage;
let own: EventTarget;

/** An element that can be put in and taken out, and that answers where it is. */
class Part extends FakeElement {
  readonly inside: Part[] = [];
  className = "";
  textContent = "";
  box = { left: 0, top: 0, right: 1000, bottom: 0, width: 1000, height: 0 };
  holder: Part | undefined;
  get isConnected(): boolean {
    return this.holder !== undefined;
  }
  append(part: Part): void {
    part.holder = this;
    this.inside.push(part);
    Watcher.hear(this, { addedNodes: [part] });
  }
  override closest(selector: string): FakeElement | null {
    if (!selector.startsWith(".")) return super.closest(selector);
    return this.className === selector.slice(1) ? this : (this.holder?.closest(selector) ?? null);
  }
  contains(part: unknown): boolean {
    return part === this || (part as { parentElement?: unknown }).parentElement === this || this.inside.some((one) => one.contains(part));
  }
  remove(): void {
    const { holder } = this;
    this.holder = undefined;
    if (!holder) return;
    holder.inside.splice(holder.inside.indexOf(this), 1);
    Watcher.hear(holder, { removedNodes: [this] });
  }
  getBoundingClientRect(): object {
    return this.box;
  }
}

/** What was put into it last: the share of each pixel. */
class Canvas extends Part {
  width = 0;
  height = 0;
  shares: number[] = [];
  fills = 0;
  color = "";
  getContext(): object {
    const canvas = this;
    return {
      createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }),
      putImageData: ({ data }: { data: Uint8ClampedArray }) => void (canvas.shares = Array.from({ length: data.length / 4 }, (_, i) => data[i * 4 + 3]! / 255)),
      set fillStyle(color: string) {
        canvas.color = color;
      },
      fillRect: () => void canvas.fills++,
    };
  }
  /** How thick the line is where it is thickest. */
  get deepest(): number {
    return Math.max(...Array.from({ length: this.width }, (_, x) => this.shares.reduce((sum, share, i) => (i % this.width === x ? sum + share : sum), 0)));
  }
}

/** What watches the page. It is told when a test says so, as a browser tells it once the script is done. */
class Watcher {
  static readonly all = new Set<Watcher>();
  readonly tell: (changes: object[]) => void;
  on: Part | undefined;
  readonly sizes: Part[] = [];
  changes: object[] = [];
  constructor(tell: (changes: object[]) => void) {
    this.tell = tell;
  }
  static hear(target: object, change: object): void {
    for (const watcher of Watcher.all) {
      if (!(watcher instanceof Sizes) && watcher.on?.contains(target)) watcher.changes.push({ target, addedNodes: [], removedNodes: [], ...change });
    }
  }
  /** How many times one was told, until there was nothing more to tell. */
  static run(most = 100): number {
    let told = 0;
    for (let next; told < most && (next = [...Watcher.all].find(({ changes }) => changes.length > 0)); told++) next.tell(next.changes.splice(0));
    return told;
  }
  observe(on: Part): void {
    this.on = on;
    this.sizes.push(on);
    Watcher.all.add(this);
  }
  disconnect(): void {
    this.changes = [];
    Watcher.all.delete(this);
  }
}
class Sizes extends Watcher {}
const tellSizes = (): void => [...Watcher.all].forEach((watcher) => watcher instanceof Sizes && watcher.tell([]));
/** These words have changed. */
const tellText = (words: FakeElement): void => {
  Watcher.hear(words, { addedNodes: [new Part(own as never)] });
  Watcher.run();
};

const TYPE = { fontSize: "16px", lineHeight: "27px", direction: "ltr", display: "block", paddingLeft: "1px", paddingRight: "1px", paddingTop: "4px", paddingBottom: "3.12px", color: "red" };

function freshPage(): void {
  page = openPage();
  const document = page.html.ownerDocument;
  own = Object.assign(new EventTarget(), document, { createElement: (name: string) => new (name === "canvas" ? Canvas : Part)(own as unknown as typeof document) });
  Object.assign(document.defaultView!, { addEventListener: () => {}, getComputedStyle: () => TYPE, MutationObserver: Watcher, ResizeObserver: Sizes });
  Watcher.all.clear();
}
beforeEach(() => {
  freshPage();
  mock.timers.enable({ apis: ["setTimeout"] });
});
afterEach(() => mock.timers.reset());

const markup = (values: Record<string, string>): string => render(piece, values, "html");
/** What a screen reader gets: all the text that is not inside the hidden drawing. */
const name = (text: string): string => text.match(/<a [\s\S]*<\/a>/)![0].replace(/<span[^>]*aria-hidden[\s\S]*?<\/svg><\/span>/g, "").replace(/<[^>]+>/g, "");

/** A link over lines of these widths, 27px apart, the first one at 0 0. */
function open(...widths: number[]) {
  const root = Object.assign(new Part(own as never, {}, page.html), { matches: () => false, box: { left: 0, top: 0, right: 300, bottom: 1000, width: 300, height: 1000 } });
  const boxes = widths.map((width, i) => ({ left: 0, right: width, top: i * 27, bottom: i * 27 + 27 }));
  if (widths.length > 0) root.children[".xpui-text-link__words"] = Object.assign(new Part(own as never), { parentElement: root, getClientRects: () => boxes });
  const copy = mount(asRoot(root));
  const tell = (type: string, more: object, on: EventTarget = root): void => {
    on.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, ...more }));
  };
  const at = (clientX: number, clientY: number, more = {}): void => tell("pointermove", { clientX, clientY, buttons: 0, ...more });
  const canvases = (): Canvas[] => (root.inside[0]?.inside ?? []).filter((part) => part instanceof Canvas);
  /** How thick each line is at its thickest, or nothing where none is drawn. */
  const seen = (): number[] => canvases().map(({ deepest }) => deepest);
  return { root, copy, tell, at, canvases, seen, state: () => root.getAttribute("data-xpui-state") };
}

test("it is a link with a place to go, without any script, and only leaving the site is said", () => {
  assert.match(markup({}), /<a class="xpui-text-link"[^>]* href="#/);
  assert.equal(name(markup({})), "change the address");
  assert.match(markup({ leads: "away" }), /<a [^>]* href="https:/);
  assert.match(name(markup({ leads: "away" })), /, leaves this site$/);
});

test("the arrow is hidden from a screen reader and cannot fall to a line of its own", () => {
  assert.match(markup({ place: "alone" }), /<\/span><span [^>]*aria-hidden="true">&NoBreak;<svg/);
});

test("the words may hold other elements", () => {
  const words = html`read <code>a &lt; b</code>`;
  assert.match(textLinkMarkup(html`class="xpui-text-link"`, { words, href: "#", leads: "here" }).toString(), /__words">read <code>a &lt; b<\/code><\/span>/);
});

test("a press raises the block and lets it sink, with mouse, finger and Enter", () => {
  const { root, tell, state } = open();
  assert.equal(state(), "rest");
  tell("pointerdown", {});
  assert.equal(state(), "held");
  mock.timers.tick(200);
  const now = performance.now();
  mock.method(performance, "now", () => now + 200);
  tell("pointerup", {}, own);
  assert.equal(state(), "rest");
  mock.restoreAll();
  root.dispatchEvent(Object.defineProperty(Object.assign(new Event("keydown"), { key: "Enter", repeat: false }), "target", { value: root }));
  assert.equal(state(), "held");
});

test("a short tap is seen, and a finger that scrolls away shows nothing", () => {
  const { tell, state } = open();
  tell("pointerdown", { pointerType: "touch" });
  assert.equal(state(), "rest", "it may be about to scroll");
  tell("pointercancel", { pointerType: "touch" }, own);
  mock.timers.tick(500);
  assert.equal(state(), "rest");
  tell("pointerdown", { pointerType: "touch" });
  tell("pointerup", { pointerType: "touch" }, own);
  assert.equal(state(), "held", "let go already, and still seen");
  mock.timers.tick(500);
  assert.equal(state(), "rest");
});


const LINE: SeenLine = { width: 140, thick: 2, room: 100, fine: 1 };
const FULL = { tail: 70, at: 70, up: 1, given: 1 };
/** The lower edge, from left to right. */
const lowerOf = (shape: readonly Corner[]): Corner[] => shape.slice(2).reverse();
const lowest = (shape: readonly Corner[]): number => Math.max(...shape.map(([, y]) => y));

test("each pixel has the share of the shape that lies in it", () => {
  const shares = [...coverage([[[0, 0], [3, 0], [3, 1], [1, 2], [0, 2]]], 3, 2)].map((share) => Number(share.toFixed(3)));
  assert.deepEqual(shares, [1, 1, 1, 1, 0.75, 0.25]);
  assert.deepEqual([...coverage([[[0.5, 0.5], [0.5, 1.5], [1.5, 1.5], [1.5, 0.5]]], 2, 2)], [0.25, 0.25, 0.25, 0.25], "also the other way round");
  const circle = Array.from({ length: 400 }, (_, i): Corner => [10 + 9 * Math.cos((i / 200) * Math.PI), 10 + 9 * Math.sin((i / 200) * Math.PI)]);
  assert.ok(Math.abs(coverage([circle], 20, 20).reduce((sum, share) => sum + share) - Math.PI * 81) < 0.05);
});

test("line and drop are one shape: its upper edge is one row of pixels, and at rest it is the whole line", () => {
  for (const swelling of [FULL, { ...FULL, at: 3 }, { ...FULL, tail: 20, up: 0.4, given: 0.4 }]) {
    const shape = lineShape(LINE, 16, swelling);
    assert.deepEqual(shape.slice(0, 2), [[0, 0], [140, 0]]);
    assert.ok(coverage([shape], 140, 8).slice(0, 140).every((share) => share === 1), "its first row is full from end to end");
  }
  assert.ok(lowerOf(lineShape(LINE, 16, { ...FULL, up: 0, given: 0 })).every(([, y]) => y === 2));
});

test("the lower edge has no corner, no straight piece and no step", () => {
  for (const [fine, swelling] of [[1, FULL], [1, { ...FULL, at: 5, tail: 5 }], [1, { ...FULL, at: 90, tail: 50 }], [1.5, FULL], [2, FULL]] as const) {
    const line = { width: 140 * fine, thick: 2 * fine, room: 100, fine };
    const heights = lowerOf(lineShape(line, 16, swelling)).map(([, y]) => y);
    const slopes = heights.slice(1).map((y, i) => y - heights[i]!);
    const bends = slopes.slice(1).map((slope, i) => Math.abs(slope - slopes[i]!));
    assert.ok(Math.max(...bends) < 0.08, `it bends by less than a twelfth of a pixel from one to the next: ${Math.max(...bends)}`);
    assert.equal(slopes.slice(1).filter((slope, i) => slope < -1e-9 && slopes[i]! > 1e-9 || slope > 1e-9 && slopes[i]! < -1e-9).length, 1, "down once and up once");
    // what one sees: from one column to the next the colour changes by as much as the edge falls, never by a whole pixel
    const shares = coverage([lineShape(line, 16, swelling)], line.width, 20);
    const columns = Array.from({ length: line.width }, (_, x) => Array.from({ length: 20 }, (_, y) => shares[y * line.width + x]!));
    columns.slice(1).forEach((column, i) => column.forEach((share, y) => assert.ok(Math.abs(share - columns[i]![y]!) < 0.5, `${fine}: ${i} ${y}`)));
  }
  assert.deepEqual([drop(0), drop(1), drop(-1), drop(3)], [1, 0, 0, 0]);
});

test("the drop is thickest where one points, runs out inside the line and keeps off the line below", () => {
  const thickest = (shape: readonly Corner[]): number => shape.reduce((most, at) => (at[1] > most[1] ? at : most))[0];
  assert.equal(thickest(lineShape(LINE, 16, FULL)), 70);
  assert.equal(lowest(lineShape(LINE, 16, FULL)), 7.5, "2px of line and 5.5 more");
  for (const width of [12, 30, 140, 600]) {
    for (const at of [-50, 0, 0.4 * width, width, 900]) {
      const lower = lowerOf(lineShape({ ...LINE, width }, 16, { ...FULL, at, tail: at }));
      assert.deepEqual([lower[0]![1], lower.at(-1)![1]], [1, 1], `${width} wide, at ${at}: it has run out at both ends`);
      assert.ok(lower.every(([x, y]) => x >= 0 && x <= width && Number.isFinite(y)));
    }
  }
  assert.equal(lowest(lineShape({ ...LINE, room: 2 }, 16, FULL)), 4);
  assert.equal(lowest(lineShape({ ...LINE, room: 0 }, 16, FULL)), 2, "no room at all: the line alone");
});

test("it reaches back to where it was", () => {
  const heights = lowerOf(lineShape({ ...LINE, width: 400 }, 16, { ...FULL, at: 220, tail: 180 })).map(([, y]) => y);
  assert.ok(heights[220 - 60]! > 1.5 && heights[220 + 60]! === 1);
});

test("it is larger in larger type, and narrower on a short link", () => {
  const widthOf = (width: number, type: number): number => lowerOf(lineShape({ ...LINE, width }, type, { ...FULL, at: width / 2, tail: width / 2 })).filter(([, y]) => y > 1.01).length;
  assert.ok(lowest(lineShape({ ...LINE, width: 600 }, 40, { ...FULL, at: 300, tail: 300 })) > 11);
  assert.ok(widthOf(600, 40) > widthOf(600, 16));
  assert.ok(widthOf(60, 16) < 50);
});

test("one box for each line, also where the words run both ways", () => {
  const box = (left: number, right: number, top: number) => ({ left, right, top, bottom: top + 20 });
  const lines = linesOf([box(90, 90, 0), box(60, 100, 0), box(10, 60, 1), box(0, 80, 27)]);
  assert.deepEqual(lines.map(({ left, right }) => [left, right]), [[10, 100], [0, 80]]);
  assert.deepEqual([5, 24.5, 400].map((y) => nearestLine(lines, y)), [0, 1, 1]);
});

test("in tight type there is less room below, and never less than none", () => {
  assert.ok(roomBelow(16, 27, 20, 3.1) > 5);
  assert.ok(Math.abs(roomBelow(16, 24, 20, 3.1) - 2.6) < 0.1);
  assert.equal(roomBelow(40, 43, 48, 7.8), 0);
});

test("in a page that is scaled it counts in the link's own pixels, and at an angle it does not try", () => {
  const { root } = open(140);
  const words = root.children[".xpui-text-link__words"] as unknown as HTMLElement;
  const layer = (box: object): HTMLElement => {
    const made = new Part(own as never);
    Object.assign(made, { ownerDocument: { createElement: () => Object.assign(new Part(own as never), { box }) } });
    return made as unknown as HTMLElement;
  };
  const twice = measureLines(words, layer({ left: 0, top: 0, width: 2000, height: 0 }))!;
  assert.deepEqual([twice.lines[0]!.left, twice.lines[0]!.right], [1, 69]);
  assert.deepEqual(twice.placeOf({ clientX: 80, clientY: 10 }), { line: 0, x: 39 });
  assert.equal(measureLines(words, layer({ left: 0, top: 0, width: 990, height: 139 })), undefined);
});

test("the line swells where a mouse points, sinks on that line and grows on the next, and at rest nothing is left", () => {
  const { root, at, tell, seen, state } = open(140, 200);
  at(40, 12);
  assert.equal(state(), "over");
  page.frames(60);
  assert.ok(seen()[0]! > 7);
  assert.ok(Math.abs(seen()[1]! - 1) < 0.01, "the other line gives as well");
  at(60, 40);
  page.frames(5);
  assert.ok(seen()[0]! > 2.5 && seen()[1]! > 2.5, "one goes back while the other comes");
  page.frames(60);
  assert.ok(Math.abs(seen()[0]! - 1) < 0.02);
  assert.ok(seen()[1]! > 7);
  tell("pointerleave", {});
  assert.equal(state(), "left");
  page.frames(80);
  assert.equal(state(), "rest");
  assert.equal(root.inside.length, 0);
  assert.equal(root.getAttribute("data-xpui-drawn"), null);
  assert.equal(page.waiting(), 0);
});

test("the module takes the line over as it was, gives it back as it was, and draws nothing while the pointer stands still", () => {
  const { root, at, tell, canvases } = open(140.4, 200);
  at(40, 12);
  assert.equal(root.getAttribute("data-xpui-drawn"), "");
  const own = sheet.declarations.find(({ property, rule }) => property === "background-image" && rule.prelude.includes("data-xpui-drawn"));
  assert.match(own!.value, /, none$/, "and the stylesheet's is gone");
  const [first] = canvases();
  const { left, top, width } = first!.style as unknown as Record<string, string>;
  assert.deepEqual([left, top, width, first!.width], ["1px", "25px", "139px", 139], "on whole pixels");
  assert.deepEqual([...new Set(first!.shares.slice(0, 2 * 139))], [1]);
  assert.deepEqual([...new Set(first!.shares.slice(2 * 139))], [0], "before the first frame it is the line at rest");
  page.frames(90);
  assert.equal(page.waiting(), 0);
  const { fills } = first!;
  page.frames(20);
  assert.equal(first!.fills, fills);
  tell("pointerleave", {});
  let thickest = first!.deepest;
  while (root.inside.length > 0) {
    page.frames(1);
    assert.ok(Math.abs(first!.deepest - thickest) < 1, "nothing jumps on the way back");
    thickest = first!.deepest;
  }
  assert.ok(Math.abs(thickest - 2) < 0.06, `${thickest}`);
});

test("it takes the line over as the browser had cut it: at 125 % it ends within a pixel, or on the one where its box ends", () => {
  const thickAt = (fine: number): number => {
    freshPage();
    Object.assign((own as unknown as { defaultView: object }).defaultView, { devicePixelRatio: fine, getComputedStyle: () => TYPE });
    const { at, seen } = open(140);
    at(40, 12);
    return seen()[0]!;
  };
  assert.ok(Math.abs(thickAt(1) - 2) < 0.01);
  assert.ok(Math.abs(thickAt(1.1) - 2) < 0.01, "less than half a pixel is left away");
  assert.ok(Math.abs(thickAt(1.25) - 2.5) < 0.01, "more is not");
  assert.ok(Math.abs(thickAt(1.3) - 2) < 0.01, "from 32.5 to 35.1: it begins on the 33rd, and the box ends on the 35th");
  assert.ok(Math.abs(thickAt(2) - 4) < 0.01);
});

test("where the words are broken into fewer lines meanwhile, the others go", () => {
  const { root, at, canvases } = open(140, 200, 90);
  at(40, 12);
  page.frames(60);
  assert.equal(canvases().length, 3);
  (root.children[".xpui-text-link__words"] as unknown as { getClientRects: () => object[] }).getClientRects = () => [{ left: 0, right: 300, top: 0, bottom: 27 }];
  const now = performance.now();
  mock.method(performance, "now", () => now + 2000);
  at(50, 12);
  page.frames(60);
  mock.restoreAll();
  assert.deepEqual(canvases().map(({ width }) => width), [298]);
});

/** The words of a link, and how wide they are from now on. */
function wider(root: FakeElement, width: number): FakeElement {
  return Object.assign(root.children[".xpui-text-link__words"]!, { getClientRects: () => [{ left: 0, right: width, top: 0, bottom: 27 }] });
}

/** How often the words of a link are measured from now on. */
function counted(root: FakeElement): () => number {
  let asked = 0;
  const words = root.children[".xpui-text-link__words"] as unknown as { getClientRects(): object[] };
  const { getClientRects } = words;
  words.getClientRects = () => (asked++, getClientRects());
  return () => asked;
}

test("two links in one text don't wake each other: the mouse goes straight from one to the other", () => {
  const block = new Part(own as never, {}, page.html);
  const links = [open(140), open(200)] as const;
  for (const { root } of links) {
    block.append(root);
    Object.assign(root, { parentElement: block });
  }
  const inline = new Set<unknown>(links.map(({ root }) => root));
  Object.assign((own as unknown as { defaultView: object }).defaultView, { getComputedStyle: (element: unknown) => (inline.has(element) ? { ...TYPE, display: "inline" } : TYPE) });
  const [first, second] = links;
  first.at(40, 12);
  page.frames(60);
  first.tell("pointerleave", {});
  second.at(60, 12);
  assert.deepEqual([...Watcher.all].map(({ on }) => on === block), [true, true, true, true], "both watch the same text");
  const asked = links.map(({ root }) => counted(root));
  const told = Watcher.run(50);
  assert.ok(told <= 2, `each is told once of what the other has drawn, and that was ${told} times`);
  assert.deepEqual(asked.map((count) => count()), [0, 0]);
  tellText(first.root.children[".xpui-text-link__words"]!);
  assert.deepEqual(asked.map((count) => count()), [1, 1], "a real change is measured by both, once");
  page.frames(120);
  assert.deepEqual([first.state(), second.state(), page.waiting()], ["rest", "over", 0]);
});

test("whoever writes into the text, it is measured at most once in a frame, and the last change is not lost", () => {
  const { root, at, canvases } = open(140);
  at(40, 12);
  page.frames(60);
  const asked = counted(root);
  const words = root.children[".xpui-text-link__words"]!;
  for (let i = 0; i < 30; i++) tellText(words);
  assert.equal(asked(), 1);
  wider(root, 260);
  tellText(words);
  page.frames(1);
  assert.equal(canvases()[0]!.width, 258);
  page.frames(60);
  assert.equal(page.waiting(), 0);
});

test("what was still asked for as the line went back to rest is measured by nobody", () => {
  const { root, at, copy, canvases } = open(140);
  at(40, 12);
  page.frames(60);
  const words = root.children[".xpui-text-link__words"]!;
  for (let i = 0; i < 2; i++) tellText(words); // the second one waits for the next frame
  copy.reset();
  const asked = counted(root);
  page.frames(5);
  assert.deepEqual([asked(), canvases().length, Watcher.all.size, root.hasAttribute("data-xpui-drawn")], [0, 0, 0, false]);
});

test("a typeface comes under a mouse that rests, and the text around stays as large: the line is as long as the new letters", () => {
  const { root, at, tell, canvases } = open(140);
  Object.assign(root.children[".xpui-text-link__words"]!, { textContent: "the times" });
  at(40, 12);
  const letters = root.inside[0]!.inside.filter((part) => !(part instanceof Canvas));
  assert.deepEqual(letters.map(({ textContent }) => textContent), ["the times"], "the words once more, in one line and unseen");
  assert.match((letters[0]!.style as unknown as CSSStyleDeclaration).cssText, /absolute.*hidden.*nowrap.*scale: 0/);
  assert.ok([...Watcher.all].some((watcher) => watcher instanceof Sizes && watcher.sizes.includes(letters[0]!)));
  tellSizes(); // it tells what it finds first as well
  page.frames(60);
  wider(root, 90);
  tellSizes();
  assert.equal(canvases()[0]!.width, 88);

  tell("pointerleave", {});
  page.frames(120);
  const asked = counted(root);
  tellSizes();
  assert.deepEqual([asked(), root.inside.length, root.inside[0]?.inside.length ?? 0, Watcher.all.size], [0, 0, 0, 0], "at rest nothing is measured, and nothing is left");
  at(40, 12);
  assert.equal(root.inside[0]!.inside.length, 2, "and there is one of it the next time");
});

test("the words change under a mouse that rests: the line is as long as they are, at once", () => {
  const { root, at, tell, canvases } = open(140);
  at(40, 12);
  tellSizes(); // it tells what it finds first as well
  page.frames(60);
  tellText(wider(root, 260));
  assert.equal(canvases()[0]!.width, 258);
  page.frames(60);
  assert.ok(canvases()[0]!.deepest > 7, "and the drop is there");
  wider(root, 90);
  tellSizes();
  assert.equal(canvases()[0]!.width, 88, "the same where only the room around them changes");
  page.frames(1);
  tell("pointerdown", {});
  tellText(wider(root, 120));
  assert.equal(canvases()[0]!.width, 118, "and while it is pressed");
  assert.equal(root.getAttribute("data-xpui-state"), "held");
});

test("what it puts into the link itself is no change, and at rest it watches nothing", () => {
  const { root, at, tell, copy } = open(140);
  assert.equal(Watcher.all.size, 0);
  at(40, 12);
  assert.equal(Watcher.all.size, 2);
  Watcher.hear(root.children[".xpui-text-link__words"]!, { addedNodes: [new Part(own as never)] });
  Watcher.run(1);
  assert.ok([...Watcher.all].some(({ changes }) => changes.length > 0), "measuring has written into the link, and the browser tells of that too");
  const asked = counted(root);
  Watcher.run();
  page.frames(5);
  assert.equal(asked(), 0);
  tell("pointerleave", {});
  page.frames(80);
  assert.equal(Watcher.all.size, 0);
  at(40, 12);
  copy.destroy();
  assert.equal(Watcher.all.size, 0);
});

test("taken off the page while the drop hangs there, it is left with the next move anywhere else", () => {
  const { root, at, tell, state, copy } = open(140);
  at(40, 12);
  page.frames(60);
  // a move on the link reaches the page as well, one and the same
  const move = Object.assign(new Event("pointermove"), { pointerType: "mouse", clientX: 50, clientY: 12 });
  root.dispatchEvent(move);
  own.dispatchEvent(move);
  assert.equal(state(), "over");
  tell("pointermove", { clientX: 500, clientY: 400 }, own);
  assert.equal(state(), "left");
  page.frames(80);
  assert.deepEqual([state(), root.inside.length, page.waiting()], ["rest", 0, 0]);
  copy.point(0.5);
  tell("pointermove", { clientX: 500, clientY: 400 }, own);
  assert.equal(state(), "over", "shown from code, it stays");
});

test("it has the colour of the line, also when that changes meanwhile", () => {
  const { at, canvases } = open(140);
  at(40, 12);
  assert.equal(canvases()[0]!.color, "red");
  TYPE.color = "blue";
  canvases()[0]!.dispatchEvent(new Event("transitionend"));
  assert.equal(canvases()[0]!.color, "blue");
  TYPE.color = "red";
  assert.match(sheet.declarations.find(({ property, rule }) => property === "transition" && rule.prelude === ".xpui-text-link__swelling")!.value, /^color /);
});

test("back in halfway, it goes on from where it is", () => {
  const { at, tell, seen } = open(140);
  at(40, 12);
  page.frames(60);
  tell("pointerleave", {});
  page.frames(10);
  const low = seen()[0]!;
  assert.ok(low < 6);
  at(40, 12);
  page.frames(1);
  assert.ok(Math.abs(seen()[0]! - low) < 1);
  page.frames(60);
  assert.ok(seen()[0]! > 7);
});

test("a press takes it away and gives it back, and one that slides off leaves nothing", () => {
  const { root, at, tell, seen, state } = open(140);
  at(40, 12);
  page.frames(60);
  tell("pointerdown", {});
  page.frames(60);
  assert.equal(state(), "held");
  assert.ok(Math.abs(seen()[0]! - 2) < 0.01, "under the block the line is whole");
  mock.timers.tick(500);
  const now = performance.now();
  mock.method(performance, "now", () => now + 500);
  tell("pointerup", {}, own);
  page.frames(60);
  assert.ok(seen()[0]! > 7);
  tell("pointerdown", {});
  page.frames(60);
  tell("pointerleave", {});
  page.frames(60);
  assert.deepEqual([state(), root.inside.length], ["rest", 0]);
  mock.restoreAll();
});

test("after a tap, the mouse that WebKit keeps where the finger lifted swells nothing when the page brings a link under it", () => {
  const { at, tell, canvases, state } = open(140, 200);
  tell("pointerdown", { pointerType: "touch", clientX: 40, clientY: 12 });
  tell("pointerup", { pointerType: "touch", clientX: 40, clientY: 12 }, own);
  mock.timers.tick(500);
  tell("pointerenter", { clientX: 40, clientY: 12, buttons: 0 }); // scrolled away and back: no hand has moved
  at(40, 12);
  page.frames(60);
  assert.deepEqual([state(), canvases().length], ["rest", 0]);
  at(41, 12); // a real mouse
  assert.equal(state(), "over");
});

test("a finger and the keyboard swell nothing", () => {
  const { root, at, tell } = open(140);
  at(40, 12, { pointerType: "touch" });
  tell("pointerdown", { pointerType: "touch" });
  tell("pointerup", { pointerType: "touch" }, own);
  root.dispatchEvent(new Event("focus"));
  mock.timers.tick(500);
  page.frames(5);
  assert.equal(root.inside.length, 0);
});

test("with less movement the whole line answers at once, also when that is asked meanwhile", () => {
  const { root, at, state } = open(140);
  at(40, 12);
  page.frames(60);
  page.prefersReduced(true);
  assert.deepEqual([state(), root.inside.length], ["near", 0]);
  at(60, 12);
  assert.deepEqual([state(), root.inside.length, page.waiting()], ["near", 0, 0]);
});

test("the line's sizes are eased", () => {
  const sizeIn = (state: string): string => sheet.declarations.find(({ property, rule }) => property === "background-size" && rule.prelude.includes(state))!.value;
  assert.ok(sizeIn('"near"').endsWith("calc(var(--xpui-text-link-thick) * 1.5)"));
  const own = sheet.declarations.filter(({ property, rule }) => property.startsWith("transition") && rule.prelude.includes("[data-xpui-drawn]"));
  assert.equal(own.length, 0, "let go under a pointer, the block sinks as fast as without one");
  const eased = sheet.declarations.find(({ property, rule }) => property === "transition" && rule.prelude === ".xpui-text-link__words");
  assert.match(eased!.value, /background-size .* color /);
});

test("from code it can be shown as under a pointer and as pressed, and late calls do nothing", () => {
  const { copy, state } = open(140);
  copy.point();
  assert.equal(state(), "over");
  page.frames(20);
  copy.press();
  assert.equal(state(), "held");
  copy.release();
  assert.equal(state(), "over");
  copy.press();
  copy.reset();
  assert.equal(state(), "rest");
  copy.press();
  copy.destroy();
  for (const call of [copy.point, copy.press, copy.release, copy.reset]) call();
  assert.equal(state(), null);
});

test("mounting twice is mounting once, and it can be mounted again", () => {
  const { root, copy, state } = open();
  assert.ok(mount(asRoot(root)) === copy);
  copy.destroy();
  assert.ok(mount(asRoot(root)) !== copy);
  assert.equal(state(), "rest");
});

/** The stylesheet eases it. Here it takes three steps to where it is going. */
function eased(root: FakeElement): () => string {
  let shown = root.getAttribute("data-xpui-state");
  root.observers.add(() => {
    const to = root.getAttribute("data-xpui-state");
    if (to === shown) return;
    const from = shown;
    [50, 100, 150].forEach((ms, i) => setTimeout(() => root.getAttribute("data-xpui-state") === to && (shown = i === 2 ? to : `${from} to ${to}, ${i}`), ms));
  });
  return () => String(shown);
}

test("its demo can be stopped anywhere, and leaves the link at rest", async () => {
  await checkDemo(demo, () => {
    freshPage();
    const { root, copy, seen } = open(140);
    const state = eased(root);
    return { page, copy, look: () => [state(), seen()] };
  });
});
