import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues, rootAttributes } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { ENTER, mount } from "./number-pad.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open() {
  const page = fakePage();
  const values = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  page.body.append(root);
  const field = root.querySelector("input")!;
  const input = Object.assign(field, {
    maxLength: Number(field.getAttribute("maxlength")), selectionStart: 0, selectionEnd: 0,
    setRangeText(text: string, from: number, to: number) {
      field.value = field.value.slice(0, from) + text + field.value.slice(to);
      this.selectionStart = this.selectionEnd = from + text.length;
    },
  });
  Object.defineProperty(field, "validity", { get: () => ({ valid: !!field.value, valueMissing: !field.value }) });
  const copy = mount(asRoot(root));
  const key = (name: string) => root.querySelector(`[data-xpui-key="${name}"]`)!;
  const use = () => { key("2").click(); key("Enter").click(); };
  const look = () => [field.value, root.querySelector(".xpui-form-field__help span")!.textContent] as const;
  return { page, copy, key, input, look, use };
}

test("a canceled touch leaves the amount alone, and a click edits the selection", () => {
  const { page, copy, key, input } = open();
  page.pointer("pointerdown", key("3"), { pointerType: "touch" });
  page.pointer("pointercancel", key("3"), { pointerType: "touch" });
  assert.equal(input.value, "");
  for (const digit of "1234567") key(digit).click();
  assert.equal(input.value, "123456");
  input.selectionStart = 2;
  key("0").click();
  assert.equal(input.value, "120");
  key("Enter").click();
  assert.equal(copy.root.querySelector(".xpui-form-field__help span")!.textContent, "Entered 120");
  copy.destroy();
  key("Backspace").click();
  assert.equal(input.value, "120");
});

test("keyboard clicks stay in this pad, skip repeats and let the page refuse Enter", () => {
  const { page, copy, key, input, look } = open();
  page.press("4");
  key("1").focus();
  page.press("Enter");
  assert.equal(input.getAttribute("aria-invalid"), "true");
  page.press("2");
  assert.ok(key("2").hasAttribute("data-xpui-tapped"));
  page.press("9");
  page.press("Backspace");
  page.press("6", { repeat: true });
  const heard: string[] = [];
  copy.root.addEventListener(ENTER, (event) => {
    heard.push((event as CustomEvent).detail.value);
    event.preventDefault();
  });
  page.press("Enter");
  page.press("Enter", { repeat: true });
  assert.deepEqual(heard, ["2"]);
  assert.equal(input.hasAttribute("aria-invalid"), false);
  assert.doesNotMatch(look()[1], /Entered/);
  copy.destroy();
});

test("a preset outside the keys keeps its own Enter and Space actions", () => {
  const { page, copy, input } = open();
  const [preset] = page.read('<button type="button">Clear</button>') as [Item];
  copy.root.append(asRoot(preset));
  preset.focus();
  assert.equal(page.press("Enter").defaultPrevented, false);
  assert.equal(page.press(" ").defaultPrevented, false);
  assert.equal(input.hasAttribute("aria-invalid"), false);
  copy.destroy();
});

test("the copied lines receive the amount", () => checkDemo(demo, open));
