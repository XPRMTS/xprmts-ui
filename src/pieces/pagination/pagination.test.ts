import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { fill, patternOf } from "./addresses.ts";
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
  value = "";
  maxLength = 0;
  selections = 0;
  hidden = false;
  isInput = false;
  parts: Part[] = [];
  word: Part | undefined;
  row: Part | undefined;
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
  matches(selector: string): boolean {
    return selector === ":focus-within" ? this.contains(focused) : this.isRtl;
  }
  contains(other: unknown): boolean {
    return other === this || this.parts.includes(other as Part);
  }
  get href(): string {
    const href = this.getAttribute("href") ?? "";
    return href && new URL(href, "https://shop.test/list").href;
  }
  set href(to: string) {
    this.setAttribute("href", to);
  }
  get lastElementChild(): Part {
    const last = this.parts.at(-1)!;
    return { cloneNode: () => bladeFor(this, last.getAttribute("href") ?? ""), remove: () => this.parts.pop() } as unknown as Part;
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
  /** As a browser does it: the one before hears that it lost the focus. */
  focus(): void {
    const before = focused;
    if (before === this) return;
    focused = this;
    if (before?.isInput) tell(before, "blur", { relatedTarget: this });
    if (this.isInput) tell(this, "focus");
  }
  blur(): void {
    focused = undefined;
    tell(this, "blur", { relatedTarget: null });
  }
  select(): void {
    this.selections++;
  }
  get activeElement(): Part | undefined {
    return focused;
  }
  /** A click of the piece's own goes up to the row, and then the browser would follow it. */
  override dispatchEvent(event: Event): boolean {
    if (!this.word || event.type !== "click") return super.dispatchEvent(event);
    this.clicked++;
    Object.defineProperty(event, "target", { value: this });
    return root.dispatchEvent(event) && super.dispatchEvent(event);
  }
  getAnimations(): object[] {
    return [];
  }
  append(part: Part): void {
    if (part.word) this.parts.push(part);
  }
  after(): void {}
  prepend(): void {}
  remove(): void {}
}

let page: FakePage;
let root: Part;
let strip: Part;
let set: Part;
let now: Part;
let all: Part;
let count: Part;
let field: Part;
let said: Part;
let back: Part;
let on: Part;
let sent: number[];
let focused: Part | undefined;
let resized: () => void;
/** What the stylesheet says: whether every blade shows its number. */
let numbers: number;

function bladeFor(row: Part, href: string, text = ""): Part {
  const blade = new Part(row.ownerDocument, { href }, row);
  blade.word = new Part(row.ownerDocument);
  blade.word.textContent = text;
  return blade;
}

const tell = (to: FakeElement, type: string, more: object = {}): Event => {
  const { target, ...rest } = more as { target?: Part };
  const event = Object.assign(new Event(type, { cancelable: true }), { ctrlKey: false, metaKey: false, altKey: false, shiftKey: false }, rest);
  if (target) Object.defineProperty(event, "target", { value: target });
  to.dispatchEvent(event);
  return event;
};

let view = new EventTarget();

beforeEach(() => {
  page = openPage();
  freshDocument();
});

