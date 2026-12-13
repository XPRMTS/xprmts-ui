import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, mock, test } from "node:test";
import { readCss, splitOutside } from "../../../scripts/lint/css.ts";
import { resolve } from "../../../test/support/cascade.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { daylightAt, DUSK, slitAt } from "./daylight.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { asideOf, besideOf, bladeAt, gripAt, hourWidth, middleOf, openAt, parted, rowOf, slideAt } from "./row.ts";
import { mount, type TimePickerOptions } from "./time-picker.ts";

const sizesWatched = new Set<string>();
/** The place the piece stands in gets another size. */
let resize: (width: number, height?: number) => void;

/** The row on the page. At 314 the open place is 195 wide, and a blade with its gap 5.2. */
const [LEFT, TOP, WIDE, HIGH] = [100, 50, 314, 216];

/** One of the piece's elements: as much of each as the module asks for. */
class Part extends FakeElement {
  className = "";
  hidden = false;
  parts: (Part | string)[] = [];
  selected = false;
  words = "";
  own = "";
  readonly tag: string;

  constructor(page: FakeDocument, tag: string, attributes: Readonly<Record<string, string>> = {}, parent?: FakeElement) {
    super(page, attributes, parent);
    this.tag = tag;
    if (attributes["class"]) this.className = attributes["class"];
  }
  get textContent(): string {
    return this.words || this.parts.map((part) => (typeof part === "string" ? part : part.textContent)).join("");
  }
  set textContent(words: string) {
    this.words = words;
  }
  get value(): string {
    return this.own;
  }
  // a field of type "time" keeps only what is a time
  set value(text: string) {
    this.own = this.getAttribute("type") !== "time" || /^([01]\d|2[0-3]):[0-5]\d(:\d\d)?$/.test(text) ? text : "";
  }
  get defaultValue(): string {
    return this.getAttribute("value") ?? "";
  }
  get min(): string {
    return this.getAttribute("min") ?? "";
  }
  get max(): string {
    return this.getAttribute("max") ?? "";
  }
  get required(): boolean {
    return this.hasAttribute("required");
  }
  get readOnly(): boolean {
    return this.hasAttribute("readonly");
  }
  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }
  set disabled(on: boolean) {
    if (on) this.setAttribute("disabled", "");
    else this.removeAttribute("disabled");
  }
  get form(): Part | null {
    return this.up("form");
  }
  get parentElement(): Part | null {
    return (this.parent as Part | undefined) ?? null;
  }
  up(tag: string): Part | null {
    for (let part: Part | null = this; part; part = part.parentElement) if (part.tag === tag) return part;
    return null;
  }
  override closest(selector: string): FakeElement | null {
    return selector === "fieldset" ? this.up(selector) : super.closest(selector);
  }
  matches(selector: string): boolean {
    if (selector === ":focus-within") return this.contains(focused);
    if (selector === ":focus-visible") return false; // only hand.ts asks, for the first focus on a page
    if (selector === ":focus") return focused === this;
    if (selector === "main, :has(main)") return false; // and this, for what it is to mark
    assert.equal(selector, ":disabled");
    return this.disabled || this.up("fieldset")?.disabled === true;
  }
  all(): Part[] {
    return [this, ...this.parts.flatMap((part) => (typeof part === "string" ? [] : part.all()))];
  }
  override querySelector(selector: string): FakeElement | null {
    return this.all().find((part) => `.${part.className}` === selector) ?? null;
  }
  get localName(): string {
    return this.tag;
  }
  get offsetWidth(): number {
    return this.className.endsWith("__mirror") ? 15 * this.textContent.length : WIDE;
  }
  get offsetHeight(): number {
    return HIGH;
  }
  getBoundingClientRect(): object {
    return { left: LEFT, top: TOP, width: WIDE, height: HIGH };
  }
  toggleAttribute(name: string, on: boolean): void {
    if (on !== this.hasAttribute(name)) (on ? this.setAttribute(name, "") : this.removeAttribute(name));
  }
  captured: number | undefined;
  setPointerCapture(id: number): void {
    this.captured = id;
  }
  contains(other: unknown): boolean {
    return this.all().includes(other as Part);
  }
  append(...parts: (Part | string)[]): void {
    for (const part of parts) {
      if (typeof part === "string") continue;
      if (part.parent) part.remove(); // an element stands in one place
      part.parent = this;
    }
    this.parts.push(...parts);
  }
  replaceChildren(...parts: (Part | string)[]): void {
    this.parts = [];
    this.append(...parts);
  }
  remove(): void {
    const around = this.parent as Part;
    around.parts = around.parts.filter((part) => part !== this);
    this.parent = undefined;
    if (focused === this) focused = undefined;
  }
  focus(): void {
    if (focused === this || this.matches(":disabled") || (this.tag === "div" && !this.hasAttribute("tabindex"))) return;
    const before = focused;
    focused = this;
    before?.lose(this);
    if (focused === this) this.dispatchEvent(new Event("focus"));
  }
  /** The focus goes to another element, or to none of the page's when only the window is left. */
  lose(to: Part | null): void {
    this.dispatchEvent(Object.assign(new Event("blur"), { relatedTarget: to }));
    this.tell("focusout", { relatedTarget: to });
  }
  select(): void {
    this.selected = true;
  }
  /** An event that goes up through everything around it, as a browser sends it. */
  tell(type: string, more: object = {}): Event {
    const { timeStamp = 0, ...rest } = more as { timeStamp?: number };
    const event = Object.assign(new Event(type, { cancelable: true, bubbles: true }), { ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false, isComposing: false, detail: 0 }, rest);
    Object.defineProperty(event, "timeStamp", { value: timeStamp });
    Object.defineProperty(event, "target", { value: this });
    event.composedPath = () => {
      const path: FakeElement[] = [];
      for (let part: FakeElement | undefined = this; part; part = part.parent) path.push(part);
      return path;
    };
    this.send(event);
    return event;
  }
  send(event: Event): void {
    let isStopped = false;
    const stop = event.stopPropagation.bind(event);
    event.stopPropagation = () => ((isStopped = true), stop());
    if (event.bubbles) early.dispatchEvent(event);
    for (let part: FakeElement | undefined = this; part && !isStopped; part = part.parent) FakeElement.prototype.dispatchEvent.call(part, event);
    if (!isStopped && event.bubbles) (this.ownerDocument as unknown as EventTarget).dispatchEvent(event);
  }
  override dispatchEvent(event: Event): boolean {
    if (!event.bubbles) return super.dispatchEvent(event);
    Object.defineProperty(event, "target", { value: this, configurable: true });
    this.send(event);
    return true;
  }
}

let page: FakePage;
let own: FakeDocument;
/** Who listens to the document on the way down, before anyone can stop the event. */
let early: EventTarget;
let focused: Part | undefined;
let form: Part;
let fieldset: Part;
let root: Part;
let native: Part;
let heard: string[];
/** What the page says is wrong with the time, by `setCustomValidity`. */
let refused: string | undefined;

/** How wide the words for am and pm are, in the weight of the chosen one. */
const WORDS = 28;
/** How wide the time is. am and pm begin there. */
const FIGURE = 110;
let wordsAre = WORDS;
let pmIs: number | undefined;

/** The rest of the page, as far as the piece looks at it. */
function dress(view: FakePage): void {
  early = new EventTarget();
  const late = new EventTarget();
  const listen = late.addEventListener.bind(late);
  own = Object.assign(late, view.html.ownerDocument, {
    createElement: (tag: string) => new Part(own, tag),
    addEventListener: (type: string, tell: EventListener, options?: AddEventListenerOptions) => (options?.capture ? early.addEventListener(type, tell, { signal: options.signal! }) : listen(type, tell, options)),
  }) as unknown as FakeDocument;
  focused = undefined;
  (own.defaultView as unknown as { devicePixelRatio: number }).devicePixelRatio = 1000; // so fine that every place is told as it was worked out
  Object.defineProperty(view.html, "activeElement", { get: () => focused ?? null, configurable: true });
}

beforeEach(() => {
  wordsAre = WORDS;
  pmIs = undefined;
  mock.timers.reset();
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: new Date(2026, 11, 12, 14, 2) });
  page = openPage();
  dress(page);
  Object.assign(globalThis, {
    ResizeObserver: class {
      readonly #tell: (entries: object[]) => void;
      constructor(tell: (entries: object[]) => void) {
        this.#tell = tell;
      }
      observe(target: Part): void {
        sizesWatched.add(target.className);
        resize = (width, height = HIGH) => this.#tell([{ target: part("row"), contentRect: { width, height } }]);
        const width = { word: target.textContent === "pm" ? (pmIs ?? wordsAre) : wordsAre, digits: FIGURE, clear: 32 }[target.className.replace(/.*__/, "")] ?? WIDE;
        this.#tell([{ target, contentRect: { width, height: width === WIDE ? HIGH : 20 } }]);
      }
      disconnect(): void {
        sizesWatched.clear();
      }
    },
  });
  sizesWatched.clear();
});

