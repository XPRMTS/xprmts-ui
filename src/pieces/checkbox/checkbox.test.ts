import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { html, type Html } from "../../core/index.ts";
import { readCss } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { mount } from "./checkbox.ts";
import { demo } from "./demo.ts";
import { countWords, fillOf } from "./fill.ts";
import { checkboxMarkup, checkboxRow } from "./markup.ts";

/** A native checkbox, as far as the piece asks. `press` does what a browser does, in its order. */
class Box extends FakeElement {
  checked = false;
  indeterminate = false;
  form: EventTarget | null = null;
  userInvalid = false;
  readonly nextElementSibling: FakeElement;
  readonly name: string | undefined;
  readonly value: string;

  constructor(own: FakeDocument, list: List, given: Given) {
    super(own, given.disabled ? { disabled: "" } : {}, list);
    this.nextElementSibling = new FakeElement(own);
    this.name = given.all ? undefined : "include";
    this.value = given.value ?? "on";
    this.checked = given.checked ?? false;
  }
  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }
  matches(selector: string): boolean {
    const list = this.parent as List;
    return selector.split(", ").some((one) =>
      one === ":disabled" ? this.disabled || list.off : one === "[disabled]" ? this.disabled : one === "[aria-invalid]" ? this.hasAttribute("aria-invalid") : one === ":user-invalid" && this.userInvalid);
  }
  press(): void {
    if (this.matches(":disabled")) return;
    this.checked = !this.checked;
    this.indeterminate = false;
    for (const type of ["input", "change"]) (this.parent as List).tell(type, this);
  }
}

class List extends FakeElement {
  off = false;
  boxes: Box[] = [];
  all: Box | undefined;
  readonly count = { textContent: "" };
  matches = (): boolean => false; // nobody has the focus in it
  override querySelector(selector: string): FakeElement | null {
    return selector.startsWith("[data-xpui-all]") ? (this.all ?? null) : selector === ".xpui-checkbox__count" ? (this.count as unknown as FakeElement) : null;
  }
  querySelectorAll(selector: string): Box[] {
    if (selector === ".xpui-checkbox__input") return [...(this.all ? [this.all] : []), ...this.boxes];
    assert.match(selector, /^input\[name\](:checked:enabled)?$/);
    return this.boxes.filter((box) => !selector.endsWith(":checked:enabled") || (box.checked && !box.disabled));
  }
  /** An event that came up from a box. */
  tell(type: string, target: Box): void {
    this.dispatchEvent(Object.defineProperty(new Event(type), "target", { value: target }));
  }
}

interface Given {
  readonly checked?: boolean;
  readonly disabled?: boolean;
  readonly value?: string;
  readonly all?: boolean;
}

let page: FakePage;
let own: FakeDocument & EventTarget;
let view: EventTarget;
function freshPage(): void {
  page = openPage();
  const { defaultView } = page.html.ownerDocument;
  view = Object.assign(new EventTarget(), defaultView, { getComputedStyle: () => ({ getPropertyValue: () => "200ms" }) });
  own = Object.assign(new EventTarget(), page.html.ownerDocument, { defaultView: view }) as unknown as typeof own;
}
beforeEach(() => {
  freshPage();
  mock.timers.enable({ apis: ["setTimeout"] });
});
afterEach(() => mock.timers.reset());

/** Three of four ticked, and a fifth that is off. */
const SAMPLE: readonly Given[] = [{ checked: true }, { checked: true }, { checked: true }, {}, { disabled: true }];

