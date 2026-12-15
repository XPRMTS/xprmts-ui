import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { render } from "../../core/index.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { CHOOSE, CHOSEN, mount, OPEN, type Asked } from "./expanding-picker.ts";
import { choiceMarkup } from "./markup.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { spreadAccent } from "./spread.ts";

const VALUES = ["black-blue", "teal", "berry", "graphite"];
const NAMES = ["Black blue", "Teal", "Berry", "Graphite"];
/** As wide as the fake row, less what the words need: with 3px gaps and slices of 21px the open field has 207px for them. */
const ROW = 300;

/** As much of an element as a picker asks for. */
class Box extends FakeElement {
  offsetWidth = 120;
  textContent = "";
  className = "";
  id = "";
  hasFocus = false;
  box = { left: 0, top: 0, width: ROW, height: 188, right: ROW };
  inside: Box[] = [];
  kind = ".xpui-expanding-picker__field";
  getBoundingClientRect(): object {
    return this.box;
  }
  contains(other: unknown): boolean {
    return other === this;
  }
  getAnimations(): object[] {
    return [];
  }
  matches(selector = ""): boolean {
    return selector === ":focus-within" && this.hasFocus;
  }
  remove(): void {}
  prepend(): void {}
  append(): void {}
  replaceChildren(): void {}
  cloneNode(): Box {
    return this;
  }
  isEqualNode(): boolean {
    return true;
  }
  setPointerCapture(): void {}
  querySelectorAll(selector: string): Box[] {
    return selector === ".xpui-expanding-picker__field" || selector === ".xpui-button" ? this.inside.filter((box) => box.kind === selector) : [];
  }
}
class Radio extends Box {
  readonly group: Radio[];
  readonly value: string;
  checked: boolean;
  defaultChecked: boolean;
  onPick = (): void => {};
  constructor(own: FakeDocument, group: Radio[], value: string) {
    super(own);
    this.group = group;
    this.value = value;
    this.checked = this.defaultChecked = group.length === 0;
    group.push(this);
  }
  click(): void {
    for (const radio of this.group) radio.checked = radio === this;
    this.onPick();
  }
  focused = 0;
  focus(): void {
    this.focused++;
  }
}

let page: FakePage;
beforeEach(() => {
  page = openPage();
  mock.timers.enable({ apis: ["setTimeout"] });
});
afterEach(() => mock.timers.reset());

