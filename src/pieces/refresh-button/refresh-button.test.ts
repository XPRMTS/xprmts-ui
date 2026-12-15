import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues, rootAttributes } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { CHECK, FAILURE, mount } from "./refresh-button.ts";
import { strokeAt } from "./stroke.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open() {
  const page = fakePage();
  const values = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root), { holdMs: 1200 });
  const part = (name: string) => root.querySelector(`.xpui-refresh-button__${name}`)!;
  const button = part("button");
  const arrow = part("arrow").style as unknown as CSSStyleDeclaration;
  const angle = () => Number.parseFloat(arrow.transform.slice(7)) || 0;
  const state = () => root.getAttribute("data-xpui-state");
  const speaks = () => part("said").textContent;
  const look = () => [
    state(), arrow.transform, button.getAttribute("aria-busy"), button.getAttribute("aria-disabled"),
    part(state() === "done" ? "result" : state() ?? "ready").textContent,
    state() === "failed" ? part("reason").textContent : "", speaks(),
  ];
  return { page, root, copy, button, part, angle, state, speaks, look, use: () => page.click(button) };
}

test("one request through the last turn, then the result and a quiet return", async () => {
  const { page, copy, button, part, angle, state, speaks, use } = open();
  const answer = Promise.withResolvers<string>();
  let checks = 0;
  copy.root.addEventListener(CHECK, () => {
    checks++;
    copy.start(answer.promise);
  });
  assert.equal(page.waiting(), 0);
  use();
  page.click(button, "touch");
  mock.timers.tick(250);
  page.frames(16);
  assert.deepEqual([checks, button.getAttribute("aria-busy"), state(), speaks()], [1, "true", "working", ""]);
  const before = angle();
  assert.ok(before > 0 && before < 1);
  answer.resolve("3 new");
  await answer.promise;
  page.press("Enter");
  let last = before;
  let step = 0;
  for (let frame = 0; frame < 60 && state() === "working"; frame++) {
    assert.equal(speaks(), "");
    page.frames(1);
    const next = state() === "working" ? angle() : 1;
    assert.ok(next > last && next <= 1, "it completes just this turn, always forward");
    step = next - last;
    last = next;
  }
  assert.ok(step * 60 < 0.5, "less than half a pixel left at the rim");
  assert.deepEqual([checks, angle(), state(), part("result").textContent, speaks()], [1, 0, "done", "3 new", "3 new"]);
  mock.timers.tick(1200);
  page.frames(90);
  assert.deepEqual([state(), speaks(), button.getAttribute("aria-disabled"), page.waiting()], [null, "", null, 0]);
});

test("less movement lands now, a failure stays, and old answers cannot finish a retry", async () => {
  const { page, copy, button, part, state, speaks, angle } = open();
  let checks = 0;
  copy.root.addEventListener(CHECK, () => { checks++; copy.start(); });
  page.press("Tab");
  for (const key of ["Enter", " "]) page.press(key, { repeat: true });
  assert.equal(checks, 0);
  page.press(" ");
  page.frames(12);
  assert.ok(angle() > 0);
  copy.fail("The check timed out, so try again.");
  page.prefersReduced(true);
  mock.timers.tick(5000);
  page.frames(2);
  assert.deepEqual([state(), angle(), part("reason").textContent, speaks()], ["failed", 0, "The check timed out, so try again.", "The check timed out, so try again."]);
  assert.ok(page.active === button);
  page.press("Enter");
  assert.deepEqual([checks, state(), angle(), speaks(), page.waiting()], [2, "working", 0, "", 0]);
  copy.done("Nothing new");
  copy.fail("Too late");
  assert.deepEqual([state(), speaks()], ["done", "Nothing new"]);
  copy.reset();
  const old = Promise.withResolvers<string>();
  copy.start(old.promise);
  copy.reset();
  const retry = copy.start();
  old.resolve("3 new");
  await old.promise;
  assert.deepEqual([state(), speaks()], ["working", ""]);
  retry!.done("Nothing new");
  copy.start(Promise.reject(new Error("private details")));
  await Promise.resolve();
  assert.deepEqual([state(), speaks()], ["failed", FAILURE]);
  copy.start(Promise.resolve("3 new"));
  copy.destroy();
  await Promise.resolve();
  assert.deepEqual([state(), speaks(), button.hasAttribute("disabled"), page.waiting()], [null, "", true, 0]);
});

test("the connected example and each ending can stop without leaving work behind", async () => {
  await checkDemo(demo, open);
});

test("the arrow is one stroke that straightens into the tick, and a check says Updated once", () => {
  const numbers = (d: string) => d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const [arrow, tick] = [strokeAt(0), strokeAt(1)];
  assert.equal(arrow.split("M").length - 1, 2, "the circle and its head");
  const end = numbers(tick).slice(-2);
  assert.deepEqual(numbers(tick).slice(0, 2), [4.4, 8.3]);
  assert.deepEqual(end, [11.7, 5.2]);
  // At 1 the two arms of the head have run back into the tip: the head is a point.
  const head = numbers(tick).slice(-6);
  assert.deepEqual(head, [11.7, 5.2, 11.7, 5.2, 11.7, 5.2]);
  assert.notDeepEqual(numbers(arrow).slice(-6, -4), numbers(arrow).slice(-4, -2));

  const { page, copy, part, speaks, state } = open();
  copy.root.addEventListener(CHECK, () => copy.start());
  page.press("Tab");
  page.press(" ");
  assert.equal(part("stroke").getAttribute("d"), arrow);
  copy.done();
  page.frames(120);
  assert.deepEqual([state(), speaks(), part("result").textContent], ["done", "Updated", "Updated"]);
  assert.equal(part("stroke").getAttribute("d"), tick);
  mock.timers.tick(1300);
  page.frames(120);
  assert.deepEqual([state(), speaks()], [null, ""]);
  assert.equal(part("stroke").getAttribute("d"), arrow);
});
