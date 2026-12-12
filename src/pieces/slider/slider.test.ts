import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { readCss } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { sliderMarkup } from "./markup.ts";
import { longest, sayIn } from "./say.ts";
import { mount } from "./slider.ts";

interface Given {
  readonly value?: number;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly disabled?: boolean;
  readonly slim?: boolean;
  readonly rtl?: boolean;
  readonly scale?: number;
}

/** How wide the bar is in its own pixels, and where it starts on the screen. */
const WIDE = 310;
const LEFT = 20;

/** A native range input, as far as the piece asks: a value is brought to a step and between the limits, as a browser does. */
class Range extends FakeElement {
  readonly min: string;
  readonly max: string;
  readonly step: string;
  readonly form = new EventTarget();
  focused = 0;
  #value = "";

  constructor(own: FakeDocument, parent: FakeElement, { value = 45, min = 0, max = 100, step = 1, disabled }: Given) {
    super(own, disabled ? { disabled: "" } : {}, parent);
    [this.min, this.max, this.step] = [String(min), String(max), String(step)];
    this.value = String(value);
  }
  get value(): string {
    return this.#value;
  }
  set value(wanted: string) {
    const [min, max, step] = [Number(this.min), Number(this.max), Number(this.step)];
    const steps = Math.min(Math.floor((max - min) / step + 1e-9), Math.max(0, Math.round((Number(wanted) - min) / step)));
    this.#value = String(Number((min + steps * step).toFixed(6)));
  }
  matches(selector: string): boolean {
    return selector === ":disabled" && this.hasAttribute("disabled");
  }
  focus(): void {
    this.focused++;
  }
  /** What bubbles also comes to the root, as from this input. */
  override dispatchEvent(event: Event): boolean {
    const goesOn = super.dispatchEvent(event);
    if (event.bubbles) this.parent!.dispatchEvent(Object.defineProperty(new Event(event.type), "target", { value: this }));
    return goesOn;
  }
  /** What a browser does for an arrow key, in its order. */
  arrow(by: number): void {
    const was = this.value;
    this.value = String(Number(was) + by * Number(this.step));
    if (this.value !== was) for (const type of ["input", "change"]) this.dispatchEvent(new Event(type, { bubbles: true }));
  }
  key(key: string): Event {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key });
    this.dispatchEvent(event);
    return event;
  }
}

class Slider extends FakeElement {
  matches = (): boolean => false; // nobody has the focus in it
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.setAttribute(name, "");
    else this.removeAttribute(name);
  }
}

const widthOf = (text: string): number => [...text].reduce((sum, letter) => sum + (letter === "%" ? 14 : 10), 0);

let page: FakePage;
let own: FakeDocument & EventTarget;
let view: EventTarget;
let isRtl = false;
let scale = 1;
function freshPage(): void {
  page = openPage();
  const { defaultView } = page.html.ownerDocument;
  view = Object.assign(new EventTarget(), defaultView, { Event, getComputedStyle: () => ({ direction: isRtl ? "rtl" : "ltr", getPropertyValue: () => "200ms" }) });
  // on the handle a figure has 10px, and the sign 14
  const createRange = () => {
    let wide = 0;
    return {
      selectNodeContents: (part: { textContent?: string }): void => void (wide = widthOf(part.textContent ?? "")),
      getBoundingClientRect: () => ({ left: LEFT, right: LEFT + wide * scale }),
    };
  };
  own = Object.assign(new EventTarget(), page.html.ownerDocument, { defaultView: view, createRange }) as unknown as typeof own;
}
beforeEach(() => {
  isRtl = false;
  scale = 1;
  freshPage();
  mock.timers.enable({ apis: ["setTimeout"] });
});
afterEach(() => mock.timers.reset());

