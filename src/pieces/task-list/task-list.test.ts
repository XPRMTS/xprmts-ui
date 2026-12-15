import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { CHANGE, mount } from "./task-list.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const style = (item: Item): CSSStyleDeclaration => item.style as unknown as CSSStyleDeclaration;

function open() {
  const page = fakePage();
  const values = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  page.body.append(root);
  const labels = root.querySelectorAll("label");
  const button = root.querySelector("button")!;
  const count = root.querySelector(".xpui-task-list__count")!;
  const form = page.document;
  const boxes = labels.map((label) => {
    const input = label.querySelector("input")!;
    const box = Object.assign(input, {
      form, checked: input.hasAttribute("checked"), nextElementSibling: label.querySelector(".xpui-checkbox__box")!,
    });
    // Native activation, which the fake page only supplies for buttons.
    asRoot(box).addEventListener("click", () => {
      box.checked = !box.checked;
      for (const type of ["input", "change"]) box.dispatchEvent(new Event(type, { bubbles: true }));
    });
    return box;
  });
  const copy = mount(asRoot(root), { undoMs: 2000 });
  const heard: string[] = [];
  root.addEventListener(CHANGE, (({ detail }: CustomEvent) => heard.push(`${detail.value} ${detail.done}`)) as never);
  const order = () => root.querySelectorAll("input").map((box) => box.value).join(" ");
  const lines = () => labels.map((label) => style(label.querySelector(".xpui-task-list__title")!).getPropertyValue("--xpui-task-list-line"));
  const look = () => [count.textContent, button.hasAttribute("inert"), order(), lines(),
    boxes.map((box) => box.checked), labels.map((label) => [style(label).transform, style(label).opacity])];
  return { page, copy, labels, boxes, button, count, heard, order, lines, look, use: () => boxes[0]!.click() };
}

const first = "proof number pack paper trim";
const sunk = "number pack paper trim proof";

test("a press halfway along the second line waits for the pointer, then Undo reverses the moving rows", () => {
  const { page, labels, count, order, lines, copy, heard } = open();
  const row = labels[0]!;
  const title = row.querySelector(".xpui-task-list__title")!;
  title.box = { left: 40, top: 10, width: 120, height: 42 };
  title.getClientRects = () => [
    { left: 40, top: 10, bottom: 30, width: 120 },
    { left: 40, top: 32, bottom: 52, width: 80 },
  ];
  row.box.height = 66;
  page.pointer("pointerenter", row);
  page.pointer("pointerdown", title, { clientX: 80, clientY: 44 });
  page.pointer("pointerup", title, { buttons: 0 });
  title.dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), { detail: 1 }));
  assert.equal(style(title).getPropertyValue("--xpui-task-list-from"), "80%");
  assert.equal(count.textContent, "3 of 5 done");
  page.frames(4);
  assert.ok(parseFloat(lines()[0]!) > 0 && parseFloat(lines()[0]!) < 100);
  mock.timers.tick(1000);
  page.frames(90);
  assert.deepEqual([order(), lines()[0]], [first, "100%"]);
  page.pointer("pointerleave", row);
  page.frames(7);
  assert.equal(order(), sunk);
  const shift = () => parseFloat(style(labels[1]!).transform.slice("translateY(".length));
  const y = shift();
  assert.ok(y > 0 && y < 66);
  assert.equal(style(row).opacity, "0", "the moving title cannot cross its neighbours");
  copy.undo();
  assert.ok(Math.abs(shift() + 66 - y) < 0.01);
  page.frames(120);
  assert.deepEqual([order(), lines()[0], count.textContent, heard.join(", "), page.waiting()],
    [first, "0%", "2 of 5 done", "proof true, proof false", 0]);
  copy.destroy();
});

test("less movement still waits for focus, Tab keeps the next task and keyboard Undo leaves it there", () => {
  const { page, boxes, labels, button, lines, order, copy } = open();
  page.prefersReduced(true);
  const box = boxes[0]!;
  box.focus();
  box.click();
  mock.timers.tick(1000);
  assert.deepEqual([lines()[0], order(), page.waiting()], ["100%", first, 0]);
  page.press("Tab");
  assert.ok(page.active === boxes[1]);
  assert.equal(order(), sunk);
  page.press("z", { ctrlKey: true, repeat: true });
  assert.equal(order(), sunk);
  page.press("z", { ctrlKey: true });
  assert.ok(page.active === boxes[1]);
  assert.deepEqual([order(), lines()[0], button.hasAttribute("inert")], [first, "0%", true]);
  const title = labels[0]!.querySelector(".xpui-task-list__title")!;
  page.click(title, "touch");
  assert.equal(order(), sunk, "a tap leaves no hover or focus holding the row");
  button.focus();
  mock.timers.tick(3000);
  assert.equal(button.hasAttribute("inert"), false);
  page.press("Enter");
  assert.ok(page.active === box);
  assert.equal(order(), first);
  copy.destroy();
});

test("the demo hears a single change, Undo expires and a form reset restores the original list", async () => {
  await checkDemo(demo, open);
  const { page, copy, boxes, look, use, order, button } = open();
  const before = look();
  use();
  mock.timers.tick(2500);
  page.frames(120);
  assert.equal(button.hasAttribute("inert"), true);
  copy.undo();
  assert.equal(order(), sunk);
  page.document.dispatchEvent(new Event("reset"));
  for (const box of boxes) box.checked = box.hasAttribute("checked");
  mock.timers.tick(1);
  assert.deepEqual(look(), before);
  use();
  copy.destroy();
  mock.timers.tick(5000);
  page.frames(120);
  assert.deepEqual([order(), page.waiting()], [first, 0]);
});
