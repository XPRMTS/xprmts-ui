import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { airFor, atRest, bladeOf, firstOn, line, openedAt, openIn, under, type Row } from "./blades.ts";
import { demo } from "./demo.ts";
import { paginationMarkup } from "./markup.ts";
import { mount, type PaginationOptions } from "./pagination.ts";
import { piece } from "./piece.ts";

const ROW = { left: 100, top: 50, height: 44 };

/** A link, the row, or one of the pieces of the light. Only as much of each as the module asks for. */
class Part extends FakeElement {
  textContent = "";
  className = "";
  scrollLeft = 0;
  clientWidth = 560;
  offsetWidth = 12;
  offsetHeight = ROW.height;
  isRtl = false;
  wide = 0;
  clicked = 0;
  parts: Part[] = [];
  word: Part | undefined;
  captured: number | undefined;
  scrolls: number[] = [];
  override querySelector(selector: string): FakeElement | null {
    return selector === "span" ? (this.word ?? null) : super.querySelector(selector);
  }
  querySelectorAll(selector: string): Part[] {
    return selector === "a" ? this.parts : [];
  }
  override closest(selector: string): FakeElement | null {
    return selector === "a" ? (this.word ? this : null) : super.closest(selector);
  }
  getBoundingClientRect(): object {
    return { left: ROW.left, right: ROW.left + this.wide, top: ROW.top, bottom: ROW.top + ROW.height, width: this.wide, height: ROW.height };
  }
  matches(): boolean {
    return this.isRtl;
  }
  contains(other: unknown): boolean {
    return other === this || this.parts.includes(other as Part);
  }
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.setAttribute(name, "");
    else this.removeAttribute(name);
  }
  setPointerCapture(id: number): void {
    this.captured = id;
  }
  hasPointerCapture(id: number): boolean {
    return this.captured === id;
  }
  scrollTo({ left }: { left: number }): void {
    this.scrollLeft = Math.max(0, left);
    this.scrolls.push(left);
  }
  focus(): void {
    focused = this;
  }
  click(): void {
    this.clicked++;
    tell(root, "click", { target: this, button: 0, detail: 0 });
  }
  getAnimations(): object[] {
    return [];
  }
  append(): void {}
  prepend(): void {}
  remove(): void {}
}

let page: FakePage;
let root: Part;
let strip: Part;
let set: Part;
let now: Part;
let said: Part;
let back: Part;
let on: Part;
let sent: number[];
let focused: Part | undefined;
let resized: () => void;

const tell = (to: FakeElement, type: string, more: object = {}): Event => {
  const { target, ...rest } = more as { target?: Part };
  const event = Object.assign(new Event(type, { cancelable: true }), { ctrlKey: false, metaKey: false, altKey: false, shiftKey: false }, rest);
  if (target) Object.defineProperty(event, "target", { value: target });
  to.dispatchEvent(event);
  return event;
};

beforeEach(() => {
  page = openPage();
  freshDocument();
});

function freshDocument(): void {
  focused = undefined;
  const own = page.html.ownerDocument as FakeDocument & { createElement: () => Part };
  own.createElement = () => new Part(own);
  Object.assign(own.defaultView!, { getComputedStyle: (element: Part) => ({ columnGap: "3px", width: `${element.wide}px` }) });
  Object.assign(globalThis, {
    ResizeObserver: class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe(): void {}
      disconnect(): void {}
    },
  });
}

/** A mounted row, `wide` pixels across. With `names`, each of them is that wide. */
function open(options: Partial<PaginationOptions> = {}, wide = 560, names?: number[]): ReturnType<typeof mount> {
  const own = page.html.ownerDocument;
  root = new Part(own, {}, page.html);
  [strip, set, now, said, back, on] = Array.from({ length: 6 }, () => new Part(own, {}, root)) as [Part, Part, Part, Part, Part, Part];
  [back, on].forEach((link) => (link.word = new Part(own)));
  strip.wide = wide;
  set.clientWidth = wide;
  const count = names?.length ?? Math.min(24, options.pages ?? 24);
  strip.parts = Array.from({ length: count }, (_, i) => {
    const blade = new Part(own, { href: `#${i + 1}` }, root);
    blade.word = new Part(own);
    blade.word.wide = names?.[i] ?? 20;
    return blade;
  });
  const numbers = names ? {} : { ".xpui-pagination__now": now, ".xpui-pagination__said": said, '[rel="prev"]': back, '[rel="next"]': on };
  Object.assign(root.children, { ".xpui-pagination__strip": strip, ".xpui-pagination__set": set, ...numbers });
  const create = (own as unknown as { createElement: () => Part }).createElement;
  (own as unknown as { createElement: () => Part }).createElement = () => Object.assign(create(), { offsetHeight: options.pages && options.pages > 99 ? 56 : 48 });
  sent = [];
  root.addEventListener("xpui-pagination-change", (event) => sent.push((event as CustomEvent<{ page: number }>).detail.page));
  return mount(asRoot(root), names ? { says: "names", page: 1, ...options } : options);
}

