import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, type FakeDocument, openPage } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { searchInside } from "./markup.ts";
import { mount, resultsIn } from "./search-field.ts";

/** What the pretend elements of these tests are given, as a browser's own have them. */
type Part = FakeElement & { value: string; textContent: string; type: string };

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open() {
  const page = openPage();
  const own: FakeDocument = Object.assign(new EventTarget(), page.html.ownerDocument, { createElement: () => ({}) });
  const part = (more: object = {}, inside: Record<string, FakeElement> = {}): Part => {
    const made = Object.assign(new FakeElement(own, {}, page.html), { matches: () => false, querySelectorAll: () => [], ...more });
    Object.assign(made.children, inside);
    return made as unknown as Part;
  };
  const says = part({ textContent: "" });
  let focused = 0;
  const control = part({ type: "search", value: "", form: null, focus: () => void focused++ });
  Object.defineProperty(control, "validity", { get: () => ({ valueMissing: control.value === "", valid: control.value !== "" }) });
  const help = part({ textContent: "Looks in names only." });
  const clearing = part();
  const field = part({}, { ".xpui-form-field__control": control, ".xpui-form-field__says": says });
  const root = part(
    { querySelectorAll: (selector: string) => (selector === ".xpui-form-field" ? [field] : []) },
    { ".xpui-form-field__control": control, ".xpui-search-field__clear": clearing, ".xpui-form-field__help > span": help },
  );
  const copy = mount(asRoot(root));
  const typed = (text: string): void => {
    Object.assign(control, { value: text });
    control.dispatchEvent(new Event("input"));
  };
  const key = (name: string): Event => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key: name });
    control.dispatchEvent(event);
    return event;
  };
  return {
    page, copy, control, clearing, help, root, typed, key, focused: (): number => focused,
    look: (): unknown => [control.value, clearing.hasAttribute("inert"), root.hasAttribute("data-xpui-waiting"), help.textContent, help.getAttribute("aria-live")],
  };
}

test("the line below says how many, in the words of one, none and many", () => {
  assert.deepEqual([0, 1, 2, 1204].map(resultsIn), ["No results", "1 result", "2 results", "1,204 results"]);
  assert.deepEqual([NaN, -1, Infinity].map(resultsIn), ["", "", ""]);
});

test("Clear is out of reach until there is something to clear", () => {
  const { typed, clearing } = open();
  assert.ok(clearing.hasAttribute("inert"));
  typed("con");
  assert.ok(!clearing.hasAttribute("inert"));
  typed("");
  assert.ok(clearing.hasAttribute("inert"));
});

test("Clear and Escape empty it, keep the focus in the field, and tell the page as typing would", () => {
  const { typed, clearing, control, focused, key } = open();
  let heard = 0;
  control.addEventListener("input", () => void heard++);
  typed("con");
  heard = 0;
  clearing.dispatchEvent(new Event("click"));
  assert.deepEqual([control.value, focused(), heard], ["", 1, 1]);
  typed("con");
  const escape = key("Escape");
  assert.deepEqual([control.value, escape.defaultPrevented, focused()], ["", true, 2]);
  const second = key("Escape");
  assert.ok(!second.defaultPrevented, "with nothing to clear, Escape is left to whatever is around the field");
});

test("a press on Clear does not take the caret out of the field", () => {
  const { clearing, root, control } = open();
  Object.assign(root.ownerDocument, { activeElement: control });
  const down = new Event("mousedown", { cancelable: true });
  clearing.dispatchEvent(down);
  assert.ok(down.defaultPrevented);
});

test("waiting shows while results are on their way, and the count is said once they are here", () => {
  const { typed, copy, root, help } = open();
  typed("con");
  copy.setWaiting(true);
  assert.ok(root.hasAttribute("data-xpui-waiting"));
  assert.equal(help.textContent, "Looks in names only.", "nothing is read out while it waits");
  copy.setResults(2);
  assert.ok(!root.hasAttribute("data-xpui-waiting"));
  assert.equal(help.textContent, "2 results");
  typed("");
  assert.equal(help.textContent, "Looks in names only.", "an emptied field has no results");
  copy.setWaiting(true);
  assert.ok(!root.hasAttribute("data-xpui-waiting"), "nothing waits for an empty field");
});

test("less movement: the glass takes the accent and does not breathe", () => {
  const { typed, copy, root, page } = open();
  typed("con");
  copy.setWaiting(true);
  assert.ok(root.hasAttribute("data-xpui-breathes"));
  page.prefersReduced(true);
  assert.ok(!root.hasAttribute("data-xpui-breathes"));
  assert.ok(root.hasAttribute("data-xpui-waiting"));
});

test("it is a real search field in a form, and sends nothing it was not given", () => {
  const markup = String(searchInside({ id: "s" }));
  assert.match(markup, /type="search"/);
  assert.match(markup, /name="q"/);
  assert.match(markup, /required/);
  assert.match(markup, /role="status"/);
  assert.match(markup, /aria-label="Clear search"/);
  assert.match(markup, /inert/);
  assert.doesNotMatch(markup, /value=/);
});

test("its demo can be stopped anywhere, and leaves the field as it was", async () => {
  await checkDemo(demo, () => {
    const { control, copy, look, page } = open();
    return { page, copy, look, use: () => void copy.root.dispatchEvent(Object.defineProperty(new Event("input"), "target", { value: control })) };
  });
});