function open(given: Given = {}, options: Parameters<typeof mount>[1] = { unit: "%" }) {
  isRtl = given.rtl ?? false;
  const root = new Slider(own, given.slim ? { "data-xpui-size": "slim" } : {}, page.html);
  const input = new Range(own, root, given);
  const parts = Object.fromEntries(["bar", "drawing", "now", "widest", "number"].map((name) => [name, new FakeElement(own, {}, root)])) as Record<"bar" | "drawing" | "now" | "widest" | "number", FakeElement & { textContent?: string }>;
  scale = given.scale ?? 1;
  Object.assign(parts.bar, { offsetWidth: WIDE, offsetHeight: 44, setPointerCapture() {}, getBoundingClientRect: () => ({ left: LEFT, top: 0, width: WIDE * scale, height: 44 * scale }) });
  Object.assign(root.children, { ".xpui-slider__input": input }, Object.fromEntries(Object.entries(parts).map(([name, part]) => [`.xpui-slider__${name}`, part])));
  const log: string[] = [];
  for (const type of ["input", "change"]) input.addEventListener(type, () => log.push(`${type} ${input.value}`));
  const copy = mount(asRoot(root), options);
  let time = 1000;
  const says = (name: string): number | undefined => {
    const size = parts.drawing.style.properties.get(`--xpui-slider-${name}`);
    return size === undefined ? undefined : Number(size);
  };
  /** A pointer on the bar, `x` px from its left edge. Answers whether the browser may still do its part. */
  const point = (type: string, x: number, { pointerType = "mouse", buttons = 1, ...more }: Record<string, unknown> = {}): boolean => {
    const at = { pointerId: 1, isPrimary: true, button: 0, ctrlKey: false, clientX: LEFT + x * scale, clientY: 22, pointerType, buttons, ...more };
    const event = Object.defineProperties(Object.assign(new Event(type, { cancelable: true }), at), { timeStamp: { value: time } });
    return parts.bar.dispatchEvent(event);
  };
  return {
    root, input, copy, log, says, point, parts,
    isHeld: (): boolean => root.hasAttribute("data-xpui-held"),
    shown: () => ({ value: input.value, now: parts.now.textContent, number: parts.number.textContent }),
    /** Everything that says where it stands. */
    look: () => ({ value: input.value, now: parts.now.textContent, at: says("at"), moves: ["from", "wide", "up", "seen"].filter((name) => says(name) !== undefined), held: root.hasAttribute("data-xpui-held") }),
    wait(ms: number): void {
      time += ms;
      mock.timers.tick(ms);
      page.frames(240);
    },
    /** Where the middle of the held handle has to be for a value. "100%" takes 44px, and 14 stay free beside it. */
    middle: (share: number, wide = 58): number => wide / 2 + share * (WIDE - wide),
  };
}

const restingAt = (value: number, more = {}) => ({ value: String(value), now: `${value}%`, at: value / 100, moves: [], held: false, ...more });

test("at rest nothing runs, and the page's own value is drawn", () => {
  const { look } = open();
  assert.deepEqual(look(), restingAt(45));
  assert.equal(page.waiting(), 0);
});

test("taking hold of the handle does not move it, and from there it goes with the hand", () => {
  const { point, wait, look, log, middle, shown, isHeld, says } = open();
  point("pointerdown", 0.45 * (WIDE - 7) + 8); // a little beside the middle
  wait(300);
  assert.deepEqual([shown().value, isHeld(), log.length], ["45", true, 0]);
  assert.deepEqual([says("wide"), says("up")], [58, undefined].map((one) => one ?? 0), "as wide as its number, and inside the bar");
  const off = 0.45 * (WIDE - 7) + 8 - middle(0.45);
  point("pointermove", middle(0.8) + off);
  assert.deepEqual(shown(), { value: "80", now: "80%", number: "80%" });
  wait(300);
  assert.deepEqual([says("at"), says("from")], [0.8, 0.45], "what was added begins where it was");
  point("pointerup", middle(0.8) + off);
  wait(300);
  assert.deepEqual(look(), restingAt(80));
  assert.deepEqual(log, ["input 80", "change 80"]);
});

test("a press anywhere else brings the handle under the hand, and what is shown is what you get", () => {
  for (const share of [0, 0.1, 0.33, 0.71, 1]) {
    const { point, wait, shown, says, log, middle } = open();
    point("pointerdown", middle(share));
    wait(300);
    const value = String(Math.round(share * 100));
    assert.deepEqual(shown(), { value, now: `${value}%`, number: `${value}%` });
    assert.ok(Math.abs(says("at")! * (WIDE - 58) + 29 - middle(share)) < 2, `under the hand at ${share}`);
    point("pointerup", middle(share));
    wait(300);
    assert.deepEqual(log, [`input ${value}`, `change ${value}`]);
  }
});