function freshDocument(): void {
  view = new EventTarget();
  focused = undefined;
  numbers = 0;
  const own = Object.assign(new EventTarget(), page.html.ownerDocument, {
    URL: "https://shop.test/list",
    createElement: (tag: string) => {
      const part = new Part(own, {}, page.html);
      if (tag === "input") {
        part.isInput = true;
        field = part;
      }
      return part;
    },
  }) as FakeDocument & EventTarget;
  page.html.ownerDocument = own;
  const values: Record<string, () => number> = { number: () => numbers, scale: () => 1, rise: () => 8 };
  Object.assign(own.defaultView!, {
    addEventListener: view.addEventListener.bind(view),
    MouseEvent: class extends Event {
      readonly button = 0;
      readonly detail = 0;
    },
    getComputedStyle: (element: Part) => ({ columnGap: "3px", width: `${element.wide}px`, getPropertyValue: (name: string) => String(values[name.slice(18)]?.() ?? "") }),
  });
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

/**
 * A mounted row, `wide` pixels across. With `names`, each of them is that wide. The links are there as a server wrote them:
 * `links` of them, on page `here`. With `of`, they stand for that many pages, with Back and Next beside them.
 */
function open(options: Partial<PaginationOptions> = {}, wide = 560, names?: number[], { links = Math.min(24, options.pages ?? 24), here = 7, href = (n: number) => `?page=${n}`, of = 0, says = (n: number) => String(n) } = {}): ReturnType<typeof mount> {
  const own = page.html.ownerDocument;
  root = new Part(own, {}, page.html);
  count = new Part(own, {}, root);
  [strip, set, now, all, said, back, on] = Array.from({ length: 7 }, () => new Part(own, {}, root)) as [Part, Part, Part, Part, Part, Part, Part];
  Object.assign(now, { parentElement: count });
  [back, on].forEach((link) => (link.word = new Part(own)));
  strip.wide = strip.offsetWidth = wide;
  set.clientWidth = wide;
  strip.parts = Array.from({ length: names?.length ?? links }, (_, i) => {
    const its = of && i === bladeOf(here, of, links) ? here : of ? firstOn(i, of, links) : i + 1;
    const blade = bladeFor(strip, names ? `#${i + 1}` : href(its), names ? `Name ${i + 1}` : says(its));
    blade.word!.wide = names?.[i] ?? 20;
    if (names ? i === 0 : its === here) blade.setAttribute("aria-current", "page");
    return blade;
  });
  if (of) {
    all.textContent = says(of);
    if (here > 1) back.setAttribute("href", href(here - 1));
    if (here < of) on.setAttribute("href", href(here + 1));
  }
  const rest = names ? {} : { ".xpui-pagination__now": now, ".xpui-pagination__all": all, '[rel="prev"]': back, '[rel="next"]': on };
  Object.assign(root.children, { ".xpui-pagination__strip": strip, ".xpui-pagination__set": set, ".xpui-pagination__said": said, ...rest });
  sent = [];
  root.addEventListener("xpui-pagination-change", (event) => sent.push((event as CustomEvent<{ page: number }>).detail.page));
  return mount(asRoot(root), names ? { says: "names", ...options } : options);
}

/** Types into the field, as a browser tells of it. */
const type = (text: string): void => {
  field.value = text;
  tell(field, "input");
};
const clicked = (): number[] => strip.parts.flatMap((blade, i) => (blade.clicked > 0 ? [i + 1] : []));

const pointer = (type: string, x: number, more: object = {}): Event =>
  tell(strip, `pointer${type}`, { isPrimary: true, button: 0, pointerId: 1, pointerType: "mouse", clientX: ROW.left + x, clientY: ROW.top + 20, ...more });
const touch = { pointerType: "touch" };
const key = (name: string, more: object = {}): Event => tell(strip, "keydown", { key: name, ...more });
const is = (state: string): number[] => strip.parts.flatMap((blade, i) => (blade.getAttribute("data-xpui-is") === state ? [i + 1] : []));
const current = (): number[] => strip.parts.flatMap((blade, i) => (blade.hasAttribute("aria-current") ? [i + 1] : []));
const settle = (): void => page.frames(60);
const placeOf = (blade: number): { left: number; width: number } => ({ left: Number((strip.parts[blade - 1]!.style as unknown as { transform: string }).transform.match(/calc\(([\d.-]+)/)![1]), width: widthOf(blade) });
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

test("the number beside the open one is the next page, once the finger has rested: what is drawn is what is hit", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  for (const pages of [13, 24]) {
    for (const at of [2, 5, 10, 13]) {
      for (const way of [1, -1]) {
        freshDocument();
        open({ pages }, 314);
        for (let x = 0; is("hot")[0] !== at; x++) pointer("move", x);
        t.mock.timers.tick(100);
        settle();
        if (at + way === 7 || at + way > pages) continue;
        const { left, width } = placeOf(at + way);
        pointer("move", left + width / 2);
        assert.deepEqual(is("hot"), [at + way], `${pages} pages, ${way > 0 ? "after" : "before"} ${at}`);
        pointer("leave", 0);
      }
    }
  }
});

test("when what the finger is read from changes, nothing moves, and a page is wide enough to hit", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  open({ pages: 200 }, 314);
  pointer("move", 200);
  settle();
  const before = [is("hot"), strip.parts.map((_, i) => placeOf(i + 1))];
  t.mock.timers.tick(100);
  pointer("move", 200);
  settle();
  assert.deepEqual([is("hot"), strip.parts.map((_, i) => placeOf(i + 1))], before);
  const seen = new Set<string>();
  for (let x = 190; x < 210; x++) {
    pointer("move", x);
    t.mock.timers.tick(100);
    seen.add(strip.parts[is("hot")[0]! - 1]!.word!.textContent);
  }
  assert.ok(seen.size <= 5, `${seen.size} pages in 20px`);
});