/** Mounts the piece on what the html tag really wrote: its attributes are read from the export. */
function open(values: Readonly<Record<string, unknown>> = {}, options: Partial<TimePickerOptions> = {}, extra: Readonly<Record<string, string>> = {}): ReturnType<typeof mount> {
  const markup = render(piece, values, "html");
  const tag = (name: string): Record<string, string> =>
    Object.fromEntries([...markup.match(new RegExp(`<${name}( [^>]*)>`))![1]!.matchAll(/ ([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key!, value!]));
  form = new Part(own, "form", {}, page.html);
  fieldset = new Part(own, "fieldset");
  root = new Part(own, "div", tag("div"));
  native = new Part(own, "input", { ...tag("input"), ...extra });
  native.value = native.defaultValue;
  assert.equal(native.value, String(values["value"] ?? "none").replace("none", "").replace(".", ":"), "the piece has this value to open with");
  refused = undefined;
  // a browser takes a smallest above the largest as a night, from one to the other
  Object.defineProperty(native, "validity", { get: () => {
    const { value, min, max, required } = native;
    const isNight = min !== "" && max !== "" && min > max;
    const isOut = value !== "" && isNight && value > max && value < min;
    return {
      valueMissing: required && value === "",
      rangeUnderflow: isOut || (value !== "" && !isNight && min !== "" && value < min),
      rangeOverflow: isOut || (value !== "" && !isNight && max !== "" && value > max),
      customError: refused !== undefined,
    };
  } });
  Object.defineProperty(native, "validationMessage", { get: () => refused ?? "The browser's own words" });
  const [label, name] = [new Part(own, "label", { class: "xpui-time-picker__label" }), new Part(own, "span", { class: "xpui-time-picker__name" })];
  name.append("Starts");
  label.append(name, native);
  const sign = new Part(own, "span", { class: "xpui-time-picker__sign" });
  sign.hidden = true;
  root.append(label, sign);
  fieldset.append(root);
  form.append(fieldset);
  heard = [];
  for (const type of ["input", "change"]) form.addEventListener(type, ({ target }) => heard.push(`${type} ${(target as unknown as Part).value}`));
  return mount(asRoot(root), { clock: "12", ...options });
}

const part = (name: string): Part => root.querySelector(`.xpui-time-picker__${name}`) as Part;
/** The name of what has the focus. An assert never gets the element itself: it would write out the page around it. */
const focus = (): string | undefined => focused?.className.replace(/.*__/, "");
const halves = (): Part[] => part("halves").parts as Part[];
const key = (name: string, more: object = {}, on = focused!): Event => on.tell("keydown", { key: name, ...more });
/** One key in the text field: the letter is there, and then the field says so. */
const write = (text: string): void => {
  for (const letter of text) {
    const figure = part("figure");
    assert.equal(focus(), "figure", "the letters have somewhere to go");
    if (figure.selected) figure.value = "";
    figure.selected = false;
    figure.value += letter;
    figure.tell("input");
  }
};
const slider = (name: string): string | null => part("slider").getAttribute(name);

test("the export is a label and the browser's own time field, with the same name, value and limits", () => {
  const markup = render(piece, { value: "09.30", from: 8, until: 18, step: "15", required: true }, "html");
  assert.match(markup, /<label class="xpui-time-picker__label"><span class="xpui-time-picker__name">Time<\/span> <input class="xpui-time-picker__field" type="time" name="time" value="09:30" min="08:00" max="18:00" required="" step="900"><\/label>\n  <span class="xpui-time-picker__sign" hidden><svg/);
  assert.match(render(piece, {}, "html"), /type="time" name="time" step="300">/);
  assert.match(render(piece, { state: "off" }, "html"), / disabled=""/);
  assert.match(render(piece, { state: "fixed" }, "html"), / readonly=""/);
  assert.doesNotMatch(render(piece, { from: 20, until: 6 }, "html"), / max=/, "a day that ends before it begins has no end");
});

test("a key moves it: the field has the 24-hour value, and the page hears input and change from that field", () => {
  const picker = open({ value: "18.30" });
  part("slider").focus();
  key("ArrowRight");
  assert.deepEqual([native.value, picker.get(), heard], ["18:45", "18:45", ["input 18:45", "change 18:45"]]);
  key("PageDown");
  key("ArrowLeft", { shiftKey: true });
  assert.equal(native.value, "16:45");
  key("Home");
  assert.equal(native.value, "00:00");
  key("End");
  assert.equal(native.value, "23:55");
  key("a");
  assert.equal(native.value, "11:55");
  key("Delete");
  assert.equal(native.value, "");
});

test("keys that are not the piece's stay the browser's", () => {
  open({ value: "18.30" });
  part("slider").focus();
  for (const event of [key("Tab"), key("x"), key("ArrowRight", { ctrlKey: true }), key("ArrowLeft", { altKey: true })]) assert.equal(event.defaultPrevented, false);
  assert.equal(key("ArrowRight").defaultPrevented, true);
  assert.equal(native.value, "18:45");
});

test("a slider named by the label, with its words", () => {
  open();
  assert.deepEqual([slider("role"), slider("aria-label"), slider("tabindex"), root.getAttribute("role"), root.getAttribute("aria-label")], ["slider", "Starts", "0", "group", "Starts"]);
  assert.deepEqual([slider("aria-valuenow"), slider("aria-valuetext"), slider("aria-valuemin"), slider("aria-valuemax")], [null, "No time yet", "0", "1435"]);
  part("slider").focus();
  key("ArrowRight"); // from nothing it begins at the present time, 14:02
  assert.deepEqual([slider("aria-valuenow"), slider("aria-valuetext")], ["840", "2:00 pm"]);
});

test("the slider's value is never above its largest or under its smallest: 23:59 can be typed", () => {
  const picker = open({ value: "18.30" });
  part("slider").focus();
  key("Enter");
  write("11:59pm");
  key("Enter");
  assert.deepEqual([native.value, slider("aria-valuenow"), slider("aria-valuemax")], ["23:59", "1439", "1439"]);
  picker.set("09:00");
  assert.equal(slider("aria-valuemax"), "1435");
  native.setAttribute("min", "10:00");
  assert.deepEqual([slider("aria-valuemin"), slider("aria-valuenow"), native.value], ["540", "540", "09:00"]);
});

test("a figure typed on the slider is the first in the field, from empty and from a set time, and Enter takes it all", () => {
  for (const value of ["none", "09.30"]) {
    for (const [text, end] of [["7", "07:00"], ["1130", "11:30"], ["2:45pm", "14:45"], ["11:55 p.m.", "23:55"], ["19:45", "19:45"]] as const) {
      open({ value });
      part("slider").focus();
      assert.equal(key(text[0]!).defaultPrevented, true);
      assert.deepEqual([focus(), part("figure").value], ["figure", text[0]]);
      for (const i of Array.from(text.slice(1)).keys()) {
        write(text[i + 1]!);
        assert.equal(part("figure").value, text.slice(0, i + 2), "what is typed stays as it was typed");
      }
      key("Enter");
      assert.deepEqual([native.value, focus()], [end, "slider"], text);
      assert.deepEqual(heard.filter((event) => event.startsWith("change")), [`change ${end}`], text);
      assert.notEqual(part("figure").value, "");
    }
  }
});

test("Escape puts back what was there, though the field loses the focus right after", () => {
  for (const [value, was, shown] of [["none", "", ""], ["09.30", "09:30", "9:30"]] as const) {
    open({ value });
    part("slider").focus();
    key("2");
    write(":45");
    assert.equal(native.value, "02:45");
    const escape = key("Escape");
    assert.deepEqual([native.value, part("figure").value, focus(), escape.defaultPrevented], [was, shown, "slider", true]);
    assert.ok(heard.every((event) => event.startsWith("input")), "no change is told");
  }
});

test("leaving the field takes what is typed", () => {
  open();
  part("slider").focus();
  key("3");
  write("p");
  part("clear").focus();
  assert.deepEqual([native.value, heard.at(-1), focus()], ["15:00", "change 15:00", "clear"]);
});

test("a press on the open place types, also on Pick a time, with the old figure selected", () => {
  for (const [value, name] of [["none", "hint"], ["none", "ink"], ["09.30", "figure"], ["09.30", "open"]] as const) {
    open({ value });
    part(name).tell("click");
    assert.deepEqual([focus(), part("figure").selected, root.hasAttribute("data-xpui-typing")], ["figure", true, true], name);
    write("7");
    key("Enter");
    assert.equal(native.value, "07:00");
  }
});

test("the page hears of times, never of letters", () => {
  open();
  part("slider").focus();
  key("7");
  part("figure").tell("change");
  assert.deepEqual(heard, []);
  write(":4");
  assert.deepEqual(heard, []);
  write("5");
  assert.deepEqual(heard, ["input 07:45"]);
  assert.equal(part("figure").getAttribute("form"), "", "it is no field of the form");
  assert.equal(part("figure").hasAttribute("name"), false);
});

test("Enter while a word is being put together by an input method is not the piece's, and a held one is heard once", () => {
  open();
  part("slider").focus();
  key("7");
  assert.equal(key("Enter", { isComposing: true }).defaultPrevented, false);
  assert.equal(focus(), "figure");
  key("Enter");
  key("Enter", { repeat: true });
  assert.equal(focus(), "slider");
});

test("am and pm: the chosen one changes nothing, and with no time yet it counts for what is typed next", () => {
  open({ value: "18.30" });
  const pressed = (): (string | null)[] => halves().map((half) => half.getAttribute("aria-pressed"));
  assert.deepEqual(pressed(), ["false", "true"]);
  halves()[1]!.tell("click");
  assert.deepEqual([native.value, heard], ["18:30", []]);
  halves()[0]!.tell("click");
  assert.deepEqual([native.value, pressed()], ["06:30", ["true", "false"]]);

  open();
  assert.deepEqual(pressed(), ["false", "false"]);
  halves()[1]!.tell("click");
  assert.deepEqual([native.value, pressed(), heard, root.hasAttribute("data-xpui-typing")], ["", ["false", "true"], [], false]);
  part("hint").tell("click");
  write("2:45");
  key("Enter");
  assert.equal(native.value, "14:45");
});

test("am or pm pressed while someone types doesn't end it", () => {
  open();
  part("hint").tell("click");
  write("2:45");
  assert.equal(halves()[1]!.tell("mousedown").defaultPrevented, true, "the field keeps the focus");
  halves()[1]!.tell("click");
  assert.deepEqual([native.value, focus()], ["14:45", "figure"]);
  key("Enter");
  assert.deepEqual(heard.filter((event) => event.startsWith("change")), ["change 14:45"]);
  assert.equal(halves()[1]!.tell("mousedown").defaultPrevented, false);
});

test("Clear is there once there is a time, not where one is needed, and leaves the focus on the slider", () => {
  open();
  assert.equal(part("clear").hidden, true);
  part("slider").focus();
  key("ArrowRight");
  assert.equal(part("clear").hidden, false);
  part("clear").tell("click");
  assert.deepEqual([native.value, part("clear").hidden, focus(), slider("aria-valuetext")], ["", true, "slider", "No time yet"]);

  open({ value: "18.30", required: true });
  assert.equal(part("clear").hidden, true);
  part("slider").focus();
  key("Delete");
  assert.equal(native.value, "18:30");
  native.removeAttribute("required");
  assert.equal(part("clear").hidden, false);
});

test("a limit is said, to be read and to be heard, and is gone after 2.4 seconds", () => {
  open({ value: "09.30", from: 8, until: 18, step: "15" });
  const said = part("said");
  assert.equal(said.getAttribute("role"), "status");
  part("slider").focus();
  key("7");
  write("pm");
  assert.equal(said.textContent, "");
  key("Enter");
  assert.deepEqual([native.value, said.textContent], ["18:00", "Until 6:00 pm"]);
  mock.timers.tick(2399);
  key("a"); // 6:00 am
  assert.deepEqual([native.value, said.textContent], ["08:00", "From 8:00 am"]);
  mock.timers.tick(2399);
  assert.equal(said.textContent, "From 8:00 am");
  mock.timers.tick(1);
  assert.equal(said.textContent, "");
});

test("a form that is reset gives back the first value, unless the page refuses it", () => {
  const picker = open({ value: "09.30" });
  const reset = (isRefused = false): void => {
    if (isRefused) form.addEventListener("reset", (event) => event.preventDefault(), { once: true });
    if (!form.tell("reset").defaultPrevented) native.value = native.defaultValue; // the browser does it after the event
    mock.timers.tick(0);
  };
  picker.set("22:15");
  reset(true);
  assert.deepEqual([picker.get(), slider("aria-valuetext")], ["22:15", "10:15 pm"]);
  reset();
  assert.deepEqual([picker.get(), slider("aria-valuetext"), part("figure").value, heard], ["09:30", "9:30 am", "9:30", []]);
  // another form on the page is none of its business
  picker.set("22:15");
  const other = new Part(own, "form", {}, page.html);
  native.value = "22:15";
  other.tell("reset");
  mock.timers.tick(0);
  assert.equal(picker.get(), "22:15");
});

test("off, by itself or with the fieldset around it, and on again", () => {
  open({ value: "09.30" });
  for (const around of [native, fieldset]) {
    part("slider").focus();
    key("2");
    write(":45");
    around.disabled = true;
    assert.deepEqual([native.value, root.getAttribute("data-xpui-state"), slider("tabindex"), slider("aria-disabled")], ["09:30", "off", null, "true"]);
    assert.ok([...halves(), part("figure")].every((its) => its.disabled) && part("clear").hidden);
    for (const name of ["ArrowRight", "7", "Enter", "p", "Delete"]) key(name, {}, part("slider"));
    part("open").tell("click");
    halves()[1]!.tell("click");
    assert.equal(native.value, "09:30");
    around.disabled = false;
    assert.deepEqual([root.getAttribute("data-xpui-state"), slider("tabindex"), slider("aria-disabled")], [null, "0", null]);
  }
});

test("read only can be reached and read, and not changed", () => {
  open({ value: "09.30", state: "fixed" });
  assert.deepEqual([root.getAttribute("data-xpui-state"), slider("tabindex"), slider("aria-readonly"), slider("aria-disabled")], ["fixed", "0", "true", null]);
  part("slider").focus();
  assert.equal(key("ArrowRight").defaultPrevented, false);
  key("7");
  part("open").tell("click");
  assert.deepEqual([native.value, focus()], ["09:30", "slider"]);
});

test("a form that needs a time says so and has the focus, until there is one", () => {
  const picker = open({ required: true });
  native.dispatchEvent(new Event("invalid"));
  native.focus(); // the browser goes to the first field that is missing
  assert.deepEqual([focus(), slider("aria-invalid"), part("said").textContent], ["slider", "true", "Pick a time"]);
  mock.timers.tick(5000);
  assert.equal(part("said").textContent, "Pick a time");
  key("ArrowRight");
  assert.deepEqual([slider("aria-invalid"), part("said").textContent], [null, ""]);

  picker.set("");
  native.dispatchEvent(new Event("invalid"));
  picker.set("22:00");
  native.setAttribute("max", "18:00");
  native.dispatchEvent(new Event("invalid"));
  assert.deepEqual([slider("aria-invalid"), part("said").textContent], [null, "Until 6:00 pm"]);
});

test("the label leads to the slider", () => {
  open();
  assert.equal(part("label").tell("click").defaultPrevented, true);
  assert.equal(focus(), "slider");
});

test("from code: set, get and reset tell nobody, take no focus, and nonsense changes nothing", () => {
  const picker = open({ value: "09.30", until: 18 });
  picker.set("14:00");
  assert.deepEqual([picker.get(), slider("aria-valuetext")], ["14:00", "2:00 pm"]);
  for (const nonsense of ["25:00", "2pm", "9:30"]) picker.set(nonsense);
  assert.equal(picker.get(), "14:00");
  picker.set("22:00"); // outside, and what a page has stored is shown as it is
  assert.equal(picker.get(), "22:00");
  picker.set("");
  assert.equal(picker.get(), "");
  picker.reset();
  assert.deepEqual([picker.get(), heard, focus()], ["09:30", [], undefined]);
});

test("a value that the browser fills in is taken over", () => {
  open();
  native.value = "16:20";
  native.tell("input");
  assert.equal(slider("aria-valuetext"), "4:20 pm");
});

test("after the browser's Back it shows what the form sends: there at once, nothing is told and nothing is missed", () => {
  const ways = [
    [{ value: "09.30" }, "16:00", "4:00 pm"],
    [{}, "19:45", "7:45 pm"],
    [{ required: true }, "19:45", "7:45 pm"],
    [{ value: "09.30" }, "", "No time yet"],
    [{ value: "09.30", required: true }, "", "No time yet"],
  ] as const;
  for (const [values, back, says] of ways) {
    const picker = open(values);
    const come = (persisted: boolean): void => void (own.defaultView as unknown as EventTarget).dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));
    const before = slider("aria-valuetext");
    come(false); // as on every page that is opened
    assert.deepEqual([slider("aria-valuetext"), page.waiting()], [before, 0]);
    native.value = back; // the browser puts it back, and says nothing
    come(true); // a page that was only asleep is as it was left
    assert.equal(slider("aria-valuetext"), before);
    come(false);
    assert.deepEqual([slider("aria-valuetext"), picker.get()], [says, back], says);
    assert.equal(page.waiting(), 0, "no way across the day");
    isNear(placeOf(part("open")), openAt(row, back === "" ? -1 : Number(back.slice(0, 2))), 0.01, "the open place");
    assert.deepEqual([part("said").textContent, heard, focus(), slider("aria-invalid"), root.hasAttribute("data-xpui-asks")], ["", [], undefined, null, false]);
    assert.ok(!(part("mirror").parts as Part[]).some((figure) => styleOf(figure)["transform"]), "no figure rolls in");
    picker.set("12:00");
    assert.equal(page.waiting(), 1, "the next one glides again");
    picker.destroy();
    page.frames(1);
    native.value = "05:00";
    come(false);
    assert.equal(native.value, "05:00");
  }
});

test("on a 24-hour clock there are no halves, in its words or its keys", () => {
  open({ value: "18.30" }, { clock: "24" });
  assert.deepEqual([part("halves").hidden, part("figure").value, slider("aria-valuetext")], [true, "18:30", "18:30"]);
  part("slider").focus();
  assert.equal(key("a").defaultPrevented, false);
  assert.equal(native.value, "18:30");
});

test("the words are the page's", () => {
  open({}, { am: "오전", pm: "오후", none: "시간 없음", typing: "{label} 입력" });
  assert.deepEqual([slider("aria-valuetext"), part("figure").getAttribute("aria-label")], ["시간 없음", "Starts 입력"]);
  part("slider").focus();
  key("7");
  write(" 오후");
  key("Enter");
  assert.deepEqual([native.value, slider("aria-valuetext")], ["19:00", "7:00 오후"]);
});

/** What the open place is painted with. */
const LIGHT = ["sky", "field", "ink", "quiet", "veil"] as const;
const light = (): (string | undefined)[] => LIGHT.map((name) => part("open").style.properties.get(`--xpui-time-picker-${name}`));

test("the open place has the sky of its minute, and its words have the ink for it", () => {
  const picker = open();
  assert.ok(light().every((color) => color === undefined));
  picker.set("21:20");
  const day = daylightAt(1280);
  assert.deepEqual(light(), LIGHT.map((name) => day[name]));
  picker.set("07:45");
  run(3000);
  assert.deepEqual(light(), LIGHT.map((name) => daylightAt(465)[name]));
});

test("after destroy it is the browser's field again, with what was picked, and nothing runs or listens", () => {
  const picker = open({ value: "09.30", from: 8, step: "15" }, {}, { id: "starts" });
  const [slide, figure] = [part("slider"), part("figure")];
  assert.deepEqual([native.getAttribute("step"), native.getAttribute("tabindex"), native.getAttribute("aria-hidden")], ["any", "-1", "true"]);
  slide.focus();
  key("ArrowRight");
  key("7");
  key("Enter");
  key("1");
  write("0:15");
  const before = heard.length;
  picker.destroy();
  assert.equal(heard.length, before, "what was half typed goes back without a word");
  assert.deepEqual([native.value, native.getAttribute("step"), native.getAttribute("tabindex"), native.getAttribute("aria-hidden"), native.getAttribute("id")], ["19:00", "900", null, null, "starts"]);
  assert.deepEqual([root.parts.length, root.getAttribute("role"), root.getAttribute("aria-label"), root.hasAttribute("data-xpui-live"), root.hasAttribute("data-xpui-typing")], [2, null, null, false, false]);
  key("ArrowRight", {}, slide);
  figure.tell("input");
  picker.set("12:00");
  picker.reset();
  form.tell("reset");
  fieldset.disabled = true;
  mock.timers.tick(5000);
  page.frames(1); // the one that was asked for already
  assert.deepEqual([native.value, heard.length, root.hasAttribute("data-xpui-state"), page.waiting()], ["19:00", before, false, 0]);
  fieldset.disabled = false;
  assert.equal(mount(asRoot(root), { clock: "12" }).get(), "19:00", "and it can be mounted again");
  assert.ok(part("day") && part("row"));
});

test("two on one page don't hear each other", () => {
  const first = open({ value: "09.30" });
  const second = open({ value: "18.30" });
  part("slider").focus();
  key("ArrowRight");
  assert.deepEqual([first.get(), second.get()], ["09:30", "18:45"]);
});

// ---- by hand

const row = rowOf(WIDE, HIGH, WORDS);
/** Where a hand finds things in the open place: across from its left edge, and down from the top of the row. */
const LINE = HIGH - row.band;
const THE = { minutes: HIGH - 20, other: LINE - row.word - 6, chosen: LINE - 4, half: (row.open + FIGURE) / 2 - asideOf(row, WORDS) + 12 };
/** Where a hand that took `time` at `from` has come to `to`: from its grip it runs evenly to both edges of the row. */
const wayTo = (from: number, time: number, to: number): number => {
  const inside = from - 4; // the last 4px on either side are the edge
  return 4 + (to < time ? (inside * to) / time : inside + ((WIDE - 8 - inside) * (to - time)) / (1439 - time));
};
const cellAt = (i: number, count: number): number => inOpen(row.inset + ((i + 0.5) * hourWidth(row)) / count);
let pressed = 0;
let buttons = 0;
/** A pointer event in the row: `x` and `y` from its own corner. */
const hand = (type: string, x: number, y = 30, more: object = {}): Event => {
  if (type === "pointerdown") buttons = 1;
  if (type === "pointerup" || type === "pointercancel") buttons = 0;
  return part("row").tell(type, { pointerId: 1, isPrimary: true, button: 0, buttons, pointerType: "mouse", detail: 1, clientX: LEFT + x, clientY: TOP + y, timeStamp: pressed, ...more });
};
const thumb = { pointerType: "touch" };
const pass = (ms: number): void => {
  pressed += ms;
  mock.timers.tick(ms);
  page.frames(Math.ceil(ms / 16));
};
/** A whole press, as a browser tells it: down, up, and the click that follows. */
const tap = (x: number, y = 30, more: object = {}, ms = 60): void => {
  hand("pointerdown", x, y, more);
  pass(ms);
  hand("pointerup", x, y, more);
  hand("click", x, y);
};
const inOpen = (x: number): number => openAt(row, Math.floor(minutesNow() / 60)) + x;
const minutesNow = (): number => Number(slider("aria-valuenow") ?? -60);
/** The marks of the minutes, and the names that lie over them. */
const minutesOf = (): Part[] => (part("minutes").parts as Part[]).filter((its) => its.className.endsWith("__minute"));
const namesOf = (): Part[] => part("names").parts as Part[];
const name = (which: "tip" | "above"): string | null => (root.hasAttribute(which === "tip" ? "data-xpui-tells" : "data-xpui-held") ? part(which).textContent : null);
const placeOf = (element: Part): number => Number((element.style as unknown as { transform: string }).transform.match(/-?[\d.]+/)![0]);

test("a mouse takes each of the 24 hours where it is pressed, from empty and from a time, as one change", () => {
  for (const value of ["none", "14.00"]) for (let hour = 0; hour < 24; hour++) {
    if (value !== "none" && hour === 14) continue;
    const picker = open({ value });
    tap(middleOf(row, value === "none" ? -1 : 14, hour));
    const end = `${String(hour).padStart(2, "0")}:00`;
    assert.deepEqual([picker.get(), heard], [end, [`input ${end}`, `change ${end}`]]);
    assert.equal(root.hasAttribute("data-xpui-typing"), false, "its click does not open the field under it");
  }
});