const pointer = (type: string, x: number, more: object = {}): Event =>
  tell(strip, `pointer${type}`, { isPrimary: true, button: 0, pointerId: 1, pointerType: "mouse", clientX: ROW.left + x, clientY: ROW.top + 20, ...more });
const touch = { pointerType: "touch" };
const key = (name: string, more: object = {}): Event => tell(strip, "keydown", { key: name, ...more });
const is = (state: string): number[] => strip.parts.flatMap((blade, i) => (blade.getAttribute("data-xpui-is") === state ? [i + 1] : []));
const current = (): number[] => strip.parts.flatMap((blade, i) => (blade.hasAttribute("aria-current") ? [i + 1] : []));
const settle = (): void => page.frames(60);
const widthOf = (blade: number): number => parseFloat((strip.parts[blade - 1]!.style as unknown as { width: string }).width);
const bottomRow = { space: 560, gap: 3, open: 48, needs: 28, current: 6, count: 24 } satisfies Row;
const middle = (pageNumber: number): number => {
  const { x, width } = atRest(bottomRow)[pageNumber - 1]!;
  return x + width / 2;
};

test("pointing opens the page there, and nothing is chosen until the press is let go", () => {
  open();
  pointer("move", middle(14));
  assert.deepEqual([is("hot"), is("near"), current(), sent], [[14], [13, 15], [7], []]);
  settle();
  assert.equal(widthOf(14), 28);
  pointer("down", middle(14));
  assert.deepEqual(sent, []);
  pointer("up", middle(14));
  assert.deepEqual([sent, current(), is("hot"), now.textContent, said.textContent], [[14], [14], [], "14", "Page 14 of 24"]);
  settle();
  assert.equal(widthOf(14), 48);
  assert.equal(page.waiting(), 0);
});

test("leaving the row puts everything back", () => {
  open();
  pointer("move", middle(3));
  pointer("leave", middle(3));
  settle();
  assert.deepEqual([is("hot"), is("near"), current(), widthOf(7), sent], [[], [], [7], 48, []]);
});

test("a thumb slides along the row, the page follows, and the last one counts", () => {
  open();
  pointer("down", middle(10), touch);
  settle();
  assert.equal(widthOf(10), 34);
  for (const at of [12, 15, 18]) {
    pointer("move", middle(at), touch);
    assert.deepEqual(is("hot"), [at]);
  }
  pointer("up", middle(18), touch);
  assert.deepEqual(sent, [18]);
});

test("a tap by thumb changes the page at once, and its blade is seen open before it closes", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  open();
  pointer("down", middle(18), touch);
  pointer("up", middle(18), touch);
  pointer("leave", middle(18), touch); // as a browser sends it, when the finger is gone
  assert.deepEqual([sent, current(), now.textContent, is("hot")], [[18], [18], "18", [18]]);
  t.mock.timers.tick(100);
  settle();
  assert.deepEqual([is("hot"), root.getAttribute("data-xpui-by")], [[18], "thumb"]);
  t.mock.timers.tick(100);
  assert.deepEqual([is("hot"), root.getAttribute("data-xpui-by")], [[], "mouse"]);
});

test("a scroll that starts on the row, or sliding far away, chooses nothing. Coming back goes on", () => {
  open();
  pointer("down", middle(18), touch);
  pointer("cancel", middle(18), touch);
  assert.deepEqual([is("hot"), current(), sent], [[], [7], []]);

  pointer("down", middle(18), touch);
  pointer("move", middle(18), { ...touch, clientY: ROW.top - 111 });
  assert.deepEqual(is("hot"), []);
  pointer("up", middle(18), touch);
  assert.deepEqual(sent, []);

  pointer("down", middle(18), touch);
  pointer("move", middle(18), { ...touch, clientY: ROW.top + ROW.height + 91 });
  pointer("move", middle(20), touch);
  pointer("up", middle(20), touch);
  assert.deepEqual(sent, [20]);
});

test("the menu of a link does not take the row away from a thumb that rests on it, and opens for a mouse", () => {
  open();
  pointer("down", middle(14), touch);
  assert.ok(tell(strip, "contextmenu").defaultPrevented);
  pointer("up", middle(14), touch);
  assert.equal(tell(strip, "contextmenu").defaultPrevented, false);
});

