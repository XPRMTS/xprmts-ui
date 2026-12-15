import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { events, mount } from "./phone-number.ts";
import { piece } from "./piece.ts";
import { countries, search } from "./countries.ts";
import { caretAfter, empty, group, read } from "./number.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(country = "US") {
  const page = fakePage();
  const values = normalizeValues(piece, { country });
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  const form = page.read("<form></form>")[0]!;
  page.body.append(form);
  form.append(root);
  const at = (name: string): Item => root.querySelector(`.xpui-phone-number__${name}`)!;
  const input = Object.assign(at("input"), {
    form, defaultValue: "", selectionStart: 0, selectionEnd: 0, validity: { valid: true }, willValidate: true, problem: "",
    setSelectionRange(from: number, to: number) { Object.assign(this, { selectionStart: from, selectionEnd: to }); },
    setCustomValidity(text: string) { Object.assign(this, { problem: text, validity: { valid: !text } }); },
  });
  at("search").value = "";
  at("surface").box = { left: 0, top: 0, width: 340, height: 68 };
  at("open").box = { left: 0, top: 0, width: 140, height: 68 };
  const copy = mount(asRoot(root));
  const type = (text: string, caret = text.length, inputType = "insertText"): void => {
    input.value = text;
    input.setSelectionRange(caret, caret);
    input.dispatchEvent(Object.assign(new Event("input", { bubbles: true }), { inputType }));
  };
  const look = (words: string): void => {
    at("search").value = words;
    at("search").dispatchEvent(new Event("input", { bubbles: true }));
  };
  const stands = () => [at("country").textContent, at("code").textContent, input.value, copy.value()];
  return { page, root, form, input, copy, at, type, look, stands, sent: () => root.querySelector('input[type="hidden"]')! };
}

test("one press and three letters: the colour says which country Enter takes, and the number stays", () => {
  const { page, at, input, type, look, stands, root } = open();
  const told: string[] = [];
  root.addEventListener(events.country, (({ detail }: CustomEvent) => told.push(`${detail.country} ${detail.value}`)) as never);
  assert.deepEqual(stands(), ["United States", "+1", "", ""]);
  input.focus();
  type("4155550132");
  type("415 555 0132", 5, "other");
  at("open").click();
  assert.equal(page.active, at("search"));
  page.frames(60);
  look("ger");
  assert.deepEqual(stands().slice(0, 2), ["Germany", "+49"]);
  assert.equal(at("search").getAttribute("aria-activedescendant"), "xpui-phone-DE");
  page.press("Enter");
  assert.equal(page.active, input);
  assert.deepEqual([...stands(), input.selectionStart], ["Germany", "+49", "415 5550 132", "+494155550132", 5]);
  page.frames(60);
  assert.equal(at("body").hasAttribute("data-xpui-at"), false, "it is back in its place on the page");
  assert.deepEqual(told, ["DE +494155550132"]);
});

test("Escape changes nothing, arrow keys go through the list, and no such country leads back to all of them", () => {
  const { page, at, look, stands } = open();
  at("open").focus();
  page.press("Enter");
  const rows = (): string => (at("strip").children as unknown as Item[]).slice(0, 3).map((one) => one.textContent).join();
  assert.equal(rows(), "United States+1,Afghanistan+93,Albania+355");
  page.press("ArrowDown");
  assert.equal(stands()[0], "Afghanistan");
  page.press("Escape");
  assert.equal(page.active, at("open"));
  page.frames(60);
  assert.equal(stands()[0], "United States");
  at("open").focus();
  page.press("Enter");
  look("xyz");
  assert.deepEqual(stands().slice(0, 2), ["No such country", ""]);
  page.press("Enter");
  assert.deepEqual([stands()[0], at("search").value], ["United States", ""]);
  page.press("Enter");
  page.frames(60);
  assert.equal(stands()[0], "United States");
  for (const words of ["ger", "fra"]) {
    at("open").click();
    look(words);
    page.press("Enter");
    page.frames(60);
  }
  at("open").click();
  assert.equal(rows(), "France+33,Afghanistan+93,Albania+355", "the one that stands there, then the others by the alphabet");
  assert.deepEqual([stands()[0], at("search").getAttribute("aria-activedescendant")], ["France", "xpui-phone-FR"]);
});

