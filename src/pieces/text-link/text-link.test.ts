import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { html, render } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { besideOf, clipsOf, layLines, linesOf, nearestLine, reachOf } from "./lines.ts";
import { textLinkMarkup } from "./markup.ts";
import { createMovement, type Cut, type Movement } from "./movement.ts";
import { piece } from "./piece.ts";
import { mount } from "./text-link.ts";

let page: FakePage;
beforeEach(() => {
  page = openPage();
  // the pointer helper listens on the page itself
  Object.assign(page.html.ownerDocument, { addEventListener: () => {} });
  Object.assign(page.html.ownerDocument.defaultView!, { addEventListener: () => {} });
});
afterEach(() => mock.timers.reset());

const markup = (values: Record<string, string>): string => render(piece, values, "html");
/** What a screen reader gets: all the text that is not inside the hidden drawing. */
const name = (text: string): string => text.match(/<a [\s\S]*<\/a>/)![0].replace(/<span[^>]*aria-hidden[\s\S]*?<\/svg><\/span>/g, "").replace(/<[^>]+>/g, "");

const TALL = 24;
const BESIDE = 4;

interface Watched extends Movement {
  readonly cuts: readonly (Cut | undefined)[];
  /** How often it was told that every line is whole. */
  readonly rests: number;
}

/** A link over lines of these widths, with nothing but numbers behind it. */
function link(widths: readonly number[], { reduced = false, toLeft = false, type = 16 } = {}): Watched {
  const told = { cuts: [] as readonly (Cut | undefined)[], rests: 0 };
  const movement = createMovement(
    { root: asRoot(page.add()), motion: { reduced, onChange: () => {} }, signal: new AbortController().signal },
    () => ({ lines: widths.map((width) => ({ width, left: BESIDE, right: BESIDE })), type, tall: TALL, toLeft }),
    (cuts) => void (told.cuts = cuts),
    () => void told.rests++,
  );
  return Object.assign(Object.create(told) as typeof told, movement);
}