test("a mouse press takes the focus without a ring, and a key brings the ring back", () => {
  open();
  hand("pointerdown", 200);
  assert.equal(hand("mousedown", 200).defaultPrevented, true);
  assert.deepEqual([focus(), root.getAttribute("data-xpui-by")], ["slider", "pointer"]);
  hand("pointerup", 200);
  key("ArrowRight");
  assert.equal(root.hasAttribute("data-xpui-by"), false);
});

test("a press that slides on: the place taken hold of keeps its time, the edges are the ends of the day, and it stops at the limits", () => {
  const picker = open({ value: "09.30", from: 8, until: 18, step: "15" });
  const from = inOpen(60);
  hand("pointerdown", from);
  hand("pointermove", from + 2);
  assert.deepEqual([picker.get(), root.hasAttribute("data-xpui-sliding")], ["09:30", false]);
  hand("pointermove", wayTo(from, 570, 690));
  assert.equal(picker.get(), "11:30");
  pass(1000);
  assert.ok(Math.abs(placeOf(part("open")) - openAt(row, 11.5)) < 0.1, "the open place is where its time is");
  hand("pointermove", 900);
  assert.equal(picker.get(), "18:00");
  hand("pointerup", 900);
  hand("click", 900);
  assert.deepEqual([heard.filter((event) => event.startsWith("change")), root.hasAttribute("data-xpui-sliding")], [["change 18:00"], false]);
  pass(1500);
  assert.ok(Math.abs(placeOf(part("open")) - openAt(row, 18)) < 0.1);
  assert.equal(page.waiting(), 0, "nothing runs at rest");
});

test("a slide reaches midnight at the left edge and the last time at the right one, from wherever it began", () => {
  for (const value of ["00:00", "06:30", "14:00", "23:30"]) for (const share of [0.05, 0.5, 0.95]) for (const more of [{}, thumb]) {
    const picker = open({ step: "5" });
    picker.set(value);
    pass(3000);
    const from = inOpen(share * row.open);
    hand("pointerdown", from, 30, more);
    hand("pointermove", from + (from > WIDE / 2 ? -6 : 6), 30, more);
    const name = `${value} at ${share}`;
    hand("pointermove", 2, 30, more);
    assert.equal(picker.get(), "00:00", name);
    hand("pointermove", WIDE - 2, 30, more);
    assert.equal(picker.get(), "23:55", name);
    hand("pointermove", WIDE / 2, 30, more);
    assert.equal(picker.get(), "12:00", `${name}: past an edge the middle is noon`);
    hand("pointerup", WIDE / 2, 30, more);
  }
});

test("out of nothing it can be pulled into the day, where the place says the time, and a scroll puts it back", () => {
  const picker = open();
  for (const end of ["pointerup", "pointercancel"]) {
    hand("pointerdown", 20, 30, thumb);
    hand("pointermove", 25, 30, thumb);
    assert.equal(picker.get(), "");
    const x = 4 + (630 / 1439) * (WIDE - 8);
    hand("pointermove", x, 30, thumb);
    assert.deepEqual([picker.get(), name("above")], ["10:30", "10:30 am"]);
    hand(end, x, 30, thumb);
    assert.equal(picker.get(), end === "pointerup" ? "10:30" : "");
    pass(1500);
    assert.equal(name("above"), null);
    picker.set("");
    pass(1500);
  }
});

test("a thumb sees the hour named and takes nothing before it lets go, or slides on from that hour", () => {
  const picker = open();
  const from = middleOf(row, -1, 14);
  hand("pointerdown", from, 30, thumb);
  assert.equal(name("above"), null, "it may be about to scroll");
  pass(80);
  assert.deepEqual([name("above"), picker.get()], ["2 pm", ""]);
  hand("pointerup", from, 30, thumb);
  assert.deepEqual([picker.get(), heard], ["14:00", ["input 14:00", "change 14:00"]]);
  picker.set("");
  heard.length = 0;
  hand("pointerdown", from, 30, thumb);
  pass(80);
  hand("pointermove", wayTo(from, 840, 960), 30, thumb);
  assert.deepEqual([name("above"), picker.get()], ["4:00 pm", "16:00"]);
  hand("pointerup", wayTo(from, 840, 960), 30, thumb);
  assert.deepEqual(heard.filter((event) => event.startsWith("change")), ["change 16:00"]);
});

test("a quick tap is taken, and its hour is seen for 150 ms from the touch", () => {
  const picker = open();
  tap(middleOf(row, -1, 9), 30, thumb, 30);
  assert.deepEqual([picker.get(), name("above")], ["09:00", "9 am"]);
  pass(110);
  assert.equal(name("above"), "9 am");
  pass(20);
  assert.equal(name("above"), null);
  // one hour off: the next tap puts it right, and nothing has to be cleared
  tap(middleOf(row, 9, 10), 30, thumb);
  assert.equal(picker.get(), "10:00");
});

test("an hour a thumb rests on, and then scrolls away from, is not taken", () => {
  const picker = open({ value: "14.00" });
  hand("pointerdown", middleOf(row, 14, 12), 30, thumb);
  pass(80);
  assert.equal(name("above"), "12 pm");
  hand("pointercancel", middleOf(row, 14, 12), 30, thumb);
  pass(500);
  assert.deepEqual([picker.get(), heard, name("above")], ["14:00", [], null]);
});

test("a flick that scrolls picks nothing and shows nothing, wherever it starts", () => {
  for (const value of ["none", "14.00"]) for (const [x, y] of [[250, 40], [inX(value, 20), 20], [inX(value, 60), THE.minutes], [inX(value, 130), THE.other]] as const) {
    const picker = open({ value });
    hand("pointerdown", x, y, thumb);
    pass(30);
    hand("pointermove", x + 1, y - 9, thumb);
    hand("pointercancel", x + 1, y - 20, thumb);
    assert.equal(name("above"), null);
    // and where the page has nowhere to scroll to, the finger lifts far above
    hand("pointerdown", x, y, thumb);
    pass(40);
    hand("pointerup", x + 1, y - 30, thumb);
    hand("click", x + 1, y - 30);
    pass(1000);
    assert.deepEqual([picker.get(), heard, root.hasAttribute("data-xpui-typing"), name("above")], [value === "none" ? "" : "14:00", [], false, null], `${value} ${x}`);
  }
});
const inX = (value: string, x: number): number => (value === "none" ? x : openAt(row, 14) + x);

test("the minutes by mouse and by thumb, and sliding along them into the next hour", () => {
  const cell = (i: number): number => cellAt(i, 4);
  for (const more of [{}, thumb]) {
    const picker = open({ value: "14.00", step: "15" });
    part("slider").focus(); // with the focus in it the minutes can be seen, so a finger finds them too
    for (const [i, minute] of ["00", "15", "30", "45"].entries()) {
      tap(cell(i), THE.minutes, more);
      assert.equal(picker.get(), `14:${minute}`);
    }
    const half = hourWidth(row) / 2;
    hand("pointerdown", cell(3), THE.minutes, more);
    hand("pointermove", cell(3) + half, THE.minutes, more);
    assert.equal(picker.get(), "15:15", "half the width is half an hour");
    hand("pointerup", cell(3) + half, THE.minutes, more);
    assert.equal(heard.filter((event) => event === "change 15:15").length, 1);
  }
});

test("pressing the figure, or Pick a time, types: with the click, by mouse and by thumb", () => {
  for (const more of [{}, thumb]) for (const [value, y] of [["none", 20], ["none", 150], ["14.00", 20]] as const) {
    open({ value });
    const x = inX(value, 30);
    hand("pointerdown", x, y, more);
    pass(60);
    hand("pointerup", x, y, more);
    assert.equal(root.hasAttribute("data-xpui-typing"), false, "not before the click");
    hand("click", x, y);
    assert.deepEqual([root.hasAttribute("data-xpui-typing"), focus()], [true, "figure"]);
  }
});

test("the text field itself takes the click: a script that tests a page finds it, and a slide can still begin on it", () => {
  const picker = open({ value: "14.00", step: "15" });
  const figure = part("figure");
  const press = { pointerId: 1, isPrimary: true, button: 0, pointerType: "mouse", detail: 1, clientX: LEFT + inOpen(30), clientY: TOP + 25 };
  figure.tell("pointerdown", press);
  buttons = 1;
  assert.equal(figure.tell("mousedown", press).defaultPrevented, true, "the focus waits for the click");
  hand("pointermove", wayTo(inOpen(30), 840, 900));
  hand("pointerup", inOpen(30));
  figure.tell("click", press);
  assert.deepEqual([picker.get(), root.hasAttribute("data-xpui-typing")], ["15:00", false], "a slide is no click");

  for (const type of ["pointerdown", "mousedown", "pointerup", "click"]) figure.tell(type, press);
  assert.deepEqual([root.hasAttribute("data-xpui-typing"), focus()], [true, "figure"]);
  assert.equal(figure.tell("mousedown", press).defaultPrevented, false, "then the caret is the browser's");
  assert.equal(part("open").tell("mousedown", press).defaultPrevented, true, "and beside it one goes on typing");
  write("2:45pm");
  key("Enter");
  assert.equal(picker.get(), "14:45");
});

test("am and pm by hand: the place decides, also where a phone gives the touch to the other button", () => {
  const picker = open({ value: "14.00", step: "15" });
  part("slider").focus(); // so that they can be seen
  tap(inOpen(THE.half), THE.other, thumb);
  assert.equal(picker.get(), "02:00", "the other one is above");
  tap(inOpen(THE.half), THE.chosen, thumb);
  assert.equal(picker.get(), "02:00", "the chosen one does nothing");
  tap(inOpen(THE.half), THE.other, thumb);
  assert.equal(picker.get(), "14:00", "and now pm is above");
  hand("pointerdown", inOpen(THE.half), THE.minutes, thumb);
  hand("pointerup", inOpen(THE.half), THE.minutes, thumb);
  halves()[0]!.tell("click", { detail: 1, clientX: LEFT + inOpen(THE.half), clientY: TOP + THE.other, timeStamp: pressed });
  assert.equal(picker.get(), "14:45", "a press on the minutes is the minutes'");
});

test("a finger first brings what is out of sight, presses nothing of it, and it stays until a press elsewhere", () => {
  const isThere = (): boolean => root.hasAttribute("data-xpui-touched");
  for (const [x, y] of [[row.inset + 10, THE.minutes], [THE.half, THE.other], [170, 20]] as const) {
    const picker = open({ value: "18.30", step: "15" });
    const at = openAt(row, 18) + x;
    tap(at, y, thumb);
    assert.deepEqual([picker.get(), isThere(), heard, root.hasAttribute("data-xpui-typing")], ["18:30", true, [], false]);
    tap(at, y, thumb);
    assert.notEqual(picker.get(), "18:30", "the second one is heard");
  }
  const after = new Part(own, "button", { class: "after" }, page.html);
  part("row").tell("pointerdown", { pointerId: 7, isPrimary: false, pointerType: "touch" });
  assert.equal(isThere(), true, "inside it stays");
  after.tell("pointerdown", { pointerId: 8, isPrimary: true, pointerType: "touch" });
  assert.equal(isThere(), false);
  // with the keyboard in it they can be seen, so the first touch counts
  const picker = open({ value: "18.30", step: "15" });
  part("slider").focus();
  tap(cellAt(0, 4), THE.minutes, thumb);
  assert.equal(picker.get(), "18:00");
  // and a finger that slides from minutes it can't see slides the hours
  open({ value: "18.30", step: "15" });
  hand("pointerdown", cellAt(0, 4), THE.minutes, thumb);
  hand("pointermove", cellAt(0, 4) + 20, THE.minutes, thumb);
  assert.equal(root.getAttribute("data-xpui-sliding"), "hours");
  hand("pointercancel", 0, THE.minutes, thumb);
});

test("Clear by hand, and a slide that begins on it", () => {
  const picker = open({ value: "14.00" });
  const from = inOpen(170);
  const to = wayTo(from, 840, 900);
  hand("pointerdown", from, 20);
  hand("pointermove", to, 20);
  hand("pointerup", to, 20);
  hand("click", to, 20);
  assert.equal(picker.get(), "15:00");
  tap(inOpen(170), 20);
  assert.deepEqual([picker.get(), focus(), heard.at(-1)], ["", "slider", "change "]);
  tap(170, 20);
  assert.equal(root.hasAttribute("data-xpui-typing"), true, "once it is gone its place is the open place's");
});

test("a click without a press before it, as WebKit sends one after a link was dragged, is still a press", () => {
  const picker = open();
  hand("click", middleOf(row, -1, 20));
  assert.equal(picker.get(), "20:00");
  hand("click", inOpen(THE.half), THE.other);
  assert.equal(picker.get(), "08:00");
  // and one long after a slide is its own
  hand("pointerdown", inOpen(20));
  hand("pointermove", inOpen(60));
  hand("pointerup", inOpen(60));
  pass(2000);
  const { x, width } = bladeAt(row, Math.floor(minutesNow() / 60), 22);
  hand("click", x + width / 2);
  assert.equal(picker.get().slice(0, 2), "22");
});

test("a mouse that looks: the hour is named below it, and not one that can't be had", () => {
  open({ value: "09.30", from: 8, until: 18 });
  hand("pointermove", middleOf(row, 9, 16));
  assert.equal(name("tip"), "4 pm");
  hand("pointermove", middleOf(row, 9, 20));
  assert.equal(name("tip"), null);
  hand("pointermove", middleOf(row, 9, 12));
  hand("pointerleave", -5);
  assert.equal(name("tip"), null);
  assert.deepEqual(heard, []);
});

test("a limit that was asked for is said below its hour", () => {
  const picker = open({ value: "09.30", from: 8, until: 18 });
  tap(middleOf(row, 9, 22));
  assert.deepEqual([picker.get(), name("tip"), part("said").textContent], ["18:00", "Until 6:00 pm", "Until 6:00 pm"]);
  pass(2500);
  assert.deepEqual([name("tip"), part("said").textContent], [null, ""]);
});

const typeIn = (text: string, end = "Enter"): void => {
  part("slider").focus();
  key("Enter");
  write(text);
  key(end);
};
const saying = (): unknown[] => [part("asks").textContent, name("tip"), part("said").textContent];

test("what is no time, while empty: said where Pick a time stands, and to the ear, without the sign", () => {
  const picker = open({ required: true });
  native.dispatchEvent(new Event("invalid"));
  typeIn("banana");
  assert.deepEqual([picker.get(), ...saying()], ["", "Not a time. Try 2:45 pm", null, "Not a time. Try 2:45 pm"]);
  assert.equal(part("sign").hidden, true);
  pass(2300);
  assert.equal(part("asks").textContent, "Not a time. Try 2:45 pm");
  pass(200);
  assert.deepEqual([...saying(), part("sign").hidden], ["Pick a time", null, "", false], "and what was there is back");
});

test("what is no time, with a time set: said below its hour, where the limits are said, and the time is back", () => {
  const picker = open({ value: "09.30" });
  typeIn("banana");
  assert.deepEqual([picker.get(), part("figure").value, ...saying()], ["09:30", "9:30", "Pick a time", "Not a time. Try 2:45 pm", "Not a time. Try 2:45 pm"]);
  assert.deepEqual(heard, []);
  pass(2500);
  assert.deepEqual(saying(), ["Pick a time", null, ""]);
});

test("on a 24-hour clock the example is 14:45", () => {
  open({ value: "09.30" }, { clock: "24" });
  typeIn("banana");
  assert.equal(part("said").textContent, "Not a time. Try 14:45");
});

test("an emptied text and Escape say nothing", () => {
  for (const value of ["none", "09.30"]) for (const [text, end] of [["", "Enter"], ["banana", "Escape"]] as const) {
    const picker = open({ value });
    typeIn(text, end);
    assert.deepEqual([picker.get(), ...saying()], [value === "none" ? "" : "09:30", "Pick a time", null, ""]);
  }
});

test("a second finger and a right button are not heard, and off nothing is", () => {
  const picker = open({ value: "09.30" });
  hand("pointerdown", 250, 30, { button: 2 });
  hand("pointerdown", 250, 30, { isPrimary: false, ...thumb });
  hand("pointerup", 250, 30);
  assert.equal(picker.get(), "09:30");
  native.disabled = true;
  tap(250);
  hand("pointermove", 250);
  assert.deepEqual([picker.get(), name("tip")], ["09:30", null]);
});

