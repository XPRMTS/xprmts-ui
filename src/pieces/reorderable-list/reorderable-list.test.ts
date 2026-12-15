import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { edgeSpeed, reordered, shifts, slotAt, travel } from "./order.ts";
import { piece } from "./piece.ts";
import { CHANGE, mount } from "./reorderable-list.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const SHIFT = "--xpui-reorderable-list-shift";
const Y = "--xpui-reorderable-list-y";

/** The list as the piece writes it, with a height for every row: the second to last is the tall one. */
function open(heights: readonly number[] = [44, 44, 72, 44, 44]) {
  const page = fakePage();
  const all = normalizeValues(piece, {} as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  let top = 0;
  root.querySelectorAll(".xpui-reorderable-list__row").forEach((row, i) => {
    row.box = { left: 0, top, width: 300, height: heights[i]! };
    top += heights[i]!;
  });
  const copy = mount(asRoot(root));
  const rows = (): Item[] => root.querySelectorAll(".xpui-reorderable-list__row");
  const sent = (): string[] => root.querySelectorAll('input[type="hidden"]').map((input) => input.value);
  const heard: unknown[] = [];
  root.addEventListener(CHANGE, ((event: CustomEvent) => void heard.push(event.detail)) as never);
  const px = (row: Item, name: string): string => (row.style as unknown as { getPropertyValue(name: string): string }).getPropertyValue(name);
  return { page, root, copy, rows, sent, heard, px };
}

test("the rows part by exactly the height of the one lifted, and the opening is where it lands, whatever the heights", () => {
  const heights = [44, 72, 44, 60, 90];
  const total = heights.reduce((sum, height) => sum + height, 0);
  const natural = heights.map((_, i) => heights.slice(0, i).reduce((sum, height) => sum + height, 0));
  for (let from = 0; from < heights.length; from++) {
    for (let slot = 0; slot < heights.length; slot++) {
      const moves = shifts(heights, from, slot);
      const places = heights.map((height, i) => ({ i, top: natural[i]! + (i === from ? travel(heights, from, slot) : moves[i]!), height }));
      places.sort((a, b) => a.top - b.top);
      assert.equal(places[0]!.top, 0, `${from} to ${slot}`);
      places.forEach((place, i) => i > 0 && assert.equal(place.top, places[i - 1]!.top + places[i - 1]!.height, `${from} to ${slot}: no gap and no overlap`));
      assert.equal(places.at(-1)!.top + places.at(-1)!.height, total);
      assert.deepEqual(places.map(({ i }) => i), reordered(heights.map((_, i) => i), from, slot), `${from} to ${slot}`);
      for (const [i, move] of moves.entries()) assert.ok(i === from || move === 0 || Math.abs(move) === heights[from], "a row makes way by the lifted row's height");
    }
  }
  // its middle decides, against the middle of each row where that lies at rest
  assert.deepEqual([21, 23, 80, 139, 191].map((center) => slotAt([44, 72, 44, 60], 1, center)), [0, 1, 1, 2, 3]);
  assert.deepEqual([edgeSpeed(500, 0, 1000), edgeSpeed(0, 0, 1000), edgeSpeed(1000, 0, 1000), edgeSpeed(1200, 0, 1000)], [0, -1100, 1100, 1100]);
});

test("by keyboard: Space lifts, arrows move, Space drops; the form sends the order shown; Escape brings it back; another row taken halfway lands the first", () => {
  const { page, root, rows, sent, heard, px } = open();
  assert.deepEqual(sent(), ["scan", "layer", "proof", "pack", "send"]);
  rows()[2]!.focus();
  page.press(" ");
  page.press("ArrowUp");
  page.press("ArrowUp");
  page.press("ArrowUp"); // already at the top
  assert.deepEqual([rows().map((row) => px(row, SHIFT)), root.hasAttribute("data-xpui-lifting")], [["72px", "72px", "", "0px", "0px"], true]);
  assert.deepEqual(sent(), ["scan", "layer", "proof", "pack", "send"], "the rows keep their places until it is dropped");
  page.frames(120);
  assert.equal(px(rows()[2]!, Y), "-88px", "it stands in the opening, exactly");
  page.press(" ");
  page.frames(120);
  assert.deepEqual([sent(), heard.length, root.hasAttribute("data-xpui-lifting"), px(rows()[0]!, Y), page.active === rows()[0]], [["proof", "scan", "layer", "pack", "send"], 1, false, "", true]);

  page.press(" ");
  page.press("End");
  page.press("Escape");
  page.frames(120);
  assert.deepEqual([sent(), heard.length], [["proof", "scan", "layer", "pack", "send"], 1], "Escape puts it back");

  page.press(" ");
  page.press("ArrowDown");
  page.press(" "); // let go, and on its way
  rows()[4]!.focus();
  page.press(" "); // the next one is taken before the first one has landed
  assert.deepEqual(sent(), ["scan", "proof", "layer", "pack", "send"]);
  page.press("Escape");
  page.frames(120);
  assert.equal(root.hasAttribute("data-xpui-lifting"), false);
});

test("a press on a button inside a row stays that press, a row follows the hand from the first pixel, and the button sends it to the top", () => {
  const { page, root, rows, copy, sent, heard, px } = open();
  const button = rows()[3]!.querySelector(".xpui-reorderable-list__top")!;
  page.pointer("pointerdown", button);
  assert.equal(root.hasAttribute("data-xpui-lifting"), false);
  page.pointer("pointerup", button, { buttons: 0 });

  page.pointer("pointerdown", rows()[2]!, { clientY: 100 });
  assert.equal(root.hasAttribute("data-xpui-lifting"), true, "taken at once, not after a distance");
  page.pointer("pointermove", rows()[2]!, { clientY: 94 });
  assert.equal(px(rows()[2]!, Y), "-6px");
  page.pointer("pointermove", rows()[2]!, { clientY: 40 });
  assert.deepEqual([px(rows()[2]!, Y), px(rows()[1]!, SHIFT)], ["-60px", "72px"]);
  page.pointer("pointerup", rows()[2]!, { clientY: 40, buttons: 0 });
  page.frames(120);
  assert.deepEqual([sent(), heard.length], [["scan", "proof", "layer", "pack", "send"], 1]);

  button.dispatchEvent(new Event("click", { bubbles: true }));
  page.frames(120);
  assert.deepEqual([sent(), heard.length], [["pack", "scan", "proof", "layer", "send"], 2]);
  button.dispatchEvent(new Event("click", { bubbles: true })); // it is first already
  page.frames(120);
  assert.deepEqual([sent(), heard.length], [["pack", "scan", "proof", "layer", "send"], 2]);
  copy.reset();
  assert.deepEqual(sent(), ["scan", "layer", "proof", "pack", "send"], "back as it was written");
});

test("pressed by keyboard, the focus of \"To top\" stays with the row that went to the top", () => {
  const { page, rows, sent } = open();
  const row = rows()[3]!;
  const button = row.querySelector(".xpui-reorderable-list__top")!;
  button.focus();
  button.dispatchEvent(new Event("click", { bubbles: true }));
  page.frames(120);
  assert.deepEqual([sent()[0], page.active === row], ["pack", true]);
});

test("what the form sends, what the list shows and what the page is told are the same, also after a drag that began on a button and after a reset", () => {
  const { page, root, rows, copy, sent, heard } = open();
  const told = (): string[] => (heard.at(-1) as { order: string[] } | undefined)?.order ?? [];
  const button = rows()[0]!.querySelector(".xpui-reorderable-list__top")!;
  page.pointer("pointerdown", button, { clientY: 20 });
  page.pointer("pointermove", button, { clientY: 23 });
  assert.equal(root.hasAttribute("data-xpui-lifting"), false, "a few pixels on a button are still a press");
  page.pointer("pointermove", button, { clientY: 20 + 140 });
  assert.equal(root.hasAttribute("data-xpui-lifting"), true, "a drag from a button takes the row, plainly");
  assert.equal(rows()[0]!.hasAttribute("data-xpui-lifted"), true);
  page.pointer("pointerup", rows()[0]!, { clientY: 20 + 140, buttons: 0 });
  page.frames(120);
  assert.deepEqual([sent(), told()], [["layer", "proof", "scan", "pack", "send"], ["layer", "proof", "scan", "pack", "send"]]);
  copy.reset();
  assert.deepEqual([sent(), told()], [["scan", "layer", "proof", "pack", "send"], ["scan", "layer", "proof", "pack", "send"]]);
  assert.equal(heard.length, 2);
});

test("its demo can be stopped anywhere, and leaves the rows as they were", async () => {
  await checkDemo(demo, () => {
    const { page, root, copy, rows, sent, px } = open();
    const look = (): unknown => [sent(), rows().map((row) => [px(row, SHIFT), px(row, Y)]), root.hasAttribute("data-xpui-lifting")];
    return { page, copy, look, use: () => void root.dispatchEvent(new CustomEvent(CHANGE, { detail: { from: 0, to: 1, order: ["layer", "scan"] } })) };
  });
});
