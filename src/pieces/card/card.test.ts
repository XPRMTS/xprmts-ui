import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { render } from "../../core/index.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { mount } from "./card.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { spreadAccent } from "./spread.ts";

const VALUES = ["black-blue", "teal", "berry", "graphite"];
const NAMES = ["Black blue", "Teal", "Berry", "Graphite"];

/** As much of an element as a card asks for. */
class Box extends FakeElement {
  offsetWidth = 120;
  textContent = "";
  className = "";
  box = { left: 0, top: 0, width: 300, height: 188, right: 300 };
  inside: Box[] = [];
  kind = ".xpui-card__field";
  getBoundingClientRect(): object {
    return this.box;
  }
  contains(other: unknown): boolean {
    return other === this;
  }
  getAnimations(): object[] {
    return [];
  }
  matches(): boolean {
    return false;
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
    return selector === ".xpui-card__field" || selector === ".xpui-button" ? this.inside.filter((box) => box.kind === selector) : [];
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
  focus(): void {}
}

let page: FakePage;
beforeEach(() => {
  page = openPage();
  mock.timers.enable({ apis: ["setTimeout"] });
});
afterEach(() => mock.timers.reset());

function open({ rtl = false } = {}) {
  const own = Object.assign(new EventTarget(), page.html.ownerDocument, {
    createElement: () => Object.assign(new Box(page.html.ownerDocument), {}),
    defaultView: { ...page.html.ownerDocument.defaultView!, getComputedStyle: () => ({ direction: rtl ? "rtl" : "ltr", getPropertyValue: (name: string) => (name === "inset-inline-start" ? "18px" : "200ms") }) },
  });
  const root = new Box(own, {}, page.html);
  const choice = new Box(own, {}, root);
  const button = new Box(own, {}, root);
  for (const name of ["block", "slice", "words"]) button.children[`.xpui-button__${name}`] = new Box(own, {}, button);
  button.children[".xpui-cut__slice"] = button.children[".xpui-button__slice"]!;
  const count = new Box(own, { "data-xpui-words": "{at} of {all}" }, root);

  const group: Radio[] = [];
  const fields = VALUES.map((value, i) => {
    const field = new Box(own, { "data-xpui-accent": value }, choice);
    const radio = new Radio(own, group, value);
    radio.onPick = () => void choice.dispatchEvent(new Event("change"));
    const name = Object.assign(new Box(own), { textContent: NAMES[i]! });
    Object.assign(field.children, { ".xpui-card__radio": radio, ".xpui-card__name": name, ".xpui-card__deep": new Box(own) });
    return field;
  });
  choice.inside = fields;
  root.inside = [Object.assign(button, { kind: ".xpui-button" })];
  Object.assign(root.children, { ".xpui-card__radio:checked": group[0]!, ".xpui-card__choice": choice, ".xpui-card__choose": button, ".xpui-card__count": count });

  const said: string[] = [];
  for (const name of ["open", "choose"]) root.addEventListener(`xpui-card-${name}`, (event) => said.push(`${name} ${(event as CustomEvent<{ value: string }>).detail.value}`));

  const copy = mount(asRoot(root));
  const number = (name: string): number[] => fields.map(({ style }) => Number(style.properties.get(`--xpui-card-${name}`) ?? 0));
  return {
    root, fields, choice, group, button, copy, said, own,
    pointer(type: string, clientX: number, over = 0, pointerType = "mouse"): void {
      const event = Object.assign(new Event(type), { pointerId: 1, pointerType, isPrimary: true, button: 0, clientX, clientY: 90 });
      Object.defineProperty(event, "target", { value: fields[over] });
      (type === "pointerup" || type === "pointercancel" ? own : choice).dispatchEvent(event);
    },
    rest(): void {
      page.frames(240);
      mock.timers.tick(100);
    },
    open: (): number[] => number("open"),
    near: (): number[] => number("near"),
    told: (): number => fields.findIndex((field) => field.getAttribute("data-xpui-told") === "true"),
    count: (): string => count.textContent,
    submit(): void {
      root.dispatchEvent(new Event("submit", { cancelable: true }));
    },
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

test("no name is shown where it would touch the cut", () => {
  const { pointer, told } = open();
  pointer("pointerdown", 200, 0);
  pointer("pointermove", 110, 0); // a name of 120 needs 150, and there are 180
  assert.equal(told(), 1);
  pointer("pointermove", 145, 0); // 110 for the new one
  assert.equal(told(), -1);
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

test("choosing tells the page once the colour has crossed the button, and then it is in use", () => {
  const { copy, root, group, button, said, submit, rest } = open();
  copy.open("berry");
  submit();
  assert.deepEqual([said, button.getAttribute("data-xpui-state"), root.getAttribute("data-xpui-accent")], [["open berry"], "done", null]);
  mock.timers.tick(210);
  assert.deepEqual([said.at(-1), root.getAttribute("data-xpui-accent")], ["choose berry", "berry"]);
  assert.deepEqual(group.map(({ defaultChecked }) => defaultChecked), [false, false, true, false]);
  mock.timers.tick(1150);
  rest();
  assert.equal(button.getAttribute("data-xpui-state"), "resting");
});

test("a page that takes the colour itself keeps it off the card", () => {
  const { copy, root, submit } = open();
  root.addEventListener("xpui-card-choose", (event) => event.preventDefault());
  copy.open("teal");
  submit();
  mock.timers.tick(210);
  assert.equal(root.getAttribute("data-xpui-accent"), null);
});

test("use() says what is in use and leaves open what is open", () => {
  const { copy, group, button } = open();
  copy.use("teal");
  assert.deepEqual([group.findIndex(({ defaultChecked }) => defaultChecked), group.findIndex(({ checked }) => checked), button.getAttribute("data-xpui-state")], [1, 0, null]);
});

test("a colour the card does not have changes nothing", () => {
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

test("its demo can be stopped anywhere, and leaves the card at rest", async () => {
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
  assert.match(page, /<form class="xpui-card" data-xpui="card">\s*<fieldset/);
  assert.equal(page.match(/type="radio" name="colour"/g)!.length, 4);
  assert.equal(page.match(/ checked=""/g)!.length, 1);
  assert.match(page, /<button class="xpui-button xpui-card__choose" [^>]*type="submit">/);
});