test("a mouse that goes down while a thumb is, changes nothing about it", () => {
  const picker = open();
  hand("pointerdown", middleOf(row, -1, 14), 30, thumb);
  pass(80);
  hand("pointerdown", middleOf(row, -1, 3), 30, { pointerId: 2 });
  hand("pointerup", middleOf(row, -1, 3), 30, { pointerId: 2 });
  assert.deepEqual([picker.get(), name("above")], ["", "2 pm"]);
  hand("pointerup", middleOf(row, -1, 14), 30, thumb);
  assert.equal(picker.get(), "14:00");
});

test("taken off in the middle of a movement, nothing begins again", () => {
  const picker = open();
  assert.ok(sizesWatched.size > 0);
  tap(middleOf(row, -1, 14), 30, thumb);
  picker.destroy();
  assert.equal(sizesWatched.size, 0);
  page.frames(2);
  assert.equal(page.waiting(), 0);
  mock.timers.tick(5000);
  assert.equal(page.waiting(), 0, "no light goes out on a piece that is gone");
});

test("switched off in the middle of a slide, it goes back and stays there", () => {
  const picker = open({ value: "09.30" });
  hand("pointerdown", inOpen(20));
  hand("pointermove", inOpen(20) + 60);
  native.disabled = true;
  hand("pointermove", inOpen(20) + 120);
  hand("pointerup", inOpen(20) + 120);
  pass(1500);
  assert.equal(picker.get(), "09:30");
  assert.ok(Math.abs(placeOf(part("open")) - openAt(row, 9)) < 0.1);
});

test("on its whole way the figure has the new time, and the light comes after it without a jump", () => {
  const picker = open({ value: "09.30" });
  picker.set("18:45");
  let before = 570;
  for (let i = 0; i < 120; i++) {
    page.frames(1);
    const sky = light()[0];
    const minute = Array.from({ length: 1126 - before }, (_, j) => before + j).find((one) => daylightAt(one).sky === sky);
    assert.ok(part("figure").value === "6:45" && part("mirror").textContent === "6:45");
    assert.ok(minute !== undefined && minute - before < 90, `frame ${i}: from ${before} to ${minute}`);
    before = minute;
  }
  pass(1500);
  assert.equal(light()[0], daylightAt(1125).sky);
  assert.equal(page.waiting(), 0);
});

test("with less movement everything is there at once", () => {
  const picker = open({ value: "09.30" });
  page.prefersReduced(true);
  picker.set("18:45");
  assert.equal(placeOf(part("open")).toFixed(1), openAt(row, 18).toFixed(1));
});

test("the sign for what is missing stands in the open place, beside its words, only while it is missing", () => {
  open({ required: true });
  const sign = part("sign");
  assert.deepEqual([part("hint").contains(sign), sign.hidden], [true, true]);
  native.dispatchEvent(new Event("invalid"));
  assert.equal(sign.hidden, false);
  part("slider").focus();
  key("ArrowRight");
  assert.equal(sign.hidden, true);
});

// ---- what the first review found

test("the ring comes back with the focus, also where the key for it was pressed outside", () => {
  open();
  const after = new Part(own, "button", { class: "after" }, page.html);
  hand("pointerdown", 200);
  hand("mousedown", 200);
  hand("pointerup", 200);
  assert.deepEqual([focus(), root.getAttribute("data-xpui-by")], ["slider", "pointer"]);
  part("slider").lose(null);
  assert.equal(root.getAttribute("data-xpui-by"), "pointer", "only the window was left: no ring out of nowhere");
  after.focus();
  assert.equal(root.hasAttribute("data-xpui-by"), false);
  // a press that slid the open place took no focus, and the key that brings it in is pressed on the page
  hand("pointerdown", 20);
  hand("pointerup", 20);
  key("Tab", {}, after);
  assert.equal(root.hasAttribute("data-xpui-by"), false);
});

test("what a form refuses is told in its own words, and a limit only where the limit is the reason", () => {
  const refuse = (): unknown[] => {
    native.dispatchEvent(new Event("invalid"));
    return [name("tip"), part("said").textContent];
  };
  const both = (words: string): string[] => [words, words];
  const picker = open({ value: "14.00" });
  refused = "That hour is taken";
  assert.deepEqual(refuse(), both("That hour is taken"));
  mock.timers.tick(2400);
  assert.deepEqual([name("tip"), part("said").textContent], [null, ""]);
  native.setAttribute("max", "12:00");
  assert.deepEqual(refuse(), both("That hour is taken"), "the page's word comes before the limit");
  refused = undefined;
  assert.deepEqual(refuse(), both("Until 12:00 pm"));
  native.setAttribute("min", "10:00");
  picker.set("08:15");
  assert.deepEqual(refuse(), both("From 10:00 am"));
  // a night: the browser knows it and the piece does not, so it names no limit
  native.setAttribute("min", "22:00");
  native.setAttribute("max", "06:00");
  picker.set("12:00");
  assert.deepEqual(refuse(), both("The browser's own words"));
  // empty, though nothing has to be there: where the hint stands
  picker.set("");
  refused = "Ask at the desk";
  assert.deepEqual([...refuse(), part("asks").textContent, part("sign").hidden, slider("aria-invalid")], [null, "Ask at the desk", "Ask at the desk", true, null]);
});

test("a step that the page changes is followed by keys, hand and minutes, and the browser never refuses a typed time for it", () => {
  const picker = open({ value: "14.00", step: "15" });
  const minutes = (): string[] => namesOf().map((minute) => minute.textContent);
  assert.deepEqual(minutes(), [":00", ":15", ":30", ":45"]);
  native.setAttribute("step", "1800");
  assert.deepEqual([minutes(), native.getAttribute("step")], [[":00", ":30"], "any"]);
  part("slider").focus();
  key("ArrowRight");
  assert.equal(picker.get(), "14:30");
  tap(inOpen(30), THE.minutes);
  assert.equal(picker.get(), "14:00");
  native.setAttribute("step", "300");
  assert.deepEqual([minutes(), minutesOf().length], [[":00", ":15", ":30", ":45"], 12]);
  native.setAttribute("step", "3600");
  assert.deepEqual([minutes(), part("minutes").hidden], [[], true]);
  tap(inOpen(30), THE.minutes);
  assert.equal(root.hasAttribute("data-xpui-typing"), true, "there are no minutes to press");
  key("Escape");
  picker.destroy();
  assert.equal(native.getAttribute("step"), "3600", "the page has its own step back");
});

test("a page that puts back what it hears ends nothing that is under way", () => {
  const picker = open({ value: "09.30", from: 8, until: 18, step: "15" });
  form.addEventListener("input", () => picker.set(picker.get()));
  const start = inOpen(60);
  hand("pointerdown", start);
  for (let i = 1; i <= 8; i++) hand("pointermove", wayTo(start, 570, 570 + 30 * i));
  hand("pointerup", wayTo(start, 570, 810));
  assert.deepEqual([picker.get(), heard.filter((event) => event.startsWith("change"))], ["13:30", ["change 13:30"]]);

  typeIn("7pm");
  assert.deepEqual([picker.get(), part("said").textContent], ["18:00", "Until 6:00 pm"], "there to be read");

  part("slider").focus();
  key("Enter");
  write("2:45");
  assert.deepEqual([picker.get(), root.hasAttribute("data-xpui-typing")], ["14:45", true]);
  key("Escape");
  assert.equal(picker.get(), "18:00");
  // the same from a page that writes to the field itself
  key("Enter");
  write("2:45");
  native.tell("input");
  assert.equal(root.hasAttribute("data-xpui-typing"), true);
  // but a reset is a reset
  key("Escape");
  picker.set("09:30");
  key("Enter");
  write("1");
  picker.reset();
  assert.deepEqual([picker.get(), root.hasAttribute("data-xpui-typing"), part("figure").value], ["09:30", false, "9:30"]);
});

test("a time from the page in the middle of a slide stays, and the hand no longer moves the open place", () => {
  const picker = open({ value: "09.30" });
  hand("pointerdown", inOpen(20));
  hand("pointermove", inOpen(60));
  picker.set("02:00");
  hand("pointermove", inOpen(20) + 150);
  pass(1500);
  assert.ok(Math.abs(placeOf(part("open")) - openAt(row, 2)) < 0.1);
  hand("pointerup", inOpen(20) + 150);
  pass(1500);
  assert.deepEqual([picker.get(), placeOf(part("open")).toFixed(1)], ["02:00", openAt(row, 2).toFixed(1)]);
});

test("a thumb outside the limits is told the same as a mouse", () => {
  for (const more of [{}, thumb]) for (const [x, end, words] of [[22, "18:00", "Until 6:00 pm"], [3, "08:00", "From 8:00 am"]] as const) {
    const picker = open({ value: "09.30", from: 8, until: 18 });
    tap(middleOf(row, 9, x), 30, more);
    assert.deepEqual([picker.get(), part("said").textContent, name("tip")], [end, words, words]);
    if (more === thumb) assert.equal(name("above"), end === "18:00" ? "6 pm" : "8 am", "over the finger stands what it takes");
  }
});

test("the piece moved in the page while the button is down: the press is over, and what it picked stays", () => {
  for (const how of ["told", "not told"]) {
    const picker = open({ value: "09.30" });
    hand("pointerdown", middleOf(row, 9, 15));
    if (how === "told") early.dispatchEvent(Object.assign(new Event("lostpointercapture"), { pointerId: 1 }));
    hand("pointermove", 20, 30, { buttons: 0 });
    hand("pointermove", 250, 30, { buttons: 0 });
    assert.deepEqual([picker.get(), heard, root.hasAttribute("data-xpui-sliding")], ["15:30", ["input 15:30", "change 15:30"], false], how);
    tap(middleOf(row, 15, 8));
    assert.equal(picker.get(), "08:30", "and the next one is heard");
  }
  // a thumb has taken nothing yet
  const picker = open({ value: "09.30" });
  hand("pointerdown", middleOf(row, 9, 15), 30, thumb);
  pass(80);
  early.dispatchEvent(Object.assign(new Event("lostpointercapture"), { pointerId: 1 }));
  pass(1000);
  assert.deepEqual([picker.get(), name("above")], ["09:30", null]);
});

test("longer words for am and pm get their room from the figure, and all of the word is the button", () => {
  const figure = (): string | undefined => propertyOf(root, "time-picker-figure");
  open({ value: "14.00" });
  assert.equal(figure(), `${row.figure.toFixed(2)}px`);
  wordsAre = 70;
  const picker = open({ value: "14.00" }, { am: "före middag", pm: "efter middag" });
  const its = rowOf(WIDE, HIGH, 70);
  assert.ok(its.figure < row.figure - 10);
  assert.equal(figure(), `${its.figure.toFixed(2)}px`);
  tap(openAt(its, 14) + (its.open + FIGURE) / 2 - asideOf(its, 70) + besideOf(its, 70) - 4, HIGH - its.band - its.word - 6);
  assert.equal(picker.get(), "02:00");
});

test("leaving the window while typing takes nothing yet", () => {
  const picker = open({ value: "09.30" });
  part("slider").focus();
  key("1");
  part("figure").lose(null); // it stays the active element
  assert.deepEqual([picker.get(), heard, root.hasAttribute("data-xpui-typing")], ["09:30", [], true]);
  write("1:15");
  part("slider").focus();
  assert.equal(picker.get(), "11:15");
});

test("a reset that the page stops on its way up is heard", () => {
  const picker = open({ value: "09.30" });
  picker.set("22:15");
  form.addEventListener("reset", (event) => event.stopPropagation());
  form.tell("reset");
  native.value = native.defaultValue;
  mock.timers.tick(0);
  assert.deepEqual([picker.get(), part("figure").value], ["09:30", "9:30"]);
});

test("Tab goes through the piece: the row, then am, pm and Clear in it", () => {
  open({ value: "09.30" });
  const stops = root.all().filter((its) => its.tag === "button" || its.getAttribute("tabindex") === "0").map((its) => its.className.replace(/.*__/, ""));
  assert.deepEqual(stops, ["slider", "half", "half", "clear"]);
});

// ---- what is seen: places, light and movement

const propertyOf = (element: Part, property: string): string | undefined => element.style.properties.get(`--xpui-${property}`);
const styleOf = (element: Part): Record<string, string> => element.style as unknown as Record<string, string>;
const blades = (): Part[] => (part("row").parts as Part[]).filter((its) => its.className.endsWith("__blade"));
const isNear = (one: number, other: number, by: number, what: string): void => assert.ok(Math.abs(one - other) <= by, `${what}: ${one}, and it should be ${other}`);

/** A blade reaches this far under the next one. */
const LAP = 1;

/** Frames of 16 ms, and the timers beside them. */
const run = (ms: number): void => {
  for (let i = 0; i < Math.round(ms / 16); i++) {
    pressed += 16;
    mock.timers.tick(16);
    page.frames(1);
  }
};
/** What is left of a way after `count` frames, on a spring of this stiffness that doesn't swing. Worked out here a second time. */
const left = (stiffness: number, count: number): number => {
  const way = Math.sqrt(stiffness) * (1 / 60 + (count - 1) * 0.016);
  return (1 + way) * Math.exp(-way);
};
/** Holds the movement against its spring, at five moments of its way. */
function isOn(stiffness: number, from: number, to: number, value: () => number, by: number, what: string): void {
  let count = 0;
  for (const at of [2, 5, 9, 14, 22]) {
    run((at - count) * 16);
    count = at;
    isNear(value(), to + (from - to) * left(stiffness, count), by, `${what}, frame ${at}`);
  }
}
const isAtRest = (): void => {
  run(3000);
  assert.equal(page.waiting(), 0, "nothing runs at rest");
};

test("at rest, empty and with a time: every blade, and the open place stand where they belong, at every width", () => {
  for (const width of [256, 282, 314, 440]) for (const value of ["none", "00.00", "14.00"]) {
    const picker = open();
    const its = rowOf(width, HIGH, WORDS);
    resize(width);
    picker.set(value === "none" ? "" : value.replace(".", ":"));
    isAtRest();
    const place = value === "none" ? -1 : Number(value.slice(0, 2));
    for (const [hour, blade] of blades().entries()) {
      const { x, width } = bladeAt(its, place, hour);
      const style = styleOf(blade);
      if (hour === place) assert.equal(style["visibility"], "hidden", "its hour is the open place");
      else {
        isNear(placeOf(blade), x, 0.01, `blade ${hour}`);
        assert.deepEqual([style["width"], style["visibility"]], [`${(width + LAP).toFixed(2)}px`, ""]);
      }
    }
    isNear(placeOf(part("open")), openAt(its, place), 0.01, "the open place");
    assert.deepEqual([propertyOf(root, "time-picker-open"), propertyOf(root, "time-picker-row")], [`${its.open.toFixed(2)}px`, `${width}px`]);
  }
});

test("it stands there from the first moment, and nothing moves by itself", () => {
  for (const [value, place] of [["none", -1], ["18.30", 18]] as const) {
    open({ value });
    assert.equal(page.waiting(), 0);
    isNear(placeOf(part("open")), openAt(row, place), 0.01, "the open place");
  }
});

test("another size, and it stands right at once, also on its way, with its time", () => {
  const picker = open({ value: "09.30" });
  resize(440);
  isNear(placeOf(part("open")), openAt(rowOf(440, HIGH, WORDS), 9), 0.01, "at 440");
  assert.equal(picker.get(), "09:30");
  picker.set("20:00");
  run(80);
  resize(282);
  isAtRest();
  isNear(placeOf(part("open")), openAt(rowOf(282, HIGH, WORDS), 20), 0.01, "at 282");
  const before = placeOf(part("open"));
  resize(0); // in a place that is not shown
  assert.equal(placeOf(part("open")), before);
  // the height decides where the minutes begin
  resize(WIDE, 260);
  tap(inOpen(60), 130);
  assert.equal(root.hasAttribute("data-xpui-typing"), true);
  key("Escape");
  tap(cellAt(5, 12), 245);
  assert.equal(picker.get(), "20:25", "one of twelve marks");
});

test("each blade is a slit in the sky of its hour", () => {
  open();
  for (const [hour, blade] of blades().entries()) assert.equal(propertyOf(blade, "time-picker-sky"), slitAt(hour));
});

