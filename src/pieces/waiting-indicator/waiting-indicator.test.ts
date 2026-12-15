import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, type FakeDocument, openPage } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { waitingInside } from "./markup.ts";
import { defaults, mount } from "./waiting-indicator.ts";

type Part = FakeElement & { textContent: string; offsetWidth: number; offsetLeft: number };

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(options: { readonly delayMs?: number; readonly leastMs?: number; readonly usualMs?: number } = {}) {
  const page = openPage();
  const own: FakeDocument = Object.assign(new EventTarget(), page.html.ownerDocument);
  const part = (extra: object = {}): Part => Object.assign(new FakeElement(own, {}, page.html), { matches: () => false, ...extra }) as unknown as Part;
  const track = part({ offsetWidth: 200 });
  const words = part({ textContent: "Checking access" });
  const late = part({ textContent: "Taking longer than usual", offsetWidth: 120, offsetLeft: 80 });
  const said = part({ textContent: "" });
  const root = part({});
  Object.assign(root.children, { ".xpui-waiting-indicator__track": track, ".xpui-waiting-indicator__first": words, ".xpui-waiting-indicator__late": late, ".xpui-waiting-indicator__said": said });
  const copy = mount(asRoot(root), options);
  const at = (): number => Number(track.style.properties.get("--xpui-waiting-indicator-at") ?? 0);
  const wide = (): number => Number(track.style.properties.get("--xpui-waiting-indicator-wide") ?? 0);
  const run = (ms: number): void => {
    for (let spent = 0; spent < ms; spent += 20) {
      mock.timers.tick(20);
      page.frames(1, 20);
    }
  };
  return { page, copy, root, words, said, track, at, wide, run, state: (): string | null => root.getAttribute("data-xpui-state"), look: (): unknown => [root.getAttribute("data-xpui-state"), words.textContent, said.textContent, at(), wide()] };
}

test("what is quick never shows itself, and says nothing to anyone", () => {
  const { copy, run, state, said } = open();
  copy.start();
  assert.equal(state(), "pending");
  run(300);
  copy.done();
  assert.equal(state(), "idle");
  run(1000);
  assert.deepEqual([state(), said.textContent], ["idle", ""]);
});

test("after the delay it shows itself, says once what it waits for, and its blade runs", () => {
  const { copy, run, state, said, at } = open();
  copy.start();
  run(defaults.delayMs + 40);
  assert.equal(state(), "waiting");
  assert.equal(said.textContent, "Checking access");
  const seen = new Set<number>();
  for (let i = 0; i < 150; i++) {
    run(20);
    seen.add(at());
  }
  assert.ok(seen.size > 20, "the blade moves");
  assert.ok(Math.max(...seen) <= 1 && Math.min(...seen) >= 0, "and stays on its line");
  assert.equal(said.textContent, "Checking access", "and says nothing more while it waits");
});

test("a wait that has just shown itself stays at least its least time, and then lands across the whole line", () => {
  const { copy, run, state, at, wide } = open({ delayMs: 100, leastMs: 600 });
  copy.start();
  run(140);
  copy.done("Access checked");
  assert.equal(state(), "waiting", "not gone as soon as it was seen");
  run(700);
  assert.equal(state(), "done");
  run(2000);
  assert.deepEqual([at(), wide()], [0, 1], "it lies across the whole line, exactly");
});

test("past the usual time it says so once, and the blade lands under those words and stays there", () => {
  const { copy, run, state, said, at, wide, root } = open({ delayMs: 0, leastMs: 0, usualMs: 1500 });
  copy.start();
  run(1000);
  assert.equal(root.hasAttribute("data-xpui-late"), false);
  assert.equal(said.textContent, "Checking access");
  run(1500);
  assert.equal(root.hasAttribute("data-xpui-late"), true);
  assert.equal(said.textContent, "Taking longer than usual");
  run(3000);
  assert.equal(state(), "waiting");
  assert.ok(Math.abs(wide() - 0.6) < 0.01, "as wide as the new words");
  assert.ok(Math.abs(at() - 1) < 0.01, "and under them, at the end of the line");
  copy.done("Access checked");
  run(2000);
  assert.equal(root.hasAttribute("data-xpui-late"), false);
  assert.deepEqual([at(), wide()], [0, 1]);
});

test("with no usual time it never says more", () => {
  const { copy, run, said, root } = open({ delayMs: 0, leastMs: 0, usualMs: 0 });
  copy.start();
  run(9000);
  assert.deepEqual([root.hasAttribute("data-xpui-late"), said.textContent], [false, "Checking access"]);
});

test("a bad end says so in its own words and in the trouble state", () => {
  const { copy, run, state, said, words } = open({ delayMs: 0, leastMs: 0 });
  copy.start();
  run(100);
  copy.fail("Could not check access");
  run(1500);
  assert.deepEqual([state(), words.textContent, said.textContent], ["failed", "Could not check access", "Could not check access"]);
});

test("it goes back as if nothing had been asked", () => {
  const { copy, run, look } = open({ delayMs: 0, leastMs: 0 });
  const rest = look();
  copy.start();
  run(100);
  copy.done("Access checked");
  run(1500);
  copy.reset();
  run(1000);
  assert.deepEqual(look(), rest);
});

test("less movement: the blade does not run, and the line still says what it says", () => {
  const { copy, page, run, state, at, said } = open({ delayMs: 0, leastMs: 0 });
  page.prefersReduced(true);
  copy.start();
  run(200);
  assert.deepEqual([state(), at(), said.textContent], ["waiting", 0, "Checking access"]);
  assert.equal(page.waiting(), 0, "no frame is asked for");
});

test("the words are hidden from a screen reader, which hears the one live line", () => {
  const markup = String(waitingInside());
  assert.match(markup, /xpui-waiting-indicator__words" aria-hidden="true"/);
  assert.match(markup, /role="status"/);
  assert.ok(!String(waitingInside({ say: "" })).includes("__words"));
});

test("its demo can be stopped anywhere, and leaves it as it was", async () => {
  await checkDemo(demo, () => {
    const { copy, look, page, said } = open();
    return { page, copy, look, speaks: () => said.textContent };
  });
});