test("a code in front of the number changes the country, and what is wrong is said on leaving", () => {
  const { page, input, type, stands, at, form, copy, sent, root } = open();
  input.focus();
  type("+");
  type("+4");
  assert.deepEqual(stands(), ["United States", "+1", "+4", ""]);
  type("+44");
  assert.deepEqual(stands(), ["United Kingdom", "+44", "", ""]);
  type("+1 (416) 555-0132", undefined, "insertFromPaste");
  assert.deepEqual(stands(), ["Canada", "+1", "416 555 0132", "+14165550132"]);
  type("416 555 013", undefined, "deleteContentBackward");
  assert.equal(input.hasAttribute("aria-invalid"), false);
  input.blur();
  assert.deepEqual([at("says").textContent, input.getAttribute("aria-invalid"), input.getAttribute("aria-describedby")], ["Add 1 digit", "true", "xpui-phone-wrong"]);
  type("416 555 0132");
  assert.equal(input.hasAttribute("aria-invalid"), false);
  assert.equal(sent().getAttribute("name"), "phone");
  form.dispatchEvent(new Event("reset", { bubbles: true }));
  mock.timers.tick(0);
  assert.deepEqual(stands(), ["United States", "+1", "", ""]);
  copy.destroy();
  assert.deepEqual([input.getAttribute("name"), root.querySelector('input[type="hidden"]'), page.watching.size], ["phone", null, 0]);
});

test("the copied lines hear of the country, and the demo leaves a number alone", async () => {
  await checkDemo(demo, () => {
    const { page, copy, stands, at } = open();
    return { page, copy, look: () => [...stands(), at("search").value, at("body").hasAttribute("data-xpui-at")], use: () => copy.set("+44 20 5555 0132") };
  });
});

const all = countries();
const of = (iso: string) => all.find((one) => one.iso === iso)!;
const first = (typed: string): string | undefined => search(all, typed)[0]?.iso;

test("three letters, another name or a code find the country", () => {
  for (const [typed, iso] of [["ger", "DE"], ["Ger", "DE"], ["49", "DE"], ["+49", "DE"], ["0049", "DE"], ["usa", "US"], ["uni", "AE"], ["united s", "US"], ["uk", "GB"], ["1", "US"], ["swi", "CH"], ["cote", "CI"], ["turk", "TR"], ["kor", "KR"], ["de", "DE"], ["7", "RU"]] as const) {
    assert.equal(first(typed), iso, typed);
  }
  assert.deepEqual(search(all, "xyz"), []);
  assert.equal(search(all, " ").length, all.length);
  assert.deepEqual(countries("us, ca").map(({ iso }) => iso), ["CA", "US"]);
});

test("every country can be found by its own name and its own code", () => {
  for (const one of all) {
    assert.equal(first(one.name), one.iso, one.name);
    assert.equal(search(all, one.code)[0]!.code, one.code, one.name);
  }
  assert.equal(new Set(all.map(({ iso }) => iso)).size, all.length);
});

test("digits stand in the groups of the country, and the empty places behind them never move one", () => {
  assert.equal(group("4155550132", of("US")), "415 555 0132");
  assert.equal(group("14155550132", of("US")), "1415 555 0132");
  assert.equal(group("41555501329", of("US")), "415 555 0132 9");
  assert.equal(empty("", of("US")), "000 000 0000");
  for (const digits of ["4155550132", "14155550132"]) {
    const whole = group(digits, of("US"));
    for (let i = 0; i <= digits.length; i++) {
      const text = group(digits.slice(0, i), of("US"));
      assert.ok(whole.startsWith(text));
      if (i > 0 || digits[0] !== "1") assert.equal((text + empty(digits.slice(0, i), of("US"))).replace(/\d/g, "0"), whole.replace(/\d/g, "0"), text);
    }
  }
  assert.equal(caretAfter(3, "415 555"), 3);
  assert.equal(caretAfter(4, "415 555"), 5);
});

test("a whole code chooses its country and leaves the field", () => {
  const see = (raw: string, whole = true, now = "US", at = raw.length) => {
    const { country, digits, code, before } = read(raw, at, whole, all, of(now));
    return [country.iso, digits, code, before];
  };
  assert.deepEqual(see("+1 (415) 555-0132"), ["US", "4155550132", "", 10]);
  assert.deepEqual(see("1 415 555 0132"), ["US", "4155550132", "", 10]);
  assert.deepEqual(see("+44 20 5555 0132"), ["GB", "2055550132", "", 10]);
  assert.deepEqual(see("0044 20 5555 0132"), ["GB", "2055550132", "", 10]);
  assert.deepEqual(see("415 +44 20 5555 0132"), ["GB", "2055550132", "", 10]);
  assert.deepEqual(see("415 555 0132 ext. 7"), ["US", "4155550132", "", 10]);
  assert.deepEqual(see("+4", false), ["US", "", "+4", 1]);
  assert.deepEqual(see("+44", false), ["GB", "", "", 0]);
  assert.deepEqual(see("+4 415 5", false, "US", 2), ["US", "4155", "+4", 1]);
  assert.deepEqual(see("+49 415 5", false, "US", 3), ["DE", "4155", "", 0]);
  assert.deepEqual(see("416", false), ["CA", "416", "", 3]);
  assert.deepEqual(see("41", false, "CA"), ["CA", "41", "", 2]);
  assert.deepEqual(see("415", false, "CA"), ["US", "415", "", 3]);
  assert.deepEqual(see("+7 7"), ["KZ", "7", "", 1]);
});
