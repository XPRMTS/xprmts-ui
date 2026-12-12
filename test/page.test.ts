import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";
import { FakeElement, openPage } from "./support/page.ts";

/** Compares elements that lead to each other and to the whole page, and writes down what each failed comparison says. */
const COMPARE = `
import assert from "node:assert/strict";
import { createMount } from ${JSON.stringify(join(import.meta.dirname, "../src/core/runtime/index.ts"))};
import { FakeElement, openPage } from ${JSON.stringify(join(import.meta.dirname, "support/page.ts"))};

class Part extends FakeElement {
  parts = [];
  get href() { return this.getAttribute("id"); } // node asks whatever it writes out for this, to see whether it is a URL
}
const page = openPage();
const all = [];
for (let i = 0; i < 40; i++) {
  const parent = all[i >> 1] ?? page.html;
  const part = Object.assign(new Part(page.html.ownerDocument, { id: String(i) }, parent), { page, all });
  parent.children[i] = part;
  part.parts.push(...all);
  all.push(part);
}
const [one, two] = [all[3], all[35]];
const mount = createMount({}, () => ({}));
const failures = {
  nothing: () => assert.equal(undefined, two),
  two: () => assert.equal(one, two),
  deep: () => assert.deepEqual(one, two),
  listed: () => assert.deepEqual(["a", one], ["a", two]),
  held: () => assert.deepEqual({ at: one }, { at: two }),
  mounted: () => assert.equal(mount(one), mount(two)),
};
const said = {};
for (const [name, compare] of Object.entries(failures)) {
  try { compare(); } catch ({ message }) { said[name] = message; }
}
console.log(JSON.stringify(said));
`;

test("a failed comparison of two elements says little, however much of the page they lead to", () => {
  // in a process of its own with little memory: where this goes wrong it takes all there is
  const { status, stdout, signal } = spawnSync(process.execPath, ["--max-old-space-size=128", "--input-type=module", "--eval", COMPARE], { encoding: "utf8", timeout: 20_000, killSignal: "SIGKILL" });
  assert.deepEqual([status, signal], [0, null], "it ran out of memory or time");
  const said = JSON.parse(stdout) as Record<string, string>;
  assert.deepEqual(Object.keys(said), ["nothing", "two", "deep", "listed", "held", "mounted"]);
  for (const [name, message] of Object.entries(said)) {
    assert.ok(message.length < 1000, `${name}: ${message.length} characters`);
    assert.match(message, /Part no\. \d+/, name);
  }
});

test("two elements are never equal for looking alike, and one is equal to itself", () => {
  const { ownerDocument } = openPage().html;
  const [one, two] = [new FakeElement(ownerDocument, { id: "a" }), new FakeElement(ownerDocument, { id: "a" })];
  assert.deepEqual(one, one);
  assert.notDeepEqual(one, two);
});

test("an element keeps what a test gives it, and is the same one to whoever it tells", () => {
  class Part extends FakeElement {
    #open = false;
    parts: string[] = ["a"];
    width = 100;
    get wide(): number {
      return this.width * 2;
    }
    set wide(to: number) {
      this.width = to / 2;
    }
    toggle(): boolean {
      return (this.#open = !this.#open);
    }
  }
  const part = Object.assign(new Part(openPage().html.ownerDocument), { extra: 1 });
  part.wide = 60;
  part.extra++;
  assert.deepEqual([part.width, part.wide, part.extra, part.parts, part.toggle()], [30, 60, 2, ["a"], true]);
  let heard: unknown;
  part.addEventListener("ping", ({ target }) => (heard = target), { once: true });
  part.dispatchEvent(new Event("ping"));
  assert.ok(heard === part);
});