function open(given: readonly Given[] = SAMPLE, { hasAll = true, options = {} } = {}) {
  const list = new List(own, {}, page.html);
  list.boxes = given.map((one) => new Box(own, list, one));
  if (hasAll) list.all = new Box(own, list, { all: true });
  const copy = mount(asRoot(list), options);
  const at = (box: Box): number | undefined => {
    const value = box.nextElementSibling.style.properties.get("--xpui-checkbox-at");
    return value === undefined ? undefined : Number(value);
  };
  return {
    list, copy, at,
    all: list.all!,
    isOpen: (box: Box): boolean => Number(box.nextElementSibling.style.properties.get("--xpui-checkbox-open") ?? 0) > 0,
    ticked: (): string => list.boxes.map(({ checked }) => (checked ? "x" : "-")).join(""),
    forAll: () => ({ checked: list.all!.checked, mixed: list.all!.indeterminate, at: at(list.all!), says: list.count.textContent }),
    /** Lets `ms` pass, and what moves arrive. */
    wait(ms: number): void {
      mock.timers.tick(ms);
      page.frames(240);
    },
  };
}

const some = { checked: false, mixed: true, at: 0.75, says: "3 of 4" };
const everything = { checked: true, mixed: false, at: 1, says: "4 of 4" };
const nothing = { checked: false, mixed: false, at: 0, says: "0 of 4" };

test("the box for all opens as full as its list, without a movement, and what is off does not count", () => {
  const { forAll } = open();
  assert.deepEqual(forAll(), some);
  assert.equal(page.waiting(), 0);
});

test("a press on it ticks all from partly full, then none, and leaves what is off alone", () => {
  const { all, ticked, forAll, wait } = open();
  for (const [state, boxes] of [[everything, "xxxx-"], [nothing, "-----"], [everything, "xxxx-"]] as const) {
    all.press();
    assert.equal(ticked(), boxes);
    wait(300);
    assert.deepEqual(forAll(), state);
  }
});

test("it follows every other box, and each press is told once, when every box is right", () => {
  const { list, all, forAll, ticked, wait } = open();
  const heard: string[] = [];
  list.addEventListener("change", () => heard.push(`${ticked()} ${list.count.textContent}`));
  list.boxes[3]!.press();
  wait(0);
  assert.deepEqual(forAll(), everything);
  list.boxes[0]!.press();
  wait(0);
  assert.deepEqual(forAll(), some);
  all.press();
  assert.deepEqual(heard, ["xxxx- 4 of 4", "-xxx- 3 of 4", "xxxx- 4 of 4"]);
});

test("some never looks like none or all", () => {
  assert.deepEqual([[0, 40], [1, 40], [2, 4], [39, 40], [40, 40], [0, 0]].map(([on, all]) => fillOf(on!, all!)), [0, 0.2, 0.5, 0.8, 1, 0]);
  assert.equal(countWords("{on} von {all}", 3, 4), "3 von 4");
});

test("the fill crosses with its cut open, and at rest only `:checked` is left to say it", () => {
  const { list, at, isOpen, wait } = open();
  const box = list.boxes[3]!;
  assert.equal(at(box), undefined);
  box.press();
  page.frames(4);
  assert.ok(at(box)! > 0 && at(box)! < 1);
  assert.ok(isOpen(box));
  wait(0);
  assert.deepEqual([at(box), isOpen(box), page.waiting()], [undefined, false, 0]);
});

test("pressed again on its way, it turns round where it is", () => {
  const { list, at, wait } = open();
  const box = list.boxes[3]!;
  box.press();
  page.frames(4);
  const there = at(box)!;
  box.press();
  assert.equal(at(box), there);
  page.frames(1);
  assert.ok(Math.abs(at(box)! - there) < 0.2);
  wait(0);
  assert.deepEqual([box.checked, at(box)], [false, undefined]);
});

test("the list is set off one after another, and a long one is over as soon", () => {
  const { list, all, at } = open([{}, {}, {}]);
  all.press();
  page.frames(3);
  assert.ok(at(list.boxes[0]!)! > 0);
  assert.deepEqual([at(list.boxes[1]!), at(list.boxes[2]!)], [0, 0], "they stand as they were until it is their turn");
  mock.timers.tick(24);
  page.frames(3);
  assert.ok(at(list.boxes[1]!)! > 0 && at(list.boxes[2]!) === 0);

  const long = open(Array.from({ length: 200 }, () => ({})));
  long.all.press();
  mock.timers.tick(240);
  page.frames(120);
  assert.ok(long.list.boxes.every((box) => long.at(box) === undefined));
  assert.equal(page.waiting(), 0);
});