test("every edge between two blades is on a whole pixel of the screen, at every sharpness", () => {
  for (const sharp of [1, 1.5, 2, 3]) {
    const picker = open({ value: "14.00" });
    (own.defaultView as unknown as { devicePixelRatio: number }).devicePixelRatio = sharp;
    for (const width of [313, 440, 681]) {
      resize(width);
      for (const time of ["03:00", "22:00"]) {
        picker.set(time);
        isAtRest();
        for (const its of [...blades().filter((blade) => styleOf(blade)["visibility"] === ""), part("open")]) {
          const at = placeOf(its) * sharp;
          isNear(at, Math.round(at), 0.02, `${sharp}, ${width}, ${time}`);
        }
        const seam = parseFloat(propertyOf(root, "time-picker-seam")!) * sharp;
        assert.ok(seam > 0.98 && Math.abs(seam - Math.round(seam)) < 0.02, `a seam of ${seam}`);
        assert.equal(Math.round(seam), { 1: 1, 1.5: 1, 2: 2, 3: 3 }[sharp], "a fine line at 150 % too");
      }
    }
  }
});

test("a blade that comes out beside the open place begins in the colours of the window, so it is never a bright line", () => {
  open({ step: "5" }).set("09:00");
  run(3000);
  const from = inOpen(60);
  hand("pointerdown", from);
  hand("pointermove", from + 10);
  for (let time = 545; time < 600; time += 5) {
    hand("pointermove", wayTo(from, 540, time));
    run(2000);
    const share = (time - 540) / 60;
    assert.equal(propertyOf(blades()[9]!, "time-picker-sky"), slitAt(9, share, time), `${time}`);
    isNear(parseFloat(propertyOf(blades()[9]!, "time-picker-seam")!), share, 0.011, "its seam comes with it");
  }
  hand("pointermove", wayTo(from, 540, 720));
  run(2000);
  assert.deepEqual([propertyOf(blades()[9]!, "time-picker-sky"), propertyOf(blades()[9]!, "time-picker-seam")], [slitAt(9), undefined], "and then it is a blade like any other");
  hand("pointerup", wayTo(from, 540, 720));
});

test("hours outside the limits are marked, the ones a limit stands in are not, and a changed limit is seen", () => {
  const picker = open({ value: "09.30", from: 8, until: 18 });
  const outside = (): number[] => blades().flatMap((blade, hour) => (blade.hasAttribute("data-xpui-outside") ? [hour] : []));
  assert.deepEqual(outside(), [0, 1, 2, 3, 4, 5, 6, 7, 19, 20, 21, 22, 23]);
  native.setAttribute("min", "09:15");
  native.setAttribute("max", "21:00");
  assert.deepEqual(outside(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 22, 23]);
  native.removeAttribute("min");
  native.removeAttribute("max");
  assert.deepEqual([outside(), picker.get()], [[], "09:30"]);
});

test("the open place glides: from the page or a key, after a thumb, and after a slide, each in its own time", () => {
  const at = (): number => placeOf(part("open"));
  const pitch = (WIDE - row.open) / 23;
  const picker = open({ value: "09.30" });
  picker.set("18:30");
  isOn(400, pitch * 9, pitch * 18, at, 0.6, "to another hour");
  isAtRest();
  part("slider").focus();
  key("PageDown");
  isOn(400, pitch * 18, pitch * 17, at, 0.1, "by key");
  isAtRest();
  hand("pointerdown", middleOf(row, 17, 6), 30, thumb);
  run(800);
  hand("pointerup", middleOf(row, 17, 6), 30, thumb);
  let count = 0;
  for (const frame of [2, 5, 9, 14]) {
    run((frame - count) * 16);
    count = frame;
    isNear(at(), pitch * 6 + pitch * 11 * left(576, frame), 6, "after a thumb"); // the row that closes moves it a little as well
  }
  isAtRest();
  const from = pitch * 6 + 40;
  hand("pointerdown", from);
  hand("pointermove", wayTo(from, 390, 564));
  run(800);
  isNear(at(), pitch * 9.4, 0.1, "under the hand");
  hand("pointerup", wayTo(from, 390, 564));
  isOn(900, pitch * 9.4, pitch * 9, at, 0.1, "to the whole hour after a slide");
  isAtRest();
});

test("out of nothing and back into it the row makes room, and stays full all the way", () => {
  const picker = open();
  for (const time of ["15:00", ""]) {
    picker.set(time);
    for (let i = 0; i < 40; i++) {
      page.frames(1);
      const seen = [...blades().filter((blade) => styleOf(blade)["visibility"] === ""), part("open")].map((its) => [placeOf(its), its === part("open") ? row.open : parseFloat(styleOf(its)["width"]!) - LAP] as const).sort(([a], [b]) => a - b);
      const last = seen.at(-1)!;
      isNear(last[0] + last[1], WIDE, 0.5, "the right edge");
      for (const [i, [x]] of seen.slice(1).entries()) isNear(x, seen[i]![0] + seen[i]![1], 0.5, "each begins where the one before ends");
    }
  }
});

test("caught in the middle of a glide the open place doesn't jump, and comes to the hand", () => {
  const picker = open({ value: "09.30" });
  const pitch = (WIDE - row.open) / 23;
  picker.set("20:00");
  page.frames(6);
  const before = placeOf(part("open"));
  assert.ok(before > pitch * 10 && before < pitch * 18, "it is on its way");
  hand("pointerdown", pitch * 20 + 40);
  hand("pointermove", pitch * 20 + 45);
  page.frames(1);
  const way = placeOf(part("open")) - before;
  assert.ok(way >= 0 && way < 40, `one frame on: ${way}`);
  run(800);
  isNear(placeOf(part("open")), openAt(row, slideAt(row, gripAt(row, pitch * 20 + 40, 1200), pitch * 20 + 45) / 60), 0.1, "under the hand");
});

test("the open place stops under the hand where the limits are", () => {
  open({ value: "09.30", from: 8, until: 18 });
  const pitch = (WIDE - row.open) / 23;
  const start = inOpen(20);
  for (const [x, hour] of [[900, 18], [-900, 8]] as const) {
    hand("pointerdown", start);
    hand("pointermove", x);
    run(800);
    isNear(placeOf(part("open")), pitch * hour, 0.1, "while it is held");
    hand("pointercancel", x);
    isAtRest();
  }
});

test("the hour under the mouse is named before a limit that is still being said", () => {
  open({ value: "09.30", from: 8, until: 18 });
  tap(middleOf(row, 9, 22));
  assert.equal(name("tip"), "Until 6:00 pm");
  hand("pointermove", middleOf(row, 18, 12));
  assert.equal(name("tip"), "12 pm");
  hand("pointerleave", -9);
  assert.equal(name("tip"), "Until 6:00 pm");
});

test("under a thumb its hour opens to about 18px, its neighbours give way, and it all closes again", () => {
  const picker = open();
  const wide = (hour: number): number => parseFloat(styleOf(blades()[hour]!)["width"]!) - LAP;
  const before = [wide(14), placeOf(blades()[13]!), placeOf(blades()[15]!)];
  hand("pointerdown", middleOf(row, -1, 14), 30, thumb);
  pass(64);
  assert.deepEqual([wide(14), name("above")], [before[0], null], "a finger may be about to scroll");
  pass(16);
  run(800);
  assert.ok(wide(14) > 14 && wide(14) < 20, `open: ${wide(14)}`);
  assert.ok(placeOf(blades()[13]!) < before[1]! - 4 && placeOf(blades()[15]!) > before[2]! + 4, "the neighbours give way");
  hand("pointerup", middleOf(row, -1, 14), 30, thumb);
  isAtRest();
  assert.equal(picker.get(), "14:00");
  for (const hour of [4, 6, 15]) isNear(wide(hour), bladeAt(row, 14, hour).width, 0.011, "closed");
});

test("every movement lands: no part goes further than 0.7px in its last frame, also in a row as wide as a desk", () => {
  for (const sharp of [1, 2, 1000]) lands(sharp);
});

/** Every way the blades move, at one sharpness of the screen, and how each of them ends. */
function lands(sharp: number): void {
  const [wide, high] = [2424, 560];
  const its = rowOf(wide, high, WORDS);
  const stands = (): number[] => {
    const round = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+)\)/.exec(styleOf(part("sun"))["transform"]!)!.slice(1).map(Number);
    return [placeOf(part("open")), ...round, ...blades().flatMap((blade) => (styleOf(blade)["visibility"] === "hidden" ? [NaN, NaN] : [placeOf(blade), placeOf(blade) + parseFloat(styleOf(blade)["width"]!)]))];
  };
  /** How much further than in the frame before anything goes while all of it comes to rest, and how far in the last frame that still moves something. */
  const ending = (): { readonly jump: number; readonly last: number } => {
    let [before, steps, jump, last] = [stands(), [] as number[], 0, 0];
    for (let i = 0; i < 400 && page.waiting() > 0; i++) {
      run(16);
      const now = stands();
      const next = now.map((value, j) => Math.abs(value - before[j]!) || 0); // one that nobody sees goes nowhere
      if (i > 12 && Math.max(...steps) < 6) jump = Math.max(jump, ...next.map((step, j) => step - steps[j]!));
      if (Math.max(...next) > 0.011) last = Math.max(...next);
      [before, steps] = [now, next];
    }
    return { jump, last };
  };
  const ways: Readonly<Record<string, () => void>> = {
    "a glide over the day": () => picker.set("22:10"),
    "let go after a slide": () => {
      const from = openAt(its, 22) + 300;
      hand("pointerdown", from);
      for (let x = from; x > 900; x -= 60) {
        hand("pointermove", x);
        run(16);
      }
      hand("pointerup", 900);
    },
    "an hour that opens under a mouse": () => void hand("pointermove", middleOf(its, Math.floor(minutesNow() / 60), 20)),
    "and closes": () => void hand("pointerleave", -9),
    "to the next hour": () => picker.set("13:00"),
  };
  const picker = open({ value: "09.30" });
  (own.defaultView as unknown as { devicePixelRatio: number }).devicePixelRatio = sharp;
  resize(wide, high);
  isAtRest();
  for (const [name, go] of Object.entries(ways)) {
    go();
    const { jump, last } = ending();
    assert.ok(jump <= 0.5 && last <= 0.7, `${name}, ${sharp}: ${jump.toFixed(2)}px more than the frame before, ${last.toFixed(2)}px in the last one`);
  }
}

test("the hour opens on a spring of its own", () => {
  open();
  hand("pointerdown", middleOf(row, -1, 14), 30, thumb);
  mock.timers.tick(70);
  const { x, width: closed } = bladeAt(row, -1, 14);
  const at = x + closed / 2;
  const full = parted(row, -1, x + closed, at, 1) - parted(row, -1, x, at, 1);
  isOn(1024, closed, full, () => parseFloat(styleOf(blades()[14]!)["width"]!) - LAP, 0.4, "opening");
});

test("in a hand the blades fan out beside the open place, further where it is going, and close up again when it is let go", () => {
  const picker = open();
  picker.set("12:00");
  isAtRest();
  const wide = (hour: number): number => parseFloat(styleOf(blades()[hour]!)["width"]!) - LAP;
  const pitch = (WIDE - row.open) / 23;
  const from = inOpen(90);
  hand("pointerdown", from);
  for (let time = 720; time <= 900; time += 15) {
    hand("pointermove", wayTo(from, 720, time) + 0.01);
    run(48);
  }
  assert.ok(wide(17) > pitch * 1.35 && wide(13) > pitch, `ahead ${wide(17)}, behind ${wide(13)}, at rest ${pitch}`);
  assert.ok(wide(23) < pitch && wide(0) < pitch, "the far ones make the room for it");
  isNear(placeOf(part("open")), openAt(row, 15), 0.3, "the time stays where the hand has it");
  hand("pointerup", wayTo(from, 720, 900));
  isAtRest();
  for (const hour of [0, 13, 17, 23]) isNear(wide(hour), pitch, 0.011, `${hour}, let go`);
  // with less movement they stay as they are
  page.prefersReduced(true);
  picker.set("12:00");
  hand("pointerdown", inOpen(90));
  hand("pointermove", wayTo(inOpen(90), 720, 900));
  isNear(wide(17), pitch, 0.011, "less movement");
  hand("pointerup", wayTo(inOpen(90), 720, 900));
});

test("a tap that was over before its hour could be named is not named again later", () => {
  open();
  tap(middleOf(row, -1, 9), 30, thumb, 20);
  assert.equal(name("above"), "9 am");
  pass(140);
  assert.equal(name("above"), null);
  pass(300);
  assert.equal(name("above"), null);
});

test("the open place keeps its width, its time and its edges in every frame of every way, and no blade comes over it", () => {
  for (const width of [256, 314, 440]) {
    const its = rowOf(width, HIGH, WORDS);
    const picker = open();
    resize(width);
    const look = (count: number): number[] => Array.from({ length: count }, () => {
      run(16);
      const left = placeOf(part("open"));
      assert.ok(left >= 0 && left + its.open <= width + 0.01, "inside the row");
      assert.equal(styleOf(part("open"))["width"], undefined, "it is the stylesheet's");
      for (const blade of blades().filter((one) => styleOf(one)["visibility"] === "")) {
        const x = placeOf(blade);
        assert.ok(x + parseFloat(styleOf(blade)["width"]!) - LAP <= left + 0.02 || x >= left + its.open - 0.02, "no blade comes over it");
      }
      return left;
    });
    for (const time of ["14:30", "02:00", "23:45", "00:00", "", "23:15", ""]) {
      picker.set(time);
      look(30);
    }
    for (const time of ["", "00:00", "12:00", "23:00"]) {
      picker.set(time);
      run(3000);
      const place = time === "" ? -1 : Number(time.slice(0, 2));
      for (const hour of [place - 1, place + 1, place + 3]) for (const by of [{}, thumb]) {
        if (hour < 0 || hour > 23) continue;
        hand(by === thumb ? "pointerdown" : "pointermove", middleOf(its, place, hour), 30, by);
        const on = look(30);
        hand(by === thumb ? "pointercancel" : "pointerleave", -9, 30, by);
        assert.equal(new Set([...on, ...look(30)]).size, 1, "an hour that opens beside it never moves the time");
      }
    }
  }
});

test("the mark of the chosen minute stands out, and its name gives way where it has no room in it", () => {
  const on = (its: readonly Part[]): number[] => its.flatMap((one, i) => (one.hasAttribute("data-xpui-on") ? [i] : []));
  const picker = open({ value: "14.00", step: "15" });
  assert.deepEqual([on(minutesOf()), on(namesOf()), part("minutes").hasAttribute("data-xpui-narrow")], [[0], [0], false]);
  for (const [time, mark] of [["14:45", 3], ["14:15", 1], ["09:30", 2], ["14:47", 3], ["14:07", 0]] as const) {
    picker.set(time);
    assert.deepEqual([on(minutesOf()), on(namesOf())], [[mark], [mark]], time);
  }
  // twelve marks are narrower than the names, so a name that would run into the chosen mark goes too
  native.setAttribute("step", "300");
  assert.equal(part("minutes").hasAttribute("data-xpui-narrow"), true);
  for (const [time, mark, names] of [["14:15", 3, [1]], ["14:20", 4, [1]], ["14:25", 5, []], ["14:00", 0, [0]]] as const) {
    picker.set(time);
    assert.deepEqual([on(minutesOf()), on(namesOf())], [[mark], names], time);
  }
  picker.set("");
  assert.deepEqual([on(minutesOf()), on(namesOf())], [[], []]);
});

test("the marks rise towards the chosen minute, and the rise goes along to the next", () => {
  const rise = (): number[] => minutesOf().map((its) => Number(propertyOf(its, "time-picker-rise")));
  const picker = open({ value: "14.00", step: "5" });
  for (const minute of [0, 15, 30, 55]) {
    picker.set(`14:${String(minute).padStart(2, "0")}`);
    isAtRest();
    const all = rise();
    assert.equal(all.indexOf(Math.max(...all)), minute / 5);
    isNear(Math.max(...all), 1, 0.01, `${minute}`);
  }
  picker.set("14:15");
  run(64);
  assert.ok(rise()[3]! < 0.95, "on its way");
  // out of nothing nobody saw where it was
  picker.set("");
  isAtRest();
  picker.set("09:30");
  isNear(rise()[6]!, 1, 0.01, "there at once");
});

test("a minute under the mouse is marked, only that one, and only while it is there", () => {
  open({ value: "14.00", step: "15" });
  const near = (): number[] => minutesOf().flatMap((minute, i) => (minute.hasAttribute("data-xpui-near") ? [i] : []));
  hand("pointermove", cellAt(2, 4), THE.minutes);
  assert.deepEqual(near(), [2]);
  hand("pointermove", cellAt(3, 4), THE.minutes);
  assert.deepEqual(near(), [3]);
  hand("pointermove", inOpen(30), 20);
  assert.deepEqual(near(), []);
  hand("pointermove", inOpen(30), THE.minutes);
  hand("pointerleave", -9);
  assert.deepEqual(near(), []);
});