function open({ rtl = false, used = 0, own = [] as string[], width = ROW, scale = 1 } = {}) {
  const styles: Readonly<Record<string, string>> = { "inset-inline-start": "18px", "--xpui-expanding-picker-thin": "21px", "--xpui-gap-cut": "3px", "--xpui-expanding-picker-colour": "" };
  const doc = Object.assign(new EventTarget(), page.html.ownerDocument, {
    createElement: () => new Box(page.html.ownerDocument),
    createRange: () => ({ selectNodeContents() {}, getClientRects: () => [{ width: 120 * scale }, { width: 60 * scale }] }), // two lines
    defaultView: Object.assign(new EventTarget(), page.html.ownerDocument.defaultView!, {
      getComputedStyle: (of: Box) => ({
        direction: rtl ? "rtl" : "ltr",
        getPropertyValue: (name: string) => (name.endsWith("-colour") && own[fields.indexOf(of)]) || (styles[name] ?? "200ms"),
      }),
    }),
  });
  const root = new Box(doc, {}, page.html);
  const choice = Object.assign(new Box(doc, {}, root), { offsetWidth: width, box: { left: 0, top: 0, width: width * scale, height: 188 * scale, right: width * scale } });
  const button = new Box(doc, {}, root);
  const { properties, setProperty } = button.style;
  Object.assign(button.style, {
    getPropertyValue: (name: string) => properties.get(name) ?? "",
    setProperty(name: string, value: string): void {
      setProperty(name, value);
      button.changed("style"); // as a browser tells who watches the attribute
    },
  });
  for (const name of ["block", "slice", "words"]) button.children[`.xpui-button__${name}`] = new Box(doc, {}, button);
  const slice = (button.children[".xpui-cut__slice"] = button.children[".xpui-button__slice"]!);
  const count = new Box(doc, { "data-xpui-words": "{at} of {all}", "data-xpui-failed": "Not saved" }, root);
  const status = new Box(doc, { "data-xpui-chosen": "{name} is in use.", "data-xpui-failed": "That did not work." }, root);
  const inUse = new Box(doc, {}, root);

  const group: Radio[] = [];
  const fields = VALUES.map((value, i) => {
    const field = new Box(doc, own[i] ? {} : { "data-xpui-accent": value }, choice);
    const radio = new Radio(doc, group, value);
    radio.checked = radio.defaultChecked = i === used;
    radio.onPick = () => void choice.dispatchEvent(new Event("change"));
    const name = Object.assign(new Box(doc), { textContent: NAMES[i]! });
    Object.assign(field.children, { ".xpui-expanding-picker__radio": radio, ".xpui-expanding-picker__name": name, ".xpui-expanding-picker__words": Object.assign(new Box(doc), { offsetWidth: 207, children: [name], box: { left: 0, top: 0, width: 207 * scale, height: 40, right: 0 } }), ".xpui-expanding-picker__deep": new Box(doc) });
    return field;
  });
  choice.inside = fields;
  for (const [name, part] of Object.entries({ choice, choose: button, count, status, "in-use": inUse })) root.children[`.xpui-expanding-picker__${name}`] = part;

  const said: string[] = [];
  for (const [name, type] of Object.entries({ open: OPEN, choose: CHOOSE, chosen: CHOSEN })) root.addEventListener(type, (event) => said.push(`${name} ${(event as CustomEvent<{ value: string }>).detail.value}`));

  const copy = mount(asRoot(root));
  const number = (name: string): number[] => fields.map(({ style }) => Number(style.properties.get(`--xpui-expanding-picker-${name}`) ?? 0));
  let isDown = false;
  return {
    root, fields, choice, group, button, slice, status, inUse, copy, said,
    pointer(type: string, clientX: number, over = 0, pointerType = "mouse", buttons = type === "pointermove" && !isDown ? 0 : 1): void {
      if (type === "pointerdown") isDown = true;
      if (type === "pointerup" || type === "pointercancel") isDown = false;
      const event = Object.assign(new Event(type), { pointerId: 1, pointerType, isPrimary: true, button: 0, buttons, clientX, clientY: 90 });
      Object.defineProperty(event, "target", { value: fields[over] });
      (type === "pointerup" || type === "pointercancel" ? doc : choice).dispatchEvent(event);
    },
    rest(): void {
      page.frames(240);
      mock.timers.tick(100);
    },
    open: (): number[] => number("open"),
    near: (): number[] => number("near"),
    told: (): number => fields.findIndex((field) => field.getAttribute("data-xpui-told") === "true"),
    count: (): string => count.textContent,
    /** Tells whether the browser would send the form. */
    submit: (): boolean => root.dispatchEvent(new Event("submit", { cancelable: true })),
  };
}

test("a slice that is pointed at widens, and the line below says its name", () => {
  const { pointer, near, count, rest } = open();
  assert.equal(count(), "1 of 4");
  pointer("pointermove", 250, 2);
  rest();
  assert.deepEqual([near(), count()], [[0, 0, 16, 0], "Berry"]);
  pointer("pointerleave", 0);
  rest();
  assert.deepEqual([near(), count()], [[0, 0, 0, 0], "1 of 4"]);
});

test("a pull opens the next colour as far as it goes, and past a third it stays open", () => {
  const { pointer, open: opened, told, said, group, rest } = open();
  pointer("pointerdown", 200, 0);
  pointer("pointermove", 170, 0);
  rest();
  assert.deepEqual(opened(), [0.8, 0.2, 0, 0]);
  assert.equal(told(), 0);
  pointer("pointermove", 110, 0);
  rest();
  assert.deepEqual(opened().map((share) => share.toFixed(1)), ["0.4", "0.6", "0.0", "0.0"]);
  assert.deepEqual(said, []);
  pointer("pointerup", 110);
  rest();
  assert.deepEqual([opened(), group.findIndex(({ checked }) => checked), said], [[0, 1, 0, 0], 1, ["open teal"]]);
});