test("asked for less movement, all of it lands at once, also what was on its way", () => {
  const { list, all, at, forAll } = open();
  all.press();
  page.frames(2);
  page.prefersReduced(true);
  assert.ok(list.boxes.every((box) => at(box) === undefined));
  assert.deepEqual(forAll(), everything);
  all.press();
  assert.ok(list.boxes.every((box) => at(box) === undefined));
  assert.deepEqual(forAll(), nothing);
});

test("rows that are switched off and on are counted again", () => {
  const { list, forAll, wait } = open();
  list.boxes[4]!.removeAttribute("disabled");
  wait(0);
  assert.deepEqual(forAll(), { checked: false, mixed: true, at: 0.6, says: "3 of 5" });
  list.boxes[3]!.setAttribute("disabled", "");
  list.boxes[4]!.setAttribute("disabled", "");
  wait(0);
  assert.deepEqual(forAll(), { ...everything, says: "3 of 3" });
});

test("a list that is off as a whole says the same as before", () => {
  const { list, copy, forAll } = open();
  list.off = true;
  copy.refresh();
  assert.deepEqual(forAll(), some);
});

test("with nothing left to change, a press on the box for all changes nothing", () => {
  const { all, forAll, ticked, wait } = open([{ disabled: true, checked: true }]);
  all.press();
  wait(0);
  assert.deepEqual([ticked(), forAll()], ["x", { ...nothing, says: "0 of 0" }]);
});

test("only words with one of 14 letters or more may be broken, and a tag around them counts for nothing", () => {
  const isLong = (words: string | Html): boolean => String(checkboxRow({ words })).includes("data-xpui-long");
  assert.deepEqual(["Remember this device", "Donaudampfschiff", html`I read the <a href="/a-very-long-address-of-it">terms</a>`, html`<b>Datenschutzeinstellungen</b>`].map(isLong), [false, true, false, true]);
});

test("a Space held down since before the focus came presses nothing, and one that went down here does", () => {
  const { list } = open();
  const [one, other] = list.boxes as [Box, Box];
  const space = (target: Box, repeat: boolean): boolean => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key: " ", repeat });
    list.dispatchEvent(Object.defineProperty(event, "target", { value: target }));
    return !event.defaultPrevented;
  };
  assert.equal(space(one, true), false);
  assert.deepEqual([space(one, false), space(one, true)], [true, true], "the browser's own press");
  list.tell("focusout", one);
  assert.deepEqual([space(other, true), space(one, true)], [false, false], "the focus went on while it was held");
});

test("a script that ticked boxes itself calls refresh: they move, and are counted", () => {
  const { list, copy, at, forAll, wait } = open();
  list.boxes[3]!.checked = true;
  copy.refresh();
  page.frames(3);
  assert.ok(at(list.boxes[3]!)! > 0);
  wait(0);
  assert.deepEqual(forAll(), everything);
});

test("a form that is reset is read again once its fields are back, and not if someone stopped it", () => {
  const { list, all, forAll } = open();
  const form = new EventTarget();
  for (const box of [all, ...list.boxes]) box.form = form;
  const reset = (stopped: boolean): void => {
    const event = Object.defineProperty(new Event("reset", { cancelable: true }), "target", { value: form });
    own.dispatchEvent(event);
    if (stopped) event.preventDefault();
    list.boxes[3]!.checked = true; // what the browser does next
    mock.timers.tick(1);
  };
  reset(true);
  assert.deepEqual(forAll(), some);
  reset(false);
  assert.deepEqual(forAll(), everything);
  assert.equal(page.waiting(), 0);
});

test("the browser's back button brings ticks back without an event", () => {
  const { list, forAll } = open();
  list.boxes[3]!.checked = true;
  view.dispatchEvent(new Event("pageshow"));
  assert.deepEqual(forAll(), everything);
});