test("the click after a press is not answered twice, and Ctrl, Shift, Cmd and the middle button stay the browser's", () => {
  open();
  pointer("down", middle(14));
  pointer("up", middle(14));
  const blade = strip.parts[2]!;
  assert.ok(tell(root, "click", { target: blade, button: 0, detail: 1 }).defaultPrevented);
  assert.deepEqual(sent, [14]);
  for (const held of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) {
    pointer("down", middle(3), held);
    pointer("up", middle(3), held);
    assert.equal(tell(root, "click", { target: blade, button: 0, detail: 1, ...held }).defaultPrevented, false);
  }
  pointer("down", middle(3), { button: 1 });
  pointer("up", middle(3), { button: 1 });
  assert.deepEqual(sent, [14]);
});

test("a screen reader's click goes to the page it clicked", () => {
  open();
  tell(root, "click", { target: strip.parts[20], button: 0, detail: 0 });
  assert.deepEqual([sent, focused], [[21], strip.parts[20]]);
});

test("the keys move along without going, Enter goes, Escape returns", () => {
  open();
  for (const [name, to] of [["ArrowRight", 8], ["ArrowUp", 9], ["ArrowLeft", 8], ["ArrowDown", 7], ["PageDown", 1], ["PageUp", 11], ["End", 24], ["Home", 1]] as const) {
    assert.ok(key(name).defaultPrevented, name);
    assert.equal(focused, strip.parts[to - 1], name);
    assert.equal(focused!.getAttribute("tabindex"), "0");
  }
  assert.deepEqual([sent, is("hot")], [[], [1]]);
  key("Escape");
  assert.deepEqual([is("hot"), focused, current()], [[], strip.parts[6], [7]]);
  key("End");
  tell(root, "click", { target: focused, button: 0, detail: 0 });
  assert.deepEqual([sent, current()], [[24], [24]]);
  assert.equal(strip.parts.filter((blade) => blade.getAttribute("tabindex") === "0").length, 1);
});

test("typed figures jump, two in a row are one number, and a key with Ctrl is left alone", () => {
  open();
  key("1");
  assert.equal(focused, strip.parts[0]);
  key("9");
  assert.equal(focused, strip.parts[18]);
  key("3"); // 193 is too many: it starts again
  assert.equal(focused, strip.parts[2]);
  assert.equal(key("5", { ctrlKey: true }).defaultPrevented, false);
  assert.equal(focused, strip.parts[2]);
});

test("the arrows beside the row step, and at an end one says so and has no address", () => {
  open({ page: 23 });
  tell(root, "click", { target: on, button: 0, detail: 1 });
  assert.deepEqual([sent, on.getAttribute("aria-disabled"), on.getAttribute("href"), on.getAttribute("tabindex")], [[24], "true", null, "0"]);
  tell(root, "click", { target: on, button: 0, detail: 1 });
  assert.deepEqual([sent, back.getAttribute("href")], [[24], "?page=23"]);
  tell(root, "click", { target: back, button: 0, detail: 1 });
  assert.deepEqual([sent, on.getAttribute("href")], [[24, 23], "?page=24"]);
});

test("addresses come from the pattern, and `follow` opens the one that was chosen unless the page says no", () => {
  open({ href: "/list/{page}", follow: true });
  assert.equal(strip.parts[2]!.getAttribute("href"), "/list/3");
  pointer("down", middle(14));
  pointer("up", middle(14));
  assert.deepEqual([strip.parts[13]!.clicked, sent], [1, [14]]);
  root.addEventListener("xpui-pagination-change", (event) => event.preventDefault());
  pointer("down", middle(3));
  pointer("up", middle(3));
  assert.deepEqual([strip.parts[2]!.clicked, sent], [0, [14, 3]]);
});

test("with more pages than blades one blade stands for several, and sliding inside it runs through them", () => {
  open({ pages: 400, page: 120 });
  assert.equal(strip.parts.length, 24);
  const seen = new Set<number>();
  for (let x = 400; x < 420; x += 0.5) {
    pointer("move", x);
    seen.add(Number(strip.parts[is("hot")[0]! - 1]!.word!.textContent));
  }
  assert.ok(seen.size > 12, `${seen.size} pages`);
  key("4");
  key("0");
  key("0");
  tell(root, "click", { target: focused, button: 0, detail: 0 });
  assert.deepEqual(sent, [400]);
});