test("a short pull goes back, unless it was a flick", () => {
  for (const [wait, expected] of [[400, 0], [0, 1]] as const) {
    const { pointer, open: opened, rest } = open();
    const now = mock.method(performance, "now", () => 1000);
    pointer("pointerdown", 200, 0);
    pointer("pointermove", 175, 0);
    now.mock.mockImplementation(() => 1000 + wait);
    pointer("pointerup", 175);
    now.mock.restore();
    rest();
    assert.equal(opened().indexOf(1), expected);
  }
});

test("a tap that slips opens its slice all the same, and nothing else that ends near its start does", () => {
  const tries: readonly [string, number, readonly number[], number][] = [
    ["5px to the left", 2, [245], 2],
    ["5px to the right", 2, [255], 2],
    ["9px, and slowly", 2, [259], 2],
    ["pulled across and brought back", 2, [100, 252], 0],
    ["pulled the wrong way and brought back", 2, [400, 252], 0],
    ["a short pull from the open one", 0, [242], 0],
  ];
  for (const [what, over, way, expected] of tries) {
    for (const pointerType of ["mouse", "touch"]) {
      const { pointer, open: opened, said, rest } = open();
      const now = mock.method(performance, "now", () => 1000);
      pointer("pointerdown", 250, over, pointerType);
      for (const x of way) pointer("pointermove", x, over, pointerType);
      now.mock.mockImplementation(() => 1600);
      pointer("pointerup", way.at(-1)!, over, pointerType);
      now.mock.restore();
      rest();
      assert.equal(opened().indexOf(1), expected, `${what}, ${pointerType}`);
      assert.equal(said.length, expected === 0 ? 0 : 1, `${what}, ${pointerType}`);
    }
  }
});

test("a press that slips and is scrolled away, or let go below the row, opens nothing", () => {
  for (const type of ["pointercancel", "pointerup"]) {
    const { pointer, choice, open: opened, rest } = open();
    pointer("pointerdown", 250, 2);
    pointer("pointermove", 256, 2);
    if (type === "pointerup") choice.box = { ...choice.box, top: -200 }; // it is 188 tall
    pointer(type, 256, 2);
    rest();
    assert.equal(opened().indexOf(1), 0, type);
  }
});

test("the slice that was taken hold of is the one that comes, and a scroll lets it go", () => {
  const { pointer, open: opened, rest } = open();
  pointer("pointerdown", 290, 3, "touch");
  pointer("pointermove", 200, 3, "touch");
  rest();
  assert.ok(opened()[3]! > 0.5 && opened()[1] === 0);
  pointer("pointercancel", 200);
  rest();
  assert.deepEqual(opened(), [1, 0, 0, 0]);
});

test("at the first colour a pull the other way does nothing, and on a page from right to left it is the way on", () => {
  for (const [rtl, expected] of [[false, 0], [true, 1]] as const) {
    const { pointer, open: opened, rest } = open({ rtl });
    pointer("pointerdown", 100, 0);
    pointer("pointermove", 200, 0);
    pointer("pointerup", 200);
    rest();
    assert.equal(opened().indexOf(1), expected, `rtl ${rtl}`);
  }
});

test("no words are shown where they would touch the cut, also while the row still moves and on a scaled page", () => {
  for (const scale of [1, 0.5, 1.5]) {
    const { pointer, told, copy } = open({ scale });
    if (scale === 1) {
      copy.peek("teal"); // it is on its way when someone takes hold
      page.frames(2);
      copy.peek();
    }
    pointer("pointerdown", 200 * scale, 0);
    pointer("pointermove", 190 * scale, 0);
    assert.equal(told(), 0, `scale ${scale}: 120 and 12 and 18 have room in 207 less a fifteenth`);
    pointer("pointermove", 80 * scale, 0);
    assert.equal(told(), 1, "and in four fifths of it");
    pointer("pointermove", 110 * scale, 0);
    assert.equal(told(), -1, "not in three");
  }
});