test("a box that was refused is told as wrong while it is empty, and one nobody complained about is not", () => {
  const { list } = open([{}, {}], { hasAll: false });
  const [needed, other] = list.boxes as [Box, Box];
  needed.setAttribute("aria-invalid", "true");
  const said = (): (string | null)[] => [needed, other].map((box) => box.getAttribute("aria-invalid"));
  for (const invalid of ["false", "true"]) {
    needed.press();
    other.press();
    assert.deepEqual(said(), [invalid, null]);
  }
});

test("a refused box is told right whoever ticks or empties it: the box for all, a script, the back button", () => {
  const { list, all, copy } = open([{}, {}]);
  const [needed, other] = list.boxes as [Box, Box];
  needed.setAttribute("aria-invalid", "true");
  const said = (): (string | null)[] => [needed, other].map((box) => box.getAttribute("aria-invalid"));
  all.press();
  assert.deepEqual(said(), ["false", null]);
  all.press();
  assert.deepEqual(said(), ["true", null], "the sentence comes back with it");
  needed.checked = true;
  copy.refresh();
  assert.deepEqual(said(), ["false", null]);
  needed.checked = false;
  view.dispatchEvent(new Event("pageshow"));
  assert.deepEqual(said(), ["true", null]);
});

test("a reset goes back to what each box came with, also one that came later", () => {
  const { list, wait } = open([{}]);
  const form = new EventTarget();
  const later = new Box(own, list, {});
  later.setAttribute("aria-invalid", "true");
  list.boxes.push(later);
  list.boxes[0]!.setAttribute("disabled", ""); // any change in the list
  wait(0);
  for (const box of list.boxes) box.form = form;
  later.press();
  assert.equal(later.getAttribute("aria-invalid"), "false");
  later.checked = false;
  own.dispatchEvent(Object.defineProperty(new Event("reset"), "target", { value: form }));
  mock.timers.tick(1);
  assert.deepEqual(list.boxes.map((box) => box.getAttribute("aria-invalid")), [null, "true"]);
});

test("the words of the count can be another language's", () => {
  assert.equal(open(SAMPLE, { options: { count: "{on} von {all}" } }).forAll().says, "3 von 4");
});

test("destroy leaves nothing running, and a second mount starts where things stand", () => {
  const { list, all, copy, at, wait } = open();
  all.press();
  page.frames(2);
  copy.destroy();
  wait(5000);
  assert.ok(list.boxes.every((box) => at(box) === undefined));
  assert.equal(page.waiting(), 0);
  list.boxes[0]!.press();
  copy.refresh();
  assert.equal(list.count.textContent, "4 of 4", "it is nobody's any more");
  const again = mount(asRoot(list));
  assert.equal(list.count.textContent, "3 of 4");
  all.press();
  wait(300);
  assert.deepEqual([list.count.textContent, at(all)], ["4 of 4", 1]);
  again.destroy();
});

test("two on one page keep to themselves", () => {
  const [one, two] = [open(), open()];
  one.all.press();
  one.wait(300);
  assert.deepEqual([one.forAll(), two.forAll()], [everything, some]);
});

