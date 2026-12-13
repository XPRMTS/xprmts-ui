import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { mount } from "./sign-in-form.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

type Form = FakeElement & { submit?: unknown };

/** `before` is what a page has done to the form before it is mounted. */
function open(before: (form: Form) => void = () => {}) {
  const page = openPage();
  /** Each time the browser's own `submit` was called: on what, and the password's kind at that moment. */
  const sent: [on: unknown, type: string][] = [];
  class FakeForm extends FakeElement {
    submit(): void {
      sent.push([this, password.type]);
    }
  }
  const view = Object.assign(new EventTarget(), page.html.ownerDocument.defaultView);
  const own: FakeDocument = Object.assign(new EventTarget(), page.html.ownerDocument, { defaultView: view, createElement: () => ({}) }); // no canvas: the letters change at once, their movement is tested at reveal.ts
  const part = (more: object = {}, inside: Record<string, FakeElement> = {}, Kind = FakeElement): FakeElement => {
    const made = Object.assign(new Kind(own, {}, page.html), { matches: () => false, querySelectorAll: () => [], append() {}, replaceChildren() {}, cloneNode: () => undefined, toggleAttribute() {}, ...more });
    Object.assign(made.children, inside);
    return made;
  };
  const says = part({ textContent: "" });
  const password = part({ type: "password" }) as FakeElement & { type: string };
  const field = (control: FakeElement): FakeElement => part({}, { ".xpui-form-field__control": control, ".xpui-form-field__says": says });
  const fields = [field(part()), field(password)];
  const send = part({}, { ".xpui-button__block": part(), ".xpui-button__slice": part(), ".xpui-button__words": part({ children: [] }) });
  // the light and the press of "Show" are tested at the button
  const root = part({ querySelectorAll: (selector: string) => (selector === ".xpui-form-field" ? fields : []) }, { '[name="password"]': password, ".xpui-sign-in-form__show": part(), ".xpui-sign-in-form__send": send }, FakeForm) as Form;
  before(root);
  const copy = mount(asRoot(root));
  const state = (): string | null => send.getAttribute("data-xpui-state");
  return {
    page, copy, root, sent,
    busy: (): boolean => send.getAttribute("aria-busy") === "true",
    sentence: (): string => (password.hasAttribute("aria-invalid") ? (says as FakeElement & { textContent: string }).textContent : ""),
    /** How far the colour has run while it says that it is done is tested at the button. */
    look: (): unknown => [state(), send.getAttribute("aria-busy"), password.hasAttribute("aria-invalid"), state() === "done" || (send.style.properties.get("--xpui-button-breath") ?? "0")],
    /** As in a browser: the form hears it first, then the window. */
    submit(): void {
      const event = new Event("submit", { cancelable: true });
      root.dispatchEvent(event);
      const above = Object.defineProperty(new Event("submit"), "target", { value: root });
      view.dispatchEvent(Object.defineProperty(above, "defaultPrevented", { value: event.defaultPrevented }));
    },
    password,
    goes: (): void => void view.dispatchEvent(new Event("pagehide")),
    otherTab: (): void => void (own as FakeDocument & EventTarget).dispatchEvent((Object.assign(own, { hidden: true }), new Event("visibilitychange"))),
    comesBack: (persisted: boolean): void => void view.dispatchEvent(Object.assign(new Event("pageshow"), { persisted })),
  };
}

test("what was said about the last try is gone with the next one", () => {
  const { copy, submit, sentence } = open();
  copy.fail("Email or password is not right.");
  assert.equal(sentence(), "Email or password is not right.");
  submit();
  assert.equal(sentence(), "");
});

test("sent by the browser it takes no second press, and is ready again when someone comes back", () => {
  const { copy, submit, busy, comesBack } = open();
  submit();
  assert.ok(busy());
  comesBack(false);
  assert.ok(busy());
  comesBack(true);
  assert.ok(!busy());
  copy.destroy();
  submit();
  assert.ok(!busy(), "nothing outlives it");
});

