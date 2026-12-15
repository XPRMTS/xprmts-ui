import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../dialog/fake-page.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { CHANGE, mount } from "./filter-toolbar.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open() {
  const page = fakePage();
  const all = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const selects = root.querySelectorAll(".xpui-form-field__control");
  // the browser shows the line that is marked selected, and has a verdict on the value
  for (const select of selects) Object.assign(select, { value: `Any ${select.getAttribute("name")}`, validity: { valid: true, valueMissing: false } });
  const copy = mount(asRoot(root));
  const pass = (ms: number): void => {
    for (let at = 0; at < ms; at += 20) (mock.timers.tick(20), page.frames(1, 20));
  };
  const at = (name: string): Item => selects.find((select) => select.getAttribute("name") === name)!;
  /** What a hand does: the select says another line, and the browser's own `change` comes. */
  const choose = (name: string, value: string): void => {
    at(name).value = value;
    at(name).dispatchEvent(new Event("change", { bubbles: true }));
  };
  const clear = root.querySelector(".xpui-filter-toolbar__clear")!;
  return {
    page, root, copy, pass, choose, clear,
    titles: (): string[] => root.querySelectorAll(".xpui-filter-toolbar__item").filter((item) => !item.hasAttribute("data-xpui-out")).map((item) => item.querySelector(".xpui-filter-toolbar__title")!.textContent),
    activeFilters: (): string[] => root.querySelectorAll(".xpui-filter-toolbar__filter").filter((one) => one.hasAttribute("data-xpui-on")).map((one) => one.querySelector(".xpui-form-field__control")!.getAttribute("name")!),
    said: (): string => root.querySelector(".xpui-filter-toolbar__count")!.textContent,
    region: (): string[] => [...page.document.inside()].find((one) => one.hasAttribute("data-xpui-region"))?.nodes.map((line) => (line as Item).textContent) ?? [],
  };
}

test("a filter that is on keeps what fits all of them, shows its active state, and one press of Clear all takes every filter away", () => {
  const { choose, clear, activeFilters, page, said, titles, root } = open();
  assert.deepEqual([titles().length, said(), activeFilters(), clear.hasAttribute("disabled")], [8, "8 results", [], true], "as the server wrote it: nothing is on, so there is nothing to clear");
  const told: string[] = [];
  root.addEventListener(CHANGE, (({ detail }: CustomEvent) => told.push(`${detail.count} ${JSON.stringify(detail.filters)}`)) as never);
  choose("status", "Review");
  assert.deepEqual([titles().length, said(), activeFilters(), clear.hasAttribute("disabled")], [3, "3 results", ["status"], false]);
  choose("type", "Collage");
  choose("date", "Earlier");
  assert.deepEqual([titles(), said(), activeFilters()], [["Fold-out garden plate"], "1 result", ["status", "type", "date"]]);
  choose("date", "This month");
  assert.deepEqual([said(), titles().length], ["No results", 0], "filters add up, and none left is said in words");
  choose("status", "Any status");
  assert.deepEqual([said(), activeFilters()], ["1 result", ["type", "date"]], "the first line of a filter turns only that one off");
  page.click(clear);
  assert.deepEqual([titles().length, said(), activeFilters(), clear.hasAttribute("disabled"), page.active === root.querySelector(".xpui-filter-toolbar__choice")], [8, "8 results", [], true, true], "all gone with one press, and the keyboard stays in the toolbar");
  assert.deepEqual(told.map((line) => line.split(" ")[0]), ["3", "2", "1", "0", "1", "8"], "each change is told once, and the last one says no filter is on");
  assert.equal(told.at(-1), "8 {}");
});

test("a screen reader hears each change of the count once, and what the page or the demo changes quietly says nothing", async () => {
  const { choose, copy, pass, region } = open();
  choose("status", "Draft");
  choose("type", "Collage");
  pass(1000);
  assert.deepEqual(region(), ["2 results", "1 result"], "each change in order, politely");
  assert.equal(region().at(-1), "1 result");
  const before = region().length;
  copy.set("date", "Nowhere");
  copy.set("nothing", "Draft");
  copy.set("date", "This week", { say: false });
  copy.clear({ say: false });
  pass(1500);
  assert.equal(region().length, before, "an unknown line or filter changes nothing, and a quiet change says nothing");
  await checkDemo(demo, () => {
    const { page, copy, titles, activeFilters, said, choose } = open();
    return { page, copy: copy as never, use: () => choose("status", "Draft"), look: () => [titles(), activeFilters(), said()] };
  });
});