test("what is typed is always seen whole: first it takes the room of am and pm, then it gets smaller", () => {
  const fit = (): string | undefined => propertyOf(root, "time-picker-fit");
  open({ value: "09.30" }); // in this test a letter is 15px wide
  assert.deepEqual([fit(), part("mirror").textContent], ["1", "9:30"]);
  part("slider").focus();
  key("Enter");
  write("11:30 12 12");
  const inside = row.open - 2 * row.inset;
  assert.deepEqual([fit(), root.hasAttribute("data-xpui-letters")], [((inside - besideOf(row, WORDS)) / 165).toFixed(3), false]);
  part("figure").value = "11:30";
  write("p");
  assert.deepEqual([fit(), root.hasAttribute("data-xpui-letters")], ["1.000", true], "am and pm have gone, so there is room");
  write(".m.");
  assert.equal(fit(), "1.000");
  // what can't be seen can't be pressed
  tap(inOpen(THE.half), THE.other);
  assert.equal(part("figure").value, "11:30p.m.");
  key("Enter");
  assert.deepEqual([fit(), root.hasAttribute("data-xpui-letters"), part("mirror").textContent, native.value], ["1", false, "11:30", "23:30"]);
  part("slider").focus();
  key("Enter");
  write("8:30p");
  tap(inOpen(THE.half), THE.other); // where am was
  part("figure").value = "8:30"; // and the letter is gone again
  part("figure").tell("input");
  key("Enter");
  assert.equal(native.value, "20:30", "from 11:30 pm, and nobody has pressed am");
  // empty, the field is as wide as its dashes
  open();
  assert.equal(part("mirror").textContent, "--:--");
});

test("the names stand where they belong: over the finger, and below the middle of the hour", () => {
  open({ value: "09.30", from: 8, until: 18 });
  const x = (which: string): number => parseFloat(propertyOf(part(which), "time-picker-x")!);
  hand("pointermove", middleOf(row, 9, 16));
  isNear(x("tip"), middleOf(row, 9, 16), 0.06, "the hour under the mouse");
  tap(middleOf(row, 9, 22));
  isNear(x("tip"), middleOf(row, 18, 18), 0.06, "a limit, below its own hour");
  hand("pointerdown", middleOf(row, 18, 12), 30, thumb);
  pass(80);
  isNear(x("above"), middleOf(row, 18, 12), 0.06, "over the finger");
  hand("pointermove", middleOf(row, 18, 10) + 1, 30, thumb);
  isNear(x("above"), middleOf(row, 18, 10) + 1, 0.06, "and along with it");
});

test("how far a press may slip: 4px across, 8 out of nothing, 10 up or down", () => {
  for (const [value, slip, end] of [["none", 7.5, ""], ["none", -7.5, ""], ["none", 8.5, "05:00"], ["14.00", 3.5, "14:00"], ["14.00", 8.5, "14:30"]] as const) {
    const picker = open({ value, step: "30" });
    const from = value === "none" ? 60 : inOpen(40);
    hand("pointerdown", from);
    hand("pointermove", from + slip);
    assert.equal(picker.get(), end, `${value}, ${slip}`);
  }
  for (const [down, end] of [[9.5, "16:00"], [-9.5, "16:00"], [10.5, ""], [-10.5, ""]] as const) {
    const picker = open();
    hand("pointerdown", middleOf(row, -1, 16), 50, thumb);
    pass(60);
    hand("pointerup", middleOf(row, -1, 16), 50 + down, thumb);
    assert.equal(picker.get(), end, `${down} down`);
  }
});

/** A finger's way at an angle from level, on a page whose browser leaves it alone. */
function drift(x: number, y: number, angle: number, rest: number): () => void {
  const [across, down] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  hand("pointerdown", x, y, thumb);
  pass(rest);
  for (let way = 5; way <= 60; way += 5) {
    hand("pointermove", x + across * way, y + down * way, thumb);
    pass(16);
  }
  return () => void hand("pointerup", x + across * 60, y + down * 60, thumb);
}
const STARTS = [["none", middleOf(row, -1, 6), 40], ["none", 60, 40], ["14.00", 5, 40], ["14.00", openAt(row, 14) + 20, 30], ["14.00", openAt(row, 14) + 20, 95]] as const;

test("a finger that goes mostly across slides, up to 30 degrees up or down, at once and after a rest", () => {
  for (const [value, x, y] of STARTS) for (const angle of [0, 15, 30, -15, -30]) for (const rest of [0, 300]) {
    const picker = open({ value });
    const before = picker.get();
    drift(x, y, angle, rest)();
    assert.notEqual(picker.get(), before, `${value} ${x}/${y}, ${angle} degrees, after ${rest}ms`);
    assert.equal(heard.filter((event) => event.startsWith("change")).length, 1);
  }
});

test("a finger that goes mostly up or down changes nothing, at once and after a rest, whether the page scrolls or can't", () => {
  for (const [value, x, y] of STARTS) for (const angle of [60, 75, 90, 110, -60, -75, -90, -110]) for (const rest of [0, 300]) for (const scrolls of [true, false]) {
    const picker = open({ value });
    const before = picker.get();
    const up = drift(x, y, angle, rest);
    if (scrolls) hand("pointercancel", x, y, thumb);
    else up();
    pass(600);
    assert.deepEqual([picker.get(), native.value, heard, name("above")], [before, before, [], null], `${value} ${x}/${y}, ${angle} degrees, after ${rest}ms`);
  }
});

test("Enter held down on the row opens the field and leaves it open", () => {
  open({ value: "09.30" });
  part("slider").focus();
  key("Enter");
  key("Enter", { repeat: true });
  key("Enter", { repeat: true });
  assert.deepEqual([focus(), root.hasAttribute("data-xpui-typing")], ["figure", true]);
});

test("switched off or gone under a hand: the open place goes home, and no mark of the hand stays", () => {
  const pitch = (WIDE - row.open) / 23;
  open({ value: "14.00" });
  hand("pointerdown", inOpen(20));
  hand("pointermove", inOpen(20) - pitch * 5.4);
  run(300);
  native.setAttribute("disabled", "");
  isAtRest();
  const hour = Number(native.value.slice(0, 2));
  isNear(placeOf(part("open")), openAt(row, hour), 0.01, "at its hour");

  for (const on of ["hour", "open"]) {
    const picker = open({ value: "14.00" });
    hand("pointerdown", on === "hour" ? 30 : inOpen(20), 30, thumb);
    pass(100);
    hand("pointermove", (on === "hour" ? 30 : inOpen(20)) + 12, 30, thumb);
    assert.equal(root.hasAttribute("data-xpui-held"), true);
    picker.destroy();
    const marks = ["live", "empty", "typing", "letters", "tells", "held", "sliding", "by"];
    assert.deepEqual(marks.filter((mark) => root.hasAttribute(`data-xpui-${mark}`)), [], on);
  }
});

test("the hand is kept by the row, also outside of it", () => {
  open({ value: "14.00" });
  hand("pointerdown", inOpen(20), 30, { pointerId: 7 });
  assert.equal(part("row").captured, 7);
});

test("the wider of am and pm makes the room, whichever it is", () => {
  for (const [am, pm] of [[28, 70], [70, 28]] as const) {
    wordsAre = am;
    pmIs = pm;
    open({ value: "14.00" });
    assert.equal(propertyOf(root, "time-picker-figure"), `${rowOf(WIDE, HIGH, 70).figure.toFixed(2)}px`);
  }
  // and each is kept as wide as in the weight of the chosen one
  assert.deepEqual(halves().map((half) => (half.parts[0] as Part).getAttribute("data-xpui-word")), ["am", "pm"]);
});

test("a thumb that comes back to where it began is told the time it began with", () => {
  open({ value: "14.00" });
  const from = inOpen(40);
  hand("pointerdown", from, 30, thumb);
  hand("pointermove", from - 30, 30, thumb);
  hand("pointermove", from, 30, thumb);
  run(800);
  assert.equal(name("above"), "2:00 pm");
});

test("a thumb that slides before its hour was named: the hour alone never comes after it", () => {
  open({ step: "30" });
  const from = middleOf(row, -1, 14);
  hand("pointerdown", from, 30, thumb);
  pass(20);
  hand("pointermove", wayTo(from, 840, 300), 30, thumb);
  assert.equal(name("above"), "5:00 am");
  pass(200);
  assert.equal(name("above"), "5:00 am");
});

test("the hour under a mouse opens, stays open whatever else moves, and its name goes along with a new size", () => {
  const picker = open({ value: "14.00" });
  const x = (): number => parseFloat(propertyOf(part("tip"), "time-picker-x")!);
  const wide = (): number => parseFloat(styleOf(blades()[4]!)["width"]!) - LAP;
  hand("pointermove", middleOf(row, 14, 4));
  run(600);
  assert.ok(wide() > 11, `${wide()}`);
  picker.set("20:00");
  run(600);
  assert.ok(wide() > 11, `${wide()}`);
  isNear(x(), middleOf(row, 20, 4), 0.06, "its name");
  resize(440);
  isNear(x(), middleOf(rowOf(440, HIGH, WORDS), 20, 4), 0.06, "at 440");
  hand("pointerleave", -9);
  isAtRest();
  isNear(wide(), bladeAt(rowOf(440, HIGH, WORDS), 20, 4).width, 0.01, "closed");
});

test("after a slide it is free again: the next time from the page is a glide like any other, and the next hand doesn't make it jump", () => {
  const picker = open({ value: "14.00" });
  const pitch = (WIDE - row.open) / 23;
  const at = (): number => placeOf(part("open"));
  for (let round = 0; round < 2; round++) {
    picker.set("14:00");
    isAtRest();
    const from = pitch * 14 + 20;
    hand("pointerdown", from);
    hand("pointermove", from - pitch * 3);
    run(500);
    hand("pointerup", from - pitch * 3);
    isAtRest();
    isNear(at(), pitch * 11, 0.01, "after the slide");
    picker.set("20:00");
    isOn(400, pitch * 11, pitch * 20, at, 0.6, "from the page");
    isAtRest();
    // and caught on its way
    picker.set("04:00");
    page.frames(6);
    const before = at();
    hand("pointerdown", pitch * 4 + 40);
    hand("pointermove", pitch * 4 + 46);
    page.frames(1);
    assert.ok(Math.abs(at() - before) < 40, `${before} to ${at()}`);
    hand("pointerup", pitch * 4 + 46);
  }
  // after a thumb as well
  picker.set("14:00");
  isAtRest();
  tap(middleOf(row, 14, 6), 30, thumb, 100);
  isAtRest();
  picker.set("18:00");
  isOn(400, pitch * 6, pitch * 18, at, 0.6, "after a thumb");
});

test("a name that goes fades as it is: its words stay until the next", () => {
  open();
  hand("pointerdown", middleOf(row, -1, 5), 30, thumb);
  pass(200);
  hand("pointerup", middleOf(row, -1, 5), 30, thumb);
  pass(400);
  assert.deepEqual([name("above"), part("above").textContent], [null, "5 am"]);
  hand("pointermove", middleOf(row, 5, 16));
  hand("pointerleave", -9);
  assert.deepEqual([name("tip"), part("tip").textContent], [null, "4 pm"]);
});

test("a mouse slides at any angle: it has no page to scroll", () => {
  const picker = open({ value: "14.00" });
  hand("pointerdown", inOpen(20));
  hand("pointermove", inOpen(20) - 6, 70);
  hand("pointermove", inOpen(20) - 30, 110);
  hand("pointerup", 5, 110);
  assert.notEqual(picker.get(), "14:00");
});

test("a finger the phone takes away in the middle of a slide: all as before, with one input for the form and no change", () => {
  for (const [value, x, y] of STARTS.slice(1)) {
    const picker = open({ value });
    const before = picker.get();
    drift(x, y, 10, 0);
    const told = heard.length;
    assert.ok(told > 0, "the form has heard of other times");
    hand("pointercancel", x + 60, y + 10, thumb);
    assert.deepEqual(heard.slice(told), [`input ${before}`]);
    assert.deepEqual([picker.get(), native.value, part("figure").value], [before, before, value === "none" ? "" : "2:00"]);
    isAtRest();
    isNear(placeOf(part("open")), openAt(row, value === "none" ? -1 : 14), 0.01, "and it stands where it stood");
  }
});

test("a thumb that rests opens no menu of the browser's, and a mouse still has its own", () => {
  open();
  assert.equal(hand("contextmenu", 200).defaultPrevented, false);
  hand("pointerdown", middleOf(row, -1, 14), 30, thumb);
  pass(500);
  assert.equal(hand("contextmenu", 200, 30, thumb).defaultPrevented, true);
});

test("Escape and Enter end the typing and go no further; other keys do", () => {
  open({ value: "09.30" });
  const around: string[] = [];
  form.addEventListener("keydown", (event) => around.push((event as unknown as KeyboardEvent).key));
  part("slider").focus();
  key("Enter");
  around.length = 0;
  write("2");
  key("Escape");
  assert.deepEqual([around, focus()], [[], "slider"], "a dialog around it stays open");
  key("Enter");
  around.length = 0;
  key("Enter");
  assert.deepEqual(around, []);
  key("Escape");
  assert.deepEqual(around, ["Escape"], "with nothing to put back it is the dialog's");
});

test("Clear while someone types: one change to nothing, and never the time that was half typed", () => {
  const picker = open({ value: "09.30" });
  part("slider").focus();
  key("Enter");
  write("2:45");
  assert.equal(part("clear").tell("mousedown").defaultPrevented, true, "the field keeps the focus");
  part("clear").tell("click");
  assert.deepEqual([picker.get(), focus(), heard.filter((event) => event.startsWith("change"))], ["", "slider", ["change "]]);
  assert.equal(part("clear").tell("mousedown").defaultPrevented, false);
});

test("what a screen reader is not given, and what the text field tells the browser", () => {
  open({ value: "09.30" });
  const unheard = ["hint", "minutes", "tip", "above", "mirror"];
  assert.deepEqual(unheard.filter((which) => part(which).getAttribute("aria-hidden") !== "true"), []);
  for (const which of ["row", "day", "open", "ink", "digits", "figure", "halves", "clear", "said", "slider"]) assert.equal(part(which).hasAttribute("aria-hidden"), false, which);
  const figure = part("figure");
  const told = ["type", "form", "tabindex", "placeholder", "autocomplete", "autocapitalize", "spellcheck", "maxlength", "enterkeyhint"].map((its) => figure.getAttribute(its));
  assert.deepEqual(told, ["text", "", "-1", "--:--", "off", "off", "false", "12", "done"]);
  for (const button of [...halves(), part("clear")]) assert.equal(button.getAttribute("type"), "button", "it sends no form");
  assert.deepEqual([part("said").getAttribute("role"), figure.getAttribute("aria-label")], ["status", "Starts, type it"]);
});

test("the words, on both clocks", () => {
  open({ value: "18.30" });
  const words = (): string[] => [part("name").textContent, part("figure").value, ...halves().map((half) => half.textContent), part("asks").textContent, part("clear").textContent];
  assert.deepEqual(words(), ["Starts", "6:30", "am", "pm", "Pick a time", "Clear"]);
  open({ value: "18.30" }, { clock: "24" });
  assert.deepEqual([part("halves").hidden, part("figure").value], [true, "18:30"]);
  hand("pointermove", middleOf(row, 18, 9));
  assert.equal(name("tip"), "09:00");
  tap(inOpen(110), 15);
  assert.equal(root.hasAttribute("data-xpui-typing"), true, "where am and pm would be one types");
});

// ---- what is seen: the stylesheet, read as a browser reads it

type Media = "contrast" | "forced";
const sheet = readCss(readFileSync(new URL("time-picker.css", import.meta.url), "utf8")).declarations;
const tokens = resolve([{}]);
const isTrue = (query: string, media: Media | undefined): boolean =>
  /scripting: enabled|hover: hover/.test(query) || (media === "contrast" && /prefers-contrast: more/.test(query)) || (media === "forced" && /forced-colors: active/.test(query));
/** The elements under the mouse, with all that is around them. */
let hovered: Part | undefined;