test("who leaves with the password shown, or goes to another tab, finds it hidden again", () => {
  for (const way of ["goes", "otherTab"] as const) {
    const its = open();
    const show = its.copy.root.querySelector(".xpui-sign-in-form__show")!;
    show.dispatchEvent(new Event("click"));
    assert.deepEqual([its.password.type, show.getAttribute("aria-label")], ["text", "Hide password"]);
    its[way]();
    assert.deepEqual([its.password.type, show.getAttribute("aria-label")], ["password", "Show password"], way);
  }
});

test("a script that sends it with form.submit() sends it once, with the password hidden", () => {
  const { copy, root, sent, password } = open();
  const show = root.querySelector(".xpui-sign-in-form__show")!;
  const submit = (): void => (root.submit as () => void)();
  submit();
  show.dispatchEvent(new Event("click"));
  submit();
  assert.deepEqual(sent, [[root, "password"], [root, "password"]]);
  assert.deepEqual([password.type, show.getAttribute("aria-label")], ["password", "Show password"]);
  mount(asRoot(root)); // the same copy again, and nothing around it twice
  submit();
  assert.equal(sent.length, 3);
  copy.destroy();
  assert.ok(!Object.hasOwn(root, "submit"), "it is the browser's own again");
  submit();
  assert.equal(sent.length, 4);
});

test("a form that was made in the document of a frame hides the password as well", () => {
  const types: string[] = [];
  class Theirs extends FakeElement {
    submit(): void {
      types.push(password.type);
    }
  }
  const { copy, root, password } = open((form) => void Object.setPrototypeOf(form, Theirs.prototype));
  root.querySelector(".xpui-sign-in-form__show")!.dispatchEvent(new Event("click"));
  (root.submit as () => void)();
  assert.deepEqual(types, ["password"]);
  copy.destroy();
  assert.equal(root.submit, Theirs.prototype.submit);
});

test("a form of the page's own kind still decides in its submit whether it is sent, and finds the password hidden", () => {
  const asked: string[] = [];
  let isReady = false;
  const { copy, root, sent, password } = open((form) => {
    const browsers = Object.getPrototypeOf(form) as { submit(): void };
    const theirs = {
      submit(this: Form): void {
        asked.push(password.type);
        if (isReady) browsers.submit.call(this);
      },
    };
    Object.setPrototypeOf(form, Object.setPrototypeOf(theirs, browsers) as object);
  });
  const submit = (): void => (root.submit as () => void)();
  root.querySelector(".xpui-sign-in-form__show")!.dispatchEvent(new Event("click"));
  submit();
  assert.deepEqual([asked, sent], [["password"], []]);
  isReady = true;
  submit();
  assert.deepEqual([asked.length, sent], [2, [[root, "password"]]]);
  copy.destroy();
  assert.ok(!Object.hasOwn(root, "submit"));
  submit();
  assert.deepEqual([asked.length, sent.length], [3, 2], "and theirs again without ours");
});

test("a submit that the page or a control has put on the form stays, before and after", () => {
  for (const theirs of [() => {}, { name: "submit" }]) {
    const first = open((form) => void (form.submit = theirs));
    assert.equal(first.root.submit, theirs);
    first.copy.destroy();
    assert.equal(first.root.submit, theirs);
    const same = open((form) => void (form.submit = form.submit)); // the browser's own, put there by the page
    const { submit } = same.root;
    same.copy.destroy();
    assert.ok(Object.hasOwn(same.root, "submit") && same.root.submit === submit);
    const later = open();
    later.root.submit = theirs;
    later.copy.destroy();
    assert.equal(later.root.submit, theirs, "put there later, it is not ours to take off");
  }
});

test("a page that sends it itself says when it works", () => {
  const { copy, submit, busy } = open();
  copy.root.addEventListener("submit", (event) => event.preventDefault());
  submit();
  assert.ok(!busy());
});

test("its demo can be stopped anywhere, and leaves the form ready", async () => {
  await checkDemo(demo, () => {
    const { page, copy, look, submit, sentence } = open();
    return { page, copy, look, use: submit, speaks: sentence };
  });
});
