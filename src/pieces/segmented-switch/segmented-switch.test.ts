import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { isInside, readCss } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, type Item, type Page } from "../dialog/fake-page.ts";
import { demo } from "./demo.ts";
import { mountSegmentedSwitches } from "./inside.ts";
import { segmentedSwitchMarkup } from "./markup.ts";
import { piece } from "./piece.ts";
import { mount } from "./segmented-switch.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (values: object): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};
const value = (of: Item, name: string): string => (of.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-segmented-switch-${name}`);

/** Each part is 80 wide, whatever it says. `change` puts something else in the markup first. */
function lay(root: Item): void {
  const parts = root.querySelectorAll(".xpui-segmented-switch__part");
  root.box = { left: 0, top: 0, width: 80 * parts.length, height: 44 };
  for (const [i, part] of parts.entries()) part.box = { left: 80 * i, top: 0, width: 80, height: 44 };
}

/** A form with the switch's own markup between two buttons. */
function open(values: object = {}, page: Page = fakePage(), change: (markup: string) => string = (same) => same) {
  const [form] = page.read(`<form><button>Before</button>${change(markup(values))}<button>After</button></form>`) as [Item];
  page.body.append(form);
  const [before, root, after] = (form as unknown as { children: Item[] }).children as [Item, Item, Item];
  lay(root);
  const inputs = root.querySelectorAll("input");
  const parts = root.querySelectorAll(".xpui-segmented-switch__part");
  const copy = mount(asRoot(root));
  const told: string[] = [];
  form.addEventListener("change", (({ target }: { target: Item }) => told.push(target.value)) as never);
  const at = (x: number, more: object = {}): object => ({ clientX: x, clientY: 20, ...more });
  return {
    page, form, before, root, after, inputs, parts, copy, told, at,
    left: () => parseFloat(value(root, "left")),
    isMoving: () => root.hasAttribute("data-xpui-moving"),
    settle: () => {
      mock.timers.tick(200); // a tap is seen this long
      page.frames(150);
    },
    look: () => [inputs.map(({ checked }) => checked), root.hasAttribute("data-xpui-moving"), value(root, "left"), root.querySelectorAll("[data-xpui-under]").map(({ textContent }) => textContent)],
  };
}

test("real radio buttons in a group with a name: their words, what a form sends, and one stop for Tab on the chosen one", () => {
  const { root, inputs, parts, copy } = open();
  assert.deepEqual([root.getAttribute("role"), root.getAttribute("aria-label")], ["radiogroup", "View"]);
  assert.deepEqual(inputs.map((input) => [input.type, input.name, input.value, input.checked]), [["radio", "view", "list", true], ["radio", "view", "grid", false], ["radio", "view", "details", false]]);
  assert.deepEqual(parts.map((part) => [part.localName, part.textContent]), [["label", "List"], ["label", "Grid"], ["label", "Details"]]);
  for (const layer of root.querySelectorAll("span")) if (layer.textContent === "") assert.equal((layer as unknown as HTMLElement).ariaHidden, "true");
  assert.deepEqual([copy.index, copy.value], [0, "list"]);
});

test("a tap chooses: the chosen area glides under the words, and at rest nothing is left of it", () => {
  const { page, root, parts, copy, told, left, isMoving, settle } = open();
  page.click(parts[2]!);
  assert.deepEqual([copy.index, copy.value, told, left()], [2, "details", ["details"], 0]);
  page.frames(4);
  assert.ok(left() > 0 && left() < 160);
  settle();
  assert.deepEqual([isMoving(), page.waiting(), [...(root.style as unknown as { properties: Map<string, string> }).properties.keys()]], [false, 0, []]);
  page.click(parts[2]!);
  settle();
  assert.deepEqual([told, isMoving()], [["details"], false], "the chosen one again is no change");
});

test("one that is caught on its way goes on from there", () => {
  const { page, parts, left, settle, copy, isMoving } = open();
  page.click(parts[2]!);
  page.frames(3);
  const caught = left();
  page.clickOn(parts[1]!, 1);
  assert.equal(left(), caught);
  settle();
  assert.deepEqual([copy.index, isMoving()], [1, false]);
});

test("let go exactly on a place, it is at rest there", () => {
  const { page, root, parts, at, copy, isMoving } = open();
  page.pointer("pointerdown", parts[0]!, at(20));
  page.pointer("pointermove", parts[0]!, at(180));
  page.frames(90);
  page.pointer("pointerup", root, at(180, { buttons: 0 }));
  page.frames(90);
  assert.deepEqual([copy.index, isMoving(), page.waiting()], [2, false, 0]);
});

test("arrow keys choose, and say so as the browser does", () => {
  const { page, inputs, told, copy } = open();
  inputs[0]!.focus();
  page.press("ArrowRight");
  page.press("ArrowRight");
  page.press("ArrowRight");
  page.press("ArrowLeft");
  assert.deepEqual([copy.index, told, page.active], [2, ["grid", "details", "list", "details"], inputs[2]]);
});

test("held, nothing moves until it is dragged or let go", () => {
  const { page, parts, isMoving, settle, told } = open();
  page.pointer("pointerdown", parts[0]!, { clientX: 20 });
  page.frames(30);
  assert.equal(isMoving(), false);
  page.pointer("pointerup", parts[0]!, { buttons: 0 });
  mock.timers.tick(200);
  settle();
  assert.deepEqual([isMoving(), told, page.waiting()], [false, [], 0]);
});

test("dragged, the choice follows the finger, stops at the ends, and lands on the nearest; the click after it chooses nothing", () => {
  for (const pointerType of ["mouse", "touch"]) {
    const { page, root, parts, inputs, at, left, told, copy, settle, isMoving } = open();
    page.pointer("pointerdown", parts[0]!, at(20, { pointerType }));
    page.pointer("pointermove", parts[0]!, at(23, { pointerType }));
    assert.equal(root.captured, undefined, "a shaking hand is no drag");
    page.pointer("pointermove", parts[0]!, at(60, { pointerType }));
    assert.equal(root.captured, 1);
    page.frames(60);
    assert.equal(left(), 40);
    page.pointer("pointermove", root, at(-300, { pointerType }));
    page.frames(60);
    assert.equal(left(), 0);
    page.pointer("pointermove", root, at(900, { pointerType }));
    page.frames(60);
    assert.equal(left(), 160);
    page.pointer("pointermove", root, at(110, { pointerType }));
    page.frames(60);
    assert.deepEqual([left(), told], [90, []], "nothing is chosen before it is let go, also where the finger rests");
    assert.deepEqual(parts.map((part) => part.hasAttribute("data-xpui-under")), [false, true, false], "the word over the plate has its colour");
    assert.ok(isMoving());
    page.pointer("pointerup", root, at(110, { pointerType, buttons: 0 }));
    page.clickOn(parts[2]!, 1);
    assert.deepEqual([copy.index, told, page.active], [1, ["grid"], inputs[1]]);
    mock.timers.tick(200);
    settle();
    assert.ok(!isMoving());
    page.click(parts[2]!);
    assert.equal(copy.index, 2, "the next tap counts again");
  }
});

test("a finger's drag often has no click after it: the next tap counts all the same", () => {
  const { page, root, parts, at, copy } = open();
  page.pointer("pointerdown", parts[0]!, at(20));
  page.pointer("pointermove", parts[0]!, at(110));
  page.pointer("pointerup", root, at(110, { buttons: 0 }));
  mock.timers.tick(1);
  page.clickOn(parts[2]!, 1);
  assert.equal(copy.index, 2);
});

test("a drag that the browser takes away goes back, and one from beside the choice is none", () => {
  const { page, root, parts, at, told, copy, settle, isMoving } = open();
  page.pointer("pointerdown", parts[0]!, at(20));
  page.pointer("pointermove", parts[0]!, at(120));
  page.frames(30);
  page.pointer("pointercancel", root, at(120));
  settle();
  assert.deepEqual([copy.index, told, isMoving()], [0, [], false]);
  page.pointer("pointerdown", parts[1]!, at(120));
  page.pointer("pointermove", parts[1]!, at(200));
  page.frames(30);
  assert.ok(!isMoving());
  page.pointer("pointerup", root, at(200, { buttons: 0 }));
  mock.timers.tick(200);
  settle();
  assert.deepEqual([copy.index, isMoving()], [0, false]);
  root.captured = undefined;
  page.pointer("pointerdown", parts[0]!, at(20, { button: 2 }));
  page.pointer("pointermove", parts[0]!, at(120));
  assert.equal(root.captured, undefined, "the other button of a mouse drags nothing");
});

test("where the page is zoomed the choice stays under the finger", () => {
  const { page, root, parts, at, left } = open();
  const seen = root.getBoundingClientRect.bind(root);
  root.getBoundingClientRect = () => ({ ...seen(), width: 360, height: 66, right: 360, bottom: 66 });
  page.pointer("pointerdown", parts[0]!, at(30));
  page.pointer("pointermove", parts[0]!, at(90));
  page.frames(60);
  assert.equal(left(), 40);
});

test("switched off, nothing is chosen or dragged; with one part off a drag lands beside it", () => {
  const off = open({ disabled: true });
  assert.ok(off.inputs.every(({ disabled }) => disabled));
  off.page.pointer("pointerdown", off.parts[0]!, off.at(20));
  off.page.pointer("pointermove", off.parts[0]!, off.at(120));
  off.page.frames(10);
  assert.deepEqual([off.isMoving(), off.root.captured], [false, undefined]);
  const { page, root, parts, at, copy } = open({}, fakePage(), (text) => text.replace('value="grid"', 'value="grid" disabled=""'));
  page.pointer("pointerdown", parts[0]!, at(20));
  page.pointer("pointermove", parts[0]!, at(105));
  page.pointer("pointerup", root, at(105, { buttons: 0 }));
  assert.equal(copy.index, 2);
});

test("a form that is put back shows its first choice again, and the next movement starts there", () => {
  const { page, form, inputs, parts, copy, settle, left, isMoving } = open();
  page.click(parts[2]!);
  settle();
  form.reset();
  assert.deepEqual([copy.index, isMoving()], [0, false]);
  page.click(parts[1]!);
  assert.equal(left(), 0);
  settle();
  assert.equal(copy.index, 1);
  form.reset();
  inputs[0]!.focus();
  page.press("ArrowLeft");
  assert.deepEqual([copy.index, left()], [2, 0], "from the keyboard too");
});

test("a script chooses without telling anybody, and what isn't there changes nothing", () => {
  const { page, before, copy, told, settle, isMoving } = open();
  before.focus();
  copy.select(1);
  assert.ok(isMoving());
  for (const nowhere of [-1, 3, NaN]) copy.select(nowhere);
  settle();
  assert.deepEqual([copy.index, told, page.active], [1, [], before]);
});

test("without a first choice it waits for one, and shows it at once", () => {
  const { page, parts, copy, isMoving } = open({}, fakePage(), (text) => text.replace(' checked=""', ""));
  assert.deepEqual([copy.index, copy.value], [-1, undefined]);
  page.pointer("pointerdown", parts[1]!);
  assert.ok(!isMoving());
  page.pointer("pointerup", parts[1]!, { buttons: 0 });
  page.clickOn(parts[1]!, 1);
  assert.deepEqual([copy.index, isMoving()], [1, false]);
});

test("with less movement it is there at once", () => {
  const { page, parts, copy, isMoving } = open();
  page.prefersReduced(true);
  page.clickOn(parts[2]!, 1);
  assert.deepEqual([copy.index, isMoving(), page.waiting()], [2, false, 0]);
});

test("two copies on a page each keep their own choice, also after one of them has ended", () => {
  const page = fakePage();
  const [both] = page.read(`<div>${markup({})}${markup({})}</div>`) as [Item];
  page.body.append(both);
  const roots = (both as unknown as { children: [Item, Item] }).children;
  for (const input of roots[0].querySelectorAll("input")) input.checked = false; // as a browser does that reads both
  const copies = roots.map((root) => (lay(root), mount(asRoot(root)))) as [ReturnType<typeof mount>, ReturnType<typeof mount>];
  assert.deepEqual(copies.map(({ index }) => index), [0, 0]);
  page.click(roots[0].querySelectorAll("label")[1]!);
  page.click(roots[1].querySelectorAll("label")[2]!);
  assert.deepEqual(copies.map(({ index }) => index), [1, 2]);
  copies[0].destroy();
  assert.deepEqual(roots.map((root) => root.querySelectorAll("input").findIndex(({ checked }) => checked)), [1, 2]);
});

test("a new width puts it in its place at once", () => {
  const { page, parts, root, isMoving } = open();
  page.click(parts[2]!);
  page.frames(2);
  mock.timers.tick(200);
  for (const [i, part] of parts.entries()) part.box = { left: 50 * i, top: 0, width: 50, height: 44 };
  for (const { told } of page.watching) told([]);
  assert.ok(!isMoving());
  assert.equal(value(root, "left"), "");
});

test("inside another piece it is mounted by that piece, and ends with it", () => {
  const page = fakePage();
  const text = segmentedSwitchMarkup({ label: "Colour", name: "colour", choices: ["Full colour", { name: "Black and white", value: "bw", disabled: true }], index: 0, size: "small", fills: true, className: "xpui-x__colour" }).toString();
  const [around] = page.read(`<div>${text}</div>`) as [Item];
  page.body.append(around);
  const root = around.querySelector(".xpui-segmented-switch")!;
  assert.deepEqual([root.className, root.getAttribute("data-xpui"), root.getAttribute("data-xpui-size"), root.getAttribute("data-xpui-fills")], ["xpui-segmented-switch xpui-x__colour", null, "small", "true"]);
  assert.deepEqual(root.querySelectorAll("input").map((input) => [input.value, input.disabled, input.checked]), [["full colour", false, true], ["bw", true, false]]);
  const life = new AbortController();
  mountSegmentedSwitches(asRoot(around), life.signal);
  assert.ok(root.querySelector(".xpui-segmented-switch__plate"));
  life.abort();
  assert.ok(!root.querySelector(".xpui-segmented-switch__plate"));
});

test("destroy, also on the way or held, puts the markup back and leaves nothing running", () => {
  for (const use of ["none", "held", "dragged", "on its way", "landed"]) {
    const { page, root, parts, copy, at } = open();
    if (use === "held" || use === "dragged") page.pointer("pointerdown", parts[0]!, at(20));
    if (use === "dragged") page.pointer("pointermove", parts[0]!, at(60));
    if (use === "on its way" || use === "landed") page.click(parts[1]!);
    page.frames(use === "landed" ? 200 : 3);
    copy.destroy();
    const chosen = copy.index;
    copy.select(2);
    assert.equal(copy.index, chosen, "an ended copy chooses nothing");
    mock.timers.tick(1000);
    page.frames(2);
    const all = (of: Item): object[] => [of, ...of.inside()].map((one) => [one.localName, one.className, Object.fromEntries([...one.given].filter(([name]) => name !== "class").sort())]);
    assert.deepEqual(all(root), all(page.read(markup({}))[0]!), use);
    assert.deepEqual([[...(root.style as unknown as { properties: Map<string, string> }).properties], page.waiting(), page.watching.size], [[], 0, 0]);
    assert.deepEqual([root, ...root.inside()].flatMap((one) => one.listeners.map(({ type }) => type)), []);
    assert.deepEqual(page.window.listeners.map(({ type }) => type), []);
  }
});

const sheet = readCss(readFileSync(new URL("segmented-switch.css", import.meta.url), "utf8")).declarations;
/** What the stylesheet says for exactly this selector, or inside this at-rule. */
const styled = (selector: string, property: string, within?: RegExp): string | undefined =>
  sheet.findLast((one) => one.property === property && one.rule.prelude.replace(/\s+/g, " ") === selector && (within ? isInside(one.rule, within) : !isInside(one.rule, /./)))?.value;

test("what the stylesheet promises: drawn from what is checked, words on top, the page still scrolls, and no radio button is hidden", () => {
  assert.equal(styled(".xpui-segmented-switch:not([data-xpui-moving]) .xpui-segmented-switch__part:has(:checked)", "background"), "var(--xpui-segmented-switch-chosen)");
  assert.equal(styled(".xpui-segmented-switch", "touch-action"), "pan-y");
  assert.equal(styled(".xpui-segmented-switch", "min-height"), "var(--xpui-segmented-switch-tallest)");
  assert.equal(styled(".xpui-segmented-switch", "--xpui-segmented-switch-tallest"), "var(--xpui-hit)");
  assert.equal(styled('.xpui-segmented-switch[data-xpui-size="small"]', "--xpui-segmented-switch-tallest", /pointer: coarse/), "var(--xpui-hit)");
  assert.deepEqual([styled(".xpui-segmented-switch__name", "z-index"), styled(".xpui-segmented-switch__plate", "z-index")], ["2", undefined]);
  assert.equal(styled(".xpui-segmented-switch", "padding"), "var(--xpui-segmented-switch-in)", "the same room round the plate on every side");
  assert.deepEqual([styled(".xpui-segmented-switch__input", "opacity"), styled(".xpui-segmented-switch__input", "display"), styled(".xpui-segmented-switch__input", "visibility")], ["0", undefined, undefined]);
  assert.equal(styled(".xpui-segmented-switch:has(:focus-visible)", "outline"), "var(--xpui-focus-width) solid var(--xpui-focus)");
  assert.equal(styled(".xpui-segmented-switch[hidden]", "display"), "none");
  assert.equal(styled(".xpui-segmented-switch.xpui-segmented-switch .xpui-segmented-switch__part:has(:checked)", "background", /forced-colors: active/), "Highlight");
});

test("only the moving plate carries the highlight between choices", () => {
  assert.equal(styled(".xpui-segmented-switch__part", "transition"), "color var(--xpui-time-tint) linear");
  assert.equal(styled(".xpui-segmented-switch__part:active", "scale", /no-preference/), undefined);
});

test("the demo chooses the second and the first again, and ends at rest", async () => {
  await checkDemo(demo, () => {
    const { page, copy, look, parts } = open();
    return { page, copy, look, use: () => page.click(parts[1]!) };
  });
});