/** One part of a selector, such as `.a[b="c"]:not(.d)`: whether it fits, and how much it weighs. */
function fits(its: Part, compound: string): { readonly fits: boolean; readonly weight: number } {
  let ok = true;
  let weight = 0;
  let rest = compound;
  while (rest !== "") {
    const [whole, name, attribute, value, pseudo] = /^(?:\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]|:([\w-]+))/.exec(rest)!;
    rest = rest.slice(whole.length);
    let is: boolean;
    let own = 1;
    if (name) is = its.className === name || its.getAttribute("class") === name;
    else if (attribute) is = attribute === "hidden" ? its.hidden : value === undefined ? its.hasAttribute(attribute) : its.getAttribute(attribute) === value;
    else {
      let inside = "";
      if (rest.startsWith("(")) {
        let depth = 0;
        const end = [...rest].findIndex((letter) => (depth += letter === "(" ? 1 : letter === ")" ? -1 : 0) === 0);
        inside = rest.slice(1, end);
        rest = rest.slice(end + 1);
      }
      const list = inside === "" || pseudo === "nth-child" ? [] : splitOutside(inside, /,/);
      if (list.length > 0) own = Math.max(...list.map((one) => matches(its, one).weight));
      if (pseudo === "is") is = list.some((one) => matches(its, one).fits);
      else if (pseudo === "not") is = !list.some((one) => matches(its, one).fits);
      else if (pseudo === "has") is = its.all().some((inner) => inner !== its && list.some((one) => matches(inner, one).fits));
      else if (pseudo === "nth-child") is = (its.parent as Part).parts.indexOf(its) === Number(inside) - 1;
      else if (pseudo === "hover") is = hovered !== undefined && its.contains(hovered);
      else if (pseudo === "focus-visible") is = focused === its;
      else if (pseudo === "focus-within") is = its instanceof Part && its.contains(focused);
      else if (pseudo === "disabled") is = its.matches(":disabled");
      else throw new Error(`the test doesn't know ":${pseudo}"`);
    }
    ok &&= is;
    weight += own;
  }
  return { fits: ok, weight };
}
function matches(its: Part, selector: string): { readonly fits: boolean; readonly weight: number } {
  const compounds = splitOutside(selector, /\s/);
  const weight = compounds.filter((one) => one !== "+").reduce((sum, one) => sum + fits(its, one).weight, 0);
  const isSo = (on: Part | null, i: number): boolean => {
    if (i < 0) return true;
    if (!on || !fits(on, compounds[i]!).fits) return false;
    if (i === 0) return true;
    if (compounds[i - 1] === "+") {
      const beside = on.parentElement!.parts as Part[];
      return isSo(beside[beside.indexOf(on) - 1] ?? null, i - 2);
    }
    for (let up = on.parentElement; up; up = up.parentElement) if (isSo(up, i - 1)) return true;
    return false;
  };
  return { fits: isSo(its, compounds.length - 1), weight };
}

/** What wins for one property of one element, or of its `::after` and the like. */
function css(its: Part, property: string, { pseudo = "", media }: { readonly pseudo?: string; readonly media?: Media | undefined } = {}): string | undefined {
  let best: { readonly weight: number; readonly value: string } | undefined;
  for (const { property: name, value, rule } of sheet) {
    if (name !== property || rule.parents.some(({ prelude }) => !isTrue(prelude, media))) continue;
    for (const selector of splitOutside(rule.prelude, /,/)) {
      const [, on, of = ""] = /^(.*?)(?:::([\w-]+))?$/s.exec(selector)!;
      if (of !== pseudo) continue;
      const its_ = matches(its, on!);
      if (its_.fits && its_.weight >= (best?.weight ?? 0)) best = { weight: its_.weight, value };
    }
  }
  return best?.value;
}

/** Replaces each `var()`: the piece's own from where it is set, a pair by its light half, a token of the library by its name. */
function read(value: string, its: Part, media?: Media): string {
  const at = value.indexOf("var(");
  if (at < 0) return value;
  let depth = 0;
  const end = [...value.slice(at + 3)].findIndex((letter) => (depth += letter === "(" ? 1 : letter === ")" ? -1 : 0) === 0) + at + 3;
  const [name, ...rest] = splitOutside(value.slice(at + 4, end), /,/);
  const fallback = rest.join(", ");
  let found: string | undefined;
  if (name === "--xpui-pair") {
    let on: Part | null = its;
    while (on && !on.hasAttribute("data-xpui-pair")) on = on.parentElement;
    found = on?.style.properties.get("--xpui-pair-light");
  } else if (name!.startsWith("--xpui-time-picker-")) {
    for (let on: Part | null = its; on instanceof Part && found === undefined; on = on.parentElement) {
      const set = on.style.properties.get(name!) ?? css(on, name!, { media });
      if (set !== undefined) found = read(set, on, media);
    }
    if (found === undefined && name === "--xpui-time-picker-height") found = "216px";
    if (found === undefined && name === "--xpui-time-picker-near") found = "0"; // what it is registered with
  } else found = `$${name!.replace("--xpui-", "")}`;
  return read(value.slice(0, at) + (found ?? read(fallback, its, media)) + value.slice(end + 1), its, media);
}

/** The colour something ends up with: one of the day, or the name of a token such as `$bone-2`. */
function colorOf(its: Part, media?: Media): string {
  const value = css(its, "color", { media });
  if (value !== undefined && value !== "inherit") return read(value, its, media);
  return its.parentElement ? colorOf(its.parentElement, media) : "none";
}
const groundOf = (its: Part, pseudo = "", media?: Media): string => read(css(its, "background", { pseudo, media }) ?? "none", its, media);