test("on a right-to-left page the row runs from the right, and so do the arrow keys", () => {
  open();
  strip.isRtl = true;
  pointer("move", 560 - middle(14));
  assert.deepEqual(is("hot"), [14]);
  pointer("leave", 0);
  key("ArrowLeft");
  assert.equal(focused, strip.parts[7]);
});

test("names keep their own addresses, and the open one takes its width from the one you are on", () => {
  open({}, 900, [70, 60, 90]);
  assert.deepEqual([widthOf(1), widthOf(2), strip.parts[1]!.getAttribute("href")], [86, 60, "#2"]);
  pointer("move", 120);
  settle();
  assert.deepEqual([is("hot"), widthOf(1), widthOf(2), widthOf(3)], [[2], 70, 76, 90]);
  pointer("down", 120);
  pointer("up", 120);
  assert.deepEqual([sent, current(), strip.parts[1]!.getAttribute("href")], [[2], [2], "#2"]);
  assert.equal(key("3").defaultPrevented, false);
});

test("a row of names that does not fit: sliding scrolls, a tap picks, and what you are on comes into view", () => {
  open({}, 200, [70, 60, 90, 80, 100, 70]);
  assert.ok(root.hasAttribute("data-xpui-swipes"));
  pointer("down", 150);
  pointer("move", 90);
  assert.deepEqual([set.scrollLeft, is("hot")], [60, []]);
  pointer("up", 90);
  assert.deepEqual(sent, []);
  set.scrollLeft = 0;
  pointer("down", 120, touch);
  assert.equal(is("hot").length, 1);
  pointer("up", 120, touch);
  assert.deepEqual(sent, [2]);
  key("End");
  assert.equal(focused, strip.parts[5]);
  assert.ok(set.scrollLeft > 200);
});

test("a changed corner, width or word is taken up at once, and an unchanged size costs nothing", () => {
  open();
  settle();
  resized();
  assert.equal(page.waiting(), 0);
  strip.wide = 300;
  resized();
  assert.ok(Math.abs(strip.parts.reduce((sum, _, i) => sum + widthOf(i + 1), 23 * 3) - 300) < 0.2);
});

test("hidden at first, the row is placed when it is shown", () => {
  open({}, 0);
  assert.equal(root.hasAttribute("data-xpui-live"), false);
  strip.wide = 560;
  resized();
  assert.ok(root.hasAttribute("data-xpui-live"));
});

test("with less movement the blades are there at once and nothing flickers", () => {
  page.prefersReduced(true);
  open();
  pointer("move", middle(14));
  assert.deepEqual([widthOf(14), page.waiting()], [28, 0]);
  pointer("down", middle(14));
  pointer("up", middle(14));
  assert.ok(strip.parts.every((blade) => !blade.hasAttribute("data-xpui-pass")));
});

test("going somewhere from code: past the end to the last page, to no number nowhere", () => {
  const copy = open();
  copy.go(99);
  copy.go(Number.NaN);
  copy.go(24);
  copy.go(-3);
  assert.deepEqual(sent, [24, 1]);
  assert.equal(strip.parts.filter((blade) => blade.hasAttribute("data-xpui-pass")).length, 22);
});

test("destroy leaves the row as a page without a script has it, on the page you are on", () => {
  const copy = open();
  copy.go(9);
  pointer("move", middle(14));
  copy.destroy();
  settle();
  assert.equal(page.waiting(), 0);
  assert.deepEqual([current(), root.hasAttribute("data-xpui-live"), strip.parts[8]!.hasAttribute("style"), strip.parts[8]!.hasAttribute("tabindex")], [[9], false, false, false]);
  pointer("down", middle(14));
  pointer("up", middle(14));
  assert.deepEqual(sent, [9]);
});

test("after destroy nothing answers any more, not even a tap that was still closing, and it can be mounted again", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const copy = open();
  pointer("down", middle(18), touch);
  pointer("up", middle(18), touch);
  copy.destroy();
  copy.go(3);
  key("ArrowRight");
  t.mock.timers.tick(1000);
  settle();
  assert.deepEqual([sent, current(), page.waiting(), focused, root.hasAttribute("data-xpui-by"), strip.parts[17]!.hasAttribute("style")], [[18], [18], 0, undefined, false, false]);

  const again = mount(asRoot(root), { page: 18 });
  assert.notEqual(again, copy);
  pointer("down", middle(2));
  pointer("up", middle(2));
  assert.deepEqual([sent, current(), root.hasAttribute("data-xpui-live")], [[18, 2], [2], true]);
});

