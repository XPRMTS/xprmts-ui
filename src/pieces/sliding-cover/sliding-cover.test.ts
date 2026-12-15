import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { events, mount } from "./sliding-cover.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(values: object = {}) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  const button = root.querySelector(".xpui-sliding-cover__button")!;
  const told: boolean[] = [];
  root.addEventListener(events.toggle, ((event: CustomEvent) => told.push(event.detail.open)) as never);
  const state = () => [button.getAttribute("aria-expanded"), root.querySelector(".xpui-sliding-cover__content")!.hasAttribute("inert"), (root.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-sliding-cover-open")];
  return { page, copy, root, button, told, state };
}

test("covered, its content is inert and the button says so; it ends exactly off, and exactly back by the same way", () => {
  const { page, button, told, state } = open();
  assert.deepEqual(state(), ["false", true, "0"]);
  button.click();
  assert.deepEqual([told, state().slice(0, 2)], [[true], ["true", false]]);
  page.frames(60, 20);
  assert.equal(state()[2], "1");
  button.click();
  assert.deepEqual([told, state().slice(0, 2)], [[true, false], ["false", true]]);
  page.frames(60, 20);
  assert.equal(state()[2], "0");
});

test("a key held down on the button goes back and forth no more", () => {
  const { button, told } = open();
  const held = Object.assign(new Event("keydown", { cancelable: true }), { repeat: true });
  button.dispatchEvent(held);
  assert.ok(held.defaultPrevented);
  assert.deepEqual(told, []);
});

test("the lines people copy hear of the cover", () =>
  checkDemo(demo, () => {
    const { page, copy, button, state } = open();
    return { page, copy, look: state, use: () => button.click() };
  }));

test("peek keeps the print inert and returns to the same resting position", () => {
  const { page, copy, state } = open({ position: "peek", side: "start" });
  assert.deepEqual(state(), ["false", true, "0.34"]);
  copy.open();
  page.frames(80, 20);
  assert.deepEqual(state(), ["true", false, "1"]);
  copy.close();
  page.frames(80, 20);
  assert.deepEqual(state(), ["false", true, "0.34"]);
});

test("starting open exposes the print immediately and closes fully", () => {
  const { page, copy, state } = open({ position: "open" });
  assert.deepEqual(state(), ["true", false, "1"]);
  copy.close();
  page.frames(80, 20);
  assert.deepEqual(state(), ["false", true, "0"]);
});
