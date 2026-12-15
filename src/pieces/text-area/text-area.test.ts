import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, type FakeDocument, openPage } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { textAreaInside } from "./markup.ts";
import { countOf, defaults, lengthOf, mount, nearOf } from "./text-area.ts";

/** What the pretend elements of these tests are given, as a browser's own have them. */
type Part = FakeElement & { value: string; textContent: string; type: string };

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const LINE = 24;
const PER_LINE = 20;

function open(more: { readonly max?: number } = {}) {
  const page = openPage();
  const view = Object.assign(new EventTarget(), page.html.ownerDocument.defaultView, { getComputedStyle: () => ({ minHeight: "120px", maxHeight: "240px" }) });
  const own: FakeDocument = Object.assign(new EventTarget(), page.html.ownerDocument, { defaultView: view });
  const part = (extra: object = {}, inside: Record<string, FakeElement> = {}): Part => {
    const made = Object.assign(new FakeElement(own, {}, page.html), { matches: () => false, querySelectorAll: () => [], ...extra });
    Object.assign(made.children, inside);
    return made as unknown as Part;
  };
  const says = part({ textContent: "" });
  const control = part({ value: "", form: null, scrollTop: 0, offsetWidth: 300, offsetHeight: 120, clientHeight: 118, setCustomValidity: (sentence: string) => void (custom = sentence) });
  let custom = "";
  // as the browser lays it out: the text at 20 signs to the line, and never lower than the box is, which is 0 while it is measured
  Object.defineProperty(control, "scrollHeight", { get: () => Math.max(Math.ceil(Array.from(control.value).length / PER_LINE) * LINE + 22, 118) });
  Object.defineProperty(control, "validity", { get: () => ({ valueMissing: control.value === "", valid: control.value !== "" && custom === "" }) });
  Object.assign(control.style, { getPropertyValue: (name: string) => control.style.properties.get(name) ?? "" });
  const count = part({ textContent: "" });
  const said = part({ textContent: "" });
  const field = part({}, { ".xpui-form-field__control": control, ".xpui-form-field__says": says });
  const root = part({ querySelectorAll: (selector: string) => (selector === ".xpui-form-field" ? [field] : []) }, { ".xpui-form-field__control": control, ".xpui-text-area__count": count, ".xpui-text-area__said": said });
  const copy = mount(asRoot(root), more.max === undefined ? {} : { max: more.max });
  const typed = (words: string): void => {
    Object.assign(control, { value: words });
    control.dispatchEvent(new Event("input"));
  };
  const settle = (): void => void page.frames(120, 16);
  return {
    page, copy, control, count, said, root, typed, settle,
    sentence: (): string => (control.hasAttribute("aria-invalid") ? says.textContent : ""),
    custom: (): string => custom,
    height: (): number => parseFloat(control.style.properties.get("height") ?? "0"),
    look: (): unknown => [control.value, root.hasAttribute("data-xpui-count") ? count.textContent : "", root.getAttribute("data-xpui-count"), control.style.properties.get("height"), said.textContent],
  };
}

test("the counter speaks up an eighth from the limit, and over it says how many", () => {
  assert.deepEqual([20, 80, 280, 2000].map(nearOf), [10, 10, 35, 250]);
  assert.deepEqual(countOf(100, 280), { words: "", left: 180 });
  assert.deepEqual(countOf(245, 280), { state: "near", words: "35 left", left: 35 });
  assert.deepEqual(countOf(280, 280), { state: "near", words: "0 left", left: 0 });
  assert.deepEqual(countOf(286, 280), { state: "over", words: "6 over", left: -6 });
  assert.equal(lengthOf("a😀\n"), 3, "a sign made of two parts counts once, a line break once");
});

test("it is calm until it matters, and says so only near the limit", () => {
  const { typed, root } = open({ max: 60 });
  typed("x".repeat(40));
  assert.equal(root.getAttribute("data-xpui-count"), null);
  typed("x".repeat(52));
  assert.equal(root.getAttribute("data-xpui-count"), "near");
  typed("x".repeat(66));
  assert.equal(root.getAttribute("data-xpui-count"), "over");
  typed("x".repeat(10));
  assert.equal(root.getAttribute("data-xpui-count"), null);
});

test("it never cuts, and past the limit the browser's own check holds the form back and says what to do", () => {
  const { typed, control, count, custom, copy } = open({ max: 60 });
  typed("x".repeat(66));
  assert.equal(control.value.length, 66, "nothing was taken away");
  assert.equal(count.textContent, "6 over");
  assert.equal(custom(), "Take out 6 characters.");
  copy.check();
  assert.equal(control.getAttribute("aria-invalid"), "true");
  typed("x".repeat(59));
  assert.equal(custom(), "");
  assert.ok(!control.hasAttribute("aria-invalid"));
  typed("x".repeat(61));
  assert.equal(custom(), "Take out 1 character.");
});

test("a screen reader hears it coming near, the last few, and going over, and not every letter", () => {
  const { typed, said } = open({ max: 80 });
  const heard: string[] = [];
  for (let n = 60; n <= 90; n++) {
    typed("x".repeat(n));
    if (said.textContent && heard.at(-1) !== said.textContent) heard.push(said.textContent);
  }
  assert.deepEqual(heard, ["10 left", "5 left", "1 left", "0 left", "1 over the limit"]);
});

test("what plays by itself is not read out", () => {
  const { typed, said, copy } = open({ max: 60 });
  copy.hush(true);
  typed("x".repeat(66));
  assert.equal(said.textContent, "");
});

test("it grows with the text up to its tallest, and then scrolls", () => {
  const { typed, settle, height, root, copy } = open();
  assert.equal(height(), 120);
  typed("x".repeat(100));
  settle();
  assert.equal(height(), 5 * LINE + 22 + 2);
  assert.equal(root.getAttribute("data-xpui-scrolls"), null);
  typed("x".repeat(400));
  settle();
  assert.equal(height(), 240);
  assert.ok(root.hasAttribute("data-xpui-scrolls"));
  typed("");
  settle();
  assert.equal(height(), 120);
  assert.ok(!root.hasAttribute("data-xpui-scrolls"));
  copy.destroy();
  assert.ok(!root.hasAttribute("data-xpui-grows"));
});

test("less movement: it is as high as its text at once", () => {
  const { typed, page, height } = open();
  page.prefersReduced(true);
  typed("x".repeat(100));
  assert.equal(height(), 5 * LINE + 22 + 2);
});

test("the markup is a real field with a limit that is the script's, and no `maxlength` that would cut", () => {
  const markup = String(textAreaInside({ id: "a", value: "Please ring twice." }));
  assert.match(markup, /<textarea[^>]*name="message"/);
  assert.doesNotMatch(markup, /maxlength/);
  assert.match(markup, /class="xpui-text-area__count" aria-hidden="true"/);
  assert.match(markup, />Please ring twice\.<\/textarea>/);
  assert.equal(defaults.max, 280);
});

test("its demo can be stopped anywhere, and leaves the field as it was", async () => {
  await checkDemo(demo, () => {
    const { control, copy, look, page } = open({ max: 60 });
    return { page, copy, look, use: () => void (Object.assign(control, { value: "Please ring twice." }), copy.root.dispatchEvent(Object.defineProperty(new Event("change"), "target", { value: control }))) };
  });
});
