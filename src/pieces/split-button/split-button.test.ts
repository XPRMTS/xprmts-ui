import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { events, mount } from "./split-button.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open() {
  const page = fakePage();
  const values = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  page.body.append(root);
  const at = (name: string): Item => root.querySelector(`.xpui-split-button__${name}`)!;
  for (const word of at("sizer").children as unknown as Item[]) word.box = { ...word.box, height: 18 };
  const copy = mount(asRoot(root));
  const acts: string[] = [];
  root.addEventListener(events.act, (({ detail }: CustomEvent) => acts.push(detail.value)) as never);
  const ways = (): Item[] => root.querySelectorAll(".xpui-split-button__way");
  const height = (): number => parseFloat((at("surface").style as unknown as { height: string }).height || "40");
  return {
    page, root, copy, acts, ways, height, main: at("main"), more: at("more"),
    rows: (): string => ways().map((way) => way.getAttribute("data-xpui-value")).join(),
    word: (): string => at("word").textContent,
    said: (): string => at("said").textContent,
    full: (): string => (root.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-split-button-full") || "0",
  };
}

test("the block closes round what is chosen: done at once and once, its row is the button, and the one before takes its place", () => {
  const { page, copy, acts, more, rows, word, main, height, full } = open();
  assert.equal(rows(), "copy,draft,close");
  more.focus();
  page.press("Enter");
  page.frames(60);
  assert.deepEqual([height(), more.getAttribute("aria-expanded")], [166, "true"], "four rows of 40, and 6 between the first and the others");
  page.press("ArrowDown");
  page.press("Enter");
  assert.deepEqual([acts.join(), copy.value(), word()], ["draft", "draft", "Save"]);
  main.click();
  copy.done(); // so fast that the block is not closed yet
  assert.deepEqual([acts.length, main.getAttribute("data-xpui-state")], [1, null], "a press on the way does not do it twice");
  let last = height();
  for (let i = 0; i < 60; i++) {
    page.frames(1);
    assert.ok(height() <= last, "it only closes");
    last = height();
  }
  assert.deepEqual([word(), rows(), main.getAttribute("data-xpui-state"), full(), height()], ["Save as draft", "copy,save,close", "done", "0", 40]);
});

test("while one is under way no other can be chosen, and the colour goes into the line when the work takes long", () => {
  const { page, copy, more, main, acts, ways, said, full } = open();
  main.click();
  copy.setWorking(true);
  page.click(more);
  page.frames(60);
  assert.equal(ways()[1]!.getAttribute("aria-disabled"), "true", "it looks it");
  page.click(ways()[1]!);
  assert.deepEqual([acts.join(), copy.value()], ["save", "save"]);
  copy.fail();
  assert.deepEqual([said(), ways()[1]!.getAttribute("aria-disabled")], ["Try again", null]);
  page.click(ways()[1]!);
  copy.setWorking(true);
  page.frames(60);
  assert.deepEqual([acts.join(), main.getAttribute("data-xpui-state") === "failed", full()], ["save,draft", false, "1"]);
  mock.timers.tick(1500);
  page.frames(60);
  assert.equal(full(), "0");
  copy.done();
  assert.deepEqual([said(), main.getAttribute("data-xpui-state")], ["Draft saved", "done"]);
});

test("turned round halfway it goes on from where it is; with less movement it is there at once; taken down, all is as it was", () => {
  const { page, root, copy, more, ways, word, rows, height, acts } = open();
  page.click(more);
  page.frames(6);
  const there = height();
  assert.ok(there > 40 && there < 166);
  page.click(more);
  page.frames(1);
  assert.ok(Math.abs(height() - there) < 20, "no jump");
  page.frames(60);
  assert.equal(height(), 40);
  page.prefersReduced(true);
  page.click(more);
  page.click(ways()[0]!);
  assert.deepEqual([word(), acts.join(), rows()], ["Save a copy", "copy", "save,draft,close"]);
  copy.destroy();
  assert.deepEqual([root.querySelector(".xpui-split-button__plate"), root.querySelector("[popover]"), more.getAttribute("aria-expanded")], [null, null, "false"]);
});

test("its demo can be stopped anywhere, and leaves the button at rest", () =>
  checkDemo(demo, () => {
    const { page, copy, main, word, said } = open();
    const state = (): string | null => main.getAttribute("data-xpui-state");
    const breath = (): string => (main.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-button-breath") || "0";
    return { page, copy, look: () => [word(), state(), main.getAttribute("aria-busy"), state() === "done" || breath()], use: () => main.click(), speaks: said };
  }));
