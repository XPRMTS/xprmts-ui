import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { readCss } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { radioGroupMarkup, type RadioGroup } from "./markup.ts";
import { piece } from "./piece.ts";
import { mount } from "./radio-group.ts";
import { drawingOf, numbersOf, standing } from "./rows.ts";

const NAME = "xpui-radio-group__";

/** An element as the markup made it, with as much of a browser as the module asks for. */
class Part extends FakeElement {
  readonly nodes: Part[] = [];
  className: string;
  readonly tag: string;
  own = "";
  ariaHidden = "";
  inert = false;
  form: EventTarget | null = null;
  #isOn = false;

  constructor(page: FakeDocument, tag: string, attributes: Record<string, string> = {}) {
    super(page, attributes);
    this.tag = tag;
    this.className = attributes["class"] ?? "";
    this.#isOn = "checked" in attributes;
  }
  /** Each head is 60px high, what A adds 20 and what B adds 40. */
  get offsetHeight(): number {
    return this.className.endsWith("head") ? 60 : this.className.endsWith("more") ? (this.textContent.startsWith("Two") ? 40 : 20) : 0;
  }
  offsetWidth = 300;
  getBoundingClientRect() {
    return { left: 0, top: 0, width: this.offsetWidth, height: this.offsetHeight };
  }
  get textContent(): string {
    return this.own + this.nodes.map(({ textContent }) => textContent).join("");
  }
  set textContent(text: string) {
    this.own = text;
  }
  get name(): string {
    return this.getAttribute("name") ?? "";
  }
  set name(name: string) {
    this.setAttribute("name", name);
  }
  get value(): string {
    return this.getAttribute("value") ?? "on";
  }
  get defaultChecked(): boolean {
    return this.hasAttribute("checked");
  }
  get checked(): boolean {
    return this.#isOn;
  }
  /** Radio buttons with one name and one form are one question, wherever they stand. */
  set checked(on: boolean) {
    if (on) for (const one of everyRadio()) if (one.name === this.name && one.form === this.form) one.#isOn = false;
    this.#isOn = on;
  }
  get all(): Part[] {
    return this.nodes.flatMap((node) => [node, ...node.all]);
  }
  fits(selector: string): boolean {
    if (selector.includes(", ")) return selector.split(", ").some((one) => this.fits(one));
    if (selector === "a" || selector === "button") return this.tag === selector;
    if (selector.startsWith(".")) return this.className.split(" ").includes(selector.slice(1));
    if (selector === "input") return this.tag === "input";
    if (selector === 'input[type="radio"]') return this.tag === "input";
    if (selector === "input:checked") return this.tag === "input" && this.checked;
    if (selector === "[id]") return this.hasAttribute("id");
    throw new Error(`the test page does not know ${selector}`);
  }
  matches(selector: string): boolean {
    return selector === ":disabled" && (this.hasAttribute("disabled") || (this.parent instanceof Part && this.parent.matches(selector)));
  }
  override closest(selector: string): FakeElement | null {
    if (!selector.startsWith(`.${NAME}`)) return super.closest(selector);
    return this.fits(selector) ? this : this.parent instanceof Part ? this.parent.closest(selector) : null;
  }
  override querySelector(selector: string): Part | null {
    return this.all.find((part) => part.fits(selector)) ?? null;
  }
  querySelectorAll(selector: string): Part[] {
    return this.all.filter((part) => part.fits(selector));
  }
  append(...parts: Part[]): void {
    for (const part of parts) {
      part.parent = this;
      this.nodes.push(part);
    }
    tellOf(this);
  }
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.setAttribute(name, "");
    else this.removeAttribute(name);
  }
  remove(): void {
    const { nodes } = this.parent as Part;
    nodes.splice(nodes.indexOf(this), 1);
    tellOf(this.parent as Part);
  }
  contains(part: unknown): boolean {
    return part === this || this.all.includes(part as Part);
  }
  cloneNode(): Part {
    const { className, tag, own } = this;
    const attributes = Object.fromEntries(["id", "name", "value"].filter((name) => this.hasAttribute(name)).map((name) => [name, this.getAttribute(name)!]));
    const twin = Object.assign(new Part(this.ownerDocument, tag, attributes), { className, own });
    twin.append(...this.nodes.map((node) => node.cloneNode()));
    return twin;
  }
}

const everyRadio = (): Part[] => top.querySelectorAll("input");
let watching: { readonly root: Part; readonly tell: (records: readonly { target: Part }[]) => void }[] = [];
const tellOf = (target: Part): void => {
  for (const { root, tell } of watching) if (root.contains(target)) tell([{ target }]);
};

