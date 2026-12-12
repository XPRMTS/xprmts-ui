import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { onReset, onReturn } from "../src/behaviours/form-reset.ts";
import { asRoot, openPage, type FakeElement, type FakePage } from "./support/page.ts";

type Field = { readonly name: string; form: EventTarget | null };

let page: FakePage;
let own: EventTarget;
let view: EventTarget;
let life: AbortController;
let root: FakeElement;
beforeEach(() => {
  page = openPage();
  life = new AbortController();
  mock.timers.enable({ apis: ["setTimeout"] });
  view = new EventTarget();
  own = Object.assign(new EventTarget(), { defaultView: view });
  root = page.add();
  Object.assign(root, { ownerDocument: own });
});
afterEach(() => mock.timers.reset());

/** What a browser does: it tells, and puts the fields back only if nobody has stopped it. */
function reset(form: EventTarget, putBack: () => void, { on = own, stopped = false } = {}): void {
  const event = Object.defineProperty(new Event("reset", { cancelable: true }), "target", { value: form });
  on.dispatchEvent(event);
  if (stopped) event.preventDefault();
  else putBack();
}

/** The fields of a piece, and what it was told about them. */
function fields(...forms: (EventTarget | null)[]): { all: Field[]; told: string[] } {
  const all = forms.map((form, i) => ({ name: `${"abc"[i]}1`, form }));
  const told: string[] = [];
  onReset(asRoot(root), life.signal, () => all, (back) => told.push(back.map(({ name }) => name).join(" ")));
  return { all, told };
}

test("a piece is told once its fields are back, and only of the ones in that form", () => {
  const [form, other] = [new EventTarget(), new EventTarget()];
  const { all, told } = fields(form, other, form);
  reset(form, () => all.forEach((field, i) => Object.assign(field, { name: `${"abc"[i]}0` })));
  assert.deepEqual(told, [], "not while the form still says so");
  mock.timers.tick(0);
  assert.deepEqual(told, ["a0 c0"]);
});

test("a form that is none of its own, or that someone stopped, tells nothing", () => {
  const form = new EventTarget();
  const { told } = fields(form, null);
  reset(new EventTarget(), () => {});
  reset(form, () => {}, { stopped: true });
  mock.timers.tick(0);
  assert.deepEqual(told, []);
});

test("fields that came later count as well", () => {
  const form = new EventTarget();
  const { all, told } = fields(null);
  all.push({ name: "new", form });
  reset(form, () => {});
  mock.timers.tick(0);
  assert.deepEqual(told, ["new"]);
});

test("a form in a shadow tree is heard there, where its reset stays", () => {
  const form = new EventTarget();
  const tree = page.shadow(page.add());
  root.parent = tree;
  const { told } = fields(form);
  reset(form, () => {}, { on: tree });
  mock.timers.tick(0);
  assert.deepEqual(told, ["a1"]);
});

test("someone came back to the page: told when it was loaded again, not when it was only asleep", () => {
  let told = 0;
  onReturn(asRoot(root), life.signal, () => told++);
  view.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
  assert.equal(told, 0);
  view.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
  assert.equal(told, 1);
});

test("after the end nothing is told, also not what was on its way", () => {
  const form = new EventTarget();
  const { told } = fields(form);
  onReturn(asRoot(root), life.signal, () => told.push("return"));
  reset(form, () => {});
  life.abort();
  mock.timers.tick(0);
  reset(form, () => {});
  view.dispatchEvent(new Event("pageshow"));
  mock.timers.tick(0);
  assert.deepEqual(told, []);
});
