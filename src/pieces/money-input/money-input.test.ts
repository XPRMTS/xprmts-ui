import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { openMoneyInput as open } from "../../../test/support/money-input.ts";
import type { Item } from "../../../test/support/panels.ts";
import { demo } from "./demo.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

test("the point stays between whole units and cents through grouping, backspace and a selection across it", () => {
  const { key, input, state, hidden, heard, copy } = open();
  assert.equal(input.getAttribute("inputmode"), "decimal");
  assert.ok(!input.hasAttribute("name"));
  assert.equal(hidden.getAttribute("name"), "amount");
  Array.from("12").forEach(key);
  assert.deepEqual(state(), ["12.", 2, 2, "12.00"]);
  Array.from("34.50").forEach(key);
  assert.deepEqual(state(), ["1,234.50", 8, 8, "1234.50"]);
  assert.equal(heard.length, 0);
  input.dispatchEvent(Object.assign(new Event("keydown"), { key: "Enter" }));
  input.dispatchEvent(new Event("change"));
  assert.deepEqual(heard, ["1234.50"]);
  key("Backspace");
  key("Backspace");
  key("Backspace");
  assert.deepEqual(state(), ["1,234.", 5, 5, "1234.00"]);
  key("Backspace");
  assert.deepEqual(state(), ["123.", 3, 3, "123.00"]);
  Array.from("4.56").forEach(key);
  input.setSelectionRange(3, 7);
  key("Backspace");
  assert.deepEqual(state(), ["12.6", 2, 2, "12.60"]);
  copy.set("1234.56");
  input.setSelectionRange(2, 2);
  key("Backspace");
  assert.deepEqual(state(), ["234.56", 0, 0, "234.56"]);
  copy.destroy();
  assert.equal(input.getAttribute("name"), "amount");
  assert.equal(input.value, "234.56");
  assert.ok(!hidden.isConnected);
});

test("clearing a committed amount emits null once across change and blur", () => {
  const { key, input, hidden, heard, leave } = open();
  key("5");
  leave();
  input.setSelectionRange(0, input.value.length);
  key("Backspace");
  input.dispatchEvent(new Event("change"));
  leave();
  assert.equal(hidden.value, "");
  assert.deepEqual(heard, ["5.00", null]);
});

test("either convention pastes exactly, and a refusal leaves the old amount and selection intact", () => {
  const { paste, input, state, root, copy, key } = open(true);
  root.setAttribute("data-xpui-motion", "reduced");
  for (const text of ["€ 1.234,50", "1,234.5", "1\u202f234,50"]) {
    input.setSelectionRange(0, input.value.length);
    paste(text);
    assert.equal(copy.value(), "1234.50");
  }
  assert.deepEqual(state(), ["1\u202f234,50", 8, 8, "1234.50"]);
  input.setSelectionRange(0, 8);
  const before = state();
  for (const text of ["1,234", "1,23.45", "12.3456", "-32", "1 2", "1,234,50", "1\n2", "1234567890", "1e5"]) {
    paste(text);
    assert.deepEqual(state(), before, text);
    assert.equal(input.getAttribute("aria-invalid"), "true");
    assert.ok(root.querySelector(".xpui-form-field__says")!.textContent.length > 10, text);
  }
  Array.from("0,07").forEach(key);
  assert.deepEqual(state(), ["0,07", 4, 4, "0.07"]);
  assert.ok(!input.hasAttribute("aria-invalid"));
  key("9");
  assert.deepEqual(state(), ["0,07", 4, 4, "0.07"]);
  assert.ok(input.validity.customError);
  copy.reset();
  assert.deepEqual(state(), ["", 0, 0, ""]);
  assert.ok(!input.hasAttribute("aria-invalid"));
});

test("stopping the demo leaves both the printed line and the form as they were", async () => {
  await checkDemo(demo, () => {
    const { page, copy, input, root, key, state } = open();
    return {
      page, copy,
      use() {
        key("7");
        input.dispatchEvent(new Event("change", { bubbles: true }));
      },
      look: () => [...state(), root.querySelector(".xpui-money-input__line")!.textContent, root.hasAttribute("data-xpui-after"), root.hasAttribute("data-xpui-filled")],
    };
  });
});

// What a person sees on the printed line, with the sign in front of it.
const seen = (root: Item) => [".xpui-text-input__start", ".xpui-money-input__whole", ".xpui-money-input__point", ".xpui-money-input__part", ".xpui-money-input__zeros"].map((name) => root.querySelector(name)!.textContent).join("");

for (const [currency, sign, shown] of [["usd", "$", "5.00"], ["eur", "€", "5.00"], ["gbp", "£", "5.00"], ["jpy", "¥", "5"]] as const) {
  test(`${currency}: nothing typed shows only the sign; the point and zeros come with the first digit and go with the last`, () => {
    const { root, key, copy } = open(false, currency);
    assert.equal(seen(root), sign);
    key("5");
    assert.equal(seen(root), sign + shown);
    key("Backspace");
    assert.equal(seen(root), sign);
    key("5");
    key("5");
    copy.reset();
    assert.equal(seen(root), sign);
    copy.set("5");
    assert.equal(seen(root), sign + shown);
    copy.set("");
    assert.equal(seen(root), sign);
    assert.equal(root.getAttribute("data-xpui-cents"), "");
    copy.destroy();
  });
}

test("a comma shows the same: only the sign when empty", () => {
  const { root, key, copy } = open(true, "eur");
  assert.equal(seen(root), "€");
  key("5");
  assert.equal(seen(root), "€5,00");
  copy.destroy();
});

test("yen has no cents: no point, no zeros, and the form sends whole units", () => {
  const { root, key, input, state, paste, hidden, copy } = open(false, "jpy");
  assert.equal(root.querySelector(".xpui-text-input__start")!.textContent, "¥");
  Array.from("1234").forEach(key);
  assert.deepEqual(state(), ["1,234", 5, 5, "1234"]);
  key(".");
  key(",");
  assert.deepEqual(state(), ["1,234", 5, 5, "1234"]);
  assert.equal(root.querySelector(".xpui-money-input__zeros")!.textContent, "");
  key("Backspace");
  assert.equal(hidden.value, "123");
  input.setSelectionRange(0, input.value.length);
  paste("12,345");
  assert.equal(copy.value(), "12345");
  input.setSelectionRange(0, input.value.length);
  paste("12.5");
  assert.equal(copy.value(), "12345");
  assert.ok(root.querySelector(".xpui-form-field__says")!.textContent.includes("1234."));
  copy.set("");
  assert.deepEqual(state(), ["", 0, 0, ""]);
  copy.destroy();
});
