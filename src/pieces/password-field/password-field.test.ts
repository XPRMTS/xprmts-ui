import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, type FakeDocument, openPage } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { passwordInside, rulesFor } from "./markup.ts";
import { meets, mount } from "./password-field.ts";

/** What the pretend elements of these tests are given, as a browser's own have them. */
type Part = FakeElement & { value: string; textContent: string; type: string };

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(kind: "new" | "current" = "new") {
  const page = openPage();
  const view = Object.assign(new EventTarget(), page.html.ownerDocument.defaultView);
  const own: FakeDocument = Object.assign(new EventTarget(), page.html.ownerDocument, { defaultView: view, createElement: () => ({}) }); // no canvas: the letters change at once, their movement is tested at reveal.ts
  const part = (more: object = {}, inside: Record<string, FakeElement> = {}): Part => {
    const made = Object.assign(new FakeElement(own, {}, page.html), { matches: () => false, querySelectorAll: () => [], append() {}, replaceChildren() {}, cloneNode: () => undefined, ...more });
    Object.assign(made.children, inside);
    return made as unknown as Part;
  };
  const says = part({ textContent: "" });
  let custom = "";
  const control = part({ type: "password", value: "", form: null, setCustomValidity: (sentence: string) => void (custom = sentence) });
  Object.defineProperty(control, "validity", { get: () => ({ valueMissing: control.value === "", valid: control.value !== "" && custom === "" }) });
  const help = part({ textContent: "Use a few words you will remember." });
  const said = part({ textContent: "" });
  const list =
    kind === "new"
      ? rulesFor(12).map(({ id, min, fix }) => {
          const li = part({}, { ".xpui-password-field__sr": part({ textContent: "" }) });
          li.setAttribute("data-xpui-rule", id);
          li.setAttribute("data-xpui-fix", fix);
          if (min) li.setAttribute("data-xpui-min", String(min));
          return li;
        })
      : [];
  const steps = list.map(() => part());
  const field = part({}, { ".xpui-form-field__control": control, ".xpui-form-field__says": says });
  const root = part(
    {
      querySelectorAll: (selector: string) => ({ ".xpui-form-field": [field], "[data-xpui-rule]": list, ".xpui-password-field__steps > span": steps })[selector] ?? [],
    },
    { ".xpui-form-field__control": control, ".xpui-password-field__show": part(), ".xpui-form-field__help > span": help, '.xpui-password-field__rules > [role="status"]': said },
  );
  const copy = mount(asRoot(root));
  const typed = (text: string): void => {
    Object.assign(control, { value: text });
    control.dispatchEvent(new Event("input"));
  };
  const met = (): boolean[] => list.map((li) => li.hasAttribute("data-xpui-met"));
  return {
    page, copy, control, root, view, typed, met, help, said, steps,
    sentence: (): string => (control.hasAttribute("aria-invalid") ? says.textContent : ""),
    look: (): unknown => [control.value, met(), steps.map((step) => step.hasAttribute("data-xpui-met")), root.hasAttribute("data-xpui-shows"), control.type],
    custom: (): string => custom,
  };
}

test("each rule is met by what it asks, in any alphabet", () => {
  assert.ok(meets("length", "abcdefghijkl", 12) && !meets("length", "abcdefghijk", 12));
  assert.ok(meets("length", "😀".repeat(12), 12), "a sign of two parts counts once");
  assert.ok(meets("case", "aB") && !meets("case", "ab") && !meets("case", "AB") && meets("case", "æÆ"));
  assert.ok(meets("number", "a1") && !meets("number", "abc") && meets("number", "٣"));
  assert.ok(!meets("something else", "anything"));
});

test("the rules tick off one by one as they are met, and let go when they are not", () => {
  const { typed, met, steps } = open();
  assert.deepEqual(met(), [false, false, false]);
  typed("harbour-lamp");
  assert.deepEqual(met(), [true, false, false]);
  typed("Harbour-lamp");
  assert.deepEqual(met(), [true, true, false]);
  typed("Harbour-lamp-9");
  assert.deepEqual([met(), steps.map((step) => step.hasAttribute("data-xpui-met"))], [[true, true, true], [true, true, true]]);
  typed("harbour");
  assert.deepEqual(met(), [false, false, false]);
});

test("the browser's own check holds the form back with the first thing to do, and lets it go when all is met", () => {
  const { typed, custom, control } = open();
  typed("harbour-lamp");
  assert.equal(custom(), "Add a small and a capital letter.");
  assert.equal(control.getAttribute("data-xpui-wrong"), "Add a small and a capital letter.");
  typed("Harbour-lamp-9");
  assert.equal(custom(), "");
  typed("");
  assert.equal(custom(), "", "nothing typed is the browser's own 'required'");
});

