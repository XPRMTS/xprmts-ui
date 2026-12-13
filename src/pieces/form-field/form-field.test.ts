import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { html, type Html } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { mount } from "./form-field.ts";
import { emailInput, fieldInside, fieldMarkup } from "./markup.ts";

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

test("an email address is one address, read as newer and as older browsers read a pattern", () => {
  for (const flag of ["v", "u"]) {
    const email = new RegExp(`^(?:${emailInput.pattern})$`, flag);
    for (const good of ["anna@example.com", " anna@example.com ", "o'neill+art@a-b.example.co", "anna@localhost", "jörg@müller.de"]) assert.match(good, email, flag);
    for (const bad of ["a,b@c.de", "a;b@c.de", "a:b@c.de", "a(b)@c.de", "<anna@c.de>", "Anna<anna@c.de", '"anna"@c.de', "a b@c.de", "a@b@c.de", "anna@", "@c.de", "anna@c..de", "anna"]) assert.doesNotMatch(bad, email, flag);
  }
});

test("a help that changes is read out, and is there and tied to the control before it has any words", () => {
  const field = (more: object): string => String(fieldInside({ id: "find", label: "Find", control: (tie) => html`<input ${tie}>`, ...more }));
  assert.match(field({ help: "12 results", live: true }), /<span id="find-help" role="status">12 results<\/span>/);
  assert.match(field({ live: true }), /aria-describedby="find-help".*<span id="find-help" role="status"><\/span>/s);
  assert.match(field({ help: "As on the parcel." }), /<span id="find-help">As on the parcel.<\/span>/);
  assert.doesNotMatch(field({}), /find-help/);
});

test("small and without a label to see are said on the root, the label stays for a screen reader, and without them nothing is said", () => {
  const field = { id: "tone", label: "Tone", control: (tie: Html) => html`<input ${tie}>` };
  assert.match(String(fieldMarkup(field)), /^<div class="xpui-form-field">/);
  assert.match(String(fieldMarkup({ ...field, size: "medium", hidesLabel: false })), /^<div class="xpui-form-field">/);
  const small = String(fieldMarkup({ ...field, size: "small", hidesLabel: true }));
  assert.match(small, /^<div class="xpui-form-field" data-xpui-size="small" data-xpui-label="hidden">/);
  assert.match(small, /<label class="xpui-form-field__label" for="tone">Tone<\/label>/);
});

test("a sentence from the page is tied to the control, and the next letter takes it back", () => {
  const { copy, control, look } = open();
  copy.setWrong("This address is taken.");
  assert.deepEqual([look(), control.getAttribute("aria-describedby")], ["This address is taken.", "email-wrong"]);
  control.dispatchEvent(new Event("input"));
  assert.deepEqual([look(), control.getAttribute("aria-describedby")], ["", "email-help"]);
});
