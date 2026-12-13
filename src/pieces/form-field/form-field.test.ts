import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { mount } from "./form-field.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open() {
  const page = openPage();
  const root = page.add();
  const says = Object.assign(page.add({}, root), { id: "email-wrong", textContent: "" });
  const control = Object.assign(page.add({ "aria-describedby": "email-help", "data-xpui-wrong": "Enter the whole address." }, root), { value: "anna@example.com", validity: { valid: true, valueMissing: false }, form: null });
  Object.assign(root.children, { ".xpui-form-field__control": control, ".xpui-form-field__says": says });
  Object.assign(root.ownerDocument, { addEventListener() {} });
  const copy = mount(asRoot(root));
  return { page, copy, control, look: () => (control.hasAttribute("aria-invalid") ? says.textContent : "") };
}

test("the lines people copy ask about what was typed", async () => {
  await checkDemo(demo, () => {
    const { control, ...one } = open();
    return { ...one, use: () => void one.copy.root.dispatchEvent(Object.defineProperty(new Event("change"), "target", { value: control })) };
  });
});

test("a sentence from the page is tied to the control, and the next letter takes it back", () => {
  const { copy, control, look } = open();
  copy.setWrong("This address is taken.");
  assert.deepEqual([look(), control.getAttribute("aria-describedby")], ["This address is taken.", "email-wrong"]);
  control.dispatchEvent(new Event("input"));
  assert.deepEqual([look(), control.getAttribute("aria-describedby")], ["", "email-help"]);
});