test("a sentence that is shown goes at the first letter that makes it right, not one letter later", () => {
  const { typed, copy, control, sentence } = open();
  typed("harbour");
  copy.check();
  assert.equal(sentence(), "Make it 12 characters or more.");
  typed("Harbour-lamp-9");
  assert.equal(sentence(), "");
  assert.ok(!control.hasAttribute("aria-invalid"));
});

test("the letters of the password are in no attribute and no sentence", () => {
  const { typed, root, control, help, said, copy } = open();
  typed("Zq7-harbour-lamp-ONLY");
  mock.timers.tick(2000);
  copy.setShown(true);
  copy.check();
  const written = [...root.given.values(), ...control.given.values(), help.textContent, said.textContent, ...Array.from(root.style.properties.values())];
  assert.ok(written.every((text) => !/harbour|Zq7/.test(String(text))), "none of it is the password");
});

test("a message about the rules comes only after the typing has rested, and only if the person is there to hear it", () => {
  const { typed, said, copy } = open();
  typed("a");
  typed("ab");
  mock.timers.tick(700);
  assert.equal(said.textContent, "");
  mock.timers.tick(200);
  assert.equal(said.textContent, "0 of 3 rules met");
  copy.hush(true);
  typed("Harbour-lamp-9");
  mock.timers.tick(2000);
  assert.equal(said.textContent, "", "what plays by itself is not read out");
});

test("Show and Hide change the field's kind and say what they will do next", () => {
  const { copy, control, root } = open();
  assert.equal(control.type, "password");
  copy.setShown(true);
  assert.deepEqual([control.type, copy.shown, root.hasAttribute("data-xpui-shows")], ["text", true, true]);
  copy.setShown(false);
  assert.deepEqual([control.type, copy.shown], ["password", false]);
});

test("it is hidden again as the form goes, as the page goes, and as the form is put back", () => {
  const { copy, control, view, root } = open();
  copy.setShown(true);
  root.dispatchEvent(new Event("submit", { cancelable: true }));
  assert.equal(control.type, "password");
  copy.setShown(true);
  view.dispatchEvent(new Event("pagehide"));
  assert.equal(control.type, "password");
});

test("it is hidden again when its tab goes out of sight, and not when the tab comes back", () => {
  const { copy, control, root } = open();
  const doc = root.ownerDocument as unknown as FakeDocument & EventTarget & { hidden: boolean };
  copy.setShown(true);
  assert.equal(control.type, "text");
  doc.dispatchEvent(new Event("visibilitychange")); // the tab is still in sight
  assert.equal(control.type, "text");
  Object.assign(doc, { hidden: true });
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(control.type, "password");
  Object.assign(doc, { hidden: false });
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(control.type, "password", "coming back does not show it again");
});

test("it says that Caps lock is on, in the line that is read out, and takes it back", () => {
  const { control, help } = open();
  const key = (type: string, on: boolean): void => void control.dispatchEvent(Object.assign(new Event(type), { getModifierState: (name: string) => name === "CapsLock" && on }));
  key("keydown", true);
  assert.equal(help.textContent, "Caps lock is on");
  key("keyup", true);
  assert.equal(help.textContent, "Caps lock is on");
  key("keydown", false);
  assert.equal(help.textContent, "Use a few words you will remember.");
  key("keydown", true);
  control.dispatchEvent(new Event("blur"));
  assert.equal(help.textContent, "Use a few words you will remember.");
});

test("a password manager gets what it looks for", () => {
  const markup = String(passwordInside({ id: "p" }));
  assert.match(markup, /type="password"/);
  assert.match(markup, /autocomplete="new-password"/);
  assert.match(markup, /name="password"/);
  assert.match(markup, /passwordrules="minlength: 12; required: lower; required: upper; required: digit;"/);
  const current = String(passwordInside({ id: "p", kind: "current" }));
  assert.match(current, /autocomplete="current-password"/);
  assert.doesNotMatch(current, /data-xpui-rule|passwordrules/);
  assert.doesNotMatch(markup, /value=/);
});

test("a current password has no rules", () => {
  const { typed, met, custom } = open("current");
  typed("x");
  assert.deepEqual([met(), custom()], [[], ""]);
});

test("its demo can be stopped anywhere, and leaves the field as it was", async () => {
  for (const kind of ["new", "current"] as const) {
    await checkDemo(demo, () => {
      const { control, copy, look, page } = open(kind);
      return { page, copy, look, use: () => void (Object.assign(control, { value: "Harbour-lamp-9" }), copy.root.dispatchEvent(Object.defineProperty(new Event("change"), "target", { value: control }))) };
    });
  }
});
