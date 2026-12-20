import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { events, mount } from "./theme-toggle.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const htmlOf = (page: Page): Item => (page.document as unknown as { readonly documentElement: Item }).documentElement;

/** This page's system is dark, and it knows no view transitions: the look changes at once. */
function open(values: object = {}, page: Page = fakePage(), around: Item = page.body) {
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  around.append(root);
  const html = htmlOf(page);
  const copy = mount(asRoot(root));
  const told: string[] = [];
  root.addEventListener(events.change, (({ detail }: CustomEvent) => told.push(`${detail.theme} ${detail.look}`)) as never);
  return { page, html, root, copy, told, press: () => root.querySelector("button")!.click(), says: () => root.querySelector(".xpui-theme-toggle__said")!.textContent };
}

test("the first press always changes the look, and it goes round through all three", () => {
  const { html, told, press, says } = open();
  assert.deepEqual([says(), html.getAttribute("data-xpui-ground")], ["System", "dark"]);
  const heard = [1, 2, 3].map(() => (press(), says()));
  assert.deepEqual(heard, ["Light", "Dark", "System"]);
  assert.deepEqual(told, ["light light", "dark dark", "system dark"]);
  assert.ok(!html.hasAttribute("data-xpui-turning"));

  const two = open({ system: false });
  const went = [1, 2, 3].map(() => (two.press(), two.says()));
  assert.deepEqual(went, ["Light", "Dark", "Light"]);
});

test("it takes what the page has written, other toggles follow, and an area has a theme of its own", () => {
  const page = fakePage();
  const html = htmlOf(page);
  html.setAttribute("data-xpui-ground", "light");
  html.setAttribute("data-xpui-theme", "light");
  const [area] = page.read("<div data-xpui-theme-area></div>") as [Item];
  page.body.append(area);
  const [one, other, inside] = [open({}, page), open({}, page), open({}, page, area)];
  assert.equal(one.says(), "Light");
  one.press();
  assert.deepEqual([one.says(), other.says(), other.copy.theme(), other.told.length], ["Dark", "Dark", "dark", 0]);
  inside.copy.set("light");
  assert.deepEqual([area.getAttribute("data-xpui-ground"), html.getAttribute("data-xpui-ground"), one.says()], ["light", "dark", "Dark"]);
});

test("the lines people copy hear of the choice", () =>
  checkDemo(demo, () => {
    const { page, copy, press, says } = open();
    return { page, copy, look: says, use: press, speaks: says };
  }));

test("two toggles share one reveal and keep the final request after a burst", async () => {
  const page = fakePage();
  const one = open({ system: false }, page);
  const two = open({ system: false }, page);
  const finish = Promise.withResolvers<void>();
  let starts = 0;
  let reversals = 0;
  let cancelled = 0;
  Object.assign(page.document, {
    startViewTransition(update: () => void) {
      starts++;
      update();
      return { ready: Promise.resolve(), finished: finish.promise };
    },
  });
  Object.assign(one.html, {
    animate: () => ({ playState: "running", reverse: () => reversals++, cancel: () => cancelled++ }),
  });
  one.press();
  await Promise.resolve();
  for (let i = 0; i < 40; i++) (i % 2 ? one : two).press();
  finish.resolve();
  await finish.promise;
  assert.deepEqual([starts, reversals, cancelled], [1, 1, 1]);
  assert.equal(one.html.hasAttribute("data-xpui-spreads"), false);
  two.press();
  mock.timers.tick(550);
  assert.deepEqual([starts, one.says(), two.says(), one.html.getAttribute("data-xpui-ground")], [1, "Dark", "Dark", "dark"]);
});

test("a declined snapshot leaves the page usable", () => {
  const { page, html, press, told } = open({ system: false });
  Object.assign(page.document, { startViewTransition() { throw new Error("Capture unavailable"); } });
  press();
  press();
  assert.deepEqual(told, ["light light", "dark dark"]);
  assert.equal(html.hasAttribute("data-xpui-spreads"), false);
});