test("every one of 200 pages can be pointed at in 314px", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  open({ pages: 200, page: 90 }, 314);
  const seen = new Set<number>([90]);
  for (const step of [1, -1]) {
    for (let i = 0; i < 314; i++) {
      pointer("move", step > 0 ? i : 313 - i);
      t.mock.timers.tick(100);
      const hot = is("hot")[0];
      if (hot) seen.add(Number(strip.parts[hot - 1]!.word!.textContent));
    }
    pointer("leave", 0);
  }
  for (let blade = 0; blade < 24; blade++) {
    // and from each blade's middle, out to both sides
    for (const step of [1, -1]) {
      const { left, width } = placeOf(blade + 1);
      pointer("leave", 0);
      settle();
      for (let x = left + width / 2, i = 0; i < 25; i++, x += step) {
        pointer("move", x);
        t.mock.timers.tick(100);
        const hot = is("hot")[0];
        if (hot) seen.add(Number(strip.parts[hot - 1]!.word!.textContent));
      }
    }
  }
  assert.deepEqual(Array.from({ length: 200 }, (_, i) => i + 1).filter((each) => !seen.has(each)), []);
});

test("a page chosen by mouse stays open under it, so a second press is the same page. Leaving lets the row rest", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  for (const pages of [24, 200]) {
    open({ pages }, 314);
    pointer("move", 8);
    t.mock.timers.tick(100);
    for (const x of [8, 9, 7]) {
      pointer("down", x);
      pointer("up", x);
      tell(root, "click", { target: strip.parts[0], button: 0, detail: 1 });
    }
    assert.equal(sent.length, 1, `${pages}: ${sent}`);
    settle();
    const { left, width } = placeOf(current()[0]!);
    assert.ok(left <= 8 && left + width >= 8);
    pointer("leave", 8);
    settle();
    assert.deepEqual(placeOf(1).left, 0);
  }
});

test("after sliding with the mouse the keys go on from where it let go", () => {
  open();
  strip.parts[1]!.focus(); // where the press began
  pointer("down", middle(2));
  pointer("move", middle(19));
  pointer("up", middle(19));
  assert.deepEqual([sent, focused], [[19], strip.parts[18]]);
  tell(root, "click", { target: focused, button: 0, detail: 0 }); // Enter
  assert.deepEqual([sent, current()], [[19], [19]]);
});

test("where every blade shows its number nothing has to widen: it only takes the accent", () => {
  numbers = 1;
  open({ pages: 12, page: 4 }, 314);
  const before = strip.parts.map((_, i) => widthOf(i + 1));
  assert.ok(before[3]! >= 34 && before[4]! >= 21, String(before));
  pointer("move", 250);
  settle();
  assert.deepEqual([is("hot"), strip.parts.map((_, i) => widthOf(i + 1))], [[10], before]);
});