test("code can point at a page without going there, and gives way to a visitor who is on the row", () => {
  const copy = open();
  copy.point(14);
  settle();
  assert.deepEqual([is("hot"), widthOf(14), current(), copy.page, copy.pages, sent, focused], [[14], 28, [7], 7, 24, [], undefined]);
  copy.point();
  assert.deepEqual(is("hot"), []);
  pointer("move", middle(3));
  copy.point(14);
  assert.deepEqual(is("hot"), [3]);
});

test("its demo can be stopped anywhere, goes nowhere and tells nobody", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    for (const options of [{}, { pages: 5, page: 2 }, { pages: 400, page: 120 }]) {
      await checkDemo(demo, () => {
        page = openPage();
        freshDocument();
        const copy = open(options);
        return { page, copy, use: () => copy.go(3), look: () => [is("hot"), is("near"), current(), sent, focused, said.textContent, strip.parts.map((_, i) => widthOf(i + 1)), strip.parts.some((blade) => blade.clicked > 0)] };
      });
      assert.deepEqual([sent, said.textContent, focused], [[], "", undefined]);
    }
  } finally {
    mock.timers.reset();
  }
});

test("every page is on exactly one blade, and a blade's first page is the first on it", () => {
  for (const pages of [1, 2, 3, 7, 24, 25, 100, 400, 999]) {
    const count = Math.min(24, pages);
    for (let blade = 0; blade < count; blade++) {
      assert.equal(bladeOf(firstOn(blade, pages, count), pages, count), blade, `${pages} pages, blade ${blade}`);
      if (blade > 0) assert.equal(bladeOf(firstOn(blade, pages, count) - 1, pages, count), blade - 1);
    }
    assert.equal(bladeOf(pages, pages, count), count - 1);
  }
});

test("however narrow the row: the open blade is under the finger, the row keeps its width, and no blade is lost", () => {
  for (const space of [209, 280, 314, 350, 560]) {
    for (let x = 0; x < space; x += 1) {
      const row = { ...bottomRow, space };
      const rest = atRest(row);
      const { blade, along } = under(x, rest, row.gap);
      if (blade === row.current) continue;
      const opened = openedAt(row, blade, x, along, 34);
      const { x: from, width } = opened[blade]!;
      assert.ok(x >= from - 2 && x <= from + width + 2, `${space}: ${x} is not on ${from} to ${from + width}`);
      const last = opened.at(-1)!;
      assert.ok(Math.abs(last.x + last.width - space) < 0.01);
      assert.ok(opened.every((each) => each.width > 0.9), `${space}, ${x}: ${Math.min(...opened.map((each) => each.width))}`);
    }
  }
});

test("the blade you are on is the widest, however few pages there are and however wide the row", () => {
  for (const [space, count] of [[560, 2], [440, 3], [350, 5], [314, 7], [560, 12], [209, 24]] as const) {
    const rest = atRest({ space, gap: 3, count, current: 1, needs: 28, open: openIn(space, 3, count, 48) });
    assert.ok(rest[1]!.width >= 1.5 * rest[0]!.width, `${count} in ${space}`);
    assert.ok(Math.abs(rest.at(-1)!.x + rest.at(-1)!.width - space) < 0.01);
  }
});

test("names that do not fit are cut by the edge, never between two", () => {
  const widths = [70, 60, 90, 80, 100, 70];
  for (let room = 150; room < 420; room += 7) {
    const air = airFor(widths, 3, room);
    const cut = line(widths.map((width) => width + air), 3).find(({ x, width }) => x < room && x + width > room);
    assert.ok(cut && room - cut.x > 10, `nothing is cut at ${room}`);
  }
});

test("without a script: real links, the last page when asked for more, and no address past an end", () => {
  const html = render(piece, { page: 99, pages: 12 }, "html");
  assert.equal(html.match(/<li><a /g)?.length, 12);
  assert.match(html, /href="\?page=12" aria-label="Page 12" aria-current="page"/);
  assert.match(html, /rel="next" role="link" aria-label="Next page" aria-disabled="true"><svg/);
  assert.equal(render(piece, { pages: 400, page: 120 }, "html").match(/<li><a /g)?.length, 24);
});

test("a row of your own has your names and addresses, and no hook for a script that mounts by itself", () => {
  const html = paginationMarkup({ names: [{ label: "All", href: "/all" }, { label: "New & old", href: "/new" }], page: 2, label: "Groups" }).toString();
  assert.match(html, /aria-label="Groups"/);
  assert.match(html, /href="\/new" aria-current="page" draggable="false"><span class="xpui-pagination__word">New &amp; old</);
  assert.doesNotMatch(html, /data-xpui="/);
  assert.match(paginationMarkup({ page: 2, pages: 9, href: "/list/{page}" }).toString(), /href="\/list\/3"/);
});
