import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { ADD, mount, RESET } from "./empty-state.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open() {
  const page = fakePage();
  const all = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  const press = (name: string): void => void root.querySelector(`.xpui-empty-state__${name}`)!.dispatchEvent(new Event("click", { bubbles: true }));
  const open = (): string => (root.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-empty-state-open");
  const show = (): string => (root.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-empty-state-show");
  return { page, root, copy, press, open, show, state: () => root.getAttribute("data-xpui-state"), said: () => root.querySelector(".xpui-empty-state__said")!.textContent };
}

test("pressing the button adds the row and says so, and start over brings it back", () => {
  const { copy, press, state, said } = open();
  const told: string[] = [];
  for (const name of [ADD, RESET]) copy.root.addEventListener(name, () => told.push(name));
  press("button");
  assert.deepEqual([state(), said(), told], ["filled", "Note added. There is 1 note.", [ADD]]);
  press("restart");
  assert.deepEqual([state(), said(), told], [null, "", [ADD, RESET]]);
});

test("a page that cancels the press shows its own list", () => {
  const { copy, press, state } = open();
  copy.root.addEventListener(ADD, (event) => event.preventDefault());
  press("button");
  assert.equal(state(), null);
});

test("the room opens for a hint and closes again, and nothing is left running", () => {
  const { page, copy, open: room } = open();
  copy.hint(true);
  page.frames(5, 20);
  const half = Number(room());
  assert.ok(half > 0 && half < 1, `on its way: ${half}`);
  page.frames(200, 20);
  assert.equal(Number(room()), 1);
  copy.hint(false);
  page.frames(300, 20);
  assert.deepEqual([room(), page.waiting()], ["", 0]);
  page.prefersReduced(true);
  copy.hint(true);
  assert.equal(room(), "1");
});

test("the room opens first, and the row comes into it only once it is open, whole", () => {
  const { page, copy, open: room, show } = open();
  copy.hint(true);
  const seen: [number, number][] = [];
  for (let i = 0; i < 400; i++) {
    page.frames(1, 16);
    seen.push([Number(room()), Number(show() || 0)]);
  }
  assert.ok(seen.some(([open, show]) => open > 0.1 && open < 0.9 && show === 0), "the room is on its way while the row is not there");
  assert.ok(seen.every(([open, show]) => show === 0 || open >= 0.97), "a row is seen only in a room that is almost open: it is never cut");
  assert.deepEqual(seen.at(-1), [1, 1], "and both end whole");
  copy.hint(false);
  const back: [number, number][] = [];
  for (let i = 0; i < 600; i++) {
    page.frames(1, 16);
    back.push([Number(room() || 0), Number(show() || 0)]);
  }
  assert.ok(back.every(([open, show]) => show <= 0.03 || open >= 0.97), "closing: the row has gone before the room closes round it");
  assert.deepEqual([room(), show(), page.waiting()], ["", "", 0]);
});

test("pointed at and left again before the room is open, it closes without the row ever showing", () => {
  const { page, copy, show } = open();
  copy.hint(true);
  page.frames(4, 16);
  copy.hint(false);
  const shown: number[] = [];
  for (let i = 0; i < 400; i++) {
    page.frames(1, 16);
    shown.push(Number(show() || 0));
  }
  assert.ok(shown.every((value) => value === 0));
  assert.equal(page.waiting(), 0);
});

test("pressed while the room is open or opening, nothing in the old view moves any more, and it comes back closed", () => {
  for (const frames of [5, 200]) {
    const { page, copy, press, open: room, show } = open();
    copy.hint(true);
    page.frames(frames, 16);
    const pressed = [room(), show()];
    press("button");
    copy.hint(false); // the pointer is not on the button any more, as the button has gone
    page.frames(30, 16);
    assert.deepEqual([room(), show(), page.waiting()], [...pressed, 0]);
    press("restart");
    assert.deepEqual([room(), show()], ["", ""]);
    page.frames(30, 16);
    assert.deepEqual([room(), show(), page.waiting()], ["", "", 0]);
  }
});

test("its demo can be stopped anywhere, and leaves the empty state as it was", () =>
  checkDemo(demo, () => {
    const { page, root, copy, open: room, show, state } = open();
    return { page, copy, look: () => [state(), room(), show()], use: () => void root.dispatchEvent(new CustomEvent(ADD, { bubbles: true, cancelable: true })) };
  }));