test("End and Home go to the ends, and the button rests only on the colour in use", () => {
  const { choice, open: opened, button, rest } = open();
  const key = (name: string): void => void choice.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key: name }));
  key("End");
  rest();
  assert.deepEqual([opened(), button.getAttribute("data-xpui-state")], [[0, 0, 0, 1], null]);
  key("Home");
  rest();
  assert.deepEqual([opened(), button.getAttribute("data-xpui-state")], [[1, 0, 0, 0], "resting"]);
});

test("choosing asks the page first, and tells it once the colour has crossed the button", () => {
  const { copy, root, group, button, status, inUse, said, submit, rest } = open();
  const about: unknown[] = [];
  root.addEventListener(CHOSEN, (event) => about.push((event as CustomEvent).detail));
  copy.open("berry");
  assert.equal(submit(), false, "the form is not sent");
  assert.deepEqual([said, button.getAttribute("data-xpui-state"), button.getAttribute("data-xpui-accent")], [["open berry", "choose berry"], "done", "berry"]);
  assert.deepEqual([copy.used, group.map((radio) => radio.getAttribute("aria-describedby")), status.textContent], ["berry", [null, null, inUse.id, null], "Berry is in use."]);
  mock.timers.tick(210);
  assert.deepEqual([said.at(-1), about], ["chosen berry", [{ value: "berry", name: "Berry", accent: "berry" }]]);
  assert.equal(root.getAttribute("data-xpui-accent"), null, "the picker takes no colour by itself");
  mock.timers.tick(1150);
  rest();
  assert.deepEqual([button.getAttribute("data-xpui-state"), button.getAttribute("data-xpui-accent")], ["resting", "berry"]);
});

/** What a click on the button, or Space on it, does in a browser: it sends the form, unless the button swallows it. */
const press = ({ button, submit }: ReturnType<typeof open>): void => void (button.dispatchEvent(new Event("click", { cancelable: true })) && submit());

test("whenever the button says that it chooses, it does: also right after another was chosen", () => {
  for (const later of [0, 50, 210, 600, 1150, 1500]) {
    const picker = open();
    const { copy, button, said, rest } = picker;
    copy.open("teal");
    press(picker);
    mock.timers.tick(later);
    copy.open("berry");
    assert.deepEqual([button.getAttribute("data-xpui-state"), button.getAttribute("aria-disabled")], [null, null], `${later}ms later it is ready`);
    press(picker);
    assert.deepEqual([copy.used, button.getAttribute("data-xpui-state")], ["berry", "done"], `${later}ms later`);
    mock.timers.tick(210);
    assert.equal(said.at(-1), "chosen berry");
    mock.timers.tick(1150);
    rest();
    assert.equal(button.getAttribute("data-xpui-state"), "resting");
  }
});

test("and right after the page said yes to another, or no", async () => {
  for (const answer of [(): Promise<void> => Promise.resolve(), (): Promise<void> => Promise.reject(new Error("no"))]) {
    const picker = open();
    const { copy, root, button, said } = picker;
    root.addEventListener(CHOOSE, (event) => (event as CustomEvent<Asked>).detail.waitUntil(answer()));
    copy.open("teal");
    press(picker);
    await settled();
    copy.open("berry");
    assert.equal(button.getAttribute("data-xpui-state"), null);
    press(picker);
    assert.equal(said.at(-1), "choose berry");
    await settled();
  }
});

const settled = (): Promise<void> => new Promise((done) => setImmediate(done));

