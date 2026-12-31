import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { COMPLETE_EVENT, mount } from "./one-time-code.ts";
import { piece } from "./piece.ts";

/** What a browser's text field has and the fake page's element does not. */
type Field = Item & { readOnly: boolean; selectionStart: number; selectionEnd: number; hidden: boolean };

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** The piece in a form. */
function open(values: object = {}, reduced = true) {
  const page = fakePage();
  page.prefersReduced(reduced);
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  const [form] = page.read("<form></form>") as [Item];
  form.append(root);
  page.body.append(form);
  const input = root.querySelector(".xpui-one-time-code__input")! as Field;
  // a browser has these; the fake page has none of them
  Object.assign(input, {
    form,
    readOnly: false,
    selectionStart: 0,
    selectionEnd: 0,
    setSelectionRange(from: number, to: number) {
      Object.assign(this, { selectionStart: from, selectionEnd: to });
    },
  });
  const copy = mount(asRoot(root));
  const box = root.querySelector(".xpui-one-time-code__box")!;
  const heard: string[] = [];
  root.addEventListener(COMPLETE_EVENT, ((event: CustomEvent<{ code: string }>) => void heard.push(event.detail.code)) as never);
  /** Typed or pasted: the field has this now, with its caret at `at`. */
  function type(text: string, inputType = "insertText", at = text.length): void {
    Object.assign(input, { value: text, selectionStart: at, selectionEnd: at });
    input.dispatchEvent(Object.assign(new Event("input", { bubbles: true }), { inputType }));
  }
  const says = (): string => (input.hasAttribute("aria-invalid") ? root.querySelector(".xpui-form-field__says")!.textContent : "");
  const said = (): string => root.querySelector(".xpui-one-time-code__said")!.textContent;
  const look = (): unknown[] => [input.value, box.getAttribute("data-xpui-state"), input.readOnly, says(), root.hasAttribute("data-xpui-lands") ? 1 : 0, root.querySelectorAll(".xpui-one-time-code__digit").map((one) => one.textContent).join("")];
  return { page, root, form, input, copy, heard, type, says, said, look };
}

test("the form sends one value, a phone's fill and a paste with spaces end as the whole code, and the field is a code field", () => {
  const { input, form, type, heard, copy } = open();
  assert.deepEqual(
    ["autocomplete", "inputmode", "name", "pattern"].map((name) => input.getAttribute(name)),
    ["one-time-code", "numeric", "code", "[0-9]{6}"],
  );
  type("123 456", "insertFromPaste");
  assert.deepEqual([input.value, heard], ["123456", ["123456"]]);
  assert.equal(copy.code(), "123456");
  form.dispatchEvent(new Event("reset", { bubbles: true }));
  mock.timers.tick(1);
  assert.deepEqual([input.value, copy.code()], ["", ""]);
  type("48a2 9137", "insertReplacementText"); // a phone's fill, with a sign that is not a digit and one too many
  assert.deepEqual([input.value, heard.at(-1)], ["482913", "482913"]);
});

test("a completed code leaves one empty, editable set of places after remount and reset", () => {
  const { root, input, copy, type, look, heard } = open();
  type("123456");
  assert.deepEqual([input.readOnly, look()[5]], [true, "123456"]);
  copy.destroy();
  assert.deepEqual([input.readOnly, input.hasAttribute("aria-busy"), look()[1], look()[5]], [false, false, null, ""]);
  const next = mount(asRoot(root));
  assert.deepEqual([next.code(), look()[5]], ["123456", "123456"]);
  next.reset();
  assert.equal(root.querySelectorAll(".xpui-one-time-code__digits").length, 1);
  assert.deepEqual(look(), ["", null, false, "", 0, ""]);
  type("654321");
  assert.deepEqual([next.code(), look()[5], heard], ["654321", "654321", ["123456", "654321"]]);
});

test("Backspace in the middle keeps the caret where it was, and a wrong code stays to be mended", () => {
  const { input, type, heard, copy, says, look } = open();
  type("4829", "insertText");
  // a sign deleted in the middle: the field's own work, the caret is left where the browser put it
  type("489", "deleteContentBackward", 2);
  assert.deepEqual([input.value, input.selectionStart, heard], ["489", 2, []]);
  type("48a9", "insertText", 3); // a letter in the middle of digits is taken out, and the caret stays behind the sign it was behind
  assert.deepEqual([input.value, input.selectionStart], ["489", 2]);
  type("482913");
  assert.deepEqual([heard, input.readOnly, look()[1]], [["482913"], true, "checking"], "complete: waits for the page");
  copy.reject("That code is not right.");
  assert.deepEqual([input.value, input.readOnly, says()], ["482913", false, "That code is not right."]);
  type("48291"); // mended: the sentence goes at the next change
  assert.deepEqual([says(), heard.length], ["", 1]);
  type("482910");
  assert.equal(heard.length, 2);
});

test("a right code closes the places up, says it once, and takes the field back with reset; a pasted code lands place by place and ends", async () => {
  const { page, root, input, type, copy, said, look } = open({}, false);
  type("482913", "insertFromPaste");
  assert.deepEqual([root.querySelectorAll(".xpui-one-time-code__digit").map((one) => one.textContent).join(""), look()[4]], ["482913", 1], "one sign for each place lands");
  page.frames(60);
  await new Promise(setImmediate); // the landing is over when its movements are
  assert.deepEqual([look()[4], page.waiting()], [0, 0], "they land and nothing is left over");
  assert.equal(look()[5], "482913");
  copy.accept();
  assert.deepEqual([look()[1], said(), input.value], ["right", "Code accepted", "482913"]);
  copy.reset();
  assert.deepEqual([...look().slice(0, 4), look()[5]], ["", null, false, "", ""]);
});

test("its demo can be stopped anywhere, and leaves the field empty", async () => {
  await checkDemo(demo, () => {
    const { page, copy, type, look, said } = open({}, false);
    return { page, copy, look, speaks: () => (look()[3] || said()) as string, use: () => type("482913") };
  });
});
