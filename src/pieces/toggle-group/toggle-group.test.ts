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
import { mount } from "./toggle-group.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open() {
  const page = fakePage();
  const values = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  page.body.append(root);
  const inputs = root.querySelectorAll("input") as (Item & { checked: boolean })[];
  for (const input of inputs) input.checked = input.hasAttribute("checked");
  const copy = mount(asRoot(root));
  const press = (i: number): void => {
    inputs[i]!.checked = !inputs[i]!.checked;
    inputs[i]!.dispatchEvent(new Event("change", { bubbles: true }));
  };
  return { page, copy, press, inputs, items: root.querySelectorAll(".xpui-toggle-group__item") };
}

test("a script reads what is on, and sets it without telling the page", () => {
  const { copy, press } = open();
  press(2);
  assert.equal(copy.values().join(), "mon,tue,wed,thu,fri");
  let told = 0;
  copy.root.addEventListener("change", () => void told++);
  copy.set(["sun", "tue"]);
  assert.deepEqual([copy.values().join(), told], ["tue,sun", 0]);
  copy.destroy();
  copy.set([]);
  assert.equal(copy.values().join(), "tue,sun");
});

test("put off under a pointer that rests there, a switch stays plain until that moves", () => {
  const { copy, inputs, items } = open();
  const send = (target: Item, type: string, detail: number, clientX = 100): void => {
    target.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { detail, clientX, clientY: 20 }));
  };
  const click = (i: number, detail = 1): void => {
    inputs[i]!.checked = !inputs[i]!.checked;
    send(inputs[i]!, "click", detail);
  };
  const plain = (): string => items.map((item, i) => (item.hasAttribute("data-xpui-rests") ? i : "")).join("");
  click(0);
  assert.equal(plain(), "0");
  send(inputs[0]!, "pointermove", 0, 102);
  assert.equal(plain(), "0", "a hand that rests");
  send(inputs[0]!, "pointermove", 0, 106);
  assert.equal(plain(), "");
  click(0);
  assert.equal(plain(), "", "on");
  click(1);
  click(0);
  assert.equal(plain(), "0", "one at a time");
  send(inputs[2]!, "pointermove", 0);
  assert.equal(plain(), "", "it went to the next one");
  click(3, 0);
  assert.equal(plain(), "", "from the keyboard");
  click(4);
  copy.destroy();
  assert.equal(plain(), "");
});

test("its demo can be stopped anywhere, and leaves the days as they were", () =>
  checkDemo(demo, () => {
    const { page, copy, press } = open();
    return { page, copy, look: () => copy.values().join(), use: () => press(5) };
  }));