test("without a script every row stands and the first line of each filter is chosen, and destroy puts the markup back", () => {
  const { root, copy, choose, titles, activeFilters, said, clear } = open();
  assert.match(root.querySelector(".xpui-filter-toolbar__bar")!.getAttribute("role")!, /group/);
  choose("type", "Print");
  assert.deepEqual([titles().length, activeFilters()], [2, ["type"]]);
  copy.destroy();
  assert.deepEqual([titles().length, activeFilters(), said(), clear.hasAttribute("disabled")], [8, [], "8 results", true], "rows and activeFilters as written, and the count as the server wrote it");
});

test("the status buttons and the empty list keep the other matching filters", () => {
  const { page, root, copy, choose, activeFilters, titles } = open();
  const review = root.querySelectorAll(".xpui-filter-toolbar__choice")[2]!;
  const relax = root.querySelector(".xpui-filter-toolbar__relax")!;
  const empty = root.querySelector(".xpui-filter-toolbar__empty")!;
  page.click(review);
  assert.equal(review.getAttribute("aria-pressed"), "true");
  choose("type", "Collage");
  choose("date", "This month");
  assert.equal(empty.hasAttribute("hidden"), false);
  assert.equal(relax.textContent, "Clear date · 2 results");
  page.click(relax);
  assert.deepEqual(activeFilters(), ["status", "type"]);
  assert.deepEqual(titles(), ["Paper skyline, night", "Fold-out garden plate"]);
  assert.equal(empty.hasAttribute("hidden"), true);
  copy.clear();
  assert.equal(review.getAttribute("aria-pressed"), "false");
  copy.destroy();
  assert.equal(root.querySelector(".xpui-filter-toolbar__choices")!.hasAttribute("hidden"), true);
  assert.equal(root.querySelector(".xpui-filter-toolbar__filter")!.hasAttribute("hidden"), false);
});

test("the status highlight tracks unequal widths, keyboard changes, a new row and reset", () => {
  const { page, root, copy, titles } = open();
  const row = root.querySelector(".xpui-filter-toolbar__choices")!;
  const keys = row.querySelectorAll(".xpui-filter-toolbar__choice");
  const position = () => ["x", "y", "width", "height"].map(name => asRoot(row).style.getPropertyValue("--xpui-choice-" + name));
  keys[0]!.box = { left: 4, top: 4, width: 52, height: 36 };
  keys[1]!.box = { left: 60, top: 4, width: 68, height: 36 };
  keys[2]!.box = { left: 132, top: 4, width: 83, height: 36 };
  keys[3]!.box = { left: 219, top: 4, width: 100, height: 36 };
  page.click(keys[1]!);
  assert.deepEqual(position(), ["60px", "4px", "68px", "36px"]);
  assert.equal(titles().length, 2);
  page.press("End");
  assert.equal(page.active, keys[3]);
  assert.deepEqual(position(), ["219px", "4px", "100px", "36px"]);
  assert.equal(titles().length, 3);
  page.press("ArrowRight");
  assert.equal(page.active, keys[0]);
  assert.equal(titles().length, 8);
  keys.forEach((key, i) => { key.box = { left: 4 + 104 * (i % 2), top: 4 + 48 * Math.floor(i / 2), width: 100, height: 44 }; });
  page.press("ArrowDown");
  assert.deepEqual(position(), ["4px", "52px", "100px", "44px"]);
  copy.set("status", "Draft");
  assert.deepEqual(position(), ["108px", "4px", "100px", "44px"]);
  copy.clear();
  assert.deepEqual(position(), ["4px", "4px", "100px", "44px"]);
  copy.destroy();
  assert.equal(row.hasAttribute("data-xpui-track"), false);
  assert.deepEqual(position(), ["", "", "", ""]);
});