test("the markup opens with the count and the fill it will have, and the box for all has no name", () => {
  const boxes = [{ words: "A", name: "a", checked: true }, { words: "B", name: "b" }, { words: "C", name: "c", disabled: true, checked: true }];
  const list = checkboxMarkup({ title: "Letters", all: "All", boxes }).toString();
  assert.ok(!/data-xpui="/.test(list));
  assert.match(list, /^<fieldset class="xpui-checkbox" >/);
  assert.match(list, /data-xpui-all><input class="xpui-checkbox__input" type="checkbox" ><span class="xpui-checkbox__box" aria-hidden="true" style="--xpui-checkbox-at: 0\.5">.*1 of 2/);
  assert.match(checkboxMarkup({ all: "Alle", count: "{on} von {all}", boxes }).toString(), /data-xpui-count="\{on\} von \{all\}".*1 von 2/s);
  assert.match(checkboxMarkup({ boxes: [boxes[0]!] }).toString(), /^<div /);
  assert.match(checkboxMarkup({ all: "All", boxes: [boxes[0]!], disabled: true }).toString(), /^<fieldset .*data-xpui-all/s);
});

test("a row carries what the form needs, and its sentence stands inside the label", () => {
  const row = checkboxRow({ words: "a < b", name: "n", value: "v", required: true, refused: true, trouble: "Needed", extra: { "aria-describedby": "x" } }).toString();
  assert.match(row, /type="checkbox" name="n" value="v" required="" aria-invalid="true" aria-describedby="x"/);
  assert.match(row, /a &lt; b.*xpui-checkbox__trouble"><svg class="xpui-sign".*Needed.*<\/label>$/);
});

const sheet = readCss(readFileSync(new URL("checkbox.css", import.meta.url), "utf8"));

test("every part the stylesheet names is in the markup, and the other way round", () => {
  const partsIn = (text: string): string[] => [...new Set(text.match(/xpui-checkbox__[a-z-]+/g))].sort();
  const markup = checkboxMarkup({ title: "A", all: "All", boxes: [{ words: "B", trouble: "C" }] }).toString();
  assert.deepEqual(partsIn(sheet.rules.map(({ prelude }) => prelude).join()), partsIn(markup));
});

test("at rest the tick alone says full or empty, and the sentence keeps its room while there is nothing to say", () => {
  const said = (prelude: string, property: string): string | undefined => sheet.declarations.find((one) => one.rule.prelude === prelude && one.property === property)?.value;
  assert.equal(said(".xpui-checkbox__box", "--xpui-checkbox-full"), "var(--xpui-checkbox-at, 0)");
  assert.equal(said(".xpui-checkbox__input:checked ~ .xpui-checkbox__box", "--xpui-checkbox-full"), "var(--xpui-checkbox-at, 1)");
  assert.equal(said(".xpui-checkbox__trouble", "visibility"), "hidden");
  assert.notEqual(said(".xpui-checkbox__trouble", "display"), "none");
});

test("the edge of an empty box doesn't hang on a registered property", () => {
  const registered = sheet.declarations.find(({ property, rule }) => property === "initial-value" && rule.prelude.includes("--xpui-checkbox-ring"))?.value;
  const own = sheet.declarations.find(({ property, rule }) => property === "--xpui-checkbox-ring" && rule.prelude === ".xpui-checkbox__box")?.value;
  assert.match(own ?? "", /^\d/);
  if (registered !== undefined) assert.equal(own, registered);
});

test("a single box takes no press beside its words, and a link in the words answers for itself", () => {
  const said = (prelude: string, property: string): string | undefined => sheet.declarations.find((one) => one.rule.prelude === prelude && one.property === property)?.value;
  assert.equal(said(".xpui-checkbox__row:only-of-type:has(> .xpui-checkbox__words)", "pointer-events"), "none");
  assert.equal(said(".xpui-checkbox__row:only-of-type > .xpui-checkbox__words > :first-child", "width"), "fit-content");
  assert.equal(said(".xpui-checkbox__row:only-of-type > .xpui-checkbox__input, .xpui-checkbox__row:only-of-type > .xpui-checkbox__words > *", "pointer-events"), "auto");
  const answers = sheet.rules.map(({ prelude }) => prelude).filter((prelude) => /__row:(hover|is\(:active)/.test(prelude));
  assert.equal(answers.length, 4);
  for (const prelude of answers) assert.match(prelude, /:not\([^>]*:has\(a:(hover|active), button:(hover|active)\)\)/);
});

test("its demo can be stopped anywhere, and leaves the boxes as they were", async () => {
  await checkDemo(demo, () => {
    freshPage();
    const { copy, list, ticked, forAll, at } = open();
    return { page, copy, use: () => list.boxes[3]!.press(), look: () => [ticked(), forAll(), list.boxes.map(at)] };
  });
});
