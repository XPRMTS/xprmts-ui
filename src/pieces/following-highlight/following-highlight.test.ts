import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { mount } from "./following-highlight.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** Four links in a row, 100 wide, and four in a list, 44 high. */
function open() {
  const page = fakePage();
  const all = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const [row, list] = root.querySelectorAll(".xpui-following-highlight__group") as [Item, Item];
  const [across, down] = [row, list].map((group) => group.querySelectorAll("a"));
  across!.forEach((link, i) => (link.box = { left: i * 100, top: 0, width: 100, height: 44 }));
  down!.forEach((link, i) => (link.box = { left: 0, top: i * 44, width: 300, height: 44 }));
  const copy = mount(asRoot(root));
  const plate = (group: Item): Item => group.querySelector(".xpui-following-highlight__plate")!;
  const where = (group: Item): string[] => ["x", "y", "w", "h"].map((name) => (plate(group).style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-following-highlight-${name}`));
  const look = () => [row, list].map((group) => (group.hasAttribute("data-xpui-lit") ? where(group) : "out"));
  const frames = (count = 90): void => page.frames(count, 16);
  return { page, copy, row, list, across: across!, down: down!, plate, where, look, frames, lit: (group: Item) => group.hasAttribute("data-xpui-lit") };
}

test("the pointer lights the link under it, glides to the next one and ends exactly on it, and leaving puts it out softly", () => {
  const { page, row, across, where, frames, lit } = open();
  assert.deepEqual([lit(row), row.hasAttribute("data-xpui-following")], [false, true]);
  page.pointer("pointerover", across[1]!);
  assert.deepEqual([lit(row), where(row)], [true, ["100px", "0px", "100px", "44px"]]); // the first one lights where it is, nothing swoops in
  page.pointer("pointerover", across[3]!);
  frames(3);
  const [mid] = where(row);
  assert.ok(parseFloat(mid!) > 100 && parseFloat(mid!) < 300, `on its way: ${mid}`);
  frames();
  assert.deepEqual(where(row), ["300px", "0px", "100px", "44px"]);
  page.pointer("pointerleave", row);
  assert.deepEqual([lit(row), where(row)[0]], [false, "300px"]); // the plate stays where it was while it fades
  page.pointer("pointerover", across[0]!, { pointerType: "touch" });
  assert.equal(lit(row), false, "a finger lights nothing");
});

test("the keyboard moves it too, and it goes back to the key when the pointer leaves", () => {
  const { page, row, list, across, down, where, frames, lit } = open();
  page.click(across[0]!);
  assert.equal(lit(row), false, "a focus from the mouse is not the key");
  page.press("Tab");
  page.press("Tab");
  frames();
  assert.deepEqual([lit(row), where(row)[0]], [true, "200px"]);
  page.pointer("pointerover", across[0]!);
  frames();
  assert.equal(where(row)[0], "0px");
  page.pointer("pointerleave", row);
  frames();
  assert.deepEqual([lit(row), where(row)[0]], [true, "200px"]);
  down[1]!.focus(); // by Tab, the way it came
  assert.deepEqual([lit(row), lit(list), where(list)[1]], [false, true, "44px"]); // the first group lets go when the focus has left it
});

test("the demo's light visits both groups and ends dark", () =>
  checkDemo(demo, () => {
    const { page, copy, look } = open();
    return { page, copy, look };
  }));