test("a page that takes its time is waited for: nothing is in use before it says yes", async () => {
  const { copy, root, button, status, said, submit } = open();
  let yes = (): void => {};
  root.addEventListener(CHOOSE, (event) => (event as CustomEvent<Asked>).detail.waitUntil(new Promise<void>((done) => (yes = done))));
  copy.open("teal");
  submit();
  mock.timers.tick(150);
  assert.deepEqual([button.getAttribute("data-xpui-state"), copy.used, status.textContent], ["working", "black-blue", ""]);
  submit();
  copy.open("graphite"); // someone looks on
  assert.deepEqual(said, ["open teal", "choose teal", "open graphite"], "it does not ask twice");
  yes();
  await settled();
  assert.deepEqual([button.getAttribute("data-xpui-state"), copy.used, copy.opened], ["done", "teal", "graphite"]);
  mock.timers.tick(1150);
  assert.equal(button.getAttribute("data-xpui-state"), null, "the open one is another, and can be chosen");
});

test("a page that says no leaves the old one in use, and opening another starts afresh", async () => {
  const { copy, root, button, status, said, submit } = open();
  root.addEventListener(CHOOSE, (event) => (event as CustomEvent<Asked>).detail.waitUntil(Promise.reject(new Error("no"))));
  copy.open("teal");
  submit();
  await settled();
  assert.deepEqual([button.getAttribute("data-xpui-state"), copy.used, status.textContent, said.at(-1)], ["failed", "black-blue", "That did not work.", "choose teal"]);
  copy.open("berry");
  assert.equal(button.getAttribute("data-xpui-state"), null);
});

test("a no brings back the one it is about, whatever was opened meanwhile, and says so where the count stood", async () => {
  for (const meanwhile of ["berry", "black-blue"]) {
    const { root, copy, button, count, said, submit, rest } = open();
    const ask = (event: Event): void => (event as CustomEvent<Asked>).detail.waitUntil(Promise.reject(new Error("no")));
    root.addEventListener(CHOOSE, ask);
    copy.open("teal");
    submit();
    copy.open(meanwhile);
    await new Promise(setImmediate);
    rest();
    assert.deepEqual([copy.opened, copy.used, button.getAttribute("data-xpui-state"), count()], ["teal", "black-blue", "failed", "Not saved"]);
    submit();
    assert.equal(said.at(-1), "choose teal");
    rest();
    assert.equal(count(), "2 of 4", "while it is tried again");
    await new Promise(setImmediate);
    copy.open("graphite");
    rest();
    assert.deepEqual([button.getAttribute("data-xpui-state"), count()], [null, "4 of 4"]);
  }
});

test("an answer that comes after destroy reaches nothing", async () => {
  const { copy, root, button, said, submit } = open();
  root.addEventListener(CHOOSE, (event) => (event as CustomEvent<Asked>).detail.waitUntil(Promise.resolve()));
  copy.open("teal");
  submit();
  copy.destroy();
  await settled();
  mock.timers.tick(1000);
  assert.deepEqual([button.getAttribute("data-xpui-state"), copy.used, said.at(-1)], [null, "black-blue", "choose teal"]);
});

test("waitUntil after the event is over says so", () => {
  const { copy, root, submit } = open();
  let late: Asked | undefined;
  root.addEventListener(CHOOSE, (event) => (late = (event as CustomEvent<Asked>).detail));
  copy.open("teal");
  submit();
  assert.throws(() => late!.waitUntil(Promise.resolve()), /before the first await/);
});

test("preventDefault() on the question leaves everything as it was", () => {
  const { copy, root, button, submit } = open();
  root.addEventListener(CHOOSE, (event) => event.preventDefault());
  copy.open("teal");
  assert.equal(submit(), false);
  assert.deepEqual([button.getAttribute("data-xpui-state"), copy.used], [null, "black-blue"]);
});

test("a form with an action is sent by the browser, unless the page answers", () => {
  const { copy, root, button, submit } = open();
  root.setAttribute("action", "/room");
  copy.open("teal");
  assert.equal(submit(), true);
  assert.equal(button.getAttribute("data-xpui-state"), null, "and nothing says that it is done");
  root.addEventListener(CHOOSE, (event) => (event as CustomEvent<Asked>).detail.waitUntil(Promise.resolve()));
  assert.equal(submit(), false);
});

