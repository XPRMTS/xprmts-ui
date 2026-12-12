import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, mock, test } from "node:test";
import { readCss, splitOutside } from "../../../scripts/lint/css.ts";
import { resolve } from "../../../test/support/cascade.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { daylightAt, skyAt } from "./daylight.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { bladeAt, hourWidth, markAt, middleOf, openAt, rowOf } from "./row.ts";
import { mount, type TimePickerOptions } from "./time-picker.ts";

const sizesWatched = new Set<string>();
/** The place the piece stands in gets another size. */
let resize: (width: number, height?: number) => void;

/** The row on the page. At 314 the open place is 125 wide, and a blade with its gap 8.2. */
const [LEFT, TOP, WIDE] = [100, 50, 314];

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
    return 112;
  }
  getBoundingClientRect(): object {
    return { left: LEFT, top: TOP, width: WIDE, height: 112 };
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
const WORDS = 18;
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
        resize = (width, height = 112) => this.#tell([{ target: part("row"), contentRect: { width, height } }]);
        const isWord = target.className.endsWith("__word");
        this.#tell([{ target, contentRect: isWord ? { width: target.textContent === "pm" ? (pmIs ?? wordsAre) : wordsAre, height: 14 } : { width: WIDE, height: 112 } }]);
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

test("the open place has the light of its minute, its words have theirs, and both grounds are always set", () => {
  const picker = open();
  const pairOf = (element: Part): (string | undefined)[] => ["light", "dark"].map((ground) => element.style.properties.get(`--xpui-pair-${ground}`));
  const painted = (): Part[] => [part("open"), part("ink"), part("halves"), part("all"), part("one")];
  assert.ok(painted().every((element) => element.hasAttribute("data-xpui-pair") && pairOf(element).every((color) => color === undefined)));
  picker.set("21:20");
  const [light, dark] = [daylightAt(1280, "light"), daylightAt(1280, "dark")];
  assert.deepEqual(painted().map(pairOf), [[light.field, dark.field], [light.ink, dark.ink], [light.quiet, dark.quiet], [light.quiet, dark.quiet], [light.box, dark.box]]);
  picker.set("");
  assert.ok(painted().every((element) => pairOf(element).every((color) => color === undefined)));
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
  assert.equal(root.parts.length, 6);
});

test("two on one page don't hear each other", () => {
  const first = open({ value: "09.30" });
  const second = open({ value: "18.30" });
  part("slider").focus();
  key("ArrowRight");
  assert.deepEqual([first.get(), second.get()], ["09:30", "18:45"]);
});

// ---- by hand

const row = rowOf(WIDE, 112);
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

test("a press that slides on goes one to one, and stops at the limits", () => {
  const picker = open({ value: "09.30", from: 8, until: 18, step: "15" });
  const pitch = (WIDE - row.open) / 23;
  hand("pointerdown", inOpen(20));
  hand("pointermove", inOpen(20) + 2);
  assert.deepEqual([picker.get(), root.hasAttribute("data-xpui-sliding")], ["09:30", false]);
  hand("pointermove", inOpen(20) + pitch * 2);
  assert.equal(picker.get(), "11:30");
  pass(1000);
  assert.ok(Math.abs(placeOf(part("open")) - pitch * 11) < 0.1, "the open place is where the hand is");
  hand("pointermove", 900);
  assert.equal(picker.get(), "18:00");
  hand("pointerup", 900);
  hand("click", 900);
  assert.deepEqual([heard.filter((event) => event.startsWith("change")), root.hasAttribute("data-xpui-sliding")], [["change 18:00"], false]);
  pass(1500);
  assert.ok(Math.abs(placeOf(part("open")) - pitch * 18) < 0.1);
  assert.equal(page.waiting(), 0, "nothing runs at rest");
});

test("out of nothing it can be pulled into the day, and a scroll puts it back", () => {
  const picker = open();
  const pitch = (WIDE - row.open) / 23;
  for (const end of ["pointerup", "pointercancel"]) {
    hand("pointerdown", 20, 30, thumb);
    hand("pointermove", 25, 30, thumb);
    assert.equal(picker.get(), "");
    hand("pointermove", 20 + pitch * 11.5, 30, thumb);
    assert.deepEqual([picker.get(), name("above")], ["10:30", "10:30 am"]);
    hand(end, 20 + pitch * 11.5, 30, thumb);
    assert.equal(picker.get(), end === "pointerup" ? "10:30" : "");
    pass(1500);
    assert.equal(name("above"), null);
    picker.set("");
    pass(1500);
  }
});

test("a thumb sees the hour named and takes nothing before it lets go, and can go on to another", () => {
  const picker = open();
  hand("pointerdown", middleOf(row, -1, 14), 30, thumb);
  assert.equal(name("above"), null, "it may be about to scroll");
  pass(80);
  assert.deepEqual([name("above"), picker.get()], ["2 pm", ""]);
  hand("pointermove", middleOf(row, -1, 16), 30, thumb);
  assert.deepEqual([name("above"), picker.get(), heard], ["4 pm", "", []]);
  hand("pointerup", middleOf(row, -1, 16), 30, thumb);
  assert.deepEqual([picker.get(), heard], ["16:00", ["input 16:00", "change 16:00"]]);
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

test("back on the open place a thumb changes nothing", () => {
  const picker = open({ value: "14.00" });
  hand("pointerdown", middleOf(row, 14, 12), 30, thumb);
  pass(80);
  hand("pointermove", inOpen(40), 30, thumb);
  assert.equal(name("above"), "2:00 pm");
  hand("pointerup", inOpen(40), 30, thumb);
  assert.deepEqual([picker.get(), heard], ["14:00", []]);
});

test("a flick that scrolls picks nothing and shows nothing, wherever it starts", () => {
  for (const value of ["none", "14.00"]) for (const [x, y] of [[250, 40], [inX(value, 20), 20], [inX(value, 60), 95], [inX(value, 110), 20]] as const) {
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
  const cell = (i: number): number => inOpen(13 + i * 25.5 + 11);
  for (const more of [{}, thumb]) {
    const picker = open({ value: "14.00", step: "15" });
    for (const [i, minute] of ["00", "15", "30", "45"].entries()) {
      tap(cell(i), 95, more);
      assert.equal(picker.get(), `14:${minute}`);
    }
    hand("pointerdown", cell(3), 95, more);
    hand("pointermove", cell(3) + 51, 95, more);
    assert.equal(picker.get(), "15:15", "half the width is half an hour");
    hand("pointerup", cell(3) + 51, 95, more);
    assert.equal(heard.filter((event) => event === "change 15:15").length, 1);
  }
});

test("pressing the figure, or Pick a time, types: with the click, by mouse and by thumb", () => {
  for (const more of [{}, thumb]) for (const [value, y] of [["none", 20], ["none", 95], ["14.00", 20]] as const) {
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
  hand("pointermove", inOpen(30) + (WIDE - row.open) / 23);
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
  tap(inOpen(110), 15, thumb);
  assert.equal(picker.get(), "02:00");
  tap(inOpen(110), 15, thumb);
  assert.equal(picker.get(), "02:00", "the chosen one does nothing");
  hand("pointerdown", inOpen(105), 72, thumb);
  hand("pointerup", inOpen(105), 72, thumb);
  halves()[1]!.tell("click", { detail: 1, clientX: LEFT + inOpen(105), clientY: TOP + 55, timeStamp: pressed });
  assert.equal(picker.get(), "02:45", "a press in the lowest 44px is the minutes'");
});

test("a click without a press before it, as WebKit sends one after a link was dragged, is still a press", () => {
  const picker = open();
  hand("click", middleOf(row, -1, 20));
  assert.equal(picker.get(), "20:00");
  hand("click", inOpen(110), 15);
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

test("on every frame of a glide the figure, its colour and its minute are the same time", () => {
  const picker = open({ value: "09.30" });
  picker.set("18:45");
  const [light] = [daylightAt(1125, "light")];
  for (let i = 0; i < 120; i++) {
    assert.deepEqual([part("figure").value, part("open").style.properties.get("--xpui-pair-light")], ["6:45", light.field]);
    page.frames(1);
  }
  pass(1500);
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
  const minutes = (): string[] => (part("all").parts as Part[]).map((minute) => minute.textContent);
  assert.deepEqual(minutes(), [":00", ":15", ":30", ":45"]);
  native.setAttribute("step", "1800");
  assert.deepEqual([minutes(), native.getAttribute("step")], [[":00", ":30"], "any"]);
  part("slider").focus();
  key("ArrowRight");
  assert.equal(picker.get(), "14:30");
  tap(inOpen(30), 95);
  assert.equal(picker.get(), "14:00");
  native.setAttribute("step", "300");
  assert.deepEqual([minutes().length, part("one").parts.length, part("minutes").hasAttribute("data-xpui-named")], [12, 12, false]);
  native.setAttribute("step", "3600");
  assert.deepEqual([minutes(), part("minutes").hidden], [[], true]);
  tap(inOpen(30), 95);
  assert.equal(root.hasAttribute("data-xpui-typing"), true, "there are no minutes to press");
  key("Escape");
  picker.destroy();
  assert.equal(native.getAttribute("step"), "3600", "the page has its own step back");
});

test("a page that puts back what it hears ends nothing that is under way", () => {
  const picker = open({ value: "09.30", from: 8, until: 18, step: "15" });
  form.addEventListener("input", () => picker.set(picker.get()));
  const pitch = (WIDE - row.open) / 23;
  const start = inOpen(20);
  hand("pointerdown", start);
  for (let i = 1; i <= 8; i++) hand("pointermove", start + (pitch * i) / 2);
  hand("pointerup", start + pitch * 4);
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

test("longer words for am and pm get their room from the figure, and the press in their corner goes along", () => {
  const room = (): string | undefined => root.style.properties.get("--xpui-time-picker-words");
  open({ value: "14.00" });
  assert.equal(room(), "18.00px");
  wordsAre = 44;
  const picker = open({ value: "14.00" }, { am: "före middag", pm: "efter middag" });
  assert.equal(room(), "44.00px");
  tap(inOpen(125 - 13 - 42), 15);
  assert.equal(picker.get(), "02:00", "the whole word is the button");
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

test("Tab goes through the piece as it stands on the screen: Clear, the row, then am and pm in it", () => {
  open({ value: "09.30" });
  const stops = root.all().filter((its) => its.tag === "button" || its.getAttribute("tabindex") === "0").map((its) => its.className.replace(/.*__/, ""));
  assert.deepEqual(stops, ["clear", "slider", "half", "half"]);
});

// ---- what is seen: places, light and movement

const LIGHT = { empty: 0.4, set: 0.28 };
const propertyOf = (element: Part, property: string): string | undefined => element.style.properties.get(`--xpui-${property}`);
const styleOf = (element: Part): Record<string, string> => element.style as unknown as Record<string, string>;
const blades = (): Part[] => (part("row").parts as Part[]).filter((its) => its.className.endsWith("__blade"));
const marks = (): Part[] => (part("scale").parts as Part[]).filter((its) => its.className.endsWith("__mark"));
/** How much of its light each blade has. */
const light = (): number[] => blades().map((blade) => Number(styleOf(blade.parts[0] as Part)["opacity"]));
const isNear = (one: number, other: number, by: number, what: string): void => assert.ok(Math.abs(one - other) <= by, `${what}: ${one}, and it should be ${other}`);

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

test("at rest, empty and with a time: every blade, the open place and the hours below stand where they belong, at every width", () => {
  for (const width of [256, 282, 314, 440]) for (const value of ["none", "00.00", "14.00"]) {
    const picker = open();
    const its = rowOf(width, 112);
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
        assert.deepEqual([style["width"], style["visibility"]], [`${width.toFixed(2)}px`, ""]);
      }
    }
    isNear(placeOf(part("open")), openAt(its, place), 0.01, "the open place");
    assert.equal(styleOf(part("open"))["width"], `${its.open.toFixed(2)}px`);
    for (const [i, mark] of marks().entries()) isNear(placeOf(mark), markAt(its, place, i * 6), 0.01, mark.textContent);
    assert.deepEqual([propertyOf(root, "time-picker-open"), propertyOf(root, "time-picker-row")], [`${its.open}px`, `${width}px`]);
    assert.equal(part("scale").hasAttribute("data-xpui-few"), width < 440, "at 440 there is room for all four names");
  }
});

test("it stands there from the first moment, and nothing moves by itself", () => {
  for (const [value, place] of [["none", -1], ["18.30", 18]] as const) {
    open({ value });
    assert.equal(page.waiting(), 0);
    isNear(placeOf(part("open")), openAt(row, place), 0.01, "the open place");
    assert.deepEqual(light(), Array(24).fill(place < 0 ? LIGHT.empty : LIGHT.set));
  }
});

test("another size, and it stands right at once, also on its way, with its time", () => {
  const picker = open({ value: "09.30" });
  resize(440);
  isNear(placeOf(part("open")), openAt(rowOf(440, 112), 9), 0.01, "at 440");
  assert.equal(picker.get(), "09:30");
  picker.set("20:00");
  run(80);
  resize(282);
  isAtRest();
  isNear(placeOf(part("open")), openAt(rowOf(282, 112), 20), 0.01, "at 282");
  const before = placeOf(part("open"));
  resize(0); // in a place that is not shown
  assert.equal(placeOf(part("open")), before);
  // the height decides where the minutes begin
  resize(WIDE, 160);
  tap(inOpen(60), 160 - 46);
  assert.equal(root.hasAttribute("data-xpui-typing"), true);
  key("Escape");
  tap(inOpen(60), 160 - 42);
  assert.equal(picker.get(), "20:25", "one of twelve marks, 8.5px each");
});

test("each blade has the light of its hour at half past, on both grounds", () => {
  open();
  for (const [hour, blade] of blades().entries()) {
    const its = blade.parts[0] as Part;
    assert.deepEqual([propertyOf(its, "pair-light"), propertyOf(its, "pair-dark")], [skyAt(hour * 60 + 30, "light"), skyAt(hour * 60 + 30, "dark")]);
    assert.ok(its.hasAttribute("data-xpui-pair"));
  }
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
  hand("pointerdown", pitch * 6 + 20);
  hand("pointermove", pitch * 6 + 20 + pitch * 3.4);
  run(800);
  isNear(at(), pitch * 9.4, 0.1, "under the hand");
  hand("pointerup", pitch * 6 + 20 + pitch * 3.4);
  isOn(900, pitch * 9.4, pitch * 9, at, 0.1, "to the whole hour after a slide");
  isAtRest();
});

test("out of nothing and back into it the row makes room, and stays full all the way", () => {
  const picker = open();
  for (const time of ["15:00", ""]) {
    picker.set(time);
    for (let i = 0; i < 40; i++) {
      page.frames(1);
      const seen = [...blades().filter((blade) => styleOf(blade)["visibility"] === ""), part("open")].map((its) => [placeOf(its), parseFloat(styleOf(its)["width"]!)] as const).sort(([a], [b]) => a - b);
      const last = seen.at(-1)!;
      isNear(last[0] + last[1], WIDE, 3.1, "the right edge");
      for (const [i, [x]] of seen.slice(1).entries()) assert.ok(x - seen[i]![0] - seen[i]![1] > 2.9, "never one over the other");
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
  isNear(placeOf(part("open")), pitch * 20 + 5, 0.1, "under the hand");
});

test("the light: full at the pointer, over about three blades to each side, up fast and gone slowly", () => {
  for (const [value, rest] of [["none", LIGHT.empty], ["09.30", LIGHT.set]] as const) {
    open({ value });
    const place = value === "none" ? -1 : 9;
    hand("pointermove", middleOf(row, place, 15));
    isOn(900, rest, 1, () => light()[15]!, 0.01, "up");
    run(600);
    const part = (away: number): number => rest + (1 - rest) * Math.exp(-((away / 2.1) ** 2));
    for (const away of [0, 1, 2, 3, 4]) for (const hour of [15 - away, 15 + away]) isNear(light()[hour]!, part(away), 0.011, `${away} away`);
    assert.equal(light()[22], rest);
    // along the row it goes with the pointer
    hand("pointermove", middleOf(row, place, 18));
    isOn(1296, 3, 0, () => 2.1 * Math.sqrt(-Math.log(Math.min(1, (light()[18]! - rest) / (1 - rest)))), 0.2, "along");
    run(600);
    assert.deepEqual([light()[18], light()[8]], [1, rest]);
    hand("pointerleave", -5);
    isOn(81, 1, rest, () => light()[18]!, 0.01, "gone");
    isAtRest();
    assert.deepEqual(light(), Array(24).fill(rest));
  }
});

test("the light goes out after a thumb that changed nothing as well", () => {
  open();
  hand("pointerdown", middleOf(row, -1, 14), 30, thumb);
  run(600);
  assert.equal(light()[14], 1);
  hand("pointercancel", middleOf(row, -1, 14), 10, thumb);
  isAtRest();
  assert.deepEqual(light(), Array(24).fill(LIGHT.empty));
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

test("the light goes along with the open place, stays a moment where it went, and goes out", () => {
  const picker = open({ value: "09.30" });
  picker.set("16:00");
  run(208);
  assert.ok(light()[17]! > 0.8, `beside the new hour: ${light()[17]}`);
  assert.equal(light()[23], LIGHT.set);
  run(128);
  const glow = (light()[17]! - LIGHT.set) / (1 - LIGHT.set) / Math.exp(-((1 / 2.1) ** 2));
  assert.ok(glow > 0.55 && glow < 0.85, `going since 110 ms: ${glow}`);
  isAtRest();
  assert.deepEqual(light(), Array(24).fill(LIGHT.set));
});

test("the trace of the day is stronger while empty, and changes slowly", () => {
  const picker = open();
  picker.set("01:00");
  isOn(144, LIGHT.empty, LIGHT.set, () => light()[20]!, 0.006, "to a time");
  isAtRest();
  picker.set("");
  isOn(144, LIGHT.set, LIGHT.empty, () => light()[20]!, 0.006, "to nothing");
});

test("under a thumb its hour opens to about 15px, its neighbours give way, the light comes up, and it all closes again", () => {
  const picker = open();
  const wide = (hour: number): number => parseFloat(styleOf(blades()[hour]!)["width"]!);
  const before = [wide(14), placeOf(blades()[13]!), placeOf(blades()[15]!)];
  hand("pointerdown", middleOf(row, -1, 14), 30, thumb);
  pass(64);
  assert.deepEqual([wide(14), name("above")], [before[0], null], "a finger may be about to scroll");
  pass(16);
  run(800);
  assert.ok(wide(14) > 14 && wide(14) < 16, `open: ${wide(14)}`);
  assert.ok(placeOf(blades()[13]!) < before[1]! - 4 && placeOf(blades()[15]!) > before[2]! + 4, "the neighbours give way");
  assert.equal(light()[14], 1);
  hand("pointermove", middleOf(row, -1, 5), 30, thumb);
  run(800);
  assert.ok(wide(5) > 13 && wide(14) < 5.5, "it goes with the finger");
  hand("pointerup", middleOf(row, -1, 5), 30, thumb);
  isAtRest();
  assert.equal(picker.get(), "05:00");
  for (const hour of [4, 6, 14]) isNear(wide(hour), bladeAt(row, 5, hour).width, 0.01, "closed");
  assert.deepEqual(light(), Array(24).fill(LIGHT.set), "and the light is out");
});

test("the hour opens on a spring of its own", () => {
  open();
  hand("pointerdown", middleOf(row, -1, 14), 30, thumb);
  mock.timers.tick(70);
  const full = 15;
  const closed = bladeAt(row, -1, 14).width;
  isOn(1024, closed, full, () => parseFloat(styleOf(blades()[14]!)["width"]!), 0.4, "opening");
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

test("no edge ever cuts a word: in every frame of every way, forwards and back", () => {
  for (const width of [256, 314, 440]) {
    const its = rowOf(width, 112);
    const picker = open();
    resize(width);
    let least = Infinity;
    const look = (count: number): void => {
      for (let i = 0; i < count; i++) {
        run(16);
        const left = placeOf(part("open"));
        const wide = parseFloat(styleOf(part("open"))["width"]!);
        least = Math.min(least, wide);
        assert.ok(left >= 0 && left + wide <= width + 0.01, "inside the row");
        assert.ok(wide >= its.open - 9, `its words end 13px before its edge: ${wide} of ${its.open}`);
        for (const blade of blades().filter((one) => styleOf(one)["visibility"] === "")) {
          const x = placeOf(blade);
          assert.ok(x + parseFloat(styleOf(blade)["width"]!) <= left + 0.01 || x >= left + wide - 0.01, "no blade comes over it");
        }
      }
    };
    for (const time of ["14:30", "02:00", "23:45", "00:00", "", "23:15", ""]) {
      picker.set(time);
      look(30);
    }
    assert.equal(least, its.open, "on its own it is always as wide as at rest");
    for (const time of ["", "00:00", "12:00", "23:00"]) {
      picker.set(time);
      run(3000);
      const place = time === "" ? -1 : Number(time.slice(0, 2));
      for (const hour of [place - 1, place + 1, place + 3]) {
        if (hour < 0 || hour > 23) continue;
        hand("pointerdown", middleOf(its, place, hour), 30, thumb);
        look(30);
        hand("pointercancel", 0, 30, thumb);
        look(30);
      }
    }
  }
});

test("the word of the chosen minute changes whole and at once, and the box moves under the words", () => {
  const on = (): (string | null)[] => (part("all").parts as Part[]).filter((its) => its.hasAttribute("data-xpui-on")).map((its) => its.textContent);
  const picker = open({ value: "14.00", step: "15" });
  assert.deepEqual([on(), (part("minutes").parts as Part[]).map((its) => its.className.replace(/.*__/, ""))], [[":00"], ["one", "all"]], "what comes later lies on top");
  assert.deepEqual([part("one").textContent, css(part("all"), "clip-path"), css(part("all"), "overflow")], ["", undefined, undefined], "no word is in what is cut");
  for (const [time, word] of [["14:45", ":45"], ["14:15", ":15"], ["09:30", ":30"]] as const) {
    picker.set(time);
    assert.deepEqual(on(), [word]);
  }
  picker.set("14:47"); // the box is as far as it can go
  assert.deepEqual(on(), [":45"]);
  picker.set("14:07"); // between two, and neither is it
  assert.deepEqual(on(), []);
  picker.set("14:20");
  native.setAttribute("step", "1200");
  assert.deepEqual(on(), [":20"]);
  picker.set("");
  assert.deepEqual(on(), []);
});

test("the box stands on the chosen minute, and glides to the next", () => {
  const cut = (): number[] => ["left", "right"].map((side) => parseFloat(propertyOf(part("one"), `time-picker-cut-${side}`)!));
  const picker = open({ value: "14.00", step: "15" });
  const all = hourWidth(row);
  for (const [i, minute] of ["00", "15", "30", "45"].entries()) {
    picker.set(`14:${minute}`);
    isAtRest();
    const [from, to] = cut();
    isNear(from!, (all / 4) * i, 0.01, `left of ${minute}`);
    isNear(to!, (all / 4) * (3 - i), 0.01, `right of ${minute}`);
  }
  picker.set("14:15");
  isOn(1296, (all / 4) * 3, all / 4, () => cut()[0]!, 0.3, "on its way");
  // out of nothing nobody saw where it was
  picker.set("");
  isAtRest();
  picker.set("09:30");
  isNear(cut()[0]!, all / 2, 0.01, "there at once");
});

test("a minute under the mouse is marked, only that one, and only while it is there", () => {
  open({ value: "14.00", step: "15" });
  const near = (): number[] => (part("all").parts as Part[]).flatMap((minute, i) => (minute.hasAttribute("data-xpui-near") ? [i] : []));
  hand("pointermove", inOpen(13 + 2.5 * 25.5), 95);
  assert.deepEqual(near(), [2]);
  hand("pointermove", inOpen(13 + 3.5 * 25.5), 95);
  assert.deepEqual(near(), [3]);
  hand("pointermove", inOpen(30), 20);
  assert.deepEqual(near(), []);
  hand("pointermove", inOpen(30), 95);
  hand("pointerleave", -9);
  assert.deepEqual(near(), []);
});

test("what is typed is always seen whole: first it takes the room of am and pm, then it gets smaller", () => {
  const fit = (): string | undefined => propertyOf(part("digits"), "time-picker-fit");
  open({ value: "09.30" }); // in this test a letter is 15px wide, and the open place has 99 inside
  assert.deepEqual([fit(), part("mirror").textContent], ["1", "9:30"]);
  part("slider").focus();
  key("Enter");
  write("11:30");
  assert.deepEqual([fit(), root.hasAttribute("data-xpui-letters"), part("mirror").textContent], [(73 / 75).toFixed(3), false, "11:30"]);
  write("p");
  assert.deepEqual([fit(), root.hasAttribute("data-xpui-letters")], ["1.000", true], "am and pm have gone, so there is room");
  write(".m.");
  assert.equal(fit(), (99 / 135).toFixed(3));
  // what can't be seen can't be pressed
  tap(inOpen(110), 15);
  assert.equal(part("figure").value, "11:30p.m.");
  key("Enter");
  assert.deepEqual([fit(), root.hasAttribute("data-xpui-letters"), part("mirror").textContent, native.value], ["1", false, "11:30", "23:30"]);
  part("slider").focus();
  key("Enter");
  write("8:30p");
  tap(inOpen(110), 15); // where am was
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
  for (const [value, slip, end] of [["none", 7.5, ""], ["none", -7.5, ""], ["none", 12, "00:30"], ["14.00", 3.5, "14:00"], ["14.00", 4.5, "14:30"]] as const) {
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
const STARTS = [["none", middleOf(row, -1, 6), 40], ["none", 60, 40], ["14.00", 25, 40], ["14.00", openAt(row, 14) + 20, 30], ["14.00", openAt(row, 14) + 20, 95]] as const;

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
  for (const [am, pm] of [[18, 40], [40, 18]] as const) {
    wordsAre = am;
    pmIs = pm;
    open({ value: "14.00" });
    assert.equal(propertyOf(root, "time-picker-words"), "40.00px");
  }
  // and each is kept as wide as in the weight of the chosen one
  assert.deepEqual(halves().map((half) => (half.parts[0] as Part).getAttribute("data-xpui-word")), ["am", "pm"]);
});

test("after a thumb the light goes at once, and slowly", () => {
  open();
  hand("pointerdown", middleOf(row, -1, 14), 30, thumb);
  run(800);
  hand("pointercancel", middleOf(row, -1, 14), 30, thumb);
  run(48); // it goes out after 60
  isOn(81, 1, LIGHT.empty, () => light()[14]!, 0.03, "gone");
});

test("a thumb that comes back over the open place brings the light along, and the name of the time", () => {
  open({ value: "14.00" });
  hand("pointerdown", 30, 30, thumb);
  pass(100);
  hand("pointermove", inOpen(40), 30, thumb);
  run(800);
  assert.ok(light()[15]! > 0.8 && light()[3] === LIGHT.set, `${light()}`);
  assert.equal(name("above"), "2:00 pm");
});

test("a thumb that slides before its hour was named: the first hour never comes back", () => {
  open();
  hand("pointerdown", middleOf(row, -1, 14), 30, thumb);
  pass(20);
  hand("pointermove", middleOf(row, -1, 5), 30, thumb);
  assert.equal(name("above"), "5 am");
  pass(200);
  assert.equal(name("above"), "5 am");
});

test("cleared by the page: no light on the way, and none at midnight", () => {
  const picker = open({ value: "14.00" });
  picker.set("");
  for (let i = 0; i < 30; i++) {
    run(16);
    assert.ok(Math.max(...light()) <= LIGHT.empty, `${light()}`);
  }
});

test("while a mouse is over an hour the light stays with it, whatever else moves, and its name goes along with a new size", () => {
  const picker = open({ value: "14.00" });
  const x = (): number => parseFloat(propertyOf(part("tip"), "time-picker-x")!);
  hand("pointermove", middleOf(row, 14, 4));
  run(600);
  picker.set("20:00");
  run(600);
  assert.equal(light()[4], 1);
  isNear(x(), middleOf(row, 20, 4), 0.06, "its name");
  resize(440);
  isNear(x(), middleOf(rowOf(440, 112), 20, 4), 0.06, "at 440");
});

test("the light is there for as long as a mouse is, also right after the open place has moved", () => {
  const picker = open({ value: "14.00" });
  picker.set("09:00");
  run(96);
  hand("pointermove", middleOf(row, 9, 11)); // before the light of the way would go out
  run(900);
  assert.equal(light()[11], 1);

  // and a mouse that is over no hour takes nothing from it
  picker.set("09:00");
  hand("pointerleave", -9);
  isAtRest();
  picker.set("16:00");
  run(48);
  hand("pointermove", inOpen(30), 20);
  run(160);
  assert.ok(light()[17]! > 0.8, `${light()[17]}`);
});

test("another minute of the same hour lights nothing", () => {
  const picker = open({ value: "09.30" });
  picker.set("09:45");
  for (let i = 0; i < 20; i++) {
    run(16);
    assert.deepEqual(light(), Array(24).fill(LIGHT.set));
  }
});

test("while it slides the light goes along with the open place", () => {
  open({ value: "14.00" });
  const pitch = (WIDE - row.open) / 23;
  hand("pointerdown", inOpen(20));
  hand("pointermove", inOpen(20) - 4 * pitch);
  run(900);
  assert.ok(light()[9]! > 0.8 && light()[11]! > 0.8, `${light()}`);
  assert.equal(light()[19], LIGHT.set);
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

test("another step and the box fits the new minutes at once", () => {
  open({ value: "14.00", step: "15" });
  const right = (): number => parseFloat(propertyOf(part("one"), "time-picker-cut-right")!);
  isNear(right(), (hourWidth(row) * 3) / 4, 0.01, "a quarter");
  native.setAttribute("step", "1800");
  isNear(right(), hourWidth(row) / 2, 0.01, "a half");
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
    const isHour = value === "14.00" && x === 25; // an hour is only taken at the end
    const told = heard.length;
    assert.equal(told > 0, !isHour, "the form has heard of other times");
    hand("pointercancel", x + 60, y + 10, thumb);
    assert.deepEqual(heard.slice(told), isHour ? [] : [`input ${before}`]);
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
  const unheard = ["hint", "minutes", "scale", "above", "mirror"];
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
  const words = (): string[] => [part("name").textContent, part("figure").value, ...halves().map((half) => half.textContent), part("asks").textContent, part("clear").textContent, ...marks().map((mark) => mark.textContent)];
  assert.deepEqual(words(), ["Starts", "6:30", "am", "pm", "Pick a time", "Clear", "12 am", "6 am", "12 pm", "6 pm"]);
  open({ value: "18.30" }, { clock: "24" });
  assert.deepEqual([part("halves").hidden, part("figure").value, ...marks().map((mark) => mark.textContent)], [true, "18:30", "00:00", "06:00", "12:00", "18:00"]);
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
    for (let on: Part | null = its; on && found === undefined; on = on.parentElement) {
      const set = on.style.properties.get(name!) ?? css(on, name!, { media });
      if (set !== undefined) found = read(set, on, media);
    }
    if (found === undefined && name === "--xpui-time-picker-height") found = "112px";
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
const sizeOf = (its: Part): number => px(css(its, "font-size") ?? /(calc\([^/]*\/ 14\)) \//.exec(css(its, "font") ?? "")?.[1], its);

/** Nothing on it or around it takes it off the screen. */
function isSeen(its: Part, media?: Media): boolean {
  const display = css(its, "display", { media }) ?? (its.hidden ? "none" : "");
  const faded = styleOf(its)["opacity"] ?? css(its, "opacity", { media });
  if (display === "none" || faded === "0") return false;
  for (let on: Part | null = its; on; on = on.parentElement) {
    const visibility = css(on, "visibility", { media });
    if (visibility === "hidden") return false;
    if (visibility !== undefined) break;
  }
  return its.parentElement === null || its === root || isSeen(its.parentElement, media);
}
const SEEN = ["name", "clear", "above", "blade", "light", "open", "figure", "halves", "asks", "sign", "minutes", "one", "mark", "tip"];
const seen = (): string[] => SEEN.filter((which) => isSeen(part(which)));

test("what is there in each state, and what is not", () => {
  const always = ["name", "blade", "light", "open", "figure", "halves"];
  const picker = open();
  assert.deepEqual(seen(), [...always, "asks", "mark"], "empty");
  picker.set("14:00");
  assert.deepEqual(seen(), ["name", "clear", ...always.slice(1), "minutes", "one", "mark"], "with a time");
  hand("pointermove", middleOf(row, 14, 9));
  assert.deepEqual(seen(), ["name", "clear", ...always.slice(1), "minutes", "one", "tip"], "a mouse over an hour");
  hand("pointerleave", -9);
  hand("pointerdown", middleOf(row, 14, 9), 30, thumb);
  pass(80);
  assert.deepEqual(seen(), ["above", ...always.slice(1), "minutes", "one", "mark"], "a thumb on an hour");
  hand("pointercancel", 0, 30, thumb);
  pass(500);
  part("slider").focus();
  key("Enter");
  write("2:45");
  assert.deepEqual(seen(), ["name", "clear", ...always.slice(1), "minutes", "one", "mark"], "typing");
  write("p");
  assert.deepEqual(seen(), ["name", "clear", ...always.slice(1, -1), "minutes", "one", "mark"], "typing a letter");
  key("Escape");

  open({ required: true });
  assert.deepEqual(seen(), [...always, "asks", "mark"], "needed, and not asked for yet");
  native.dispatchEvent(new Event("invalid"));
  assert.deepEqual(seen(), [...always, "asks", "sign", "mark"], "missing");

  for (const state of ["off", "fixed"]) {
    open({ state, value: "09.30" });
    assert.deepEqual(seen(), ["name", "open", "figure", "halves", "mark"], state);
    assert.deepEqual(halves().map((half) => isSeen(half)), [true, false], "only the chosen one");
    open({ state });
    assert.deepEqual([seen(), halves().map((half) => isSeen(half))], [["name", "open", "figure", "halves", "mark"], [true, true]]);
  }
  open({ value: "18.30" }, { clock: "24" });
  assert.deepEqual(seen(), ["name", "clear", "blade", "light", "open", "figure", "minutes", "one", "mark"], "24 hours");
});

test("at 314 only midnight and noon are named below, at 440 the two between as well", () => {
  open();
  assert.deepEqual(marks().map((mark) => isSeen(mark)), [true, false, true, false]);
  resize(440);
  assert.deepEqual(marks().map((mark) => isSeen(mark)), [true, true, true, true]);
});

test("an hour outside the limits is a line and no block, without light", () => {
  open({ value: "09.30", from: 8 });
  const [out, inside] = [blades()[3]!, blades()[12]!];
  assert.deepEqual([groundOf(out), isSeen(out.parts[0] as Part), css(out, "border-left", { pseudo: "after" })], ["none", false, "var(--xpui-hairline) solid var(--xpui-line-2)"]);
  assert.deepEqual([groundOf(inside), isSeen(inside.parts[0] as Part), css(inside, "border-left", { pseudo: "after" })], ["color-mix(in oklab, $blade-named 45%, $blade-wide)", true, undefined]);
  assert.equal(groundOf(inside, "", "contrast"), "$blade-wide", "stronger where someone asks for contrast");
});

test("every colour that is seen: empty, with a time, under the mouse, off and read only", () => {
  const colors = (): Record<string, string> => ({
    label: colorOf(part("name")),
    open: groundOf(part("open")),
    figure: colorOf(part("figure")),
    dashes: read(css(part("figure"), "color", { pseudo: "placeholder" })!, part("figure")),
    am: colorOf(halves()[0]!),
    pm: colorOf(halves()[1]!),
    hint: colorOf(part("asks")),
    quiet: colorOf(part("all").parts[1] as Part),
    chosen: colorOf((part("all").parts as Part[]).find((its) => its.hasAttribute("data-xpui-on")) ?? (part("all").parts[1] as Part)),
    box: groundOf(part("one")),
    mark: colorOf(part("mark")),
    tip: colorOf(part("tip")),
    clear: colorOf(part("clear")),
    above: colorOf(part("above")),
  });
  const below = { mark: "$bone-2", tip: "$bone", clear: "$bone-2", above: "$bone" };
  const picker = open({ step: "15" });
  const empty = { label: "$bone", open: "$blade-named", figure: "$bone", dashes: "$bone-2", am: "$bone-2", pm: "$bone-2", hint: "$bone", quiet: "$bone-2", chosen: "$bone-2", box: "$surface", ...below };
  assert.deepEqual(colors(), empty);
  for (const time of [1290, 870]) {
    picker.set(time === 870 ? "14:30" : "21:30");
    const { field, ink, quiet, box } = daylightAt(time, "light");
    assert.deepEqual(colors(), { label: "$bone", open: field, figure: ink, dashes: "inherit", am: quiet, pm: ink, hint: ink, quiet, chosen: ink, box, ...below });
    for (const [which, its] of [["am", halves()[0]!], ["a minute", part("all").parts[3] as Part]] as const) {
      if (which === "am") hovered = its;
      else its.setAttribute("data-xpui-near", "");
      assert.equal(colorOf(its), ink, `${which} under the mouse`);
      its.removeAttribute("data-xpui-near");
    }
    hovered = part("clear");
    assert.equal(colorOf(part("clear")), "$bone");
    hovered = undefined;
    assert.deepEqual(["background", "color"].map((its) => read(css(part("figure"), its, { pseudo: "selection" })!, part("figure"))), [box, ink], "what is selected while typing");
  }
  for (const [state, words] of [["off", "$bone-2"], ["fixed", "$bone"]] as const) {
    open({ state, value: "09.30" });
    assert.deepEqual([colorOf(part("name")), colorOf(part("figure")), colorOf(halves()[0]!), colorOf(part("mark"))], [words, words, words, "$bone-2"], state);
    assert.equal(groundOf(part("open")), "none");
    assert.equal(css(part("row"), "border", { pseudo: "after" }), "var(--xpui-hairline) solid var(--xpui-line-2)");
    assert.equal(css(part("open"), "border-inline", { pseudo: "after" }), "var(--xpui-hairline) solid var(--xpui-line-2)");
    open({ state });
    assert.equal(read(css(part("figure"), "color", { pseudo: "placeholder" })!, part("figure")), "$bone-2");
  }
  open({ required: true });
  assert.equal(colorOf(part("sign")), "$trouble");
});

test("with the system's own colours: the chosen minute can be read, the open place has an edge, and off is grey", () => {
  open({ value: "14.00", step: "15" });
  const one = part("all").parts[0] as Part;
  assert.deepEqual([colorOf(one, "forced"), groundOf(one, "", "forced"), css(one, "forced-color-adjust", { media: "forced" })], ["HighlightText", "Highlight", "none"]);
  assert.deepEqual([groundOf(part("one"), "", "forced"), groundOf(part("all").parts[1] as Part, "", "forced")], ["none", "none"], "the word has its box from the first moment");
  assert.deepEqual([groundOf(blades()[3]!, "", "forced"), isSeen(part("light"), "forced"), colorOf(part("figure"), "forced")], ["GrayText", false, "CanvasText"]);
  assert.equal(css(part("open"), "outline", { media: "forced" }), "var(--xpui-focus-width) solid Highlight");
  assert.deepEqual([css(one, "forced-color-adjust"), css(part("open"), "outline")], [undefined, undefined], "and only there");
  open({ value: "14.00", step: "5" });
  assert.equal(groundOf(part("one").parts[6] as Part, "before", "forced"), "CanvasText");
  open({ value: "14.00", state: "off" });
  assert.deepEqual([colorOf(part("name"), "forced"), colorOf(part("figure"), "forced")], ["GrayText", "GrayText"]);
});

test("the sizes of the design note, in px, at 282, 314 and 440", () => {
  const picker = open({ value: "14.00" });
  picker.set("12:30");
  for (const [width, figure] of [[256, 23.9], [282, 23.9], [314, 26.1], [440, 32.63]] as const) {
    resize(width);
    const its = part("ink");
    isNear(px(css(its, "--xpui-time-picker-figure"), its), figure, 0.01, `the figure at ${width}`);
    const { open } = rowOf(width, 112);
    assert.ok(open - 13 - 2.72 * figure - 13 - WORDS >= 8, "8px to am and pm at 12:30");
  }
  resize(WIDE);
  const sizes = Object.fromEntries(["name", "clear", "above", "half", "hint", "minutes", "scale"].map((which) => [which, which === "name" ? 14 : sizeOf(part(which))]));
  assert.deepEqual(sizes, { name: 14, clear: 13, above: 17, half: 12, hint: 13, minutes: 12, scale: 12 });

  const day = part("day");
  const height = px(css(day, "height"), day);
  const gaps = [px(css(day, "margin-block-start"), day), px(css(part("scale"), "margin-block-start"), part("scale"))];
  assert.deepEqual([height, gaps, px(css(part("scale"), "height"), part("scale")), px(css(root, "min-height"), root)], [112, [12, 10], 16, 170], "170 in all, kept from the start");
  assert.match(css(root, "font")!, /\/ 20px /);

  // in the open place: 13px inside, and am and pm end above the minutes
  const at = (which: string, side: string, whole = 112): number => px(css(part(which), side), part(which), whole);
  assert.deepEqual([at("digits", "left"), at("digits", "top"), at("hint", "left"), at("hint", "bottom"), at("minutes", "left"), at("minutes", "width", 125)], [13, 12, 13, 11, 13, 99]);
  assert.deepEqual([at("halves", "right"), at("halves", "top"), at("halves", "width"), at("halves", "height"), at("halves", "height", 104)], [0, 0, 46, 61, 53]);
  assert.deepEqual([css(part("halves"), "grid-template-rows"), css(halves()[0]!, "padding"), halves().map((half) => css(half, "align-content"))], ["27px minmax(0, 1fr)", "0 13px 0 0", ["end", "start"]]);
  // named minutes are 22px high on a box, finer ones a mark of 6 and the names 12px below
  assert.deepEqual([at("minutes", "bottom"), at("minutes", "height")], [11, 24]);
  const mark = part("one").parts[0] as Part;
  assert.deepEqual([px(css(mark, "height", { pseudo: "before" }), mark), css(mark, "opacity", { pseudo: "before" }), css(part("all").parts[0] as Part, "opacity", { pseudo: "before" })], [6, undefined, "0.22"]);
  assert.equal(groundOf(part("one")), "none", "no box behind marks");
  native.setAttribute("step", "900");
  assert.deepEqual([at("minutes", "bottom"), at("minutes", "height"), css(part("all").parts[0] as Part, "height", { pseudo: "before" })], [13, 22, undefined]);

  wordsAre = 28;
  open({ value: "14.00" });
  for (const width of [256, 282, 314]) {
    resize(width);
    const { open } = rowOf(width, 112);
    const figure = px(css(part("ink"), "--xpui-time-picker-figure"), part("ink"));
    isNear(open - 26 - 28 - 2.72 * figure, 8, 0.05, `8px also beside "a. m." at ${width}`);
  }
  wordsAre = 60;
  open({ value: "14.00" });
  assert.equal(at("halves", "width"), 73);
  open({ value: "14.00" }, { clock: "24" });
  isNear(px(css(part("ink"), "--xpui-time-picker-figure"), part("ink")), 31.25, 0.01, "a quarter of the open place on a 24-hour clock");
});

test("weights, corners and cuts", () => {
  open({ value: "14.00", step: "15" });
  const weight = (its: Part): string | undefined => css(its, "font-weight") ?? /^(\d+)/.exec(css(its, "font") ?? "")?.[1];
  assert.deepEqual([weight(halves()[0]!), weight(halves()[1]!), weight(part("digits")), weight(part("minutes")), weight(part("all").parts[0] as Part), weight(part("tip")), weight(part("above"))], ["450", "600", "520", "500", "600", "500", "590"]);
  assert.deepEqual(["row", "blade", "open"].map((which) => css(part(which), "border-radius")), ["var(--xpui-radius)", "var(--xpui-radius-cut)", "var(--xpui-radius-cut)"]);
  assert.equal(css(part("row"), "overflow"), "hidden");
  assert.equal(css(part("one"), "clip-path"), "inset(0 var(--xpui-time-picker-cut-right, 100%) 0 var(--xpui-time-picker-cut-left, 0) round var(--xpui-radius-cut))");
  for (const which of ["all", "one"]) assert.deepEqual([css(part(which), "gap"), css(part("all").parts[0] as Part, "flex"), css(part(which), "inset")], ["var(--xpui-gap-cut)", "1 1 0", "0"]);
  assert.match(css(part("digits"), "font-size")!, /--xpui-time-picker-fit/);
  assert.equal(css(part("digits"), "letter-spacing"), "-0.035em");
  assert.equal(css(root, "font-variant-numeric"), "tabular-nums");
  for (const which of ["tip", "above"]) {
    const its = part(which);
    assert.equal(css(its, "translate"), "clamp(0px, calc(var(--xpui-time-picker-x, 0px) - 50%), calc(var(--xpui-time-picker-row, 100%) - 100%))", "over its place, and never past the row");
  }
});

test("the ring is round the whole row for a key, not after a press; the line under the figure says that one types", () => {
  open({ value: "14.00" });
  const ring = (): string | undefined => css(part("day"), "outline");
  const line = (): string | undefined => css(part("digits"), "opacity", { pseudo: "after" });
  assert.deepEqual([ring(), line()], [undefined, "0"]);
  part("slider").focus();
  assert.deepEqual([ring(), css(part("day"), "outline-offset"), css(part("day"), "border-radius")], ["var(--xpui-focus-width) solid var(--xpui-focus)", "var(--xpui-focus-offset)", "var(--xpui-radius)"]);
  hand("pointerdown", 20);
  hand("pointerup", 20);
  assert.equal(ring(), undefined);
  key("ArrowRight");
  assert.notEqual(ring(), undefined);
  hovered = part("figure");
  assert.equal(line(), "0.45");
  key("Enter");
  assert.deepEqual([line(), ring()], ["1", undefined]);
  hovered = undefined;
  assert.equal(line(), "1");
  key("Escape");
  halves()[0]!.focus();
  assert.equal(css(halves()[0]!.parts[0] as Part, "outline"), "var(--xpui-focus-width) solid var(--xpui-time-picker-ink)");
  part("clear").focus();
  assert.equal(css(part("clear"), "outline"), "var(--xpui-focus-width) solid var(--xpui-focus)");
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

test("a finger has more of Clear than is seen, but nothing past the end of the piece: the page would scroll sideways", () => {
  open({ value: "14.00" });
  const area = (property: string): string | undefined => css(part("clear"), property, { pseudo: "after" });
  assert.deepEqual([area("inset-block"), area("inset-inline"), area("inset")], ["-14px -10px", "-12px 0", undefined]);
});

test("beside long text, where its width comes from its content, it is still 256px wide", () => {
  open();
  assert.equal(css(root, "min-width"), "256px");
});

test("Clear fades both ways, and while it goes no hand, key or screen reader finds it", () => {
  const picker = open({ value: "14.00" });
  const clear = part("clear") as Part & { readonly inert: boolean };
  const is = (): unknown[] => [clear.inert, css(clear, "display"), css(clear, "opacity")];
  assert.deepEqual(is(), [false, undefined, undefined]);
  clear.tell("click");
  assert.deepEqual([...is(), focus()], [true, "none", "0", "slider"]);
  picker.set("15:00");
  picker.set("");
  picker.set("16:00");
  assert.deepEqual(is(), [false, undefined, undefined], "clear, pick, clear, pick: it is whole");
  const start = sheet.find(({ property, rule }) => property === "opacity" && rule.parents.some(({ prelude }) => prelude === "@starting-style"));
  assert.deepEqual([start?.rule.prelude, start?.value], [".xpui-time-picker__clear", "0"]);
});

test("the small print: how every word sits in its place", () => {
  open({ value: "14.00", step: "5" });
  const all = part("all").parts[0] as Part;
  const print: readonly (readonly [its: Part, pseudo: string, is: Readonly<Record<string, string>>])[] = [
    [root, "", { display: "grid", "grid-template-columns": "minmax(0, 1fr) auto", "align-items": "end", width: "100%", position: "relative", "box-sizing": "border-box" }],
    [part("label"), "", { "font-weight": "var(--xpui-control-weight)", "letter-spacing": "var(--xpui-control-tracking)" }],
    [part("name"), "", { display: "block", "overflow-wrap": "anywhere" }],
    [part("clear"), "", { position: "relative", padding: "0", border: "0", "margin-inline-start": "var(--xpui-space-3)", cursor: "pointer" }],
    [part("above"), "", { position: "absolute", "inset-block-start": "0", left: "0", "line-height": "20px", "letter-spacing": "-0.016em", "white-space": "nowrap", "pointer-events": "none" }],
    [part("day"), "", { position: "relative", "grid-column": "1 / -1" }],
    [part("row"), "", { position: "absolute", inset: "0", isolation: "isolate" }],
    [part("slider"), "", { position: "absolute", inset: "0", opacity: "0" }],
    [part("blade"), "", { position: "absolute", "inset-block": "0", left: "0", contain: "strict" }],
    [part("light"), "", { position: "absolute", inset: "0" }],
    [part("open"), "", { position: "absolute", "inset-block": "0", left: "0", contain: "strict" }],
    [part("ink"), "", { position: "absolute", "inset-block": "0", left: "0", width: "var(--xpui-time-picker-open)" }],
    [part("digits"), "", { position: "absolute", display: "inline-grid", height: "calc(var(--xpui-time-picker-figure) * 1.1)", "line-height": "calc(var(--xpui-time-picker-figure) * 1.1)", "min-width": "calc(var(--xpui-time-picker-figure) * 2)", "white-space": "nowrap" }],
    [part("digits"), "after", { position: "absolute", "inset-inline": "0", bottom: "-4px", height: "1.5px", background: "currentColor" }],
    [part("mirror"), "", { "grid-area": "1 / 1", visibility: "hidden", "justify-self": "start", "padding-right": "0.04em" }],
    [part("figure"), "", { "grid-area": "1 / 1", width: "0", "min-width": "100%", height: "100%", margin: "0", padding: "0", border: "0", background: "none", font: "inherit", "letter-spacing": "inherit", color: "inherit", "clip-path": "inset(0)", "outline-offset": "4px" }],
    [part("halves"), "", { position: "absolute", display: "grid" }],
    [halves()[0]!, "", { display: "grid", "justify-items": "end", margin: "0", border: "0", background: "none", "box-sizing": "border-box", cursor: "pointer", "clip-path": "inset(0)", "outline-offset": "4px", font: "450 calc(var(--xpui-control-size) * 12 / 14) / 14px var(--xpui-font-sans)" }],
    [halves()[0]!.parts[0] as Part, "", { display: "grid", "justify-items": "end", "white-space": "nowrap" }],
    [halves()[0]!.parts[0] as Part, "after", { content: "attr(data-xpui-word)", height: "0", overflow: "hidden", "font-weight": "600", visibility: "hidden" }],
    [part("hint"), "", { position: "absolute", right: "0", display: "flex", gap: "7px", "line-height": "18px", "letter-spacing": "-0.004em", "text-wrap": "balance" }],
    [part("minutes"), "", { position: "absolute", "line-height": "22px", "letter-spacing": "-0.01em" }],
    [part("one"), "", { position: "absolute", inset: "0", display: "flex" }],
    [all, "", { position: "relative", "min-width": "0", "text-align": "center" }],
    [all, "before", { content: '""', position: "absolute", inset: "0 0 auto", "border-radius": "var(--xpui-radius-cut)", transition: "opacity var(--xpui-time-tint) linear" }],
    [all.parts[0] as Part, "", { position: "absolute", left: "0", top: "10px", "line-height": "14px" }],
    [part("scale"), "", { position: "relative", "grid-column": "1 / -1", "line-height": "16px" }],
    [part("mark"), "", { position: "absolute", left: "0", top: "0", "white-space": "nowrap" }],
    [part("tip"), "", { position: "absolute", left: "0", top: "0", "white-space": "nowrap", overflow: "hidden", "text-overflow": "ellipsis", "max-width": "var(--xpui-time-picker-row, 100%)" }],
    [part("said"), "", { position: "absolute", width: "1px", height: "1px", margin: "0", overflow: "hidden", "clip-path": "inset(50%)" }],
    [native, "", { inset: "auto 0 0", width: "100%", "box-sizing": "border-box", margin: "var(--xpui-space-2) 0 0", padding: "0 var(--xpui-space-3)", font: "inherit" }],
  ];
  for (const [its, pseudo, is] of print) {
    const has = Object.fromEntries(Object.keys(is).map((property) => [property, css(its, property, { pseudo })]));
    assert.deepEqual(has, is, `${its.className.replace(/.*__/, "")} ${pseudo}`);
  }
  hand("pointermove", inOpen(14), 95);
  assert.equal(css(all, "opacity", { pseudo: "before" }), "0.5", "a mark under the mouse");
  // a step that gives each minute its name has no marks, and the box behind the chosen one
  native.setAttribute("step", "900");
  assert.deepEqual([part("one").parts.length, groundOf(part("one")) !== "none", css(part("all").parts[0] as Part, "content", { pseudo: "before" })], [0, true, undefined]);
});

test("what fades, and how fast", () => {
  open();
  const fade = (which: string, pseudo = ""): string | undefined => css(part(which), "transition", { pseudo });
  const [press, tint] = ["opacity var(--xpui-time-press) linear", "opacity var(--xpui-time-tint) linear"];
  assert.deepEqual([fade("above"), fade("halves"), fade("mark"), fade("tip"), fade("digits", "after")], [press, press, tint, tint, tint]);
  assert.equal(fade("name"), `${press}, color var(--xpui-time-tint) linear`);
  // less movement makes the tokens next to nothing, so it is there or not
  assert.equal(fade("clear"), `${tint}, color var(--xpui-time-tint) linear, display var(--xpui-time-tint) allow-discrete`);
  root.toggleAttribute("data-xpui-held", true);
  assert.equal(fade("clear"), fade("name"), "under a thumb both make room together");
});

test("the day runs from left to right in every language", () => {
  open();
  assert.deepEqual([css(part("day"), "direction"), css(part("scale"), "direction")], ["ltr", "ltr"]);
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