test("the field: while a number is typed the row opens where you would land, and only Enter goes", () => {
  open({ pages: 200, page: 90 }, 314);
  assert.deepEqual([field.value, field.getAttribute("aria-label"), field.getAttribute("inputmode"), now.hidden], ["90", "Page, of 200", "numeric", true]);
  tell(count, "click", { target: count }); // beside it, on the words
  assert.deepEqual([focused, field.selections], [field, 1]);
  assert.ok(tell(field, "mouseup").defaultPrevented, "the end of the press keeps what is selected");
  assert.equal(tell(field, "mouseup").defaultPrevented, false);
  type("1x37");
  assert.deepEqual([field.value, is("hot"), strip.parts[16]!.word!.textContent, sent, current()], ["137", [17], "137", [], [11]]);
  type("");
  assert.deepEqual([is("hot"), field.value], [[], ""]);
  type("13");
  tell(field, "keydown", { key: "ArrowUp" });
  assert.deepEqual([field.value, is("hot")], ["14", [2]]);
  assert.ok(tell(field, "keydown", { key: "Enter" }).defaultPrevented);
  assert.deepEqual([sent, field.value, focused, said.textContent], [[14], "14", strip.parts[1], "Page 14 of 200"]);
});

test("the field: too high a number is the last page, Escape and leaving take it back", () => {
  open({ pages: 200, page: 90 }, 314);
  field.focus();
  type("999");
  assert.deepEqual([is("hot"), strip.parts[23]!.word!.textContent], [[24], "200"]);
  tell(field, "keydown", { key: "Escape" });
  assert.deepEqual([is("hot"), field.value, focused, sent], [[], "90", field, []]);
  type("12");
  on.focus();
  assert.deepEqual([is("hot"), field.value, sent], [[], "90", []]);
  field.focus();
  type("999");
  tell(field, "keydown", { key: "Enter" });
  assert.deepEqual([sent, field.value], [[200], "200"]);
});

/** A press anywhere on the page, as the document hears of it. A finger that scrolls ends with a cancel. */
const press = (where: Part, pointerType: string, ...types: ("down" | "up" | "cancel")[]): void => {
  for (const type of types) {
    const event = Object.assign(new Event(`pointer${type}`), { pointerType });
    Object.defineProperty(event, "composedPath", { value: () => [where] });
    (page.html.ownerDocument as unknown as EventTarget).dispatchEvent(event);
  }
};

test("the field: the keyboard of a phone may have no Enter. There closing it goes, and a tap somewhere else does not", () => {
  const tap = (where: Part, pointerType = "touch"): void => press(where, pointerType, "down", "up");
  const typeBy = (pointerType: string): void => {
    tap(count, pointerType);
    field.focus();
    type("12");
  };
  open({ pages: 200, page: 90 }, 314);
  typeBy("mouse");
  field.blur();
  typeBy("touch");
  tap(page.html as Part);
  field.blur();
  assert.deepEqual([sent, field.value], [[], "90"]);
  typeBy("touch");
  field.blur();
  assert.deepEqual([sent, field.value, focused], [[12], "12", undefined]);
});

test("the field: scrolling between typing and Done keeps the number, and a mouse pressed elsewhere takes it back", () => {
  open({ pages: 200, page: 90 }, 314);
  press(count, "touch", "down", "up");
  field.focus();
  type("42");
  press(page.html as Part, "touch", "down", "cancel");
  field.blur();
  assert.deepEqual([sent, field.value], [[42], "42"]);
  press(count, "touch", "down", "up");
  field.focus();
  type("12");
  press(page.html as Part, "mouse", "down"); // the focus goes before the button comes up
  field.blur();
  assert.deepEqual([sent, field.value], [[42], "42"]);
});

