import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { mount } from "./error-signal.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(withButton = true) {
  const page = openPage();
  const own: FakeDocument = Object.assign(new EventTarget(), page.html.ownerDocument);
  const part = (more: object = {}, inside: Record<string, FakeElement> = {}, parent?: FakeElement): FakeElement => {
    const made = Object.assign(new FakeElement(own, {}, parent ?? page.html), { matches: () => false, querySelectorAll: () => [], append() {}, replaceChildren() {}, cloneNode: () => undefined, toggleAttribute() {}, ...more });
    Object.assign(made.children, inside);
    return made;
  };
  /** A field as the form field makes it: the control, the sentence, and the browser's word on the value. */
  const field = (name: string, valid = true) => {
    const says = part({ id: `${name}-wrong`, textContent: "" });
    const help = `${name}-help`;
    const control = part({ name, value: "", form: null, validity: { valid, valueMissing: false } }) as FakeElement & { name: string; validity: { valid: boolean } };
    control.setAttribute("aria-describedby", help);
    const root = part({}, { ".xpui-form-field__control": control, ".xpui-form-field__says": says });
    return { root, control, says };
  };
  const [email, code] = [field("email"), field("code")];
  const send = part({}, { ".xpui-button__block": part(), ".xpui-button__slice": part(), ".xpui-button__words": part({ children: [] }) });
  const form = part({ querySelectorAll: (selector: string) => (selector === ".xpui-form-field" ? [email.root, code.root] : []) }, withButton ? { ".xpui-error-signal__send": send } : {});
  const copy = mount(asRoot(form));
  const state = (): unknown => [send.getAttribute("data-xpui-state"), send.getAttribute("aria-busy"), send.getAttribute("data-xpui-state") === "done" || (send.style.properties.get("--xpui-button-breath") ?? "0")];
  const dips = (one = code): boolean => one.root.hasAttribute("data-xpui-dip");
  return {
    page, copy, form, email, code, dips, state,
    sentence: (one = code): string => (one.control.hasAttribute("aria-invalid") ? (one.says as FakeElement & { textContent: string }).textContent : ""),
    /** The animation is over, as the browser tells it. */
    over: (one = code, type = "animationend", name = "b"): void => void one.root.dispatchEvent(Object.assign(new Event(type), { animationName: `xpui-error-signal-dip-${name}` })),
  };
}

test("each sentence dips its field once, the same one again begins the dip anew, and with less movement the sentence comes and nothing dips", () => {
  const { page, copy, code, email, dips, over, sentence } = open();
  copy.setError("code", "That code ran out.");
  assert.deepEqual([sentence(), dips(), dips(email)], ["That code ran out.", true, false]);
  const first = code.root.getAttribute("data-xpui-dip");
  copy.setError("code", "That code ran out.");
  assert.notEqual(code.root.getAttribute("data-xpui-dip"), first, "the other animation, so that the dip begins anew");
  assert.ok(dips());
  over(code, "animationcancel", first!); // the first dip is cancelled by the restart: that is not the end of the second
  assert.ok(dips(), "the restarted dip goes on");
  over();
  assert.ok(!dips(), "the dip is over");
  copy.setError("code");
  assert.deepEqual([sentence(), dips()], ["", false]);
  page.prefersReduced(true); // less movement: the sentence is there and nothing dips
  copy.setError("code", "That code ran out.");
  assert.deepEqual([sentence(), dips()], ["That code ran out.", false]);
});

test("a field has to be there, the button is not needed, and what was said about the last try goes with the next one", () => {
  const { copy, form, sentence } = open();
  assert.throws(() => copy.setError("phone", "No."), RangeError);
  const bare = open(false).copy; // without the button the calls that are about it do nothing, and the fields go on
  bare.setWorking(true);
  bare.done();
  bare.reset();
  copy.fail("code", "That code ran out.");
  assert.equal(sentence(), "That code ran out.");
  form.dispatchEvent(new Event("submit", { cancelable: true }));
  assert.equal(sentence(), "");
});

test("the lines people copy ask about what was sent", async () => {
  await checkDemo(demo, () => {
    const { page, copy, form, code, state } = open();
    return { page, copy, look: () => [state(), form.hasAttribute("data-xpui-dip"), code.control.getAttribute("aria-invalid"), code.control.getAttribute("aria-describedby")], use: () => void form.dispatchEvent(new Event("submit", { cancelable: true })), speaks: () => (code.control.hasAttribute("aria-invalid") ? (code.says as FakeElement & { textContent: string }).textContent : "") };
  });
});
