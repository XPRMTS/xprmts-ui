import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { openMoneyInput as open } from "../../../test/support/money-input.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const type = (key: (data: string) => void, text: string) => Array.from(text).forEach(key);
const NARROW = "\u202f";

// Only the setting's own sign starts cents. The other sign groups, typed or pasted. Nothing is guessed.
// [setting, what is typed, what the field shows, what the form really sends, the sentence below, if there is one]
const TYPED: readonly (readonly [boolean, string, string, string, string?])[] = [
  [false, "9,999", "9,999.", "9999.00"],
  [false, "9,999,999.99", "9,999,999.99", "9999999.99"],
  [false, "1,234.56", "1,234.56", "1234.56"],
  [false, "12,50", "1,250.", "1250.00"],
  [false, "12.50", "12.50", "12.50"],
  [false, "9,99", "999.", "999.00"],
  [false, "1 234", "1,234.", "1234.00"],
  [false, "12.345", "12.34", "12.34", "Use at most 2 decimal places."],
  [false, "abc-9,999,999.999", "9,999,999.99", "9999999.99", "Use at most 2 decimal places."],
  [true, "1.234,56", `1${NARROW}234,56`, "1234.56"],
  [true, "9.999", `9${NARROW}999,`, "9999.00"],
  [true, "12.50", `1${NARROW}250,`, "1250.00"],
  [true, "12,50", "12,50", "12.50"],
  [true, "12,345", "12,34", "12.34", "Use at most 2 decimal places."],
];

for (const [comma, typed, shown, sent, says] of TYPED) {
  test(`typed ${typed} in the ${comma ? "comma" : "point"} setting: shows ${shown}, sends ${sent}`, () => {
    const { key, state, input, says: below, leave, heard } = open(comma);
    type(key, typed);
    assert.equal(state()[0], shown);
    assert.equal(state()[3], sent);
    if (says) assert.ok(below().includes(says), below());
    else assert.ok(!input.hasAttribute("aria-invalid"));
    // leaving the field changes nothing more: a comma is never read as cents afterwards
    leave();
    assert.deepEqual([state()[0], state()[3]], [shown, sent]);
    assert.deepEqual(heard, says ? [] : [sent]); // a sentence still standing under the field is no change to send
  });
}

// [setting, what is pasted, what the form sends, or the sentence below when the field stays as it was]
const PASTED: readonly (readonly [boolean, string, string, boolean?])[] = [
  [false, "9,999", "9999.00"],
  [false, "$9,999.00", "9999.00"],
  [false, "$1,234.56", "1234.56"],
  [false, "1,234", "1234.00"],
  [false, "1,234,567", "1234567.00"],
  [false, "9,999,999.99", "9999999.99"],
  [false, "1.234,56", "1234.56"],
  [false, "12.5", "12.50"],
  [true, "1.234,56", "1234.56"],
  [true, "1,234.56", "1234.56"],
  [true, "$ 9.999,00", "9999.00"],
  [true, "1.234", "1234.00"],
  [true, "12,5", "12.50"],
];
const REFUSED: readonly (readonly [boolean, string, string])[] = [
  [false, "12,50", "Use a point for cents, like 12.50."],
  [false, "1,5", "Use a point for cents, like 12.50."],
  [false, "9,999,999.999", "Use at most 2 decimal places."],
  [false, "12.345", "Use at most 2 decimal places."],
  [false, "1,234,50", "Can't read it"],
  [false, "1,23.45", "Can't read it"],
  [false, "abc-9,999", "Can't read it"],
  [true, "12.50", "Use a comma for cents, like 12,50."],
  [true, "9,999", "Use at most 2 decimal places."],
  [true, "9.999.999,999", "Use at most 2 decimal places."],
];

for (const [comma, text, sent] of PASTED) {
  test(`pasted ${text} in the ${comma ? "comma" : "point"} setting sends ${sent}`, () => {
    const { paste, copy, hidden, input } = open(comma);
    paste(text);
    assert.equal(hidden.value, sent);
    assert.equal(copy.value(), sent);
    assert.ok(!input.hasAttribute("aria-invalid"));
  });
}

for (const [comma, text, says] of REFUSED) {
  test(`pasted ${text} in the ${comma ? "comma" : "point"} setting leaves the field as it was and says so`, () => {
    const { paste, key, input, state, says: below } = open(comma);
    type(key, "5");
    const before = state();
    input.setSelectionRange(0, input.value.length);
    paste(text);
    assert.deepEqual([state()[0], state()[3]], [before[0], before[3]]);
    assert.equal(input.getAttribute("aria-invalid"), "true");
    assert.ok(below().includes(says), below());
  });
}

test("the help line names the setting's own sign", () => {
  assert.ok(open(false).root.querySelector(".xpui-form-field__help")!.textContent.includes("Type a point for cents."));
  assert.ok(open(true).root.querySelector(".xpui-form-field__help")!.textContent.includes("Type a comma for cents."));
});

test("a form's own value, written with a point, is read in either setting", () => {
  for (const comma of [false, true]) {
    const { copy, state } = open(comma);
    copy.set("1234.5");
    assert.equal(state()[3], "1234.50");
    copy.set("");
    assert.equal(state()[3], "");
  }
});

test("yen: a comma is grouping and nothing else, a point is not taken", () => {
  const { key, state, leave, paste, input, copy } = open(false, "jpy");
  type(key, "9,999");
  leave();
  assert.deepEqual([state()[0], state()[3]], ["9,999", "9999"]);
  key(".");
  assert.equal(state()[3], "9999");
  input.setSelectionRange(0, input.value.length);
  paste("9,999,999");
  assert.equal(copy.value(), "9999999");
});