let page: FakePage;
let own: FakeDocument & EventTarget;
let top: Part;
function freshPage(): void {
  page = openPage();
  watching = [];
  const { defaultView } = page.html.ownerDocument;
  const view = Object.assign(new EventTarget(), defaultView, { ResizeObserver: class { observe() {} disconnect() {} }, getComputedStyle: () => ({ direction: "ltr", getPropertyValue: () => "200ms" }) });
  own = Object.assign(new EventTarget(), page.html.ownerDocument, { defaultView: view, createElement: (tag: string) => new Part(own, tag) }) as unknown as typeof own;
  top = new Part(own, "body");
  top.parent = page.html;
  Object.assign(top, { getRootNode: () => top });
  const Attributes = globalThis.MutationObserver as unknown as new (tell: () => void) => { observe(on: FakeElement, what: object): void; disconnect(): void };
  globalThis.MutationObserver = class {
    readonly #attributes: InstanceType<typeof Attributes>;
    readonly #tell: (records: readonly { target: Part }[]) => void;
    constructor(tell: () => void) {
      this.#attributes = new Attributes(tell);
      this.#tell = tell;
    }
    observe(root: Part, what: MutationObserverInit): void {
      if (what.childList) watching.push({ root, tell: this.#tell });
      else this.#attributes.observe(root, what);
    }
    disconnect(): void {
      watching = watching.filter(({ tell }) => tell !== this.#tell);
      this.#attributes.disconnect();
    }
  } as unknown as typeof MutationObserver;
}
beforeEach(() => {
  freshPage();
  mock.timers.enable({ apis: ["setTimeout"] });
});
afterEach(() => mock.timers.reset());

/** Makes the elements that a piece of markup stands for. */
function build(markup: string): Part {
  const open: Part[] = [new Part(own, "none")];
  for (const [, end, tag, inside, isEmpty, text] of markup.matchAll(/<(\/?)([\w-]+)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g)) {
    const around = open.at(-1)!;
    if (text !== undefined) around.own += text.trim();
    else if (end) open.pop();
    else {
      const made = new Part(own, tag!, Object.fromEntries([...inside!.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(([, name, value]) => [name!, value ?? ""])));
      around.append(made);
      if (!isEmpty && tag !== "input") open.push(made);
    }
  }
  return open[0]!.nodes[0]!;
}

const SAMPLE: RadioGroup = {
  title: "Who",
  name: "who",
  chosen: "b",
  choices: [
    { value: "a", words: "A", note: "Just A", more: "One line." },
    { value: "b", words: "B", note: "Just B", more: "Two lines of it.", extra: { id: "b" } },
    { value: "c", words: "C" },
    { value: "d", words: "D", disabled: true },
  ],
};

function open(group: RadioGroup = SAMPLE, into = top) {
  const root = build(radioGroupMarkup(group).toString());
  into.append(root);
  return { root, ...use(root) };
}
function use(root: Part) {
  const copy = mount(asRoot(root));
  const part = (name: string): Part => root.querySelector(`.${NAME}${name}`)!;
  const rows = (): Part[] => part("rows").querySelectorAll(`.${NAME}row`);
  const inputs = (): Part[] => part("rows").querySelectorAll("input");
  return {
    copy, part, rows, inputs,
    chosen: (): string => inputs().filter(({ checked }) => checked).map(({ value }) => value).join(),
    /** What a browser does when a row is chosen, in its order. */
    choose(value: string): void {
      const input = inputs().find((one) => one.value === value)!;
      if (input.matches(":disabled") || input.checked) return;
      input.checked = true;
      for (const type of ["input", "change"]) {
        const event = Object.defineProperty(new Event(type), "target", { value: input });
        part("rows").dispatchEvent(event);
        root.dispatchEvent(Object.defineProperty(new Event(type), "target", { value: input }));
      }
    },
  };
}

test("the room for every addition is kept, also when the chosen row has none, and nobody reads it", () => {
  for (const chosen of ["b", "c"]) {
    freshPage();
    const room = open({ ...SAMPLE, chosen }).part("room");
    assert.deepEqual(room.querySelectorAll(`.${NAME}more`).map(({ textContent }) => textContent), ["One line.", "Two lines of it."]);
    assert.deepEqual([room.querySelectorAll(`.${NAME}head`).length, room.ariaHidden, room.inert, room.querySelectorAll("input").length, room.querySelectorAll("[id]").length], [4, "true", true, 0, 0], "nobody reads it, gets into it or finds an id twice");
  }
});

/** The highlight, in px from the top of the rows, and how much of each addition is seen. */
const lit = (one: ReturnType<typeof open>) => {
  const px = (name: string): number => parseFloat(one.part("plate").style.properties.get(`--xpui-radio-group-${name}`)!);
  const seen = (around: Part): number[] => around.querySelectorAll(`.${NAME}more`).map(({ style }) => Number(style.properties.get("opacity")));
  return { from: px("from"), to: px("to"), thin: px("thin"), seen: seen(one.part("rows")), over: seen(one.part("over")) };
};

test("the highlight is one box that lies over the chosen row, with the rows once more in it, and nobody reads or presses those", () => {
  const one = open();
  assert.deepEqual(lit(one), { from: 60, to: 160, thin: 0, seen: [0, 1], over: [0, 1] });
  const plate = one.part("plate");
  assert.deepEqual([plate.ariaHidden, plate.inert, plate.querySelectorAll("input").length, plate.querySelectorAll("[id]").length, plate.querySelectorAll(`.${NAME}head`).length], ["true", true, 0, 0, 4]);
});

test("it reaches for the new row with its front edge, stays in one piece, and lands with less than a pixel to go", () => {
  for (const [chosen, next, end] of [["a", "c", [120, 180]], ["c", "a", [0, 80]], ["d", "b", [60, 160]], ["b", "c", [120, 180]]] as const) {
    freshPage();
    const one = open({ ...SAMPLE, chosen });
    const { from, to } = lit(one);
    one.choose(next);
    const way = [{ from, to, thin: 0 }];
    for (let i = 0; i < 200 && page.waiting() > 0; i++) (page.frames(1), way.push(lit(one)));
    const last = way.at(-1)!;
    assert.deepEqual([last.from, last.to, last.thin, page.waiting()], [...end, 0, 0], `${chosen} to ${next}`);
    for (const now of way) assert.ok(now.to - now.from > 40 && now.from >= 0, "one piece, never gone");
    const isDown = end[0] > from;
    const done = (now: { from: number; to: number }) => ({ from: (now.from - from) / (end[0] - from), to: (now.to - to) / (end[1] - to) }); // of its way, from 0 to 1
    assert.ok(way.slice(1, 12).some((now) => (isDown ? done(now).to - done(now).from : done(now).from - done(now).to) > 0.1), `the front edge is ahead, ${chosen} to ${next}`);
    const step = way.slice(1).map((now, i) => Math.max(Math.abs(now.from - way[i]!.from), Math.abs(now.to - way[i]!.to)));
    assert.ok(step.at(-1)! < 1, `its last step is less than a pixel: ${step.at(-1)}`);
  }
});

test("there is one dot at any moment, that of the choice: a row the highlight only passes has none", () => {
  const one = open({ ...SAMPLE, chosen: "a" });
  const dots = (): number[] => one.part("over").querySelectorAll(`.${NAME}row`).flatMap((row, i) => (row.hasAttribute("data-xpui-chosen") ? [i] : []));
  assert.deepEqual(dots(), [0]);
  one.choose("c");
  for (let i = 0; i < 200 && page.waiting() > 0; i++) {
    page.frames(1);
    assert.deepEqual(dots(), [2]);
  }
});

test("the dot is in the highlight before the highlight is on the page, so it does not fade in as the page opens", () => {
  const { part } = open({ ...SAMPLE, chosen: "a" });
  const block = part("block");
  const came: boolean[][] = [];
  const append = block.append.bind(block);
  block.append = (...parts) => {
    for (const one of parts) if (one.className === `${NAME}plate`) came.push(one.querySelectorAll(`.${NAME}row`).map((row) => row.hasAttribute("data-xpui-chosen")));
    append(...parts);
  };
  part("rows").append(new Part(own, "span")); // rows that change are drawn again
  assert.equal(came.length, 1);
  assert.deepEqual(came[0]!.flatMap((has, i) => (has ? [i] : [])), [0]);
});

test("another choice halfway turns it round from where it is", () => {
  const one = open({ ...SAMPLE, chosen: "a" });
  one.choose("c");
  page.frames(5);
  const halfway = lit(one);
  one.choose("a");
  page.frames(1);
  const next = lit(one);
  assert.ok(Math.abs(next.from - halfway.from) < 12 && Math.abs(next.to - halfway.to) < 12, "no jump");
  page.frames(300);
  assert.deepEqual([lit(one).from, lit(one).to], [0, 80]);
});

test("a choice by the page goes there too, a reset and Back put it there at once, and so does less movement", () => {
  const one = open({ ...SAMPLE, chosen: "a" });
  one.inputs()[2]!.checked = true;
  one.copy.refresh();
  assert.ok(page.waiting() > 0);
  page.frames(300);
  assert.deepEqual([lit(one).from, lit(one).to], [120, 180]);
  one.inputs()[0]!.checked = true;
  (own.defaultView as unknown as EventTarget).dispatchEvent(new Event("pageshow"));
  assert.deepEqual([lit(one).from, lit(one).to, page.waiting()], [0, 80, 0]);
  page.prefersReduced(true);
  one.choose("c");
  assert.deepEqual([lit(one).from, lit(one).to, lit(one).seen], [120, 180, [0, 0]]);
});

test("where nothing was chosen it opens in its own row", () => {
  const one = open({ ...SAMPLE, chosen: "none" });
  assert.equal(lit(one).to - lit(one).from, 0);
  one.choose("c");
  page.frames(2);
  assert.ok(lit(one).from > 120 && lit(one).to < 180 && lit(one).to > lit(one).from);
});

test("drawn out it is a little narrower, by itself it is not, and it never leaves the surface", () => {
  const heights = [{ head: 60, more: 20 }, { head: 60, more: 40 }, { head: 60, more: 0 }];
  for (const i of [0, 1, 2]) assert.equal(drawingOf(heights, numbersOf(standing(heights, i))).thin, 0);
  const out = drawingOf(heights, { ...numbersOf(standing(heights, 2)), from: -9, to: 400, own: 60 });
  assert.deepEqual([out.from, out.to, out.thin], [0, 180, 4]);
});

test("a list has no highlight, and its rows are left to the stylesheet", () => {
  const root = build(radioGroupMarkup({ ...SAMPLE, rows: "list" }).toString());
  top.append(root);
  const one = use(root);
  one.choose("a");
  assert.equal(one.part("plate"), null);
  assert.deepEqual([...root.all].flatMap(({ style }) => [...style.properties.keys()]), []);
  assert.equal(page.waiting(), 0);
});


test("what a choice adds is said once it is chosen, and only then", () => {
  const { part, choose } = open();
  assert.equal(part("said").textContent, "");
  choose("a");
  assert.equal(part("said").textContent, "One line.");
  choose("c");
  assert.equal(part("said").textContent, "");
});

/** What a browser does with a form that is reset. */
function reset(form: EventTarget, putBack: () => void): void {
  own.dispatchEvent(Object.defineProperty(new Event("reset", { cancelable: true }), "target", { value: form }));
  putBack();
  mock.timers.tick(1);
}

test("a choice that is missing is told, goes with the first choice, and comes back with a reset if a server had sent it", () => {
  for (const refused of [true, false]) {
    freshPage();
    const { root, part, inputs, choose } = open({ ...SAMPLE, chosen: "none", required: true, trouble: "Choose one", refused });
    const form = new EventTarget();
    for (const input of inputs()) input.form = form;
    assert.equal(root.getAttribute("aria-invalid"), refused ? "true" : null);
    part("rows").dispatchEvent(new Event("invalid"));
    assert.deepEqual([root.getAttribute("aria-invalid"), part("said").textContent], ["true", "Choose one"]);
    choose("c");
    assert.deepEqual([root.getAttribute("aria-invalid"), part("said").textContent], [null, ""]);
    reset(form, () => void (inputs()[2]!.checked = false));
    assert.equal(root.getAttribute("aria-invalid"), refused ? "true" : null);
  }
});

test("a missing choice is told as wrong for as long as it is missing, whoever changes that", () => {
  const { root, copy, inputs } = open({ ...SAMPLE, chosen: "none", required: true, refused: true });
  const invalid = (): string | null => root.getAttribute("aria-invalid");
  const set = (on: boolean, tell: () => void): void => {
    inputs()[0]!.checked = on;
    tell();
  };
  const back = (): void => void (own.defaultView as unknown as EventTarget).dispatchEvent(new Event("pageshow"));
  for (const tell of [copy.refresh, back]) {
    set(true, tell);
    assert.equal(invalid(), null);
    set(false, tell);
    assert.equal(invalid(), "true");
  }
});

test("a row that is hidden keeps no room", () => {
  const { root, part, rows } = open();
  rows()[2]!.setAttribute("hidden", "");
  mount(asRoot(root)).destroy();
  mount(asRoot(root));
  assert.equal(part("room").querySelectorAll(`.${NAME}head`).length, 3);
});

test("rows that come or say something else are measured again", () => {
  const { part, choose } = open();
  const more = build(radioGroupMarkup({ ...SAMPLE, choices: [{ value: "e", words: "E", more: "One line." }] }).toString()).querySelector(`.${NAME}row`)!;
  part("rows").append(more);
  assert.equal(part("room").querySelectorAll(`.${NAME}head`).length, 5);
  choose("e");
  assert.equal(part("said").textContent, "One line.");
});

test("two with one name keep to themselves outside a form, and neither loses its choice", () => {
  const both = [build(radioGroupMarkup(SAMPLE).toString()), build(radioGroupMarkup(SAMPLE).toString())];
  top.append(...both);
  both[1]!.querySelectorAll("input")[1]!.checked = true; // a browser keeps only the last
  const [one, two] = both.map(use);
  assert.deepEqual([one!.chosen(), two!.chosen()], ["b", "b"]);
  one!.choose("a");
  assert.deepEqual([one!.chosen(), two!.chosen()], ["a", "b"]);

  const third = build(radioGroupMarkup(SAMPLE).toString()); // comes later, and takes the choice of the one whose name it has
  top.append(third);
  third.querySelectorAll("input")[1]!.checked = true;
  assert.equal(two!.chosen(), "");
  assert.equal(use(third).chosen(), "b");
  assert.deepEqual([one!.chosen(), two!.chosen()], ["a", "b"]);
});

test("in a form the name is what is sent, and stays", () => {
  const form = new EventTarget();
  const both = [build(radioGroupMarkup(SAMPLE).toString()), build(radioGroupMarkup(SAMPLE).toString())];
  for (const root of both) for (const input of root.querySelectorAll("input")) input.form = form;
  top.append(...both);
  assert.deepEqual(both.map(use).map(({ inputs }) => inputs()[0]!.name), ["who", "who"]);
});

test("destroy leaves nothing behind, and mounted again it is the same", () => {
  const { root, copy, choose, part } = open();
  choose("a");
  copy.destroy();
  assert.deepEqual([part("room"), part("said").textContent], [null, ""]);
  choose("b");
  assert.equal(part("said").textContent, "", "it is nobody's any more");
  const again = use(root);
  again.choose("a");
  assert.deepEqual([again.part("said").textContent, part("room").querySelectorAll(`.${NAME}head`).length], ["One line.", 4]);
});

test("the markup carries what a form needs, and a quiet one says so", () => {
  const text = radioGroupMarkup({ ...SAMPLE, rows: "quiet", className: "mine", required: true, disabled: true, title: "a < b" }).toString();
  assert.match(text, /^<fieldset class="xpui-radio-group mine" data-xpui-rows="quiet" role="radiogroup"\s+disabled>/);
  assert.match(text, /a &lt; b/);
  assert.match(text, /type="radio" name="who" value="b" checked="" required="" id="b"/);
  assert.ok(!/data-xpui="/.test(text));
  for (const { id, values } of piece.presets!) assert.equal((render(piece, values, "html").match(/checked/g) ?? []).length, id === "needed" ? 0 : 1, id);
});

test("every part the stylesheet names is there, and the other way round", () => {
  const partsIn = (text: string): string[] => [...new Set(text.match(/xpui-radio-group__[a-z]+/g))].sort();
  const sheet = readCss(readFileSync(new URL("radio-group.css", import.meta.url), "utf8"));
  const styled = partsIn(sheet.declarations.map(({ rule }) => JSON.stringify(rule, (key, value) => (key === "parent" ? undefined : value))).join());
  const made = partsIn(radioGroupMarkup({ ...SAMPLE, trouble: "T" }).toString() + ["room", "radio-group"].map((file) => readFileSync(new URL(`${file}.ts`, import.meta.url), "utf8")).join());
  assert.deepEqual(styled, made);
});

test("its demo can be stopped anywhere, and leaves the choice as it was", async () => {
  await checkDemo(demo, () => {
    mock.timers.reset();
    mock.timers.enable({ apis: ["setTimeout"] });
    freshPage();
    const one = open({ ...SAMPLE, choices: SAMPLE.choices.map((choice) => ({ ...choice, disabled: false })) });
    return { page, copy: one.copy, use: () => one.choose("a"), look: () => [one.chosen(), one.part("said").textContent] };
  });
});
