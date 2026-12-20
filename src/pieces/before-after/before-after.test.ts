import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { CHANGE, mount } from "./before-after.ts";
import { demo } from "./demo.ts";
import { beyond, blade, clamp, lean, nearness, offsetAt, onPixel, percentOf, trail, wordsFor } from "./edge.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(scene = "card") {
  const page = fakePage();
  const all = normalizeValues(piece, { scene } as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const stage = root.querySelector(".xpui-before-after__stage")!;
  root.querySelector(".xpui-before-after__sheets")!.box = { left: 100, top: 0, width: 400, height: 380 };
  const range = root.querySelector(".xpui-before-after__range")!;
  const copy = mount(asRoot(root));
  const changes: number[] = [];
  root.addEventListener(CHANGE, ((event: CustomEvent) => void changes.push(event.detail.percent)) as never);
  const over = root.querySelector(".xpui-before-after__over")!;
  /** Where the edge stands: the left inset of the second version. */
  const x = (): string => {
    const clip = (over.style as unknown as { getPropertyValue(name: string): string }).getPropertyValue("clip-path");
    const cut = clip.match(/^inset\(-2px -2px -2px ([-\d.]+)px\)/);
    return cut ? clamp(Number(cut[1]), 0, 400) + "px" : "";
  };
  return { page, root, stage, range, copy, changes, x, sheets: [...root.querySelectorAll(".xpui-before-after__sheet")] };
}

test("the keyboard moves the real range, the edge follows it and lands on a whole pixel, the range says it in words, and the numbers behind are right", () => {
  assert.deepEqual([clamp(-1), clamp(2), clamp(NaN), percentOf(0.504), percentOf(1.4)], [0, 1, 0, 50, 100]);
  assert.deepEqual([onPixel(10.4, 1), onPixel(10.4, 2), onPixel(10.26, 2), onPixel(10.4, 1, 0.5)], [10, 10.5, 10.5, 10.5]);
  assert.deepEqual([nearness(0), nearness(-22), nearness(53), nearness(84), nearness(500)], [1, 1, 0.5, 0, 0]);
  // near the hand the edge reaches it, and being carried or not looks the same there; a hand far ahead is never far from its edge
  assert.deepEqual([lean(20), lean(-22), lean(300), trail(20), trail(-22)], [20, -22, 0, 20, -22]);
  assert.ok(trail(5000) <= 64 && trail(-5000) >= -64 && trail(40) > 35);
  assert.equal(wordsFor(30, "Light", "dark"), "Light 30 percent, dark 70 percent");
  // at rest the edge is exactly one pixel wide from top to bottom, and the border of the two versions is its left side
  const across = (path: string): number[] => [...new Set([...path.matchAll(/([-\d.]+) [-\d.]+/g)].map(([, x]) => Number(x)))].sort((a, b) => a - b);
  assert.deepEqual(across(blade(100, 50, 0, 0, 300)), [100, 101]);
  assert.deepEqual(across(beyond(100, 50, 0, 400, 300)), [100, 409]);
  assert.deepEqual(across(blade(100, 50, 20, 1, 300)), [100, 101, 117, 124]);
  const { page, range, copy, changes, x } = open();
  page.frames(60);
  assert.deepEqual([x(), range.getAttribute("aria-valuetext")], ["200px", "Light 50 percent, dark 50 percent"]);
  range.value = "75";
  range.dispatchEvent(new Event("input", { bubbles: true }));
  page.frames(2000);
  assert.deepEqual([x(), copy.value(), changes, range.getAttribute("aria-valuetext")], ["300px", 0.75, [75], "Light 75 percent, dark 25 percent"]);
  copy.set(2); // never past the box
  page.frames(2000);
  assert.deepEqual([x(), range.value], ["400px", "100"]);
});

test("both halves work as one thing, and a press let go halfway leaves the edge where it is", () => {
  const { page, stage, copy, changes, x, sheets } = open();
  const [lightSwitch, darkSwitch] = sheets.map((sheet) => sheet.querySelector(".xpui-switch__input")!) as [Item, Item];
  // turning the switch in the light half presses the dark one (the fake page does not turn a switch by a click)
  let presses = 0;
  Object.assign(darkSwitch, { checked: true, click: () => void presses++ });
  Object.assign(lightSwitch, { checked: false });
  lightSwitch.dispatchEvent(new Event("change", { bubbles: true }));
  assert.equal(presses, 1);

  // a press near the edge (it stands at 200 of 400, the box begins at 100) and a move to 340, then the pointer is lost
  page.pointer("pointerdown", stage, { clientX: 300 });
  assert.equal(stage.hasAttribute("data-xpui-dragged"), true);
  page.pointer("pointermove", stage, { clientX: 440 });
  page.frames(2000);
  assert.equal(x(), "340px");
  page.pointer("pointercancel", stage, { clientX: 440, buttons: 0 });
  page.frames(2000);
  assert.deepEqual([x(), stage.hasAttribute("data-xpui-dragged"), copy.value(), changes.at(-1)], ["340px", false, 0.85, 85]);
  // a press on the bare ground far from the edge brings the edge there, and the hand does not mark words
  page.pointer("pointerdown", sheets[0]!, { clientX: 140 });
  page.pointer("pointerup", sheets[0]!, { clientX: 140, buttons: 0 });
  page.frames(2000);
  assert.equal(x(), "40px");
  assert.equal(copy.value(), 0.1);
});