test("the field: what is pasted is cleaned before it is cut, and the arrows stop at both ends", () => {
  open({ pages: 24, page: 23 });
  field.focus();
  for (const [pasted, its] of [[" 12", "12"], ["page 12", "12"], ["1234", "12"]] as const) {
    type(pasted);
    assert.equal(field.value, its, pasted);
  }
  assert.ok(!field.maxLength);
  type("23");
  for (let i = 0; i < 4; i++) tell(field, "keydown", { key: "ArrowUp" });
  assert.deepEqual([field.value, is("hot")], ["24", [24]]);
});

test("pressing the blade that stands open takes the page it says, wherever on it, and sliding on from there reads the row as drawn", () => {
  const ways: readonly [string, (copy: ReturnType<typeof mount>, to: number) => void][] = [
    ["typed", (_, to) => (field.focus(), type(String(to)))],
    ["pointed at", (copy, to) => copy.point(to)],
    ["by the keys", (_, to) => [...String(to)].forEach((figure) => key(figure))],
  ];
  for (const [how, show] of ways) {
    for (const [pages, to] of [[200, 137], [200, 130], [200, 1], [200, 200], [24, 15]] as const) {
      for (const part of [0.1, 0.5, 0.9]) {
        for (const more of [touch, {}]) {
          page = openPage();
          freshDocument();
          const copy = open({ pages, page: 90 > pages ? 7 : 90 }, 314);
          show(copy, to);
          settle();
          const blade = is("hot")[0]!;
          const { left, width } = placeOf(blade);
          assert.equal(strip.parts[blade - 1]!.word!.textContent, String(to));
          pointer("down", left + width * part, more);
          pointer("up", left + width * part, more);
          assert.deepEqual(sent, [to], `${how}, ${to} of ${pages}, at ${part}`);
        }
      }
    }
  }
  open({ pages: 200, page: 90 }, 314);
  type("137");
  settle();
  const { left, width } = placeOf(17);
  pointer("down", left + width / 2, touch);
  pointer("move", left + width - 1, touch);
  pointer("up", left + width - 1, touch);
  assert.deepEqual(sent, [firstOn(17, 200, 24) - 1]);
});

test("a short tap on the row while a number is typed is seen open, though the field loses the focus", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  open();
  field.focus();
  type("3");
  pointer("down", middle(18), touch);
  pointer("up", middle(18), touch);
  assert.deepEqual([sent, is("hot"), field.value], [[18], [18], "18"]);
});