test("as long as nothing is chosen the first one is open, and can be", () => {
  const { copy, group, button, submit, inUse } = open({ used: -1 });
  assert.deepEqual([copy.opened, copy.used, button.getAttribute("data-xpui-state"), group[0]!.checked], ["black-blue", undefined, null, true]);
  assert.ok(group.every((radio) => !radio.hasAttribute("aria-describedby")));
  submit();
  assert.deepEqual([copy.used, button.getAttribute("data-xpui-state"), group[0]!.getAttribute("aria-describedby")], ["black-blue", "done", inUse.id]);
  copy.use();
  assert.equal(copy.used, undefined);
});

/** Colours of their own, in the order of the row. */
const OWN = ["#5c8a6a", "#c27a4e", "#7a80b8", "#888888"];
const colourOf = ({ button }: ReturnType<typeof open>): string | undefined => (button.hasAttribute("data-xpui-own") ? button.style.properties.get("--xpui-expanding-picker-colour") : undefined);
const shareOf = ({ button }: ReturnType<typeof open>): number => Number(button.style.properties.get("--xpui-button-share") ?? 0);

test("a thing with a colour of its own gives it to the button, and says that it has no accent", () => {
  const picker = open({ own: OWN });
  const { copy, root, button, submit } = picker;
  const accents: unknown[] = [];
  root.addEventListener(CHOSEN, (event) => accents.push((event as CustomEvent<Asked>).detail.accent));
  copy.open("teal");
  submit();
  assert.deepEqual([colourOf(picker), button.hasAttribute("data-xpui-accent")], [OWN[1], false]);
  mock.timers.tick(210);
  assert.deepEqual(accents, [undefined]);
  copy.destroy();
  assert.ok(!button.hasAttribute("data-xpui-own") && button.style.properties.size === 0, "gone at once when it is taken down halfway");
});

test("the button wears the open one's colour from the first frame to the last: the page's accent has no moment on it", () => {
  for (const ms of [4, 16, 60]) {
    const picker = open({ own: OWN });
    assert.equal(colourOf(picker), OWN[0], "at rest, as it is mounted");
    picker.copy.open("teal");
    assert.equal(colourOf(picker), OWN[1], "before the press");
    press(picker);
    let widest = 0;
    for (let at = 0; at < 3000; at += ms) {
      assert.equal(colourOf(picker), OWN[1], `${at}ms after the press, with the slice at ${shareOf(picker)}`);
      widest = Math.max(widest, shareOf(picker));
      page.frames(1, ms);
      mock.timers.tick(ms);
    }
    assert.deepEqual([widest, shareOf(picker), picker.button.getAttribute("data-xpui-state")], [1, 0, "resting"]);
  }
});

test("another one opened halfway, or chosen at once, gets the button only when the slice of the first is back", () => {
  for (const later of [0, 100, 600, 1100, 1300]) {
    const picker = open({ own: OWN });
    const run = (ms: number, look: () => void): void => {
      for (let at = 0; at < ms; at += 16) {
        page.frames(1);
        mock.timers.tick(16);
        look();
      }
    };
    picker.copy.open("teal");
    press(picker);
    run(later, () => {});
    picker.copy.open("berry");
    run(2000, () => assert.equal(colourOf(picker), shareOf(picker) > 0 ? OWN[1] : OWN[2], `${later}ms, with the slice at ${shareOf(picker)}`));
    assert.equal(picker.button.getAttribute("data-xpui-state"), null);
    press(picker);
    run(40, () => assert.equal(colourOf(picker), OWN[2]));
    picker.copy.open("black-blue");
    press(picker); // a second press, while the first is on its way
    run(3000, () => assert.equal(colourOf(picker), OWN[0]));
  }
});

