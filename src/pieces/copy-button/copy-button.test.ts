import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { mount } from "./copy-button.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open({ shown = false, still = false } = {}) {
  const page = fakePage();
  const values = normalizeValues(piece, { shown });
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  page.body.append(root);
  const marked: Item[] = [];
  Object.assign(page.window, { getSelection: () => ({ selectAllChildren: (item: Item) => marked.push(item) }) });
  if (still) root.setAttribute("data-xpui-motion", "reduced");
  const copy = mount(asRoot(root));
  const button = root.querySelector(".xpui-button")!;
  return {
    page, root, copy, button, marked,
    said: (): string => root.querySelector(".xpui-copy-button__said")!.textContent,
    state: (): string | null => button.getAttribute("data-xpui-state"),
    apart: (): number => Number((button.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-copies-apart")),
    /** What the browser answers has come, and no frame has been drawn since. */
    answered: () => new Promise(setImmediate),
    async later(frames = 120) {
      for (let i = 0; i < 2; i++) {
        await new Promise(setImmediate);
        page.frames(frames / 2);
      }
      await new Promise(setImmediate);
    },
  };
}

test("the second sheet comes out first, and only what is in the clipboard makes it land", async () => {
  const its = open();
  its.page.click(its.button);
  its.page.frames(4);
  assert.ok(its.apart() > 0 && its.apart() < 1);
  await its.answered();
  assert.deepEqual([its.page.clipboard.text, its.said(), its.state()], ["gap: 12px;", "Copied", null], "said at once, and shown when the sheet is out");
  await its.later();
  assert.deepEqual([its.state(), its.apart()], ["done", 0]);
  mock.timers.tick(1400);
  its.page.frames(60);
  assert.deepEqual([its.state(), its.said()], [null, ""]);
});

test("refused, the two stay apart for 4 seconds, and a press before that tries again", async () => {
  const its = open({ shown: true });
  its.page.clipboard.refuses = true;
  its.page.click(its.button);
  await its.later();
  assert.deepEqual([its.state(), its.apart(), its.button.hasAttribute("data-xpui-refused")], ["failed", 1, true]);
  assert.ok(its.marked[0] === its.root.querySelector(".xpui-copy-button__text"));
  assert.match(its.said(), /^Not copied\. The text is selected/);
  mock.timers.tick(4000);
  its.page.frames(60);
  assert.deepEqual([its.state(), its.apart(), its.button.hasAttribute("data-xpui-refused"), its.said()], [null, 0, false, ""]);
  its.page.click(its.button);
  await its.later();
  its.page.clipboard.refuses = false;
  its.page.click(its.button);
  await its.later();
  assert.deepEqual([its.state(), its.apart(), its.button.hasAttribute("data-xpui-refused"), its.said()], ["done", 0, false, "Copied"]);
  mock.timers.tick(1400);
  its.page.frames(60);
  assert.equal(its.state(), null, "and the 4 seconds of the first try are over with it");
});

test("with less movement it says so at once, and destroyed in the middle it leaves nothing behind", async () => {
  const still = open({ still: true });
  still.page.click(still.button);
  await still.answered();
  assert.deepEqual([still.state(), still.apart()], ["done", 0]);

  const its = open();
  its.page.click(its.button);
  its.page.frames(3);
  its.copy.destroy();
  await its.later();
  assert.deepEqual([its.state(), its.apart(), its.said(), its.root.querySelector(".xpui-copies__sheet")], [null, 0, "", null]);
});