const near = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 0.1, `${a} is not ${b}`);
function isBlock(cut: Cut | undefined, width: number): void {
  assert.ok(cut);
  near(cut.tall, TALL);
  near(cut.from, -BESIDE);
  near(cut.to, width + BESIDE);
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

test("one box for each line, also where the words run both ways or are broken early", () => {
  const box = (left: number, right: number, top: number) => ({ left, right, top, bottom: top + 20 });
  const lines = linesOf([box(90, 90, 0), box(60, 100, 0), box(10, 60, 1), box(0, 80, 27)]);
  assert.deepEqual(lines.map(({ left, right }) => [left, right]), [[10, 100], [0, 80]]);
  assert.equal(nearestLine(lines, 5), 0);
  assert.equal(nearestLine(lines, 24.5), 1);
  assert.equal(nearestLine(lines, 400), 1);
});

test("a pointer parts the line it is on and no other, and a piece stands up there", () => {
  const it = link([200, 150, 60]);
  it.near({ line: 1, x: 80 });
  page.frames(60);
  assert.deepEqual([it.cuts[0], it.cuts[2]], [undefined, undefined]);
  assert.deepEqual(it.cuts[1], { from: 71, to: 89, tall: 5, gap: 3 });
  it.near({ line: 1, x: 2 }); // and it never goes past the end of the words
  page.frames(60);
  assert.equal(it.cuts[1]!.from, 0);
});

test("going to another line, it lies down on the first and stands up on the next: there are never two", () => {
  const it = link([200, 150]);
  it.near({ line: 0, x: 80 });
  page.frames(60);
  it.near({ line: 1, x: 80 });
  for (let i = 0; i < 60; i++) {
    page.frames(1);
    assert.ok(it.cuts.filter(Boolean).length <= 1);
  }
  assert.equal(it.cuts[0], undefined);
  near(it.cuts[1]!.tall, 5);
});

test("a press opens from the finger on its line, and the others rise over their whole width with it", () => {
  const it = link([200, 150, 60]);
  it.press({ line: 1, x: 80 });
  page.frames(3);
  const [first, pressed, last] = it.cuts;
  assert.ok(pressed!.from > 10 && pressed!.to < 140, "it is still opening");
  assert.deepEqual([first!.from, first!.to, last!.to], [-BESIDE, 200 + BESIDE, 60 + BESIDE]);
  page.frames(60);
  [200, 150, 60].forEach((width, line) => isBlock(it.cuts[line], width));
  assert.equal(page.waiting(), 0, "nothing runs while it is held");
});

test("let go, all run off at the end of their own line, and are gone in a quarter of a second", () => {
  for (const toLeft of [false, true]) {
    const it = link([200, 150], { toLeft });
    it.press({ line: 0, x: 80 });
    page.frames(60);
    it.release(true);
    page.frames(6);
    for (const [line, width] of [200, 150].entries()) {
      const { from, to } = it.cuts[line]!;
      if (toLeft) assert.ok(to < width && from === -BESIDE);
      else assert.ok(from > 0 && Math.abs(to - width - BESIDE) < 0.01);
    }
    page.frames(11);
    assert.deepEqual(it.cuts, [undefined, undefined]);
    page.frames(60);
    assert.ok(it.rests > 0);
    assert.equal(page.waiting(), 0);
  }
});

test("a short tap is seen to land: the block stands before it runs off, and only then", () => {
  const it = link([200, 150]);
  it.press({ line: 0, x: 80 });
  page.frames(1);
  it.release(true);
  let widest = 0;
  let frames = 0;
  for (; it.cuts.some(Boolean) && frames < 60; frames++) {
    page.frames(1);
    widest = Math.max(widest, (it.cuts[0]?.tall ?? 0) > 0.9 * TALL ? it.cuts[0]!.to - it.cuts[0]!.from : 0);
  }
  assert.ok(widest > 0.9 * 200);
  assert.ok(frames * 16 < 480);
});

test("a short touch that turns into a scroll shows no more than it already did", () => {
  const it = link([200]);
  it.press({ line: 0, x: 80 });
  page.frames(2);
  const { tall } = it.cuts[0]!;
  it.release(false);
  page.frames(4);
  assert.ok((it.cuts[0]?.tall ?? 0) < tall + 4);
});

test("slid off or scrolled away, they sink where they stand and nothing runs to the end", () => {
  const it = link([200, 150]);
  it.press({ line: 0, x: 80 });
  page.frames(60);
  it.release(false);
  page.frames(4);
  for (const [line, width] of [200, 150].entries()) {
    const { from, to, tall } = it.cuts[line]!;
    assert.ok(tall > 1 && tall < TALL);
    near(from, -BESIDE);
    near(to, width + BESIDE);
  }
  page.frames(80);
  assert.deepEqual(it.cuts, [undefined, undefined]);
  assert.ok(it.rests > 0);
});

test("pressed again while it runs off, it turns round from where it is", () => {
  const it = link([200]);
  it.press({ line: 0, x: 80 });
  page.frames(60);
  it.release(true);
  page.frames(5);
  const before = it.cuts[0]!;
  it.press({ line: 0, x: 80 });
  page.frames(1);
  assert.ok(Math.abs(it.cuts[0]!.from - before.from) < 30, "no jump");
  page.frames(60);
  isBlock(it.cuts[0], 200);
});

test("let go with the pointer still on it, the piece stands up again under it", () => {
  const it = link([200]);
  it.near({ line: 0, x: 80 });
  it.press({ line: 0, x: 80 });
  page.frames(60);
  it.release(true);
  page.frames(80);
  near(it.cuts[0]!.tall, 5);
  near(it.cuts[0]!.from, 71);
});

test("less movement: the blocks are there at once and gone at once", () => {
  const it = link([200, 150], { reduced: true });
  it.press({ line: 1, x: 80 });
  isBlock(it.cuts[0], 200);
  isBlock(it.cuts[1], 150);
  it.release(true);
  assert.deepEqual(it.cuts, [undefined, undefined]);
  assert.equal(page.waiting(), 0);
});

test("in larger type more stands up, always above the line", () => {
  for (const [type, line] of [[16, 2], [40, 5], [56, 7]] as const) {
    const it = link([400], { type });
    it.near({ line: 0, x: 200 });
    page.frames(60);
    assert.ok(it.cuts[0]!.tall >= line + 3, `${type}px`);
  }
});

test("a visit ends once: every number is at rest when it is told", () => {
  const it = link([200]);
  it.near({ line: 0, x: 80 });
  page.frames(60);
  it.near();
  page.frames(200);
  assert.equal(it.rests, 1);
});

test("a block goes up to the next word, and leaves a comma or a bracket alone", () => {
  assert.equal(reachOf(16, " "), 3);
  assert.equal(reachOf(16, ""), 3);
  assert.equal(reachOf(60, " "), 5);
  for (const mark of [".", ",", "(", "\u201d"]) assert.ok(reachOf(16, mark) < 1);
});

test("what stands beside the link is found through the elements around it, and ends with the text", () => {
  const view = { getComputedStyle: ({ display }: { display: string }) => ({ display }) };
  const node = (textContent: string, more = {}) => ({ textContent, nodeType: 3, previousSibling: null, nextSibling: null, parentElement: null, ...more });
  const around = (display: string, more = {}) => node("", { display, ownerDocument: { defaultView: view }, ...more });
  const beside = (of: object, way: "previousSibling" | "nextSibling"): string => besideOf(of as Node, way);
  assert.equal(beside(node("link", { nextSibling: node(", and") }), "nextSibling"), ",");
  assert.equal(beside(node("link", { previousSibling: node("away (") }), "previousSibling"), "(");
  assert.equal(beside(node("link", { nextSibling: node("note", { nodeType: 8, nextSibling: node(" then") }) }), "nextSibling"), " ");
  assert.equal(beside(node("link", { parentElement: around("inline", { nextSibling: node(".") }) }), "nextSibling"), ".");
  assert.equal(beside(node("link", { parentElement: around("block", { nextSibling: node(".") }) }), "nextSibling"), "");
});

test("the line opens round the piece, and the block can reach past the words on one side and not on the other", () => {
  assert.deepEqual(clipsOf(undefined, 100), ["none", "inset(100% 0 0)"]);
  const [rule, block] = clipsOf({ from: 40, to: 60, tall: 5, gap: 3 }, 100);
  assert.equal(rule, "polygon(0 0, 37px 0, 37px 100%, 63px 100%, 63px 0, 100% 0, 100% 100%, 0 100%)");
  assert.equal(block, "inset(calc(100% - 5px) 40px 0 40px round 2.5px)");
  assert.match(clipsOf({ from: -3, to: 100.8, tall: 24, gap: 3 }, 100)[1], / -0\.7\d*px 0 -3px round 4px/);
});

/** The size of a letter, of a line of words, and how far apart two lines are. */
const LETTER = 10;
const HIGH = 22;
const PITCH = 27;

/** A link on a page that measures: every letter is as wide as the next, and what is around it may be scaled. */
class Part extends FakeElement {
  className = "";
  text = "";
  within: Part | undefined;
  readonly parts: Part[] = [];
  readonly scale: number;
  readonly offsetWidth = 0;

  constructor(document: FakeDocument, scale: number, parent?: FakeElement) {
    super(document, {}, parent);
    this.scale = scale;
    const properties = this.style.properties;
    const style = this.style as unknown as Record<string, unknown>;
    style["getPropertyValue"] = (name: string) => properties.get(name) ?? "";
  }
  get parentElement(): Part | null {
    return this.within ?? null;
  }
  get textContent(): string {
    return this.text + this.parts.map(({ textContent }) => textContent).join("");
  }
  get lastChild(): Part | null {
    return this.parts.at(-1) ?? null;
  }
  append(added: Part | { textContent: string } | string): void {
    const part = added instanceof Part ? added : Object.assign(new Part(this.ownerDocument, this.scale), { text: typeof added === "string" ? added : added.textContent });
    part.remove();
    part.within = this;
    this.parts.push(part);
  }
  appendChild(part: Part): Part {
    this.append(part);
    return part;
  }
  prepend(part: Part): void {
    this.append(part);
  }
  remove(): void {
    if (this.within) this.within.parts.splice(this.within.parts.indexOf(this), 1);
    this.within = undefined;
  }
  getAnimations(): [] {
    return [];
  }
  matches(): boolean {
    return false;
  }
  querySelectorAll(selector: string): Part[] {
    return this.parts.flatMap((part) => [...(selector === `.${part.className}` ? [part] : []), ...part.querySelectorAll(selector)]);
  }
  override querySelector(selector: string): Part | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  css(name: string): number {
    return parseFloat((this.style as unknown as Record<string, string>)[name] ?? "") || 0;
  }
  /** Where it is, in its own px, from the corner of the layer. */
  private lies(): { left: number; top: number; width: number; height: number } {
    const kind = this.className.replace("xpui-text-link__", "");
    if (kind === "block") return { left: this.css("left"), top: this.css("top") - TALL, width: this.css("width"), height: TALL };
    if (kind === "copy") {
      const { left, top } = this.within!.lies();
      return { left: left + 1 + this.css("left"), top: top + 2 + this.css("top"), width: this.textContent.trim().length * LETTER, height: HIGH };
    }
    return { left: this.css("left"), top: this.css("top"), width: this.css("width"), height: this.css("height") };
  }
  getBoundingClientRect(): DOMRect {
    const { left, top, width, height } = this.lies();
    return boxAt(40 + left * this.scale, 60 + top * this.scale, width * this.scale, height * this.scale);
  }
}

const boxAt = (left: number, top: number, width: number, height: number): DOMRect => ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;

/** A mounted link whose words are broken like this. The first line starts 50px in. */
function onPage(broken: readonly string[], scale = 1): { root: Part; words: Part; parts(kind: string): Part[]; break(again: readonly string[]): void; resize(): void } {
  let now = broken;
  const own = page.html.ownerDocument;
  const root = new Part(own, scale, page.html);
  const words = Object.assign(new Part(own, scale), { className: "xpui-text-link__words", text: broken.join("") });
  root.append(words);
  const seen = (): DOMRect[] => now.map((line, i) => boxAt(40 + (i === 0 ? 50 : 0) * scale, 60 + i * PITCH * scale, line.trimEnd().length * LETTER * scale, HIGH * scale));
  Object.assign(words, { getClientRects: seen, childNodes: { length: 1 } });

  const text = { length: words.text.length };
  let told = false;
  const view = Object.assign(new EventTarget(), {
    matchMedia: own.defaultView!.matchMedia,
    getComputedStyle: () => ({ fontSize: "16px", direction: "ltr", display: "block", getPropertyValue: () => "200ms" }),
  });
  Object.assign(own, {
    defaultView: view,
    createElement: () => new Part(own, scale),
    createTreeWalker: () => ((told = false), { currentNode: text, nextNode: () => !told && (told = true) }),
    createRange: () => {
      const range = { from: 0, to: 0 };
      return {
        setStart: (_: unknown, at: number) => void (range.from = at),
        setEnd: (node: unknown, at: number) => void (range.to = node === words ? words.text.length : at),
        getClientRects: () => {
          let line = 0;
          let before = 0;
          while (range.from >= before + now[line]!.length) before += now[line++]!.length;
          const { left, top } = seen()[line]!;
          return [boxAt(left + (range.from - before) * LETTER * scale, top, LETTER * scale, HIGH * scale)];
        },
        cloneContents: () => ({ textContent: words.text.slice(range.from, range.to), querySelectorAll: () => [] }),
      };
    },
  });
  return {
    root,
    words,
    parts: (kind) => root.parts.flatMap((layer) => layer.parts).flatMap((part) => [part, ...part.parts]).filter(({ className }) => className === `xpui-text-link__${kind}`),
    break: (again) => void (now = again),
    resize: () => void view.dispatchEvent(new Event("resize")),
  };
}

const close = (a: DOMRect, b: DOMRect, sides: readonly ("left" | "right" | "top" | "bottom")[]): void => {
  for (const side of sides) assert.ok(Math.abs(a[side] - b[side]) < 0.01, `${side}: ${a[side]} is not ${b[side]}`);
};

test("the copy lies on the words, line for line, also where the page around it is scaled", () => {
  for (const scale of [1, 0.5, 1.5]) {
    const it = onPage(["change the ", "address, or pick ", "a day"], scale);
    const lines = layLines(asRoot(it.root), asRoot(it.words), ["", ""]);
    assert.ok(lines.fits());
    assert.deepEqual(it.parts("copy").map(({ textContent }) => textContent), ["change the ", "address, or pick ", "a day"]);
    [...(it.words as unknown as HTMLElement).getClientRects()].forEach((line, i) => {
      close(it.parts("rule")[i]!.getBoundingClientRect(), line, ["left", "right", "top", "bottom"]);
      close(it.parts("block")[i]!.getBoundingClientRect(), line, ["left", "right", "bottom"]);
      close(it.parts("copy")[i]!.getBoundingClientRect(), line, ["left", "right", "bottom"]);
    });
    near(lines.tall, TALL);
    // 30px along the second line, in px of the link
    assert.deepEqual(lines.placeOf({ clientX: 40 + 30 * scale, clientY: 60 + (PITCH + 5) * scale }), { line: 1, x: 30 });
  }
});

test("a word the browser broke gets its hyphen in the copy, and one it broke without gets none", () => {
  const it = onPage(["deliv", "ery"]);
  layLines(asRoot(it.root), asRoot(it.words), ["", ""]);
  assert.equal(it.parts("copy")[0]!.textContent, "deliv"); // no room for one: the line is as wide as its letters
  const other = onPage(["deliv", "ery"]);
  const seen = (other.words as unknown as HTMLElement).getClientRects() as unknown as DOMRect[];
  Object.assign(other.words, { getClientRects: () => [boxAt(seen[0]!.left, seen[0]!.top, 6 * LETTER, HIGH), seen[1]] });
  layLines(asRoot(other.root), asRoot(other.words), ["", ""]);
  assert.equal(other.parts("copy")[0]!.textContent, "deliv-");
});

test("the tails of letters keep the ink of the text until the block covers the words", () => {
  const it = onPage(["change"]);
  const lines = layLines(asRoot(it.root), asRoot(it.words), ["", ""]);
  const ink = (): unknown => (it.parts("block")[0]!.style as unknown as Record<string, string>)["color"];
  lines.draw([{ from: 10, to: 28, tall: 5, gap: 3 }]);
  assert.equal(ink(), "inherit");
  lines.draw([{ from: -3, to: 63, tall: TALL, gap: 3 }]);
  assert.equal(ink(), "");
});

test("words broken anew while it is touched: the old lines go at once", () => {
  const it = onPage(["change the ", "address"]);
  const copy = mount(asRoot(it.root));
  copy.point(0.5);
  page.frames(30);
  assert.equal(it.parts("rule").length, 2);
  it.break(["change the address"]);
  it.resize();
  assert.equal(it.parts("rule").length, 0);
  assert.equal(it.root.getAttribute("data-xpui-state"), "rest");
  copy.press();
  assert.equal(it.parts("rule").length, 1);
});

test("its demo can be stopped anywhere, and leaves the link whole", async () => {
  await checkDemo(demo, () => {
    mock.timers.reset();
    mock.timers.enable({ apis: ["setTimeout"] });
    page = openPage();
    Object.assign(page.html.ownerDocument, { addEventListener: () => {} });
    const it = onPage(["change the ", "address"]);
    const clip = (part: Part): unknown => (part.style as unknown as Record<string, unknown>)["clipPath"];
    return { page, copy: mount(asRoot(it.root)), look: () => [it.root.getAttribute("data-xpui-state"), it.parts("block").map(clip)] };
  });
});

test("destroyed while it is held, it is whole, and late calls do nothing", () => {
  const it = onPage(["change the ", "address"]);
  const copy = mount(asRoot(it.root));
  copy.press();
  page.frames(3);
  copy.destroy();
  for (const call of [copy.press, copy.release, () => copy.point(0.5), copy.reset]) call();
  assert.equal(it.parts("rule").length, 0);
  assert.equal(it.root.getAttribute("data-xpui-state"), null);
  page.frames(1);
  assert.equal(page.waiting(), 0);
});

test("mounting twice is mounting once, and destroy ends it", () => {
  const root = page.add();
  const copy = mount(asRoot(root));
  assert.equal(mount(asRoot(root)), copy);
  assert.equal(root.getAttribute("data-xpui-state"), "rest");
  copy.destroy();
  assert.equal(root.getAttribute("data-xpui-state"), null);
  assert.notEqual(mount(asRoot(root)), copy);
  assert.equal(page.waiting(), 0);
});