test("the ends are reached, also past the bar", () => {
  const { point, shown } = open();
  point("pointerdown", 200);
  point("pointermove", 900);
  assert.equal(shown().value, "100");
  point("pointermove", -400);
  assert.equal(shown().value, "0");
});

test("the place it came from holds it once it was away, and back there nothing has changed", () => {
  const { point, wait, middle, shown, log } = open({ value: 50 });
  point("pointerdown", 0.5 * (WIDE - 7) + 3.5);
  point("pointermove", middle(0.52));
  assert.equal(shown().value, "52", "near it, a small change is possible");
  point("pointermove", middle(0.7));
  point("pointermove", middle(0.52));
  assert.equal(shown().value, "50", "and once it was away, it is caught");
  point("pointerup", middle(0.52));
  wait(300);
  assert.deepEqual(log.filter((one) => one.startsWith("change")), []);
});

test("it stands only on its steps", () => {
  const { point, middle, shown } = open({ min: 10, max: 60, step: 25, value: 10 });
  point("pointerdown", middle(0.9));
  assert.equal(shown().value, "60");
  point("pointermove", middle(0.6));
  assert.equal(shown().value, "35");
});

test("a scroll shortly after a key or to() leaves the value that the page was told", () => {
  for (const by of ["key", "to"]) {
    const { input, copy, point, wait, look, log, middle } = open();
    if (by === "key") for (let i = 0; i < 5; i++) input.arrow(1);
    else copy.to(50);
    log.length = 0;
    point("pointerdown", middle(0.9), { pointerType: "touch" });
    wait(80);
    point("pointercancel", middle(0.9), { pointerType: "touch", buttons: 0 });
    wait(300);
    assert.deepEqual([look(), log], [restingAt(50), ["input 90", "input 50"]], by);
  }
});

test("a change is told when it is another value than the last one told, whoever moved it last", () => {
  const { input, point, wait, log, middle, shown } = open();
  for (let i = 0; i < 10; i++) input.arrow(1);
  page.frames(240);
  log.length = 0;
  point("pointerdown", 0.55 * (WIDE - 11) + 5.5); // on the slice, and not moved
  point("pointerup", 0.55 * (WIDE - 11) + 5.5);
  assert.deepEqual(log, [], "the key has told of 55");
  input.arrow(1);
  page.frames(240);
  log.length = 0;
  point("pointerdown", middle(0.8));
  point("pointermove", middle(0.45));
  point("pointerup", middle(0.45));
  wait(300);
  assert.deepEqual([shown().value, log.at(-1)], ["45", "change 45"], "back where the key began, and the page has 56");
});

test("long numbers: the first grab is as calm as the second", () => {
  const { point, shown } = open({ max: 100000, step: 100, value: 90000 }, { before: "$" });
  const x = 0.9 * (WIDE - 7) + 3.5;
  point("pointerdown", x);
  point("pointermove", x + 4);
  assert.ok(Math.abs(Number(shown().value) - 90000 - (4 / (WIDE - 94)) * 100000) <= 100, shown().value);
});

test("a page can keep the value down while it moves, with refresh() and without", () => {
  for (const refreshes of [false, true]) {
    for (const way of ["drag", "tap", "key"]) {
      const { input, copy, point, wait, look, log, middle, shown } = open();
      input.addEventListener("input", () => {
        if (Number(input.value) > 50) input.value = "50";
        if (refreshes) copy.refresh();
      });
      const what = `${way}, ${refreshes}`;
      if (way === "key") for (let i = 0; i < 7; i++) input.arrow(1);
      else {
        point("pointerdown", middle(0.6), { pointerType: way === "tap" ? "touch" : "mouse" });
        if (way === "drag") {
          assert.equal(shown().now, "50%", what);
          point("pointermove", middle(0.7));
          point("pointermove", middle(0.3));
          assert.equal(shown().now, "30%", `the hand still has it, ${what}`);
          point("pointermove", middle(0.7));
        }
        point("pointerup", middle(0.7), { pointerType: way === "tap" ? "touch" : "mouse", buttons: 0 });
      }
      wait(0);
      wait(1000);
      assert.deepEqual([look(), log.at(-1)], [restingAt(50), "change 50"], what);
    }
  }
});

