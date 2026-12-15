import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage, type FakeElement, type FakePage } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { mount, saidOf } from "./live-readout.ts";
import { readoutInside } from "./markup.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function readout(): { page: FakePage; copy: ReturnType<typeof mount>; says(name: string): string } {
  const page = openPage();
  const root = page.add();
  const words = { label: "Power", number: "842", unit: "W", change: "+12 in the last minute", said: "", hold: "" };
  const parts = Object.fromEntries(Object.entries(words).map(([name, textContent]) => [name, Object.assign(page.add({}, root), { textContent })])) as Record<string, FakeElement & { textContent: string }>;
  for (const [name, part] of Object.entries(parts)) root.children[`.xpui-live-readout__${name}`] = part;
  Object.assign(root, { querySelectorAll: () => [], ownerDocument: document, contains: () => true, isConnected: true }); // its light is tested where it is made
  return { page, copy: mount(asRoot(root)), says: (name) => parts[name]!.textContent };
}

test("a screen reader hears the first change at once, then only the newest, ten seconds later, and never old words with a new number", () => {
  const { copy, says } = readout();
  copy.set(850, "+20 in the last minute");
  assert.equal(says("said"), "Power: 850 W, +20 in the last minute");
  for (const number of ["860", "870", "1,046"]) copy.set(number);
  assert.deepEqual([says("number"), says("change")], ["1,046", ""]);
  assert.equal(says("said"), "Power: 850 W, +20 in the last minute");
  mock.timers.tick(10_000);
  assert.equal(says("said"), "Power: 1,046 W");
});

test("nothing waits once it is taken down", () => {
  const { copy, says } = readout();
  copy.set(850);
  copy.set(860);
  copy.destroy();
  mock.timers.tick(20_000);
  assert.match(says("said"), /850/);
});

test("its demo can be stopped anywhere, and leaves the number as it was", () =>
  checkDemo(demo, () => {
    const { page, copy, says } = readout();
    return { page, copy, look: () => [says("number"), says("change"), copy.now().state] };
  }));

test("held, the number stands still and a screen reader is left in peace. Let go, it has all it has missed", () => {
  const { page, copy, says } = readout();
  const button = copy.root.querySelector<HTMLElement>(".xpui-live-readout__hold")!;
  button.dispatchEvent(new Event("click"));
  assert.equal(button.getAttribute("aria-pressed"), "true");
  for (const number of ["860", "870", "1,046"]) copy.set(number, "+4 in the last minute");
  mock.timers.tick(20_000);
  assert.deepEqual([says("number"), copy.now().number, says("said")], ["842", "1,046", ""]);
  button.dispatchEvent(new Event("click"));
  assert.deepEqual([says("number"), says("said")], ["1,046", "Power: 1,046 W, +4 in the last minute"]);
  assert.equal(page.waiting(), 0);
});

test("what is held can be copied with the keys, and nothing else is ever taken over", () => {
  const { copy } = readout();
  const page = copy.root.ownerDocument;
  const body = {};
  let isCollapsed = true;
  Object.assign(page, { body, activeElement: body, getSelection: () => ({ isCollapsed }) });
  const copied = (): string => {
    let taken = "";
    page.dispatchEvent(Object.assign(new Event("copy", { cancelable: true }), { clipboardData: { setData: (_: string, text: string) => (taken = text) } }));
    return taken;
  };
  assert.equal(copied(), "");
  copy.hold(true);
  copy.set("1,046");
  assert.equal(copied(), "842");
  isCollapsed = false; // something on the page is marked
  assert.equal(copied(), "");
  isCollapsed = true;
  Object.assign(copy.root, { isConnected: false }); // it was taken off the page, and nobody ended it
  assert.equal(copied(), "");
  Object.assign(copy.root, { isConnected: true });
  assert.equal(copied(), "842");
  Object.assign(page, { activeElement: {} }); // or a field has the focus
  Object.assign(copy.root, { contains: () => false });
  assert.equal(copied(), "");
});

test("stopped, the number stays, the light has a word beside it, and the next number makes it live again", () => {
  const { copy, says } = readout();
  copy.set(null, "", "stopped");
  assert.deepEqual([says("number"), says("change"), says("said")], ["842", "Stopped", "Power: 842 W, Stopped"]);
  assert.equal(copy.root.getAttribute("data-xpui-state"), "stopped");
  copy.set("850", "+8 in the last minute");
  assert.deepEqual(copy.now(), { number: "850", change: "+8 in the last minute", state: "live" });
  assert.equal(copy.root.hasAttribute("data-xpui-state"), false);
});

test("destroyed while it is held, it shows the newest number", () => {
  const { copy, says } = readout();
  copy.hold(true);
  copy.set("1,046");
  copy.destroy();
  assert.equal(says("number"), "1,046");
  assert.equal(copy.root.hasAttribute("data-xpui-held"), false);
});

test("without a unit there is no space where it would stand, neither sent nor said later", () => {
  assert.ok(String(readoutInside({ label: "Heat", number: "21", change: "+1" })).endsWith(">Heat: 21, +1</span>"));
  assert.equal(saidOf("Heat", "21", "", ""), "Heat: 21");
  assert.equal(saidOf("Heat", "21", "°C", "+1"), "Heat: 21 °C, +1");
});

test("held while the numbers stop, it says that they have stopped, and not what is now", async () => {
  const css = await readFile(new URL("./live-readout.css", import.meta.url), "utf8");
  const hides = (part: string): string => css.match(new RegExp(`^(.*) \\.xpui-live-readout__${part}(?:,| \\{ opacity: 0)`, "m"))![1]!;
  assert.equal(hides("change"), ".xpui-live-readout[data-xpui-held]:not([data-xpui-state])");
  assert.equal(hides("now"), ".xpui-live-readout:is(:not([data-xpui-held]), [data-xpui-state])");
});
