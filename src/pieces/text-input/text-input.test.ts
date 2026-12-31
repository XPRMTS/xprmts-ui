import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { KINDS, SAMPLES, textInputInside, type TextKind, WORDS } from "./markup.ts";
import { mount } from "./text-input.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** The browser's own check of a pattern, as newer browsers read it (`v`), and the older one (`u`). */
const matches = (pattern: string, text: string, flags: "u" | "v"): boolean => new RegExp(`^(?:${pattern})$`, flags).test(text);

function open(kind: TextKind = "email", more: { readonly readonly?: boolean } = {}) {
  const page = openPage();
  const root = page.add();
  const field = page.add({}, root);
  const wrongLine = page.add({ "aria-live": "polite" }, field);
  const says = Object.assign(page.add({}, field), { id: "t-wrong", textContent: "" });
  const attributes = KINDS[kind];
  const control = Object.assign(page.add({ "aria-describedby": "t-help", "data-xpui-wrong": WORDS[kind].wrong ?? "", "data-xpui-missing": WORDS[kind].missing, inputmode: attributes.inputmode ?? "" }, field), {
    value: "",
    inputMode: attributes.inputmode ?? "",
    readOnly: more.readonly ?? false,
    disabled: false,
    form: null,
  });
  // the browser's own check: the pattern or the address, and "required"
  Object.defineProperty(control, "validity", {
    get: () => {
      const valueMissing = control.value === "";
      const isRight = attributes.type === "url" ? /^https?:\/\/\S+$/.test(control.value) : attributes.pattern === undefined || matches(attributes.pattern, control.value, "v");
      return { valueMissing, valid: !valueMissing && isRight };
    },
  });
  Object.assign(field.children, { ".xpui-form-field__control": control, ".xpui-form-field__says": says });
  Object.assign(root.children, { ".xpui-form-field__control": control, ".xpui-form-field__wrong": wrongLine });
  Object.assign(root, { querySelectorAll: (selector: string) => (selector === ".xpui-form-field" ? [field] : []) });
  Object.assign(root.ownerDocument, { addEventListener() {} });
  const copy = mount(asRoot(root));
  const typed = (text: string): void => {
    Object.assign(control, { value: text });
    control.dispatchEvent(new Event("input"));
  };
  return { page, copy, control, wrongLine, typed, look: () => [control.value, control.hasAttribute("aria-invalid") ? says.textContent : "", wrongLine.getAttribute("aria-live")] };
}

test("every kind takes what it should and turns away what it should", () => {
  const good: Readonly<Record<string, readonly string[]>> = {
    number: ["12", "-3", "3.5", "12,5", " 7 "],
    phone: ["+1 555 0100", "555-0100", "(555) 010 0100", "+44 20 7946 0000"],
  };
  const bad: Readonly<Record<string, readonly string[]>> = {
    number: ["", "x", "12x", "1.", ".5", "1 2"],
    phone: ["555", "+1 555 O100", "call me", "+1 555 0100 ext"],
  };
  for (const kind of ["number", "phone"] as const) {
    const { pattern } = KINDS[kind];
    for (const flags of ["u", "v"] as const) {
      for (const text of good[kind]!) assert.ok(matches(pattern!, text, flags), `${kind} takes "${text}" (${flags})`);
      for (const text of bad[kind]!) assert.ok(!matches(pattern!, text, flags), `${kind} turns away "${text}" (${flags})`);
    }
  }
});

test("a kind with a keyboard has the right one, and a caret that the browser can tell of", () => {
  assert.deepEqual(Object.entries(KINDS).map(([kind, { type, inputmode }]) => [kind, type, inputmode ?? ""]), [
    ["text", "text", ""],
    ["email", "text", "email"],
    ["number", "text", "decimal"],
    ["phone", "tel", "tel"],
    ["web", "url", "url"],
  ]);
  // type="number" and type="email" would leave the marker without a place
  for (const { type } of Object.values(KINDS)) assert.ok(!["number", "email"].includes(type!));
});

test("each kind says what to do, in words that are not the browser's", () => {
  for (const [kind, words] of Object.entries(WORDS)) {
    for (const sentence of [words.missing, words.wrong ?? ""]) assert.doesNotMatch(sentence, /\u2014|please/i, kind);
    const markup = String(textInputInside({ id: `x-${kind}`, kind: kind as TextKind }));
    assert.match(markup, /required/);
    assert.match(markup, new RegExp(`name="${words.name}"`));
    if (words.wrong) assert.ok(markup.includes("data-xpui-wrong"), kind);
  }
  const states = String(textInputInside({ id: "y", optional: true, readonly: true, value: "Night shift" }));
  assert.ok(!/required/.test(states) && /readonly/.test(states) && /value="Night shift"/.test(states));
  assert.match(String(textInputInside({ id: "z", disabled: true })), /\sdisabled/);
});

test("a number pasted with a space is taken as it is meant, and free text is left alone", () => {
  const number = open("number");
  Object.assign(number.control, { value: "  12 " });
  number.control.dispatchEvent(new Event("change"));
  assert.equal(number.control.value, "12");
  const text = open("text");
  Object.assign(text.control, { value: "  two  " });
  text.control.dispatchEvent(new Event("change"));
  assert.equal(text.control.value, "  two  ");
});

test("it says what is wrong once the field is left, and takes it back as soon as it is right", () => {
  const { control, typed, copy, look } = open("web");
  typed("example.com");
  assert.equal(look()[1], "", "nothing is said while someone writes");
  copy.check();
  assert.equal(look()[1], "Start with https://, like https://example.com.");
  typed("https://example.com");
  assert.equal(look()[1], "");
  assert.ok(!control.hasAttribute("aria-invalid"));
});

test("a sentence that nobody asked for is not read out, and is again afterwards", () => {
  const { copy, look } = open();
  copy.hush(true);
  assert.equal(look()[2], "off");
  copy.hush(false);
  assert.equal(look()[2], "polite");
});

test("its demo can be stopped anywhere, and leaves the field as it was", async () => {
  for (const kind of ["text", "email", "number", "phone", "web"] as const) {
    await checkDemo(demo, () => {
      const { control, copy, look, page } = open(kind);
      return { page, copy, look, use: () => void (Object.assign(control, { value: SAMPLES[kind] }), copy.root.dispatchEvent(Object.defineProperty(new Event("change"), "target", { value: control }))) };
    });
  }
});
