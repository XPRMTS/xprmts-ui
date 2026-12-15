import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, type FakeDocument, openPage } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { holeMarkup, placeholderInside } from "./markup.ts";
import { mount } from "./loading-placeholder.ts";

/** What the pretend elements of these tests are given, as a browser's own have them. */
type Part = FakeElement & { value: string; textContent: string; type: string };

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(count = 3) {
  const page = openPage();
  const own: FakeDocument = Object.assign(new EventTarget(), page.html.ownerDocument);
  const part = (extra: object = {}, inside: Record<string, FakeElement> = {}): Part => {
    const made = Object.assign(new FakeElement(own, {}, page.html), { matches: () => false, ...extra });
    Object.assign(made.children, inside);
    return made as unknown as Part;
  };
  const gots = Array.from({ length: count }, () => part({ textContent: "" }));
  const holes = gots.map((got) => part({}, { ".xpui-loading-placeholder__got": got }));
  const said = part({ textContent: "Loading" });
  const root = part({ querySelectorAll: (selector: string) => (selector === ".xpui-loading-placeholder__hole" ? holes : []) }, { ".xpui-loading-placeholder__said": said });
  const copy = mount(asRoot(root));
  return {
    page, copy, root, said, gots, holes,
    look: (): unknown => [gots.map((got) => got.textContent), holes.map((hole) => hole.hasAttribute("data-xpui-full")), said.textContent, root.getAttribute("aria-busy")],
  };
}

test("a screen reader hears Loading once, and the values as they are, not each shape", () => {
  const { copy, said, root, holes } = open();
  assert.deepEqual([said.textContent, root.getAttribute("aria-busy")], ["Loading", "true"]);
  assert.ok(holes.every((hole) => hole.getAttribute("aria-busy") === null), "the shapes carry no busy sign of their own");
  copy.put(0, "2.4 MB");
  copy.put(1, "Today");
  assert.equal(said.textContent, "Loading", "unchanged while some are missing, so nothing is said again");
  copy.put(2, "4 people");
  assert.deepEqual([said.textContent, root.getAttribute("aria-busy"), copy.isFull], ["", null, true]);
  copy.wipe();
  assert.deepEqual([said.textContent, root.getAttribute("aria-busy"), copy.isFull], ["Loading", "true", false]);
});

test("a value comes in at the place of its shape, and only that one", () => {
  const { copy, gots, holes } = open();
  copy.put(1, "Today, 14:20");
  assert.deepEqual(gots.map((got) => got.textContent), ["", "Today, 14:20", ""]);
  assert.deepEqual(holes.map((hole) => hole.hasAttribute("data-xpui-full")), [false, true, false]);
  copy.put(7, "nowhere");
  assert.ok(!copy.isFull);
});

test("the shapes breathe while they wait and someone can see them, and stop when all is in or stillness is asked for", () => {
  const { copy, root, page } = open();
  assert.ok(root.hasAttribute("data-xpui-breathes"));
  page.prefersReduced(true);
  assert.ok(!root.hasAttribute("data-xpui-breathes"));
  page.prefersReduced(false);
  assert.ok(root.hasAttribute("data-xpui-breathes"));
  copy.fill(["a", "b", "c"]);
  assert.ok(root.hasAttribute("data-xpui-breathes"), "the last shape goes out on its own movement first");
  mock.timers.tick(400);
  assert.ok(!root.hasAttribute("data-xpui-breathes"));
  copy.wipe();
  assert.ok(root.hasAttribute("data-xpui-breathes"));
});

test("the markup keeps the room: a shape is as wide as what usually comes, and a picture has its proportions", () => {
  const markup = String(placeholderInside());
  assert.match(markup, /--xpui-loading-placeholder-w: 58px/);
  assert.match(markup, /role="status">Loading</);
  assert.equal(markup.match(/aria-hidden="true"/g)?.length, 3, "every shape is hidden from a screen reader");
  assert.match(String(holeMarkup({ shape: "picture" })), /data-xpui-shape="picture"/);
});

test("its demo can be stopped anywhere, and leaves the shapes as they were", async () => {
  await checkDemo(demo, () => {
    const { copy, look, page } = open();
    return { page, copy, look };
  });
});