test("only a press that counts takes the focus, so a scroll leaves it in the field where someone types", () => {
  const { input, point, wait, middle } = open();
  for (const ms of [30, 100]) {
    point("pointerdown", middle(0.8), { pointerType: "touch" });
    wait(ms);
    point("pointercancel", middle(0.8), { pointerType: "touch", buttons: 0 });
    assert.equal(input.focused, 0, `after ${ms} ms`);
  }
  point("pointerdown", middle(0.8), { pointerType: "touch" });
  point("pointerup", middle(0.8), { pointerType: "touch", buttons: 0 });
  assert.equal(input.focused, 1);
});

test("a finger that scrolls changes nothing", () => {
  const { point, wait, look, log } = open();
  point("pointerdown", 250, { pointerType: "touch" });
  wait(30);
  point("pointercancel", 250, { pointerType: "touch", buttons: 0 });
  wait(300);
  assert.deepEqual([look(), log], [restingAt(45), []]);
});

test("a finger taken over by scrolling after it had moved it gives the old value back", () => {
  const { point, wait, look, log, middle } = open();
  point("pointerdown", middle(0.8), { pointerType: "touch" });
  wait(80);
  assert.equal(look().value, "80");
  point("pointercancel", middle(0.8), { pointerType: "touch", buttons: 0 });
  wait(300);
  assert.deepEqual([look(), log], [restingAt(45), ["input 80", "input 45"]]);
});

test("a short tap goes there, and is seen for a moment", () => {
  const { point, wait, look, log, middle, isHeld } = open();
  point("pointerdown", middle(0.2), { pointerType: "touch" });
  wait(20);
  point("pointerup", middle(0.2), { pointerType: "touch", buttons: 0 });
  assert.deepEqual([isHeld(), log], [true, ["input 20", "change 20"]]);
  wait(160);
  wait(300);
  assert.deepEqual(look(), restingAt(20));
});

test("a second finger, the right button and a press with ctrl do nothing", () => {
  const { point, wait, look } = open();
  for (const more of [{ isPrimary: false }, { button: 2 }, { ctrlKey: true }]) point("pointerdown", 20, more);
  wait(300);
  assert.deepEqual(look(), restingAt(45));
});

test("the keys are the browser's: one change each, the handle stays narrow, and after a pause it is as before", () => {
  const { input, wait, look, log, says, isHeld } = open();
  input.arrow(1);
  input.arrow(1);
  page.frames(240);
  assert.deepEqual([isHeld(), says("from"), says("at"), says("wide")], [false, 0.45, 0.47, 11]);
  assert.deepEqual(log, ["input 46", "change 46", "input 47", "change 47"]);
  wait(900);
  assert.deepEqual(look(), restingAt(47));
});

test("Escape goes back, from the hand and after a key, and otherwise is left to the dialog around it", () => {
  const { input, point, wait, look, log, middle } = open();
  assert.equal(input.key("Escape").defaultPrevented, false);
  point("pointerdown", middle(0.9));
  assert.equal(input.key("Escape").defaultPrevented, true);
  point("pointermove", middle(0.7));
  point("pointerup", middle(0.7));
  wait(300);
  assert.deepEqual([look(), log.splice(0)], [restingAt(45), ["input 90", "input 45"]]);
  input.arrow(-1);
  input.arrow(-1);
  assert.equal(input.key("Escape").defaultPrevented, true);
  wait(300);
  assert.deepEqual([look(), log.slice(-2)], [restingAt(45), ["input 45", "change 45"]]);
});

test("a key while the hand holds it moves it, and the hand keeps hold and knows where it began", () => {
  const { input, point, wait, middle, isHeld, says, log } = open();
  point("pointerdown", middle(0.6));
  input.arrow(1);
  wait(1000);
  assert.deepEqual([isHeld(), input.value, says("from")], [true, "61", 0.45]);
  point("pointerup", middle(0.6));
  assert.equal(log.at(-1), "change 61");
});

