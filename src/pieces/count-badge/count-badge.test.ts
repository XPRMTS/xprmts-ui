import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { attributes } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { CHANGE, mount } from "./count-badge.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const CUT = "--xpui-count-badge-cut";

function open(values: object = {}) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  const written = (of: Item): Map<string, string> => (of.style as unknown as { properties: Map<string, string> }).properties;
  const pass = (ms: number): void => {
    for (let at = 0; at < ms; at += 20) {
      mock.timers.tick(20);
      page.frames(1, 20);
    }
    page.frames(200);
  };
  return {
    page, root, copy, pass,
    figures: (): string[] => root.querySelectorAll(".xpui-count-badge__text").map((one) => one.textContent),
    said: (): string[] => root.querySelectorAll(".xpui-count-badge__said").map((one) => one.textContent).slice(0, 2), // a third is the unseen copy in the button slice
    cut: (): number => Number(written(root).get(CUT) ?? 0),
    region: (): string[] => [...page.document.inside()].find((at) => at.hasAttribute("data-xpui-region"))?.nodes.map((line) => (line as Item).textContent) ?? [],
    isEmpty: (): boolean => root.hasAttribute("data-xpui-empty"),
  };
}

test("every stamp shows the same count, with a plus past the largest figure, and 0 hides it", () => {
  const { copy, figures, said, isEmpty, pass, root, page } = open();
  assert.deepEqual([figures(), said(), isEmpty()], [["3", "3"], ["3 unread", "3 unread"], false], "as the server wrote it");
  const told: number[] = [];
  root.addEventListener(CHANGE, (({ detail }: CustomEvent) => told.push(detail.count)) as never);
  copy.set(40);
  pass(1500);
  assert.deepEqual(figures(), ["40", "40"]);
  copy.set(250);
  pass(1500);
  assert.deepEqual([figures(), said()[0], copy.count()], [["99+", "99+"], "99+ unread", 250], "the stamp says 99+, the count stays true");
  copy.set(Number.NaN);
  copy.set(-4.7);
  assert.deepEqual([copy.count(), isEmpty()], [0, true], "NaN changes nothing, and less than 0 is 0");
  const step = page.read('<button data-xpui-count-step="2">More</button>')[0]!;
  root.append(step);
  page.click(step);
  assert.deepEqual([copy.count(), isEmpty()], [2, false], "a button that says how much adds it");
  pass(1500);
  assert.deepEqual([page.waiting(), told], [0, [40, 250, 0, 2]], "at rest nothing runs, and each change was told once");
});

test("a change lands once: the cut goes out and home, none at mount, and none when the figure shows the same", () => {
  const { copy, page, cut, figures, pass, root } = open();
  pass(1000);
  assert.deepEqual([cut(), page.waiting(), root.hasAttribute("data-xpui-turning")], [0, 0, false], "mounted: nothing lands");
  copy.add();
  const seen: number[] = [];
  while (page.waiting() > 0 && seen.length < 400) (page.frames(1), seen.push(cut()));
  const top = seen.indexOf(Math.max(...seen));
  assert.ok(top > 0 && seen[top]! >= 0.9, "across until the ink is gone, where the figure changes: never all the way, so the stamp is never blank");
  assert.deepEqual(figures(), ["4", "4"], "and the new figure stands once it is home");
  assert.ok(seen.slice(0, top).every((now, i, run) => now >= (run[i - 1] ?? 0)) && seen.slice(top).every((now, i, run) => now <= (run[i - 1] ?? 1)), "out, then home, no second trip");
  assert.deepEqual([figures(), seen.at(-1)], [["4", "4"], 0]);
  copy.set(500);
  pass(1500);
  copy.add(10);
  assert.deepEqual([page.waiting(), cut()], [0, 0], "99+ to 99+ is nothing new to strike");
  page.prefersReduced(true);
  copy.set(7);
  assert.deepEqual([page.waiting(), cut(), figures()], [0, 0, ["7", "7"]], "less movement: the figure is new at once");
});

test("a screen reader hears the last count once, with its noun, and the demo says nothing", async () => {
  const { copy, pass, region } = open();
  for (const next of [4, 5, 6]) {
    copy.set(next);
    pass(100);
  }
  assert.deepEqual(region(), [], "not while presses are still coming");
  pass(1000);
  assert.deepEqual(region(), ["6 unread"]);
  copy.set(9, { say: false });
  pass(1500);
  copy.reset();
  pass(1500);
  assert.deepEqual(region(), ["6 unread"], "an unasked change says nothing");
  await checkDemo(demo, () => {
    const { page, copy, root } = open();
    return { page, copy: copy as never, use: () => copy.clear(), look: () => [root.querySelectorAll(".xpui-count-badge__text").map((one) => one.textContent), root.hasAttribute("data-xpui-empty")] };
  });
});

test("changing the display limit keeps unread updates, including during an animation", () => {
  const { copy, figures, said, pass, isEmpty } = open({ count: 0, max: 9 });
  assert.equal(isEmpty(), true);
  copy.set(101);
  copy.setMax(97);
  pass(750);
  assert.deepEqual([copy.count(), figures(), said()[0]], [101, ["97+", "97+"], "97+ unread"]);
  copy.setMax(101);
  assert.deepEqual(figures(), ["101", "101"]);
  copy.set(4);
  copy.setMax(2);
  pass(750);
  assert.deepEqual([copy.count(), figures()], [4, ["2+", "2+"]]);
  copy.setMax(NaN);
  copy.setMax(0);
  assert.equal(figures()[0], "2+");
  copy.reset();
  assert.equal(isEmpty(), true);
});