test("while the page works on it, and when it says no, the button is about the one that was asked for", async () => {
  const picker = open({ own: OWN });
  let refuse = (): void => {};
  picker.root.addEventListener(CHOOSE, (event) => (event as CustomEvent<Asked>).detail.waitUntil(new Promise((_, no) => void (refuse = () => no(new Error("no"))))));
  picker.copy.open("teal");
  press(picker);
  mock.timers.tick(200);
  page.frames(30);
  picker.copy.open("berry");
  page.frames(30);
  assert.deepEqual([picker.button.getAttribute("data-xpui-state"), colourOf(picker)], ["working", OWN[1]]);
  refuse();
  await new Promise(setImmediate);
  picker.rest();
  assert.deepEqual([picker.button.getAttribute("data-xpui-state"), picker.copy.opened, colourOf(picker)], ["failed", "teal", OWN[1]]);
  picker.copy.open("graphite");
  picker.rest();
  assert.equal(colourOf(picker), OWN[3]);
});

test("asked for less movement the colour stays until the slice is gone, and goes with it", () => {
  const picker = open({ own: OWN });
  page.prefersReduced(true);
  picker.copy.open("teal");
  press(picker);
  mock.timers.tick(700);
  assert.deepEqual([shareOf(picker), colourOf(picker)], [1, OWN[1]]);
  picker.copy.open("berry");
  assert.deepEqual([shareOf(picker), colourOf(picker)], [0, OWN[2]]);
});

test("a finger is a hold only after a moment, and a tap that was quicker is still seen", () => {
  const { pointer, choice, rest } = open();
  const isHeld = (): boolean => choice.hasAttribute("data-xpui-held");
  pointer("pointerdown", 290, 3, "touch");
  mock.timers.tick(69);
  assert.ok(!isHeld());
  pointer("pointercancel", 290);
  mock.timers.tick(10);
  assert.ok(!isHeld(), "it was a scroll");
  pointer("pointerdown", 290, 3, "touch");
  mock.timers.tick(70);
  assert.ok(isHeld());
  pointer("pointerup", 290);
  rest();
  assert.ok(!isHeld());
});

test("a release that nobody told us of ends the pull", () => {
  const { pointer, open: opened, rest } = open();
  pointer("pointerdown", 200, 0);
  pointer("pointermove", 80, 0);
  pointer("pointermove", 60, 0, "mouse", 0);
  rest();
  assert.deepEqual(opened(), [1, 0, 0, 0]);
});

test("after a pull the focus goes along, if the row had it", () => {
  for (const hasFocus of [true, false]) {
    const { pointer, choice, group } = open();
    choice.hasFocus = hasFocus;
    pointer("pointerdown", 200, 0);
    pointer("pointermove", 80, 0);
    pointer("pointerup", 80);
    assert.equal(group[1]!.focused, Number(hasFocus));
  }
});

test("two on one page know nothing of each other", () => {
  const [one, two] = [open(), open()];
  one.copy.open("teal");
  one.submit();
  mock.timers.tick(210);
  assert.deepEqual([one.copy.used, two.copy.used, two.copy.opened, two.said], ["teal", "black-blue", "black-blue", []]);
  assert.notEqual(one.inUse.id, two.inUse.id);
});

test("use() says what is in use and leaves open what is open", () => {
  const { copy, group, button } = open();
  copy.use("teal");
  assert.deepEqual([group.findIndex(({ defaultChecked }) => defaultChecked), group.findIndex(({ checked }) => checked), button.getAttribute("data-xpui-state")], [1, 0, null]);
});

test("a colour the picker does not have changes nothing", () => {
  const { copy, group, said } = open();
  copy.open("teal");
  copy.open("mauve");
  copy.use("mauve");
  assert.deepEqual([group.findIndex(({ checked }) => checked), group.findIndex(({ defaultChecked }) => defaultChecked), said], [1, 0, ["open teal"]]);
});

test("a peek shows a colour and tells the page nothing", () => {
  const { copy, open: opened, told, said, group, button, rest } = open();
  copy.peek("berry", 0.2);
  rest();
  assert.deepEqual([opened(), told()], [[0.8, 0, 0.2, 0], 0]);
  copy.peek("berry");
  rest();
  assert.deepEqual([opened(), told(), button.getAttribute("data-xpui-state")], [[0, 0, 1, 0], 2, null]);
  copy.peek();
  rest();
  assert.deepEqual([opened(), told(), button.getAttribute("data-xpui-state")], [[1, 0, 0, 0], 0, "resting"]);
  assert.deepEqual([said, group[0]!.checked], [[], true]);
});