test("the number is on the handle only while that is wide enough for it", () => {
  const { point, middle, says } = open();
  point("pointerdown", middle(0.6));
  let frames = 0;
  for (; frames < 60 && (says("seen") ?? 0) < 1; frames++) {
    page.frames(1);
    assert.ok((says("seen") ?? 0) === 0 || says("wide")! > 35, `${says("wide")}px wide`);
  }
  assert.ok(frames < 10, `it took ${frames} frames`);
  point("pointerup", middle(0.6));
  mock.timers.tick(200);
  page.frames(2);
  assert.ok((says("seen") ?? 0) === 0 || says("wide")! > 35);
});

test("from the right it runs the other way, and in a scaled page the hand still has it", () => {
  for (const given of [{ rtl: true }, { scale: 0.5 }, { rtl: true, scale: 1.5 }]) {
    const { point, middle, shown } = open(given);
    point("pointerdown", given.rtl ? WIDE - middle(0.8) : middle(0.8));
    assert.equal(shown().value, "80", JSON.stringify(given));
  }
});

test("also a short number with its wide sign has room on both sides from the first moment", () => {
  for (const value of [5, 45, 100]) {
    const { point, middle, says } = open({ value });
    point("pointerdown", middle(value / 100));
    for (let i = 0; i < 200; i++) {
      page.frames(1, 1);
      assert.ok((says("seen") ?? 0) === 0 || says("wide")! >= widthOf(`${value}%`) + 3, `${value}%, ${says("wide")}px wide`);
    }
    page.frames(240);
    assert.equal(says("seen"), 1, `${value}% in full`);
  }
});

test("a number that gets longer while the handle still opens waits for its room", () => {
  const { point, middle, says } = open({ value: 5 });
  point("pointerdown", middle(0.05));
  while ((says("seen") ?? 0) < 1) page.frames(1);
  assert.ok(says("wide")! < 44, `${says("wide")}px wide`);
  point("pointermove", 400);
  assert.equal(says("seen"), undefined, "at once, and not only in the next frame");
  page.frames(60);
  assert.equal(says("seen"), 1);
});

test("the slim one gets a little wider and taller, and in the other the handle has room for its longest number", () => {
  const slim = open({ slim: true, max: 90 });
  slim.point("pointerdown", 100);
  slim.wait(300);
  assert.deepEqual([slim.says("wide"), slim.says("up")], [12, 3]);
  const long = open({ max: 100000 }, { before: "$" });
  long.point("pointerdown", 100);
  long.wait(300);
  assert.equal(long.says("wide"), 94);
  const full = open({ value: 100 });
  full.point("pointerdown", 400);
  full.wait(300);
  assert.equal(full.says("seen"), 1, "also the longest one is seen in full");
});

test("off, it answers to nobody", () => {
  const { point, wait, look } = open({ disabled: true });
  point("pointerenter", 100);
  point("pointerdown", 100);
  wait(300);
  assert.deepEqual(look(), restingAt(45));
});

test("a form's reset and the browser's back button are followed, without an event of ours", () => {
  const { input, wait, look, log, point, middle } = open();
  point("pointerdown", middle(0.9));
  point("pointerup", middle(0.9));
  log.length = 0;
  own.dispatchEvent(Object.defineProperty(new Event("reset"), "target", { value: input.form }));
  input.value = "45";
  wait(0);
  assert.deepEqual([look(), log], [restingAt(45), []]);
  input.value = "30";
  view.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
  assert.deepEqual([look(), log], [restingAt(30), []]);
});

test("from code: to() moves it and tells nobody, refresh() stands it there", () => {
  const { copy, input, wait, look, log, says } = open();
  copy.to(70);
  page.frames(240);
  assert.deepEqual([says("at"), says("from")], [0.7, 0.45]);
  wait(900);
  assert.deepEqual([look(), log], [restingAt(70), []]);
  copy.to(Number.NaN);
  assert.equal(input.value, "70");
  input.value = "20";
  copy.refresh();
  assert.deepEqual(look(), restingAt(20));
});