/** A length in px. `whole` is what 100% is. */
function px(value: string | undefined, its: Part, whole = NaN): number {
  const sum = read(value ?? "", its)
    .replace(/\$([\w-]+)/g, (_, name: string) => `(${tokens[name] ?? assert.fail(`no token ${name}`)})`)
    .replace(/\bcalc\(/g, "(")
    .replace(/\b(min|max)\(/g, "Math.$1(")
    .replace(/\bclamp\(/g, "((low, at, high) => Math.max(low, Math.min(at, high)))(")
    .replace(/(\d*\.?\d+)%/g, `($1 / 100 * ${whole})`)
    .replace(/(\d)(?:px|em)\b/g, "$1");
  return Math.round((new Function(`return ${sum}`)() as number) * 100) / 100;
}

/** Nothing on it or around it takes it off the screen. */
function isSeen(its: Part, media?: Media): boolean {
  const display = css(its, "display", { media }) ?? (its.hidden ? "none" : "");
  const faded = styleOf(its)["opacity"] ?? css(its, "opacity", { media });
  if (css(its, "clip-path", { media }) === "inset(50%)") return false; // only for a screen reader
  if (display === "none" || (faded !== undefined && read(faded, its, media) === "0")) return false;
  for (let on: Part | null = its; on; on = on.parentElement) {
    const visibility = css(on, "visibility", { media });
    if (visibility === "hidden") return false;
    if (visibility !== undefined) break;
  }
  return its.parentElement === null || its === root || isSeen(its.parentElement, media);
}
const SEEN = ["name", "clear", "above", "blade", "open", "figure", "halves", "asks", "sign", "minutes", "tip", "sun"];
const seen = (): string[] => SEEN.filter((which) => isSeen(part(which)));

test("at rest there are the blades and one time. What is smaller comes with a hand or the focus, and goes while the hours slide", () => {
  const empty = ["blade", "open", "figure", "halves"];
  const rest = [...empty, "sun"];
  const near = [...empty, "minutes", "sun"];
  const both = (): boolean[] => halves().map((half) => isSeen(half));
  const picker = open();
  assert.deepEqual([seen(), both()], [empty, [false, false]], "empty");
  hovered = part("open");
  assert.deepEqual([seen(), both()], [[...empty, "asks"], [true, true]], "pointed at");
  hovered = undefined;
  picker.set("14:00");
  assert.deepEqual([seen(), both()], [rest, [false, true]], "with a time, and only the chosen half");
  hovered = part("open");
  assert.deepEqual([seen(), both()], [["clear", ...near], [true, true]], "pointed at");
  hand("pointerdown", inOpen(60));
  hand("pointermove", inOpen(70));
  assert.deepEqual([seen(), both()], [rest, [false, true]], "sliding");
  hand("pointerup", inOpen(70));
  assert.deepEqual(seen(), ["clear", ...near], "let go, and still there");
  hand("pointerdown", cellAt(3, 12), THE.minutes);
  hand("pointermove", cellAt(3, 12) + 20, THE.minutes);
  assert.deepEqual(seen(), ["clear", ...near], "whoever slides along the minutes sees them");
  hand("pointercancel", 0, THE.minutes);
  hovered = undefined;
  assert.deepEqual(seen(), rest, "the mouse has gone");

  part("slider").focus();
  key("ArrowRight");
  assert.deepEqual([seen(), both()], [["clear", ...near], [true, true]], "with the keyboard");
  (focused as Part).lose(null);
  focused = undefined;
  picker.set("14:00");
  hand("pointermove", middleOf(row, 14, 9));
  assert.deepEqual(seen(), [...empty, "tip", "sun"], "a mouse over an hour");
  hand("pointerleave", -9);
  hand("pointerdown", middleOf(row, 14, 9), 30, thumb);
  pass(80);
  assert.deepEqual(seen(), ["above", ...rest], "a thumb on an hour");
  hand("pointermove", middleOf(row, 14, 4), 30, thumb);
  assert.deepEqual(seen(), ["above", ...rest], "and sliding on");
  hand("pointercancel", 0, 30, thumb);
  pass(500);
  assert.deepEqual(seen(), rest);
  tap(inOpen(60), 60, thumb);
  write("2:45");
  assert.deepEqual(seen(), ["clear", ...near], "typing");
  write("p");
  assert.deepEqual(seen(), ["clear", ...near.filter((its) => its !== "halves")], "typing a letter");
  key("Escape");
  assert.deepEqual(seen(), ["clear", ...near], "a finger has been there");

  open({ required: true });
  assert.deepEqual(seen(), empty, "needed, and not asked for yet");
  native.dispatchEvent(new Event("invalid"));
  assert.deepEqual(seen(), [...empty, "asks", "sign"], "missing, also from far away");

  for (const state of ["off", "fixed"]) {
    open({ state, value: "09.30" });
    assert.deepEqual([seen(), both()], [["open", "figure", "halves"], [true, false]], state);
  }
  open({ value: "18.30" }, { clock: "24" });
  hovered = part("open");
  assert.deepEqual(seen(), ["clear", ...near.filter((its) => its !== "halves")], "24 hours");
  hovered = undefined;
  open({ label: true });
  assert.deepEqual(seen(), ["name", ...empty], "with its label");
});

test("everything small eases in and out as one, and what changes the chosen half at rest shows no other", () => {
  open({ value: "09.30" });
  assert.equal(css(root, "transition"), "--xpui-time-picker-near var(--xpui-time-tint) linear");
  for (const its of [halves()[1]!, part("minutes"), part("hint"), part("clear")]) assert.deepEqual([css(its, "opacity"), css(its, "transition")], ["var(--xpui-time-picker-near)", undefined]);
  assert.equal(css(halves()[0]!, "opacity"), "1");
});

test("between two hours is a seam in the sky's own colour, with the part that lies under the next blade; in forced colours it is a line", () => {
  open({ value: "14.00" });
  const [before, after] = [blades()[3]!, blades()[20]!];
  assert.equal(propertyOf(part("row"), "time-picker-dusk"), DUSK);
  for (const blade of [before, after]) {
    assert.equal(css(blade, "background", { pseudo: "before" }), "var(--xpui-time-picker-dusk)");
    assert.equal(css(blade, "background", { pseudo: "before", media: "forced" }), "CanvasText");
  }
  assert.deepEqual([css(before, "right", { pseudo: "before" }), css(before, "width", { pseudo: "before" })], ["0", "calc(var(--xpui-time-picker-seam, 1px) + var(--xpui-time-picker-lap, 1px))"]);
  assert.deepEqual([css(after, "left", { pseudo: "before" }), css(after, "width", { pseudo: "before" })], ["0", "var(--xpui-time-picker-seam, 1px)"]);
});

test("an hour outside the limits is a line and no block", () => {
  open({ value: "09.30", from: 8 });
  const [out, inside] = [blades()[3]!, blades()[20]!];
  assert.deepEqual([groundOf(out), css(out, "border-left", { pseudo: "after" })], ["none", "var(--xpui-hairline) solid var(--xpui-line-2)"]);
  assert.deepEqual([css(out, "background", { pseudo: "before" }), css(out, "background", { pseudo: "before", media: "forced" })], ["none", "CanvasText"], "and no seam, but in forced colours");
  assert.ok(groundOf(inside).endsWith(slitAt(20)) && css(inside, "border-left", { pseudo: "after" }) === undefined, "its whole sky");
});

test("every colour that is seen: empty, with a time, under the mouse, off and read only", () => {
  const colors = (): Record<string, string> => ({
    label: colorOf(part("name")),
    open: groundOf(part("open")),
    figure: colorOf(part("figure")),
    mirror: colorOf(part("mirror")),
    am: colorOf(halves()[0]!),
    pm: colorOf(halves()[1]!),
    hint: colorOf(part("asks")),
    minute: colorOf(namesOf()[1]!),
    mark: groundOf(minutesOf()[1]!),
    chosen: groundOf(minutesOf()[2]!),
    named: colorOf(namesOf()[2]!),
    tip: colorOf(part("tip")),
    clear: colorOf(part("clear")),
    above: colorOf(part("above")),
  });
  const below = { tip: "$bone", above: "$bone" };
  const picker = open({ step: "15" });
  const empty = { label: "$bone", open: "$blade-named", figure: "transparent", mirror: "$bone-2", am: "$bone-2", pm: "$bone-2", hint: "$bone", clear: "$bone-2", ...below };
  const { minute, mark, chosen, named, ...now } = colors(); // the minutes are out of sight then
  assert.deepEqual(now, empty);
  for (const time of [1290, 870]) {
    picker.set(time === 870 ? "14:30" : "21:30");
    run(3000);
    const { sky, field, ink, quiet, veil } = daylightAt(time);
    assert.deepEqual(colors(), { label: "$bone", open: sky, figure: "transparent", mirror: ink, am: quiet, pm: ink, hint: ink, minute: quiet, mark: veil, chosen: ink, named: field, clear: quiet, ...below });
    for (const its of [halves()[0]!, part("clear")]) {
      hovered = its;
      assert.equal(colorOf(its), ink, "under the mouse");
    }
    hovered = undefined;
    assert.deepEqual(["background", "color"].map((its) => read(css(part("figure"), its, { pseudo: "selection" })!, part("figure"))), [`color-mix(in srgb, ${ink} 24%, transparent)`, ink], "what is selected while typing");
  }
  for (const [state, words] of [["off", "$bone-2"], ["fixed", "$bone"]] as const) {
    open({ state, value: "09.30" });
    assert.deepEqual([colorOf(part("name")), colorOf(part("mirror")), colorOf(halves()[0]!)], [words, words, words], state);
    assert.equal(groundOf(part("open")), "none");
    assert.equal(css(part("row"), "border", { pseudo: "after" }), "var(--xpui-hairline) solid var(--xpui-line-2)");
    assert.equal(css(part("open"), "border-inline", { pseudo: "after" }), "var(--xpui-hairline) solid var(--xpui-line-2)");
    open({ state });
    assert.equal(colorOf(part("mirror")), "$bone-2");
  }
  open({ required: true });
  assert.equal(colorOf(part("sign")), "$trouble");
});

test("with the system's own colours: the chosen minute can be told, the open place has an edge, and off is grey", () => {
  open({ value: "14.00", step: "15" });
  assert.deepEqual([groundOf(minutesOf()[0]!, "", "forced"), groundOf(minutesOf()[1]!, "", "forced")], ["Highlight", "Canvas"]);
  assert.deepEqual([css(minutesOf()[0]!, "forced-color-adjust", { media: "forced" }), colorOf(namesOf()[0]!, "forced"), colorOf(namesOf()[1]!, "forced")], ["none", "HighlightText", "CanvasText"]);
  assert.deepEqual([groundOf(blades()[3]!, "", "forced"), groundOf(part("open"), "", "forced"), colorOf(part("mirror"), "forced")], ["GrayText", "Canvas", "CanvasText"]);
  assert.equal(css(part("open"), "outline", { media: "forced" }), "var(--xpui-focus-width) solid Highlight");
  assert.ok(["stars", "glow", "sun"].every((which) => !isSeen(part(which), "forced")));
  assert.deepEqual([css(minutesOf()[0]!, "forced-color-adjust"), css(part("open"), "outline")], [undefined, undefined], "and only there");
  open({ value: "14.00", state: "off" });
  assert.deepEqual([colorOf(part("name"), "forced"), colorOf(part("mirror"), "forced")], ["GrayText", "GrayText"]);
});

test("no star stands half behind the moon: where the moon is, the stars leave a place free that is a little larger", () => {
  const picker = open({ value: "14.00" });
  const place = (): (string | undefined)[] => [propertyOf(part("stars"), "time-picker-moon"), propertyOf(part("stars"), "time-picker-moon-size")];
  assert.deepEqual(place(), [undefined, undefined], "by day there are none");
  for (const time of ["22:00", "23:45", "02:00"]) {
    picker.set(time);
    isAtRest();
    const [, x, y, size] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+)\)/.exec(styleOf(part("sun"))["transform"]!)!.map(Number);
    assert.deepEqual(place(), [`${x!.toFixed(1)}px ${y!.toFixed(1)}px`, `${size!.toFixed(1)}px`], time);
  }
});

test("where the words stand in the open place, in px, and the piece is as high as its row", () => {
  open({ value: "14.00" });
  const at = (which: string, side: string): number => px(css(part(which), side), part(which));
  isNear(at("digits", "font-size"), row.figure, 0.01, "the time");
  isNear(at("halves", "font-size"), row.word, 0.01, "am and pm");
  assert.deepEqual([css(part("now"), "left"), css(part("now"), "top")], ["50%", "50%"], "in the middle, with am or pm");
  isNear(Number(propertyOf(root, "time-picker-aside")!.replace("px", "")), asideOf(row, WORDS), 0.01, "which have this much of it");
  assert.equal(css(root, "font-variant-numeric"), "tabular-nums", "all figures are equally wide, so no time is wider than another with as many");
  isNear(at("minutes", "height"), row.minutes, 0.01, "the minutes, from the lower edge");
  assert.equal(css(part("minutes"), "inset"), "auto var(--xpui-time-picker-inset) 0");
  assert.equal(css(part("clear"), "right"), "max(var(--xpui-time-picker-inset), var(--xpui-time-picker-corner) * 0.48)");
  for (const which of ["above", "tip"]) assert.deepEqual([css(part(which), "position"), part("day").contains(part(which))], ["absolute", true], "it takes no room");
  assert.equal(px(css(part("day"), "height"), part("day")), HIGH);
  open({ value: "14.00" }, { clock: "24" });
  isNear(at("digits", "font-size"), 0.34 * row.open, 0.01, "larger on a 24-hour clock");
});

test("the line under a typed time never runs through the minutes: where they would meet, they go down out of the row", () => {
  let [gone, stays] = [0, 0];
  for (const width of [314, 480, 640, 800, 900, 992, 1100, 1200, 1600]) for (const height of [180, 216, 240, 280, 320, 400]) {
    open({ value: "09.30", step: "5" });
    resize(width, height);
    const its = rowOf(width, height, WORDS);
    const digits = part("digits");
    const below = /^[\d.]+em -7px -(\d+)px$/.exec(css(part("line"), "inset")!)![1]!;
    const lineEnds = height / 2 + (px(css(digits, "font-size"), digits) * Number(css(digits, "line-height"))) / 2 + Number(below);
    const meets = its.minutes > 0 && height - its.minutes - lineEnds < 4;
    const name = `${width} by ${height}: ${(height - its.minutes - lineEnds).toFixed(1)}`;
    const down = (): string => read(css(part("minutes"), "translate") ?? "none", part("minutes"));
    assert.equal(down(), "none", `${name}, at rest`);
    part("slider").focus();
    key("Enter");
    assert.equal(down(), meets ? "0 calc(100% + 1px)" : "none", name);
    key("Escape");
    assert.equal(down(), "none", `${name}, and back`);
    if (its.minutes > 0) meets ? gone++ : stays++;
  }
  assert.ok(gone > 10 && stays > 10, `${gone} and ${stays}`);
});

test("minutes that have made way for the line can't be pressed, and the press is the figure's", () => {
  for (const [width, takes] of [[992, false], [314, true]] as const) {
    const picker = open({ value: "09.30", step: "15" });
    resize(width);
    const its = rowOf(width, HIGH, WORDS);
    part("slider").focus();
    key("Enter");
    tap(openAt(its, 9) + its.inset + 4, HIGH - 10);
    assert.equal(picker.get(), takes ? "09:00" : "09:30", `${width}`);
  }
});

test("no small word is under 12px, and on a large stage they grow along", () => {
  for (const [width, height, least, most] of [[256, 80, 12, 12.5], [680, 112, 12, 12.5], [314, 216, 14, 16], [1600, 384, 19, 20]] as const) {
    open({ value: "14.00" });
    resize(width, height);
    const size = px(css(part("minutes"), "font-size"), part("minutes"));
    assert.ok(size >= least && size <= most, `${width} by ${height}: ${size}`);
  }
  assert.match(css(part("clear"), "font")!, /^500 calc\(var\(--xpui-time-picker-small, 12px\) \* 13 \/ 12\) /, "Clear a little more");
});

test("weights, corners and cuts", () => {
  open({ value: "14.00", step: "15" });
  const weight = (its: Part): string | undefined => css(its, "font-weight") ?? /^(\d+)/.exec(css(its, "font") ?? "")?.[1];
  assert.deepEqual([weight(halves()[0]!), weight(halves()[1]!), weight(part("digits")), weight(part("minutes")), weight(namesOf()[0]!)], ["450", "600", "600", "500", "600"]);
  assert.deepEqual([css(part("row"), "border-radius"), css(root, "--xpui-time-picker-corner")], ["min(var(--xpui-radius-card), var(--xpui-time-picker-corner))", "min(var(--xpui-radius-card), var(--xpui-radius-panel) * 1.55, var(--xpui-time-picker-open, 999px) * 0.16)"]);
  assert.deepEqual([css(part("row"), "overflow"), css(part("blade"), "border-radius"), css(part("open"), "border-radius")], ["hidden", undefined, undefined], "one sky, cut only at its ends");
  assert.equal(css(minutesOf()[0]!, "border-radius"), "var(--xpui-radius-cut) var(--xpui-radius-cut) 0 0");
  assert.match(css(part("digits"), "font-size")!, /--xpui-time-picker-fit/);
  assert.equal(css(part("digits"), "letter-spacing"), "-0.065em");
  assert.equal(css(root, "font-variant-numeric"), "tabular-nums");
  for (const which of ["tip", "above"]) assert.equal(css(part(which), "translate"), "clamp(0px, calc(var(--xpui-time-picker-x, 0px) - 50%), calc(var(--xpui-time-picker-row, 100%) - 100%))", "over its place, and never past the row");
});

test("light only ever adds: the glow is screened, and no blade shows the page between two", () => {
  open({ value: "14.00" });
  assert.equal(css(part("glow"), "mix-blend-mode"), "screen");
  assert.equal(css(part("blade"), "background-blend-mode"), "normal, screen, normal");
  assert.deepEqual((part("open").parts as Part[]).map((its) => its.className.replace(/.*__/, "")), ["stars", "glow", "sun", "ink"], "the words are over all of it");
});

test("the ring is round the whole row for a key, not after a press; the line under the figure says that one types", () => {
  open({ value: "14.00" });
  const ring = (): string | undefined => css(part("day"), "outline");
  const line = (): string | undefined => css(part("line"), "opacity", { pseudo: "after" });
  assert.deepEqual([ring(), line()], [undefined, "0"]);
  part("slider").focus();
  assert.deepEqual([ring(), css(part("day"), "outline-offset"), css(part("day"), "border-radius")], ["var(--xpui-focus-width) solid var(--xpui-focus)", "var(--xpui-focus-offset)", css(part("row"), "border-radius")]);
  hand("pointerdown", 20);
  hand("pointerup", 20);
  assert.equal(ring(), undefined);
  key("ArrowRight");
  assert.notEqual(ring(), undefined);
  hovered = part("figure");
  assert.equal(line(), "0", "not for a mouse that passes: the cursor says it");
  hovered = undefined;
  key("Enter");
  assert.deepEqual([line(), ring()], ["1", undefined]);
  key("Escape");
  halves()[0]!.focus();
  assert.equal(css(halves()[0]!.parts[0] as Part, "outline"), "var(--xpui-focus-width) solid var(--xpui-time-picker-ink)");
  part("clear").focus();
  assert.equal(css(part("clear"), "outline"), "var(--xpui-focus-width) solid var(--xpui-time-picker-ink)");
});

test("what a hand finds: the row scrolls the page, can't be selected, and is dead while off", () => {
  open({ value: "14.00" });
  assert.deepEqual(["touch-action", "user-select", "-webkit-user-select", "-webkit-touch-callout", "cursor"].map((its) => css(part("row"), its)), ["pan-y", "none", "none", "none", "pointer"]);
  assert.deepEqual([css(part("slider"), "pointer-events"), css(part("figure"), "pointer-events"), css(part("open"), "cursor"), css(part("digits"), "cursor")], ["none", undefined, "grab", "text"], "the text field takes its own click");
  assert.deepEqual([css(native, "opacity"), css(native, "pointer-events"), css(native, "position")], ["0", "none", "absolute"]);
  part("slider").focus();
  key("Enter");
  assert.deepEqual([css(part("figure"), "user-select"), css(part("figure"), "-webkit-user-select")], ["text", "text"]);
  write("p");
  assert.equal(css(part("halves"), "pointer-events"), "none");
  key("Escape");
  hand("pointerdown", inOpen(20));
  hand("pointermove", inOpen(20) + 30);
  assert.deepEqual([css(part("row"), "cursor"), css(part("open"), "cursor")], ["grabbing", "grabbing"]);
  for (const state of ["off", "fixed"]) {
    open({ value: "14.00", state });
    for (const which of ["row", "digits", "half"]) assert.deepEqual([css(part(which), "pointer-events"), css(part(which), "cursor")], ["none", "default"], `${state}: ${which}`);
  }
});

test("beside long text, where its width comes from its content, it is still 240px wide", () => {
  open();
  assert.equal(css(root, "min-width"), "240px");
});

test("Clear goes softly, and while it goes no hand, key or screen reader finds it", () => {
  const picker = open({ value: "14.00" });
  const clear = part("clear") as Part & { readonly inert: boolean };
  const is = (): unknown[] => [clear.inert, css(clear, "display"), css(clear, "opacity")];
  const there = [false, undefined, "var(--xpui-time-picker-near)"];
  assert.deepEqual(is(), there);
  clear.tell("click");
  assert.deepEqual([...is(), focus()], [true, "none", "0", "slider"]);
  assert.equal(css(clear, "transition"), "opacity var(--xpui-time-tint) linear, display var(--xpui-time-tint) allow-discrete");
  picker.set("15:00");
  picker.set("");
  picker.set("16:00");
  assert.deepEqual(is(), there, "clear, pick, clear, pick: it is whole");
});

test("the small print: how every word sits in its place", () => {
  open({ value: "14.00", step: "5" });
  const print: readonly (readonly [its: Part, pseudo: string, is: Readonly<Record<string, string>>])[] = [
    [root, "", { display: "grid", width: "100%", position: "relative", "box-sizing": "border-box" }],
    [part("label"), "", { "font-weight": "var(--xpui-control-weight)", "letter-spacing": "var(--xpui-control-tracking)" }],
    [part("name"), "", { display: "block", "overflow-wrap": "anywhere" }],
    [part("clear"), "", { position: "absolute", padding: "0", border: "0", background: "none", cursor: "pointer" }],
    [part("above"), "", { position: "absolute", bottom: "calc(100% + 8px)", left: "0", "line-height": "20px", "white-space": "nowrap", "pointer-events": "none" }],
    [part("day"), "", { position: "relative" }],
    [part("row"), "", { position: "absolute", inset: "0", isolation: "isolate" }],
    [part("slider"), "", { position: "absolute", inset: "0", opacity: "0" }],
    [part("blade"), "", { position: "absolute", "inset-block": "0", left: "0", contain: "size layout style" }],
    [part("open"), "", { position: "absolute", "inset-block": "0", left: "0", width: "calc(var(--xpui-time-picker-open) + var(--xpui-time-picker-lap, 1px))", contain: "strict" }],
    [part("ink"), "", { position: "absolute", inset: "0" }],
    [part("digits"), "", { position: "relative", display: "inline-grid", "line-height": "1.22", "white-space": "nowrap" }],
    [part("line"), "", { position: "absolute", inset: "0.16em -7px -2px", "outline-offset": "-2px", "pointer-events": "none" }],
    [part("line"), "after", { position: "absolute", inset: "auto 0 0", height: "2px", background: "currentColor" }],
    [part("mirror"), "", { "grid-area": "1 / 1", "justify-self": "start", "padding-right": "0.07em", "pointer-events": "none" }],
    [part("figure"), "", { "grid-area": "1 / 1", width: "0", "min-width": "100%", height: "100%", margin: "0", padding: "0", border: "0", background: "none", font: "inherit", "letter-spacing": "inherit", color: "transparent", "clip-path": "inset(0)", "outline-offset": "4px" }],
    [part("halves"), "", { position: "absolute", display: "grid", left: "100%", "line-height": "1.474" }],
    [halves()[0]!, "", { margin: "0", padding: "0", border: "0", background: "none", cursor: "pointer", "clip-path": "inset(-3px)", "outline-offset": "7px", font: "inherit" }],
    [halves()[0]!.parts[0] as Part, "", { display: "grid", "justify-items": "start", "white-space": "nowrap" }],
    [halves()[0]!.parts[0] as Part, "after", { content: "attr(data-xpui-word)", height: "0", overflow: "hidden", "font-weight": "600", visibility: "hidden" }],
    [part("hint"), "", { position: "absolute", display: "flex", gap: "7px", "line-height": "18px", "letter-spacing": "-0.004em", "text-wrap": "balance" }],
    [part("minutes"), "", { position: "absolute", display: "flex", gap: "var(--xpui-gap-cut)" }],
    [minutesOf()[0]!, "", { position: "relative", flex: "1 1 0", "min-width": "0" }],
    [part("names"), "", { position: "absolute", inset: "0", "pointer-events": "none" }],
    [namesOf()[0]!, "", { position: "absolute", "margin-left": "3px" }],
    [part("tip"), "", { position: "absolute", left: "0", top: "calc(100% + 8px)", "white-space": "nowrap", overflow: "hidden", "text-overflow": "ellipsis", "max-width": "var(--xpui-time-picker-row, 100%)" }],
    [part("said"), "", { position: "absolute", width: "1px", height: "1px", margin: "0", overflow: "hidden", "clip-path": "inset(50%)" }],
    [native, "", { inset: "auto 0 0", width: "100%", "box-sizing": "border-box", margin: "var(--xpui-space-2) 0 0", padding: "0 var(--xpui-space-3)", font: "inherit" }],
  ];
  for (const [its, pseudo, is] of print) {
    const has = Object.fromEntries(Object.keys(is).map((property) => [property, css(its, property, { pseudo })]));
    assert.deepEqual(has, is, `${its.className.replace(/.*__/, "")} ${pseudo}`);
  }
  // in the named marks the chosen one has its name on it, and narrower ones leave it to the large figures
  assert.equal(css(namesOf()[0]!, "opacity"), "0");
  native.setAttribute("step", "900");
  assert.equal(css(namesOf()[0]!, "opacity"), undefined);
});

test("what fades, and how fast", () => {
  open();
  const fade = (which: string, pseudo = ""): string | undefined => css(part(which), "transition", { pseudo });
  const press = "opacity var(--xpui-time-press) linear";
  // less movement makes the tokens next to nothing, so it is there or not
  assert.deepEqual([fade("above"), fade("tip"), fade("halves"), fade("line", "after")], [press, press, press, "opacity var(--xpui-spring-glide-duration) var(--xpui-spring-glide, var(--xpui-ease-out))"]);
});

test("the day runs from left to right in every language", () => {
  open();
  assert.equal(css(part("day"), "direction"), "ltr");
});

test("without the script it is the browser's own field, with its label and a whole finger high", () => {
  open().destroy();
  assert.deepEqual([isSeen(native), isSeen(part("name")), isSeen(part("sign")), css(native, "min-height"), css(native, "position")], [true, true, false, "var(--xpui-hit)", undefined]);
  assert.deepEqual([css(native, "border"), css(native, "background"), css(native, "border-radius")], ["var(--xpui-hairline) solid var(--xpui-edge)", "var(--xpui-surface)", "var(--xpui-radius)"]);
  native.focus();
  assert.equal(css(native, "outline"), "var(--xpui-focus-width) solid var(--xpui-focus)");
});

test("the demo plays, ends in the look it was mounted with, also with a time in the markup, and can be stopped anywhere", async () => {
  for (const value of ["none", "14.00"]) await checkDemo(demo, () => {
    const now = mock.timers;
    now.reset();
    now.enable({ apis: ["setTimeout"] });
    page = openPage();
    dress(page);
    const copy = open({ value });
    return {
      page,
      copy,
      use: () => tap(300), // an hour late in the evening, beside the open place in either case
      look: () => [native.value, part("figure").value, ...root.all().map((its) => JSON.stringify({ ...(its.style as object), properties: [...its.style.properties] }))],
    };
  });
});