test("a press on a button right under the edge is the button's, until the hand moves sideways", () => {
  const { page, root, stage, copy, changes, x } = open();
  const save = root.querySelector(".xpui-before-after__save")!;
  // the edge stands at 200 of 400, the box begins at 100
  page.pointer("pointerdown", save, { clientX: 306 });
  page.pointer("pointerup", save, { clientX: 306, buttons: 0 });
  page.frames(2000);
  assert.deepEqual([x(), changes, stage.hasAttribute("data-xpui-dragged")], ["200px", [], false]);
  page.pointer("pointerdown", save, { clientX: 306 });
  page.pointer("pointermove", save, { clientX: 340 });
  assert.equal(stage.hasAttribute("data-xpui-dragged"), true);
  page.pointer("pointerup", stage, { clientX: 340, buttons: 0 });
  page.frames(2000);
  assert.deepEqual([x(), copy.value(), changes], ["240px", 0.6, [60]]);
});

test("a finger that grips the edge keeps it when the child it first touched loses its capture, and its pen is the same", () => {
  for (const pointerType of ["touch", "pen"]) {
    const { page, stage, copy, changes, x, sheets } = open();
    const child = sheets[0]!;
    // a browser captures a touch to the child first touched; holding the edge moves it to the stage, and the child hears it end
    stage.setPointerCapture = () => void child.dispatchEvent(Object.assign(new Event("lostpointercapture", { bubbles: true }), { pointerId: 1, pointerType }));
    // the edge stands at 200 of 400, the box begins at 100
    page.pointer("pointerdown", child, { pointerType, clientX: 300, buttons: 1 });
    page.pointer("pointermove", child, { pointerType, clientX: 312, buttons: 1 });
    assert.equal(stage.hasAttribute("data-xpui-dragged"), true);
    page.pointer("pointermove", stage, { pointerType, clientX: 440, buttons: 1 });
    page.frames(2000);
    assert.deepEqual([x(), stage.hasAttribute("data-xpui-dragged")], ["340px", true]);
    // the stage's own capture ending is the end of the hold
    stage.dispatchEvent(Object.assign(new Event("lostpointercapture", { bubbles: true }), { pointerId: 1, pointerType }));
    page.frames(2000);
    assert.deepEqual([x(), stage.hasAttribute("data-xpui-dragged"), copy.value(), changes.at(-1)], ["340px", false, 0.85, 85]);
  }
});

test("what the edge says reaches the page: the change event bubbles to the document", () => {
  const { page, range } = open();
  const heard: number[] = [];
  page.document.addEventListener(CHANGE, ((event: CustomEvent) => void heard.push(event.detail.percent)) as never);
  range.value = "30";
  range.dispatchEvent(new Event("input", { bubbles: true }));
  assert.deepEqual(heard, [30]);
});

test("its demo can be stopped anywhere, and leaves the edge in the middle", async () => {
  await checkDemo(demo, () => {
    const { page, copy, x, range } = open();
    return {
      page,
      copy,
      look: () => [copy.value(), range.value, x()],
      use: () => {
        range.value = "80";
        range.dispatchEvent(new Event("input", { bubbles: true }));
      },
    };
  });
});

test("the lake can be compared with the three stops or by moving the keyboard slider", () => {
  const { page, range, root, changes, x } = open("lake");
  assert.equal(root.querySelectorAll(".xpui-before-after__lake").length, 2);
  assert.equal(range.getAttribute("aria-valuetext"), "Day 50 percent, night 50 percent");
  for (const [name, value] of [["day", 100], ["night", 0], ["half", 50]] as const) {
    const button = root.querySelector(".xpui-before-after__" + name)!;
    button.dispatchEvent(new Event("click", { bubbles: true }));
    page.frames(1500);
    assert.equal(button.getAttribute("aria-pressed"), "true");
    assert.equal(range.value, String(value));
    assert.equal(x(), value * 4 + "px");
  }
  assert.deepEqual(changes, [100, 0, 50]);
  range.value = "63";
  range.dispatchEvent(new Event("input", { bubbles: true }));
  assert.equal(range.getAttribute("aria-valuetext"), "Day 63 percent, night 37 percent");
});

test("the handle follows the curved seam at its own height", () => {
  assert.equal(offsetAt(0, 18), 18);
  assert.equal(offsetAt(52, 18), 9);
  assert.equal(offsetAt(-52, -18), -9);
  assert.equal(offsetAt(104, 18), 0);
});