test("destroyed in the hand it stands where it was shown, says nothing more, and can be mounted again", () => {
  const { root, copy, point, wait, look, log, middle } = open();
  point("pointerdown", middle(0.8));
  copy.destroy();
  assert.deepEqual(look(), restingAt(80));
  point("pointermove", middle(0.2));
  copy.to(5);
  copy.refresh();
  wait(1000);
  assert.deepEqual([look(), log], [restingAt(80), ["input 80"]]);
  mount(asRoot(root), { unit: "%" });
  point("pointerdown", middle(0.3));
  assert.equal(look().value, "30");
});

test("a listener that takes the slider away in the middle breaks nothing", () => {
  const { input, copy, point, middle, wait, isHeld } = open();
  input.addEventListener("input", () => copy.destroy());
  point("pointerdown", middle(0.8));
  wait(300);
  point("pointerup", middle(0.8));
  assert.equal(isHeld(), false);
});

test("two on one page keep to themselves", () => {
  const [one, two] = [open(), open()];
  one.point("pointerdown", one.middle(0.8));
  one.wait(300);
  assert.deepEqual([one.look().value, two.look()], ["80", restingAt(45)]);
});

test("numbers are written as the page's language does, with as many decimals as a step has", () => {
  const from = (step: string, min = "0") => ({ step, min });
  const days = sayIn({ unit: " days", one: " day", before: "" }, from("1"), "en");
  assert.deepEqual([days.full(1), days.full(30), days.short(30)], ["1 day", "30 days", "30"]);
  assert.equal(sayIn({ unit: " kg", one: "", before: "" }, from("0.25"), "de").full(1234.5), "1.234,50 kg");
  assert.equal(sayIn({ unit: "", one: "", before: "$" }, from("any"), "en_US").full(2).startsWith("$2"), true);
  assert.equal(longest(sayIn({ unit: "", one: "", before: "" }, from("5"), "en").full, -100, 20), "-100");
  assert.equal(sayIn({ unit: "", one: "", before: "" }, from("1", "0.5"), "en").full(1.5), "1.5", "the steps begin at the least value");
  assert.equal(sayIn({ unit: "", one: "", before: "$" }, from("1", "-10"), "en").full(-5), "-$5");
});

