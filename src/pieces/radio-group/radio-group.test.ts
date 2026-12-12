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
import { shownAt, standing, topsOf } from "./rows.ts";

/** Rows of 65px, and what a chosen one adds. The sizes a browser would work out, by the words in them. */
const HEAD = 65;
const MORE: Readonly<Record<string, number>> = { "One line.": 28, "Two lines of it.": 48 };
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
    Object.assign(this.style, { translate: "", height: "", opacity: "", clipPath: "" });
  }
  get css(): Record<string, string> {
    return this.style as unknown as Record<string, string>;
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
    if (selector.startsWith(".")) return this.className.split(" ").includes(selector.slice(1));
    if (selector === "input") return this.tag === "input";
    if (selector === 'input[type="radio"]') return this.tag === "input";
    if (selector === "input:checked") return this.tag === "input" && this.checked;
    if (selector === "a") return this.tag === "a";
    if (selector === "[id]") return this.hasAttribute("id");
    throw new Error(`the test page does not know ${selector}`);
  }
  matches(selector: string): boolean {
    return selector === ":disabled" && (this.hasAttribute("disabled") || (this.parent instanceof Part && this.parent.matches(selector)));
  }
  override closest(selector: string): FakeElement | null {
    if (selector !== "a, button") return super.closest(selector);
    return this.fits("a") ? this : this.parent instanceof Part ? this.parent.closest(selector) : null;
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
  prepend(part: Part): void {
    this.append(part);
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
  get offsetWidth(): number {
    return 340;
  }
  get offsetHeight(): number {
    return this.getBoundingClientRect().height;
  }
  getBoundingClientRect(): DOMRect {
    const height = this.fits(`.${NAME}more`) ? MORE[this.textContent]! : HEAD;
    const row = this.fits(`.${NAME}head`) ? (this.parent as Part) : this;
    const top = row.fits(`.${NAME}row`) ? (row.parent as Part).nodes.indexOf(row) * HEAD : 0;
    return { left: 0, top, width: 340, height, right: 340, bottom: top + height } as DOMRect;
  }
  getAnimations(): [] {
    return [];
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
  const view = Object.assign(new EventTarget(), defaultView, { getComputedStyle: () => ({ direction: "ltr", getPropertyValue: () => "200ms" }) });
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
  const isMoving = (): boolean => part("block").hasAttribute("data-xpui-moving");
  return {
    copy, part, rows, inputs, isMoving,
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
    /** The plate under the rows, in px from the top. */
    piece(): readonly number[] {
      const { translate, height } = part("plate").css;
      const from = parseFloat(translate!.split(" ")[1]!);
      return [from, from + parseFloat(height!)];
    },
    /** The rows whose words have the colour of a choice on the way. */
    lit: (): number[] => rows().flatMap((row, i) => (row.hasAttribute("data-xpui-lit") ? [i] : [])),
    /** Everything a movement writes. */
    written: (): string[] => [root, ...root.all].flatMap(({ css, style }) => [css["translate"], css["height"], css["opacity"], css["clipPath"], ...style.properties.values()]).filter((value) => value) as string[],
  };
}

test("the rows stand where the stylesheet puts them: one under the other, the chosen one with what it adds", () => {
  const heights = [{ head: 65, more: 28 }, { head: 65, more: 48 }, { head: 45, more: 0 }];
  assert.deepEqual(standing(heights, 1), { talls: [65, 113, 45], from: 65, to: 178 });
  assert.deepEqual(standing(heights, -1), { talls: [65, 65, 45], from: 0, to: 0 });
  assert.deepEqual(topsOf([65, 113, 45]), [0, 65, 178, 223]);
  assert.deepEqual([-1, 0.8, 0.9, 1].map((open) => Math.round(shownAt(open) * 100)), [0, 0, 50, 100]);
});

test("at rest nothing of ours is written, and the room for every addition is kept, also when the chosen row has none", () => {
  for (const chosen of ["b", "c"]) {
    freshPage();
    const { part, written, isMoving } = open({ ...SAMPLE, chosen });
    assert.deepEqual([written(), isMoving(), page.waiting()], [[], false, 0]);
    const room = part("room");
    assert.deepEqual(room.querySelectorAll(`.${NAME}more`).map(({ textContent }) => textContent), ["One line.", "Two lines of it."]);
    assert.deepEqual([room.querySelectorAll(`.${NAME}head`).length, room.ariaHidden, room.inert, room.querySelectorAll("input").length, room.querySelectorAll("[id]").length], [4, "true", true, 0, 0], "nobody reads it, gets into it or finds an id twice");
  }
});

test("the highlight sets off from the old row, goes as a whole, and at rest the stylesheet has it again", () => {
  const { choose, piece: at, isMoving, written, chosen } = open();
  choose("a");
  assert.deepEqual([chosen(), isMoving(), at()], ["a", true, [65, 178]], "it is drawn where it was before anyone sees a frame");
  page.frames(4);
  const [from, to] = at() as [number, number];
  const way = (65 - from) / 65;
  assert.ok(way > 0.1 && way < 1 && Math.abs((178 - to) / (178 - 93) - way) < 0.001, `both edges are as far on their way: ${from} ${to}`);
  page.frames(120);
  assert.deepEqual([isMoving(), written(), page.waiting()], [false, [], 0]);
});

test("chosen again on its way, it turns round where it is", () => {
  const { choose, piece: at, rows, isMoving } = open();
  choose("a");
  page.frames(4);
  const there = at();
  const before = rows().map(({ css }) => css["translate"]);
  choose("c");
  page.frames(0);
  assert.deepEqual([at(), rows().map(({ css }) => css["translate"])], [there, before], "nothing jumps");
  page.frames(120);
  assert.equal(isMoving(), false);
});

test("only the words of the new choice turn, once the plate comes under them, and no row is ever drawn twice or cut", () => {
  const { root, choose, lit, piece: at, isMoving } = open({ ...SAMPLE, chosen: "a" });
  choose("c");
  assert.deepEqual(lit(), [], "the old one has turned back at once");
  for (let i = 0; i < 200 && isMoving(); i++) {
    page.frames(1);
    if (isMoving() && lit().length === 0) assert.ok(at()[1]! <= 158 + 48, "the plate is not there yet");
    assert.ok(lit().every((row) => row === 2), "the one it passes stays as it is");
  }
  assert.deepEqual([isMoving(), lit()], [false, []]);
  assert.ok(root.all.every(({ css }) => !css["clipPath"]));
});

test("with nothing chosen yet the highlight opens in its own row", () => {
  const { choose, piece: at } = open({ ...SAMPLE, chosen: "none" });
  choose("b");
  assert.deepEqual(at(), [97.5, 97.5]);
});

test("asked for less movement it is there at once, also when it was on its way", () => {
  const { choose, isMoving, written } = open();
  choose("a");
  page.frames(2);
  page.prefersReduced(true);
  assert.deepEqual([isMoving(), written()], [false, []]);
  page.frames(1); // the one that was asked for already
  choose("c");
  assert.deepEqual([isMoving(), written(), page.waiting()], [false, [], 0]);
});

test("what a choice adds is said once it is chosen, and only then", () => {
  const { part, choose } = open();
  assert.equal(part("said").textContent, "");
  choose("a");
  assert.equal(part("said").textContent, "One line.");
  choose("c");
  assert.equal(part("said").textContent, "");
});

test("a script that chose one itself calls refresh, and the piece goes there without a word", () => {
  const { copy, inputs, isMoving, part } = open();
  copy.refresh();
  assert.equal(isMoving(), false, "nothing has changed");
  inputs()[0]!.checked = true;
  copy.refresh();
  assert.deepEqual([isMoving(), part("said").textContent], [true, ""]);
});

test("after a script chose one without a word, the next press or key sets off from there", () => {
  for (const type of ["pointerdown", "keydown"]) {
    freshPage();
    const { inputs, part, choose, piece: at } = open();
    inputs()[0]!.checked = true;
    part("rows").dispatchEvent(Object.defineProperty(new Event(type), "target", { value: part("rows") }));
    choose("c");
    assert.deepEqual(at(), [0, 93], type);
  }
});

/** What a browser does with a form that is reset. */
function reset(form: EventTarget, putBack: () => void): void {
  own.dispatchEvent(Object.defineProperty(new Event("reset", { cancelable: true }), "target", { value: form }));
  putBack();
  mock.timers.tick(1);
}

test("after a reset it stands where the form put it, and the next one sets off from there", () => {
  const { choose, inputs, isMoving, piece: at } = open();
  const form = new EventTarget();
  for (const input of inputs()) input.form = form;
  choose("a");
  page.frames(3);
  reset(form, () => void (inputs()[1]!.checked = true));
  assert.equal(isMoving(), false);
  choose("c");
  assert.deepEqual(at(), [65, 178]);
});

test("the browser's back button brings a choice back without an event", () => {
  const { choose, inputs, piece: at, isMoving } = open();
  inputs()[0]!.checked = true;
  (own.defaultView as unknown as EventTarget).dispatchEvent(new Event("pageshow"));
  assert.equal(isMoving(), false);
  choose("c");
  assert.deepEqual(at(), [0, 93]);
});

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

test("chosen while nobody sees it, or in a list where rows are hidden, it only stands right", () => {
  const { root, part, choose, isMoving, rows } = open();
  const seen = Part.prototype.getBoundingClientRect;
  Part.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 }) as DOMRect;
  choose("a");
  Part.prototype.getBoundingClientRect = seen;
  assert.deepEqual([isMoving(), page.waiting()], [false, 0]);
  rows()[2]!.setAttribute("hidden", "");
  mount(asRoot(root)).destroy();
  mount(asRoot(root));
  assert.equal(part("room").querySelectorAll(`.${NAME}head`).length, 3, "it keeps no room");
});

test("rows that come or say something else are measured again", () => {
  const { part, choose, isMoving } = open();
  const more = build(radioGroupMarkup({ ...SAMPLE, choices: [{ value: "e", words: "E", more: "One line." }] }).toString()).querySelector(`.${NAME}row`)!;
  part("rows").append(more);
  assert.equal(part("room").querySelectorAll(`.${NAME}head`).length, 5);
  choose("e");
  assert.ok(isMoving());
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
  const { root, copy, choose, part, written } = open();
  choose("a");
  page.frames(2);
  copy.destroy();
  page.frames(3);
  assert.deepEqual([part("room"), part("plate"), written(), page.waiting(), part("said").textContent], [null, null, [], 0, ""]);
  choose("c");
  assert.equal(page.waiting(), 0, "it is nobody's any more");
  const again = use(root);
  again.choose("b");
  assert.deepEqual([again.isMoving(), again.piece(), again.part("rows").querySelectorAll("input").length], [true, [130, 195], 4]);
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
    const one = open();
    return { page, copy: one.copy, use: () => one.choose("a"), look: () => [one.chosen(), one.isMoving(), one.isMoving() ? one.piece() : [], one.part("said").textContent] };
  });
});
