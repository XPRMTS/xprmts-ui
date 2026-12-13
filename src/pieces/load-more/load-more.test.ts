import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { ASK, mount } from "./load-more.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const style = (item: Item): Map<string, string> => (item.style as unknown as { properties: Map<string, string> }).properties;

function open(settings: Record<string, unknown> = {}) {
  const page = fakePage();
  const values = normalizeValues(piece, settings);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  page.body.append(root);
  const written = root.querySelector(".xpui-load-more__count")!.textContent;
  const copy = mount(asRoot(root));
  const part = (name: string): Item => root.querySelector(`.xpui-load-more__${name}`)!;
  const button = part("button");
  return {
    page, root, copy, button, written,
    list: part("list"),
    link: part("next"),
    count: (): string => part("count").textContent,
    share: (): string | undefined => style(part("meter")).get("--xpui-load-more-share"),
    state: (): string | null => button.getAttribute("data-xpui-state"),
    /** What the page does at its end: rows into the list. */
    fetch(n: number) {
      const list = part("list");
      for (let i = 0; i < n; i++) list.append(page.read(`<li class="xpui-load-more__row"><span>Row ${list.querySelectorAll("li").length + 1}</span></li>`)[0]!);
    },
  };
}

test("a press is the page's, the new rows come in under the count, and the focus and the button stay where they were", () => {
  const its = open();
  assert.deepEqual([its.link.hasAttribute("hidden"), its.button.hasAttribute("hidden")], [true, false], "the script swaps the link for the button");
  its.button.focus();
  let asked = 0;
  its.root.addEventListener(ASK, (() => void asked++) as never);
  its.page.click(its.button);
  assert.equal(asked, 1);
  its.page.click(its.list.querySelector("li")!);
  its.page.click(its.root.querySelector(".xpui-load-more__count")!);
  its.root.click();
  assert.equal(asked, 1, "a click on a row, on the count or on the piece itself is not a press of the button");
  its.copy.setWorking(true); // the page's answer to the press
  its.page.click(its.button);
  assert.equal(asked, 1, "a press while it works is swallowed");
  its.fetch(8);
  its.copy.done();
  assert.deepEqual([its.count(), its.share(), its.list.querySelectorAll("[data-xpui-new]").length], ["Showing 16 of 40", "0.4", 8]);
  assert.ok(its.page.active === its.button, "the focus is still on the button");
  for (let i = 0; i < 3; i++) { its.copy.setWorking(true); its.fetch(8); its.copy.done(); mock.timers.tick(200); }
  its.page.frames(60);
  assert.deepEqual([its.count(), its.state(), its.button.getAttribute("aria-disabled")], ["All 40 shown", "resting", "true"]);
  assert.ok(its.page.active === its.button, "and at the end");
  its.page.click(its.button);
  its.page.click(its.list.querySelector("li")!);
  assert.equal(asked, 1, "nothing asks after the end");
  its.copy.destroy();
  assert.deepEqual([its.link.hasAttribute("hidden"), its.button.hasAttribute("hidden"), its.count()], [false, true, its.written], "the markup is back, as it was written");
});

test("when it does not work nothing is added, the count says so, and the next press asks again", () => {
  const its = open({ total: 12 });
  its.button.focus();
  its.copy.setWorking(true);
  its.copy.fail();
  assert.deepEqual([its.count(), its.state(), its.list.querySelectorAll("li").length], ["Could not load more. Showing 8 of 12", "failed", 8]);
  let asked = 0;
  its.root.addEventListener(ASK, (() => void asked++) as never);
  its.page.click(its.button);
  assert.equal(asked, 1);
  its.copy.setWorking(true);
  its.fetch(4);
  its.copy.done();
  assert.deepEqual([its.count(), its.share()], ["All 12 shown", "1"]);
  its.copy.destroy();
});

test("its demo can be stopped anywhere, and puts the list back as it was", async () => {
  await checkDemo(demo, () => {
    const its = open();
    // what a visitor sees of the button: the state, and how far it has moved
    const look = (): unknown => [its.state(), its.button.getAttribute("aria-busy"), its.button.getAttribute("aria-disabled"), style(its.button).get("--xpui-button-breath") ?? "0"];
    return { page: its.page, copy: its.copy, look, speaks: its.count, use: () => its.page.click(its.button) };
  });
});