test("the markup is a native range with its name, and its value stands on a step", () => {
  const markup = sliderMarkup({ name: "a < b", value: 300, min: 10, max: 90, step: 5, unit: " days", field: "d", size: "slim", extra: { "aria-describedby": "x" } }).toString();
  assert.match(markup, /^<div class="xpui-slider" data-xpui-size="slim" data-xpui-unit=" days">/);
  assert.match(markup, /type="range" name="d" min="10" max="90" step="5" value="90" aria-describedby="x"/);
  assert.match(markup, /a &lt; b.*--xpui-slider-at: 1"/s);
  assert.ok(!/data-xpui="/.test(markup));
  assert.ok(!/aria-valuetext/.test(markup), "without a script nobody would change it");
  assert.match(sliderMarkup({ name: "Copies", value: 45, step: 25 }).toString(), /value="50".*slider-at: 0\.5"/s);
  assert.match(sliderMarkup({ name: "Copies", value: 99, min: 0.5, max: 10, step: 1 }).toString(), /value="9\.5"/);
});

test("the value in words comes with the script and goes with it", () => {
  const { input, copy } = open();
  assert.equal(input.getAttribute("aria-valuetext"), "45%");
  copy.destroy();
  assert.equal(input.hasAttribute("aria-valuetext"), false);
  assert.equal(open({}, {}).input.hasAttribute("aria-valuetext"), false, "a bare number says itself");
});

const sheet = readCss(readFileSync(new URL("slider.css", import.meta.url), "utf8"));

test("every part the stylesheet names is in the markup, and the other way round", () => {
  const partsIn = (text: string): string => [...new Set(text.match(/xpui-slider__[a-z-]+/g))].sort().join(" ");
  const inMarkup = partsIn(sliderMarkup({ name: "A", value: 1 }).toString());
  const inSheet = partsIn(sheet.rules.map(({ prelude }) => prelude).join());
  assert.equal(inSheet, inMarkup.split(" ").filter((part) => part !== "xpui-slider__now").join(" "));
});

test("the page stays scrollable by finger, and the resting sizes in the stylesheet are the script's", () => {
  const said = (prelude: string, property: string): string | undefined => sheet.declarations.find((one) => one.rule.prelude === prelude && one.property === property)?.value;
  assert.equal(said(".xpui-slider__bar", "touch-action"), "pan-y");
  assert.match(said(".xpui-slider__drawing", "--xpui-slider-width")!, /--xpui-slider-wide, 7\)/);
  assert.match(said(".xpui-slider__drawing", "--xpui-slider-beyond")!, /--xpui-slider-up, 0\)/);
  for (const slim of [false, true]) {
    const { point, wait, says } = open({ slim });
    point("pointerdown", 137);
    point("pointerup", 137, { buttons: 0 });
    point("pointerenter", 137);
    mock.timers.tick(160);
    page.frames(240);
    assert.equal(says("wide"), slim ? 9 : 11);
    point("pointerleave", 137);
    page.frames(1);
    page.frames(240);
    wait(0);
    assert.equal(says("wide"), undefined);
  }
});

test("it squeezes no words in a grid, scrolls no page sideways, and paints no ground of its own in an old browser", () => {
  const said = (prelude: string, property: string): string | undefined => sheet.declarations.find((one) => one.rule.prelude === prelude && one.property === property)?.value;
  assert.equal(said(".xpui-slider", "min-width"), undefined, "a share in it would count as nothing in a column that is auto");
  assert.equal(said(".xpui-slider__field::before", "width"), "200px");
  assert.equal(said(".xpui-slider__room", "overflow-x"), "clip", "the number is wider than the handle at rest");
  const grounds = sheet.declarations.filter(({ property, value, rule }) => property === "background" && /\bCanvas\b/.test(value) && !rule.parents.some(({ prelude }) => prelude.includes("forced-colors")));
  assert.equal(grounds.length, 0);
});

test("the slim one gives a finger 44px without lying over its words, and a mouse only the bar", () => {
  const reach = sheet.declarations.filter(({ rule, property }) => rule.prelude.endsWith(".xpui-slider__bar::before") && property === "inset");
  assert.equal(reach.length, 1);
  assert.ok(reach[0]!.rule.parents.some(({ prelude }) => prelude.includes("any-pointer: coarse")));
  // as high as the space above the bar, 8px at most, and the rest of the 44 below it
  assert.equal(reach[0]!.value, "calc(min(8px, var(--xpui-space-2)) * -1) 0 calc(min(8px, var(--xpui-space-2)) - 30px)");
  const said = (prelude: string, property: string): string => sheet.declarations.find((one) => one.rule.prelude === prelude && one.property === property)!.value;
  const slim = '.xpui-slider[data-xpui-size="slim"]';
  assert.equal(said(`${slim} .xpui-slider__bar`, "height"), "14px");
  assert.equal(said(`${slim} .xpui-slider__words`, "margin-bottom"), "var(--xpui-space-2)");
});

test("name and value are never hidden, and every colour on the bar begins at its start, so none is cut off from the next", () => {
  for (const { rule, property, value } of sheet.declarations) if (/__(name|value)$/.test(rule.prelude)) assert.notEqual(property, "opacity", value);
  for (const name of ["taken", "added", "full"]) assert.ok(sheet.declarations.some(({ rule, property }) => rule.prelude === `.xpui-slider__${name}` && property === "--xpui-slider-to"));
  assert.ok(!sheet.declarations.some(({ value }) => value.includes("--xpui-gap-cut")));
  assert.match(sliderMarkup({ name: "A", value: 1 }).toString(), /__taken.*__added.*__full.*__handle/s, "each lies over the one before it");
});

test("its demo can be stopped anywhere, and leaves the value as it was", async () => {
  await checkDemo(demo, () => {
    freshPage();
    const { copy, input, look } = open();
    return { page, copy, use: () => input.arrow(1), look: () => [look()] };
  });
});
