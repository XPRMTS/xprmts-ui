import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { demo } from "./demo.ts";
import { mount, READ } from "./list-row.ts";
import { listRows } from "./markup.ts";

test("the lines that people copy hear which row was read", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  await checkDemo(demo, () => {
    const page = openPage();
    const root = Object.assign(page.add(), { querySelectorAll: () => [] });
    return { page, copy: mount(asRoot(root)), use: () => root.dispatchEvent(new CustomEvent(READ, { detail: { row: 1 } })), look: () => "" };
  });
  mock.timers.reset();
});

type Box = Item & { checked: boolean; disabled: boolean };

/** Rows that can be chosen, each 50 high. The fake page has no boxes that tick, so they do it here as a browser does. */
function choosing(count: number, off: readonly number[] = []) {
  const page = fakePage();
  const rows = Array.from({ length: count }, (_, i) => ({ title: `Row ${i}`, choose: { value: String(i), ...(off.includes(i) && { disabled: true }) } }));
  const [root] = page.read(`<ul class="xpui-list-row">${listRows(rows)}</ul>`) as [Item];
  page.body.append(root);
  const boxes = root.querySelectorAll("input") as Box[];
  const told: number[] = [];
  for (const [i, box] of boxes.entries()) {
    Object.defineProperty(box, "disabled", { get: () => box.hasAttribute("disabled") });
    Object.assign(box, { checked: false, click: () => {
      box.checked = !box.checked;
      told.push(i);
      box.dispatchEvent(new Event("change", { bubbles: true }));
    } });
    box.closest(".xpui-list-row__row")!.box = { left: 0, top: 6 + i * 50, width: 300, height: 50 };
  }
  const copy = mount(asRoot(root));
  const own = root.querySelector(".xpui-list-row__range");
  const label = (i: number): Item => boxes[i]!.closest("label")!;
  /** A press on a row: without Shift the label passes it on by itself. */
  const press = (i: number, shiftKey = false): void => {
    const event = Object.assign(new Event("click", { bubbles: true, cancelable: true }), { shiftKey });
    label(i).dispatchEvent(event);
    if (!event.defaultPrevented) boxes[i]!.click();
  };
  return {
    page, root, boxes, copy, told, press,
    over: (i: number, shiftKey = true) => page.pointer("pointermove", label(i), { shiftKey }),
    on: () => boxes.flatMap((box, i) => (box.checked ? [i] : [])),
    bracket: () => (own!.hasAttribute("data-xpui-shows") ? [own!.querySelector(".xpui-list-row__count")!.textContent, ...["from", "long"].map((name) => (own!.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-list-row-${name}`))] : []),
    says: () => own!.querySelector(".xpui-list-row__state")!.textContent,
  };
}

test("with Shift held the bracket says which rows the next press takes, and the press takes exactly those", () => {
  const { press, over, on, bracket, says, told } = choosing(6);
  press(1);
  over(4, false);
  assert.deepEqual(bracket(), []);
  over(4);
  assert.deepEqual(bracket(), ["4", "81px", "150px"]);
  over(3);
  assert.deepEqual(bracket(), ["3", "81px", "100px"]);
  over(0); // the other way, above the first one
  assert.deepEqual(bracket(), ["2", "31px", "50px"]);
  over(4);
  told.length = 0;
  press(4, true);
  assert.deepEqual([on(), told], [[1, 2, 3, 4], [2, 3, 4]]); // each one that changes tells the page itself
  assert.deepEqual([bracket(), says()], [[], "4 of 6 chosen"]);
});

test("the rows get what the last one has, and a box that is off is left out and not counted", () => {
  const { press, over, on, bracket } = choosing(6, [2]);
  press(0);
  press(5, true);
  assert.deepEqual(on(), [0, 1, 3, 4, 5]);
  press(4); // off again
  over(1);
  assert.equal(bracket()[0], "3");
  press(1, true);
  assert.deepEqual(on(), [0, 5]);
});

test("Shift and Space do it from the keyboard, once for a key that stays down", () => {
  const { page, boxes, press, on, bracket } = choosing(4);
  press(0);
  page.press("Tab");
  boxes[2]!.focus();
  page.press("Shift");
  page.document.dispatchEvent(Object.assign(new Event("keydown"), { key: "Shift" }));
  assert.equal(bracket()[0], "3");
  for (const repeat of [false, true]) page.press(" ", { shiftKey: true, repeat });
  assert.deepEqual(on(), [0, 1, 2]);
});

test("without a last one a press with Shift is a press like any other, and nothing shows before it", () => {
  const { press, over, on, bracket } = choosing(4);
  over(2);
  assert.deepEqual(bracket(), []);
  press(2, true);
  assert.deepEqual(on(), [2]);
});

test("another window and the end of the piece take the bracket away", () => {
  const { page, root, press, over, bracket, copy } = choosing(4);
  press(0);
  over(3);
  page.window.dispatchEvent(new Event("blur"));
  assert.deepEqual(bracket(), []);
  copy.destroy();
  assert.equal(root.querySelector(".xpui-list-row__range"), null);
});

test("a light in front is said in words, changes by its row, and a list without one has nothing of it", () => {
  const page = fakePage();
  const [root] = page.read(`<ul class="xpui-list-row">${listRows([{ title: "Suna Kelbry" }, { title: "Ada Lunmoor", state: "busy" }])}</ul>`) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  const light = root.querySelector(".xpui-list-row__light")!;
  const said = root.querySelector(".xpui-list-row__state")!;
  assert.deepEqual([light.getAttribute("data-xpui"), light.getAttribute("data-xpui-state"), said.textContent], ["status-light", "busy", ", Busy"]);
  copy.state(1, "online");
  assert.deepEqual([light.getAttribute("data-xpui-state"), said.textContent], [null, ", Online"]);
  copy.state(0, "busy"); // nothing is known about her
  assert.ok(!String(listRows([{ title: "Suna Kelbry" }])).includes("status-light"));
});

test("rows that a page adds later, and rows put in place of the first ones, can be chosen with Shift as well", () => {
  const page = fakePage();
  const [root] = page.read('<ul class="xpui-list-row"></ul>') as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  assert.equal(root.nodes.length, 0); // without a box there is nothing of it
  for (const title of ["First", "Second"]) {
    const rows = page.read(String(listRows([0, 1, 2, 3].map((i) => ({ title: `${title} ${i}`, choose: { value: String(i) } })))));
    root.replaceChildren(...rows);
    const boxes = root.querySelectorAll("input") as Box[];
    for (const box of boxes) Object.assign(box, { checked: false, disabled: false, click: () => {
      box.checked = !box.checked;
      box.dispatchEvent(new Event("change", { bubbles: true }));
    } });
    boxes[0]!.click();
    page.pointer("pointermove", boxes[2]!.closest("label")!, { shiftKey: true });
    const own = root.querySelector(".xpui-list-row__range");
    assert.ok(own?.hasAttribute("data-xpui-shows"), title);
    assert.equal(own!.querySelector(".xpui-list-row__count")!.textContent, "3");
    boxes[2]!.closest("label")!.dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), { shiftKey: true }));
    assert.deepEqual(boxes.map((box) => box.checked), [true, true, true, false]);
    assert.equal(root.querySelectorAll(".xpui-list-row__range").length, 1);
  }
  copy.destroy();
  assert.equal(root.querySelector(".xpui-list-row__range"), null);
});
