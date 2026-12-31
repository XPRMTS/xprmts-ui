import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { format, parse, pull, snap, trouble, wound } from "./numbers.ts";
import { CHANGE, mount } from "./number-field.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const range = { min: 10, max: 30, step: 0.5 };

test("a number is written and read by the page's language, snapped, wound and judged", () => {
  assert.deepEqual([format(12.5, 1, "de"), format(12.5, 1, "en"), format(12, 0, "en"), format(1250, 0, "de")], ["12,5", "12.5", "12", "1250"]);
  assert.deepEqual(["12,5", "12.5", " 12 ", "−3", "1.250", "1,250", "1.250,5", "12,", "abc", "", "-", "1,5,x"].map((text) => parse(text, text === "1.250" || text === "1,250" ? 0 : 1)), [12.5, 12.5, 12, -3, 1250, 1250, 1250.5, 12, undefined, undefined, undefined, undefined]);
  assert.deepEqual([snap(12.3, range), snap(99, range), snap(-5, range), snap(12.75, range)], [12.5, 30, 10, 13]);
  assert.deepEqual([wound(12.5, 13, 0.5, false), wound(12.5, -13, 0.5, false), wound(12.5, 7, 0.5, true), wound(12.5, 6, 0.5, false)], [13, 12, 17.5, 12.5]);
  assert.ok(pull(0, 0.5) === 0 && pull(1, 0.5) > 0 && pull(-1, 0.5) < 0 && Math.abs(pull(100, 0.5)) <= 10, "it gives a little, never more than 10px");
  assert.equal(trouble(12, range, "12,5", "cm"), undefined);
  assert.equal(trouble(40, range, "12,5", "cm"), "It can be 10 to 30 cm.");
  assert.equal(trouble(undefined, range, "12,5", "cm"), "Write a number, like 12,5.");
});

function open(values: object = {}) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const input = root.querySelector(".xpui-form-field__control")!;
  const sent: { message: string } = { message: "" };
  // what a browser gives an input and the fake page does not
  Object.assign(input, {
    defaultValue: "12.5",
    setCustomValidity(message: string) {
      sent.message = message;
      Object.assign(input, { validationMessage: message, validity: { valid: !message, customError: !!message, valueMissing: false } });
    },
    setSelectionRange() {},
    select() {},
  });
  const copy = mount(asRoot(root));
  const hidden = (): Item => root.querySelector('input[type="hidden"]')!;
  const heard: unknown[] = [];
  root.addEventListener(CHANGE, ((event: CustomEvent) => void heard.push(event.detail)) as never);
  return { page, root, input, copy, hidden, sent, heard, shown: (): string => (input as unknown as { value: string }).value };
}

test("keys step it, Shift and Page ten, a limit gives instead; what is typed is judged when it is left; the form gets the plain number", () => {
  const { page, input, copy, hidden, sent, heard, shown } = open({ comma: true });
  assert.deepEqual([shown(), hidden().value, hidden().getAttribute("name"), input.hasAttribute("name")], ["12,5", "12.5", "width", false]);
  input.focus();
  page.press("ArrowUp");
  assert.deepEqual([shown(), hidden().value, copy.value()], ["13,0", "13", 13]);
  page.press("ArrowDown", { shiftKey: true });
  assert.equal(copy.value(), 8 > 10 ? 0 : 10, "Shift is ten steps and the lowest is 10");
  page.press("ArrowDown"); // the lowest already: nothing changes, the digits give
  page.press("PageUp");
  assert.equal(copy.value(), 15);
  assert.equal(heard.length, 3);
  // typed, then left
  Object.assign(input, { value: "12,3" });
  input.dispatchEvent(new Event("input", { bubbles: true }));
  assert.equal(hidden().value, "12.3", "typed and not yet judged");
  const before = heard.length;
  page.press("Enter"); // a browser sends the form after this: the number must be taken by then
  assert.deepEqual([shown(), hidden().value, sent.message, heard.length - before], ["12,5", "12.5", "", 1]);
  input.dispatchEvent(new Event("change", { bubbles: true })); // and leaving the field afterwards finds nothing new
  assert.equal(heard.length - before, 1);
  Object.assign(input, { value: "99" });
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
  assert.deepEqual([hidden().value, sent.message], ["", "It can be 10 to 30 cm."]);
  copy.reset();
  assert.deepEqual([shown(), hidden().value], ["12,5", "12.5"]);
});

test("editing back to the same out-of-range number cannot send it on a second Enter", () => {
  const { page, input, copy, hidden, sent, heard } = open();
  input.focus();
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const value of ["9", "99"]) {
      Object.assign(input, { value });
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    page.press("Enter");
    assert.deepEqual([hidden().value, sent.message, copy.value(), heard], ["", "It can be 10 to 30 cm.", 12.5, []]);
  }
});

test("blur reports an invalid edit even when the browser skips change", () => {
  const { input, hidden, sent, heard, copy } = open();
  const type = (value: string): void => {
    Object.assign(input, { value });
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  input.focus();
  type("99");
  input.dispatchEvent(new Event("change", { bubbles: true }));
  input.blur();
  input.focus();
  type("12.5");
  type("99");
  assert.deepEqual([input.hasAttribute("aria-invalid"), hidden().value], [false, ""]);
  input.blur();
  assert.deepEqual([input.getAttribute("aria-invalid"), sent.message, hidden().value, copy.value(), heard], ["true", "It can be 10 to 30 cm.", "", 12.5, []]);
});

test("a drag on the number winds it with the hand, a press that does not move does not, and letting go halfway keeps the number", () => {
  const { page, input, root, copy, hidden, heard } = open();
  page.pointer("pointerdown", input, { clientX: 100 });
  page.pointer("pointerup", input, { clientX: 100, buttons: 0 });
  assert.deepEqual([copy.value(), heard.length], [12.5, 0], "a press only puts the caret in");
  page.pointer("pointerdown", input, { clientX: 100 });
  page.pointer("pointermove", input, { clientX: 102 });
  assert.equal(root.hasAttribute("data-xpui-winding"), false, "under 4px it is still a press");
  page.pointer("pointermove", input, { clientX: 100 + 7 * 6 });
  assert.deepEqual([root.hasAttribute("data-xpui-winding"), copy.value(), hidden().value], [true, 15.5, "15.5"]);
  page.pointer("pointermove", input, { clientX: 100 - 7 * 4 });
  assert.equal(copy.value(), 10.5);
  page.pointer("pointermove", input, { clientX: 100 - 7 * 30 }); // far past the lowest
  assert.equal(copy.value(), 10);
  page.pointer("pointerup", input, { clientX: 100 - 7 * 30, buttons: 0 });
  page.frames(120);
  assert.deepEqual([root.hasAttribute("data-xpui-winding"), heard.length, copy.value(), (root.style as unknown as { getPropertyValue(name: string): string }).getPropertyValue("--xpui-number-field-pull")], [false, 1, 10, "0px"]);
});

test("its demo can be stopped anywhere, and leaves the number as it was", async () => {
  await checkDemo(demo, () => {
    const { page, root, copy, hidden, shown } = open();
    return { page, copy, look: () => [shown(), hidden().value, root.getAttribute("data-xpui-at"), root.querySelectorAll(".xpui-rolling-number__strip").map((strip) => (strip.style as unknown as { getPropertyValue(name: string): string }).getPropertyValue("--xpui-rolling-number-digit"))], use: () => void root.dispatchEvent(new CustomEvent(CHANGE, { detail: { value: 13 } })) };
  });
});