test("the field: pressing on the row while a number is typed chooses on the row", () => {
  open();
  field.focus();
  type("3");
  pointer("down", middle(14));
  strip.parts[13]!.focus();
  pointer("up", middle(14));
  assert.deepEqual([sent, field.value], [[14], "14"]);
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
  pointer("down", middle(3));
  pointer("up", middle(3));
  tell(root, "click", { target: strip.parts[2], button: 0, detail: 1 }); // the one that follows the press
  tell(root, "click", { target: strip.parts[8], button: 0, detail: 1 }); // and one without a press, told as a first click
  assert.deepEqual(sent, [21, 3, 9]);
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

test("a press follows the link, unless the page says no", () => {
  open({ href: "/list/{page}" });
  assert.equal(strip.parts[2]!.getAttribute("href"), "/list/3");
  pointer("down", middle(14));
  pointer("up", middle(14));
  assert.deepEqual([strip.parts[13]!.clicked, sent], [1, [14]]);
  root.addEventListener("xpui-pagination-change", (event) => event.preventDefault());
  pointer("down", middle(3));
  pointer("up", middle(3));
  assert.deepEqual([strip.parts[2]!.clicked, sent], [0, [14, 3]]);
});

test("addresses and the page come from the links that were there", () => {
  const copy = open({}, 560, undefined, { links: 10, here: 3, href: (n) => (n === 1 ? "/2026/list" : `/2026/list/${n}`) });
  assert.deepEqual([copy.page, copy.pages, current()], [3, 10, [3]]);
  assert.deepEqual([back.getAttribute("href"), on.getAttribute("href")], ["/2026/list/2", "/2026/list/4"]);
  copy.go(2);
  assert.equal(back.getAttribute("href"), "/2026/list");
  copy.setPages(40);
  copy.go(40);
  assert.deepEqual([strip.parts.length, strip.parts[23]!.getAttribute("href")], [24, "/2026/list/40"]);
});

test("the pattern behind some addresses: the last number that fits all of them, whatever the first one looks like", () => {
  const of = (...links: [number, string][]): string | undefined => patternOf(new Map(links));
  assert.equal(of([1, "/a"], [2, "/a/2"], [3, "/a/3"]), "/a/{page}");
  assert.equal(of([1, "/2/x?page=1"], [2, "/2/x?page=2&per=2"]), "/2/x?page=2&per={page}"); // two to choose from, and nothing that tells
  assert.equal(of([1, "/2/x?p=1&n=2"], [2, "/2/x?p=2&n=2"], [3, "/2/x?p=3&n=2"]), "/2/x?p={page}&n=2");
  assert.equal(of([1, "#"], [2, "#"]), undefined);
  assert.equal(fill("/{page}/of/{pages}", 2, 9), "/2/of/9");
});

test("the number of pages can change while it is there", () => {
  const copy = open({}, 314);
  copy.setPages(5);
  settle();
  assert.deepEqual([strip.parts.length, copy.pages, copy.page, current(), all.textContent, field.getAttribute("aria-label"), strip.getAttribute("data-xpui-few")], [5, 5, 5, [5], "5", "Page, of 5", "7"]);
  assert.ok(Math.abs(strip.parts.reduce((sum, _, i) => sum + widthOf(i + 1), 4 * 3) - 314) < 0.2);
  copy.setPages(200);
  settle();
  assert.deepEqual([strip.parts.length, copy.page, all.textContent, strip.hasAttribute("data-xpui-few")], [24, 5, "200", false]);
  assert.ok(Math.abs(strip.parts.reduce((sum, _, i) => sum + widthOf(i + 1), 23 * 3) - 314) < 0.2);
  key("End");
  assert.equal(focused, strip.parts[23]);
  copy.setPages(Number.NaN);
  assert.deepEqual([copy.pages, sent], [200, []]);
  copy.setPages(3);
  assert.deepEqual([focused, copy.page], [strip.parts[2], 3]);
});

test("an option that says another number than the links: as many blades as that needs", () => {
  open({ pages: 5 }, 314, undefined, { links: 24 });
  assert.deepEqual([strip.parts.length, current()], [5, [5]]);
  open({ pages: 40 }, 314, undefined, { links: 5, here: 2 });
  assert.deepEqual([strip.parts.length, current(), strip.parts[23]!.word!.textContent], [24, [1], "40"]);
});

test("the browser's Back: the row goes along and tells nobody, also when the page was kept as it was left", () => {
  open();
  pointer("down", middle(14));
  pointer("up", middle(14));
  const own = page.html.ownerDocument as unknown as { URL: string };
  own.URL = "https://shop.test/list?page=14";
  view.dispatchEvent(new Event("popstate"));
  assert.deepEqual(current(), [14]);
  own.URL = "https://shop.test/list"; // it has no number, but this is where it started
  view.dispatchEvent(new Event("popstate"));
  assert.deepEqual([current(), sent], [[7], [14]]);

  pointer("down", middle(3));
  pointer("up", middle(3));
  assert.deepEqual(current(), [3]);
  view.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
  assert.deepEqual([current(), sent], [[7], [14, 3]]);
});

test("the browser's Back for something else on the page: a row whose address was never written stays where the content is", () => {
  const own = (): { URL: string } => page.html.ownerDocument as unknown as { URL: string };
  const choose = (to: number): void => (pointer("down", middle(to)), pointer("up", middle(to)), undefined);
  const backTo = (url: string): void => {
    own().URL = url;
    view.dispatchEvent(new Event("popstate"));
  };
  for (const start of ["https://shop.test/list", "https://shop.test/list?page=7"]) {
    freshDocument();
    own().URL = start;
    open();
    root.addEventListener("xpui-pagination-change", (event) => event.preventDefault());
    choose(14);
    own().URL = `${start}#picture`;
    backTo(start);
    assert.deepEqual([current(), sent], [[14], [14]], start);
  }
  // one that writes it is followed, also when it does so late and goes straight back
  freshDocument();
  open();
  root.addEventListener("xpui-pagination-change", (event) => {
    event.preventDefault();
    own().URL = `https://shop.test/list?page=${(event as CustomEvent<{ page: number }>).detail.page}`;
  });
  choose(14);
  backTo("https://shop.test/list");
  assert.deepEqual([current(), sent], [[7], [14]]);
});

test("the browser's Back after a reload: the address leads, for pages and for names, though nothing was chosen here yet", () => {
  const own = page.html.ownerDocument as unknown as { URL: string };
  own.URL = "https://shop.test/list?page=14";
  open({}, 560, undefined, { here: 14 });
  own.URL = "https://shop.test/list?page=7";
  view.dispatchEvent(new Event("popstate"));
  assert.deepEqual([current(), sent], [[7], []]);
  own.URL = "https://shop.test/list#1";
  open({}, 900, [70, 60, 90]);
  own.URL = "https://shop.test/list#3";
  view.dispatchEvent(new Event("popstate"));
  assert.deepEqual([current(), sent], [[3], []]);
});

test("a filter brings its own addresses: the old ones are gone from every link", () => {
  const copy = open({}, 560, undefined, { links: 24, here: 3, href: (n) => `/list?page=${n}` });
  copy.setPages(5, "/list?colour=red&page={page}");
  assert.deepEqual(strip.parts.map((blade) => blade.getAttribute("href")), [1, 2, 3, 4, 5].map((n) => `/list?colour=red&page=${n}`));
  assert.deepEqual([back.getAttribute("href"), on.getAttribute("href")], ["/list?colour=red&page=2", "/list?colour=red&page=4"]);
  copy.setPages(40);
  assert.equal(strip.parts[23]!.getAttribute("href"), "/list?colour=red&page=40");
});

test("addresses without a pattern: only pages that have a link are offered, none is made up, and the developer hears of it once", (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const ids = (n: number): string => `/list/${"abcdefghijklmnopqrstuvwxyz"[n - 1]!}`;
  open({}, 560, undefined, { href: ids });
  assert.equal(warn.mock.callCount(), 0, "every page has its own");
  const known = new Set(Array.from({ length: 24 }, (_, i) => ids(i + 1)));
  const copy = open({ pages: 200 }, 560, undefined, { href: ids });
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(copy.pages, 24);
  for (let x = 0; x < 560; x += 3) {
    pointer("move", x);
    for (const blade of [...strip.parts, back, on]) assert.ok(known.has(blade.getAttribute("href") ?? ids(1)), `${blade.getAttribute("href")} at ${x}`);
  }
  pointer("leave", 0);
  copy.setPages(200, "/list/{page}");
  assert.deepEqual([copy.pages, strip.parts[23]!.getAttribute("href"), warn.mock.callCount()], [200, `/list/${firstOn(23, 200, 24)}`, 1]);
});

const offset = (n: number): string => `/list?offset=${(n - 1) * 20}`;

test("addresses without a pattern: Back and Next lead where the server said", (t) => {
  t.mock.method(console, "warn", () => {});
  const copy = open({}, 560, undefined, { here: 90, of: 200, href: offset });
  assert.deepEqual([copy.page, copy.pages, back.getAttribute("href"), on.getAttribute("href")], [90, 200, offset(89), offset(91)]);
  tell(root, "click", { target: on, button: 0, detail: 1 });
  assert.deepEqual([sent, strip.parts[bladeOf(91, 200, 24)]!.getAttribute("href")], [[91], offset(91)]);
});

test("addresses without a pattern: a page without one is no link, and links past the end don't count for the pages that are left", (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const copy = open({}, 560, undefined, { here: 90, of: 200, href: offset });
  copy.go(137);
  assert.deepEqual([copy.page, strip.parts[bladeOf(137, 200, 24)]!.hasAttribute("href")], [137, false]);
  copy.setPages(20); // 26 addresses are known, and only three of these pages are among them
  assert.equal(warn.mock.callCount(), 2);
  assert.ok(strip.parts.every((blade) => blade.hasAttribute("href")));
});

test("a number as text where not every page can be reached, and a field again once it can", (t) => {
  t.mock.method(console, "warn", () => {});
  const copy = open({}, 560, undefined, { here: 90, of: 200, href: offset });
  assert.deepEqual([field.hidden, now.hidden, now.textContent], [true, false, "90"]);
  copy.setPages(200, "/list/{page}");
  assert.deepEqual([field.hidden, now.hidden, field.value], [false, true, "90"]);
  open({}, 560, undefined, { href: offset });
  assert.deepEqual([field.hidden, now.hidden], [false, true], "all 24 have a link");
});

test("numbers may be written with a comma", () => {
  const copy = open({}, 560, undefined, { here: 1100, of: 1200, href: (n) => `/list/${n}`, says: (n) => n.toLocaleString("en") });
  assert.deepEqual([copy.page, copy.pages, on.getAttribute("href")], [1100, 1200, "/list/1101"]);
});

test("what the links say holds in the export, so a server may move aria-current and nothing else", () => {
  for (const values of [{ pages: 5, page: 2 }, { pages: 400, page: 120 }]) assert.doesNotMatch(render(piece, values, "html"), /data-xpui-pages?=/);
});

test("a name says itself to a screen reader, and choosing it again leads there again", () => {
  open({}, 900, [70, 60, 90]);
  for (let i = 0; i < 2; i++) {
    pointer("down", 120);
    pointer("up", 120);
  }
  assert.deepEqual([sent, said.textContent, strip.parts[1]!.clicked], [[2, 2], "Name 2", 2]);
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
  strip.wide = strip.offsetWidth = 300;
  resized();
  assert.ok(Math.abs(strip.parts.reduce((sum, _, i) => sum + widthOf(i + 1), 23 * 3) - 300) < 0.2);
});

test("hidden at first, the row is placed when it is shown", () => {
  open({}, 0);
  assert.equal(root.hasAttribute("data-xpui-live"), false);
  strip.wide = strip.offsetWidth = 560;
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

test("going somewhere from code: past the end to the last page, to no number nowhere. Nobody is told, and no link is followed", () => {
  const copy = open();
  copy.go(99);
  copy.go(Number.NaN);
  assert.equal(copy.page, 24);
  copy.go(-3);
  assert.deepEqual([copy.page, sent, clicked(), said.textContent], [1, [], [], "Page 1 of 24"]);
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
  assert.deepEqual([sent, now.hidden], [[], false]);
});

test("after destroy nothing answers any more, not even a tap that was still closing, and it can be mounted again", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const copy = open();
  pointer("down", middle(18), touch);
  pointer("up", middle(18), touch);
  copy.destroy();
  copy.go(3);
  copy.setPages(3);
  focused = undefined;
  key("ArrowRight");
  type("3");
  view.dispatchEvent(new Event("popstate"));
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
        return { page, copy, use: () => tell(root, "click", { target: strip.parts[2], button: 0, detail: 0 }), look: () => [is("hot"), is("near"), current(), sent, focused, said.textContent, strip.parts.map((_, i) => widthOf(i + 1)), strip.parts.some((blade) => blade.clicked > 0)] };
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
