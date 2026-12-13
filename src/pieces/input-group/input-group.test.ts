import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { mount } from "./input-group.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(joined: "button" | "prefix" | "suffix" = "button") {
  const page = fakePage();
  const values = normalizeValues(piece, { joined });
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  const input = root.querySelector(".xpui-input-group__input")!;
  const button = root.querySelector(".xpui-button");
  return {
    page, root, copy, input, button,
    said: (): string => root.querySelector(".xpui-input-group__said")!.textContent,
    state: (): string | null => button?.getAttribute("data-xpui-state") ?? null,
    async later() {
      for (let i = 0; i < 2; i++) {
        await new Promise(setImmediate);
        page.frames(60);
      }
      await new Promise(setImmediate);
    },
  };
}

test("the demo has nothing to play or connect, and the group stands at rest", async () => {
  await checkDemo(demo, () => {
    const one = open();
    return { ...one, look: () => ({ state: one.state(), said: one.said(), value: one.input.value }) };
  });
});

test("the words are labels of the text field, and a group without a button has none", () => {
  for (const [joined, at] of [["prefix", "start"], ["suffix", "end"]] as const) {
    const its = open(joined);
    const label = its.root.querySelector(`[data-xpui-at="${at}"]`)!;
    assert.deepEqual([label.localName, label.getAttribute("for") === its.input.getAttribute("id"), its.button], ["label", true, null]);
  }
  assert.equal(open().button!.getAttribute("aria-label"), "Copy invite link");
});

test("the button copies what is in the field now, and when the browser refuses the text is selected", async () => {
  const its = open();
  its.input.value = "https://xprmts.example/join/new-one";
  its.page.click(its.button!);
  await its.later();
  assert.deepEqual([its.page.clipboard.text, its.said(), its.state()], ["https://xprmts.example/join/new-one", "Copied", "done"]);
  mock.timers.tick(1400);
  its.page.frames(60);
  assert.equal(its.state(), null);

  its.page.clipboard.refuses = true;
  its.page.click(its.button!);
  await its.later();
  assert.deepEqual([its.state(), its.page.selected === its.input, its.page.active === its.input], ["failed", true, true]);
  assert.match(its.said(), /^Not copied\. The text is selected/);
});
