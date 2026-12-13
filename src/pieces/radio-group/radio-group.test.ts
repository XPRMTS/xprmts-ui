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

test("a choice writes nothing on the rows: the stylesheet alone turns them", () => {
  const { root, part, choose } = open();
  const written = (): string => [root, ...part("rows").all].flatMap(({ style }) => [...style.properties.values()]).join();
  choose("a");
  choose("c");
  assert.deepEqual([written(), page.waiting()], ["", 0]);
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
