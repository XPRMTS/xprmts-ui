import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, type Item } from "../dialog/fake-page.ts";
import { mount } from "./button-group.ts";
import { acts, demo } from "./demo.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** Without the buttons' own light and press: those are tested at the button. */
function open(type: string, pressed: object) {
  const page = openPage();
  const root = Object.assign(page.add(), { querySelectorAll: () => [] });
  const target = Object.assign(page.add({}, root), pressed);
  return { page, copy: mount(asRoot(root)), look: () => "", use: () => void root.dispatchEvent(Object.defineProperty(new Event(type), "target", { value: target })) };
}

test("the lines people copy hear what was chosen, and which button was pressed", async () => {
  await checkDemo(demo, () => open("change", { value: "Week" }));
  await checkDemo(acts, () => open("click", { closest: () => ({ textContent: "Cut" }) }));
});

/** Day and Week side by side, 60 and 80 wide, and Month alone in a second row. */
const PLACES = [[4, 4, 60], [64, 4, 80], [4, 44, 140]] as const;
const markup = (): string => {
  const values = normalizeValues(piece, {} as never);
  return piece.markup(attributes(rootAttributes(piece, values)), values).toString();
};
function choosing() {
  const page = fakePage();
  const [form] = page.read(`<form>${markup()}</form>`) as [Item];
  page.body.append(form);
  const root = (form as unknown as { children: [Item] }).children[0];
  root.box = { left: 0, top: 0, width: 148, height: 88 };
  const parts = root.querySelectorAll(".xpui-button-group__choice");
  for (const [i, [left, top, width]] of PLACES.entries()) parts[i]!.box = { left, top, width, height: 40 };
  const copy = mount(asRoot(root));
  const edges = (): number[] => ["left", "right", "top", "bottom"].map((name) => parseFloat((root.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-button-group-${name}`)));
  return { page, form, root, parts, copy, edges, isMoving: () => root.hasAttribute("data-xpui-moving"), words: () => root.querySelectorAll(".xpui-button-group__word").map(({ textContent }) => textContent) };
}

test("the mark lies down where it was, glides in both directions, and at rest the stylesheet draws it alone", () => {
  const { page, root, parts, edges, isMoving, words } = choosing();
  assert.deepEqual([isMoving(), words()], [false, []]);
  page.click(parts[2]!);
  assert.deepEqual([edges(), words()], [[64, 144, 4, 44], ["Day", "Week", "Month"]], "over the old one, with all the words on it");
  page.frames(4);
  const [left, , top] = edges() as [number, number, number];
  assert.ok(left > 4 && left < 64 && top > 4 && top < 44);
  page.frames(200);
  assert.deepEqual(words(), []);
  assert.deepEqual([isMoving(), page.waiting(), [...(root.style as unknown as { properties: Map<string, string> }).properties.keys()]], [false, 0, []]);
});

test("pressed again on its way it turns round from where it is", () => {
  const { page, parts, edges, isMoving } = choosing();
  page.click(parts[0]!);
  page.frames(5);
  const [before] = edges() as [number];
  page.click(parts[1]!);
  assert.equal(edges()[0], before);
  page.frames(200);
  assert.equal(isMoving(), false);
});

test("with less movement it is there at once, and a form that is put back needs nothing from here", () => {
  const { page, form, parts, isMoving } = choosing();
  page.prefersReduced(true);
  page.clickOn(parts[0]!, 1);
  assert.deepEqual([isMoving(), page.waiting()], [false, 0]);
  form.reset();
  assert.equal(isMoving(), false);
});

test("ended on its way, nothing is left of it", () => {
  const { page, root, parts, copy } = choosing();
  page.click(parts[0]!);
  page.frames(3);
  copy.destroy();
  page.frames(2);
  assert.deepEqual([root.hasAttribute("data-xpui-moving"), root.querySelectorAll(".xpui-button-group__plate").length, page.waiting(), page.watching.size], [false, 0, 0, 0]);
});

test("a choice the page has hidden since has no copy on the plate, so the words on it stand where the real ones stand", () => {
  const { page, parts, words } = choosing();
  parts[0]!.box = { ...parts[0]!.box, width: 0 };
  page.click(parts[2]!);
  assert.deepEqual(words(), ["Week", "Month"]);
});

test("put back on its way, it turns round from where it is and never reaches the choice that no longer counts", () => {
  const { page, form, parts, edges, isMoving } = choosing();
  page.click(parts[2]!);
  page.frames(4);
  form.reset();
  const lefts: number[] = [];
  for (let i = 0; i < 120; i++) {
    page.frames(1);
    if (isMoving()) lefts.push(edges()[0]!);
  }
  assert.ok(Math.min(...lefts) > 10, `went down to ${Math.min(...lefts)}`);
  assert.deepEqual([isMoving(), page.waiting()], [false, 0]);
});