test("a call after destroy does nothing, and the button is as it was written", () => {
  const { copy, button, said } = open();
  copy.destroy();
  copy.open("teal");
  copy.peek("teal");
  copy.use("teal");
  page.frames(10);
  assert.deepEqual([said, page.waiting(), button.getAttribute("data-xpui-state"), button.getAttribute("aria-disabled")], [[], 0, null, null]);
});

test("its demo can be stopped anywhere, and leaves the picker at rest", async () => {
  await checkDemo(demo, () => {
    page = openPage();
    const { copy, open: opened, near, told, count, said, submit } = open();
    return { page, copy, use: () => (copy.open("teal"), submit()), look: () => [opened().map((share, i) => (opened().some(Boolean) ? share : Number(i === 0))), near(), told(), count(), said] };
  });
});

test("destroy leaves the row to the stylesheet, and nothing running", () => {
  const { copy, fields, pointer, choice } = open();
  pointer("pointerdown", 200, 0);
  pointer("pointermove", 120, 0);
  copy.destroy();
  page.frames(3);
  assert.equal(page.waiting(), 0, "no frame is asked for");
  assert.ok(fields.every((field) => field.style.properties.size === 0 && !field.hasAttribute("data-xpui-told")));
  assert.ok(!choice.hasAttribute("data-xpui-held"));
});

test("a new accent goes outward, nearest first, and ends on the page alone", () => {
  const own = { ...page.html.ownerDocument, defaultView: { matchMedia: () => ({ matches: false }) } } as unknown as FakeDocument;
  const at = (left: number): Box => Object.assign(new Box(own), { box: { left, top: 0, width: 0, height: 0, right: left } });
  const [whole, from, near, far] = [at(0), at(0), at(100), at(400)];
  const accents = (): (string | null)[] => [near, far, whole].map((box) => box!.getAttribute("data-xpui-accent"));
  spreadAccent(asRoot(whole!), "teal", from as unknown as Element, [near, far] as unknown as Element[]);
  mock.timers.tick(60);
  assert.deepEqual(accents(), ["teal", null, null]);
  mock.timers.tick(150);
  assert.deepEqual(accents(), ["teal", "teal", null]);
  mock.timers.tick(200);
  assert.deepEqual(accents(), [null, null, "teal"]);
});

test("without a script the choice is a form: one radio button checked, and a button that sends it", () => {
  const page = render(piece, {}, "html");
  assert.match(page, /<form class="xpui-expanding-picker" data-xpui="expanding-picker">\s*<div class="xpui-expanding-picker__choice" role="radiogroup" aria-label="Rooms">/);
  assert.equal(page.match(/type="radio" name="room"/g)!.length, 3);
  assert.match(page, /style="--xpui-expanding-picker-colour: #5c8a6a"/);
  assert.equal(page.match(/ checked=""/g)!.length, 1);
  assert.match(page, /<button class="xpui-button xpui-expanding-picker__choose" [^>]*type="submit">/);
});

test("with nothing chosen no radio button is checked, and the browser asks for one", () => {
  const row = String(choiceMarkup({ label: "Rooms", field: "room", things: [{ value: "a", name: "A" }, { value: "b", name: "B" }] }));
  assert.equal(row.match(/ required=""/g)!.length, 2);
  assert.ok(!row.includes("checked"));
});

test("the lines and the note that people copy say the events by the names they have", () => {
  const note = readFileSync(new URL("note.md", import.meta.url), "utf8");
  for (const type of [OPEN, CHOOSE, CHOSEN]) assert.ok(note.includes(`| \`${type}\` |`), type);
  for (const text of [note, String(demo.connect)]) {
    const others = [...text.matchAll(/addEventListener\("([^"]+)"/g)].map(([, type]) => type!).filter((type) => ![OPEN, CHOOSE, CHOSEN].includes(type));
    assert.deepEqual(others, []);
  }
});
