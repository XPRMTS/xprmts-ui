import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { mountChart, type Part } from "../../../test/support/chart.ts";
import { openPage, type FakePage } from "../../../test/support/page.ts";
import type { ChartData } from "../../behaviours/chart-base/data.ts";
import { mount, READ, type Read } from "./line-chart.ts";
import { runOf, yAt } from "../../behaviours/chart-base/curve.ts";
import { demo } from "./demo.ts";

const months = ["Jan", "Feb", "Mar", "Apr", "May"];
const one: ChartData = { names: months, series: [{ name: "Harbor", values: [4, 20, 20, 8, 12] }] };
const two: ChartData = { names: months, series: [{ name: "Harbor", values: [4, 20, null, 8, 12] }, { name: "Hillside", values: [2, 10, 12, 6, 9] }] };

let page: FakePage;
beforeEach(() => {
  page = openPage();
  mock.timers.enable({ apis: ["setTimeout"] });
});
afterEach(() => mock.timers.reset());

function open(data: ChartData, options: Parameters<typeof mount>[1] = {}) {
  const chart = mountChart(page, data, "Temperature", (root) => mount(root, options));
  const { root } = chart;
  return {
    ...chart,
    curves: () => root.all("curve").map((curve) => curve.getAttribute("d") ?? ""),
    says: (k = 0) => root.all("value")[k]!.textContent,
  };
}

/** The numbers of a path, in pairs. */
const pointsOf = (path: string): [number, number][] => {
  assert.ok(!path.includes("NaN"), path);
  const numbers = (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  return Array.from({ length: Math.floor(numbers.length / 2) }, (_, i) => [numbers[2 * i]!, numbers[2 * i + 1]!]);
};

test("the first reduced-motion frame matches the settled chart, including gaps", () => {
  const normal = open(two);
  page.frames(200);
  const expected = normal.curves();
  normal.copy.destroy();
  page.prefersReduced(true);
  const still = open(two);
  assert.deepEqual(still.curves(), expected);
  still.key("End");
  assert.ok(still.isReading());
  still.copy.destroy();
});

test("a curve between two values never leaves them, and the line is as high as its values say", () => {
  const rows = [[4, 20, 20, 8, 12], [0, 0, 100, 0, 0], [1, 2, 3, 100, 101], [5, 5, 5, 5, 5], [9, 1, 9, 1, 9]];
  for (const values of rows) {
    const { xs, ys } = { xs: values.map((_, i) => i * 37), ys: values.map((value) => 200 - value * 1.9) };
    const run = runOf(xs, ys);
    for (let at = 0; at <= xs.at(-1)!; at += 0.5) {
      const i = Math.min(values.length - 2, Math.floor(at / 37));
      const y = yAt(run, at)!;
      const [low, high] = [Math.min(ys[i]!, ys[i + 1]!), Math.max(ys[i]!, ys[i + 1]!)];
      assert.ok(y >= low - 1e-6 && y <= high + 1e-6, `${values} at ${at}: ${y} not in ${low} to ${high}`);
    }
  }
  const { curves, copy } = open(one);
  page.frames(200);
  const [top, foot] = [Math.min(...pointsOf(curves()[0]!).map(([, y]) => y)), Math.max(...pointsOf(curves()[0]!).map(([, y]) => y))];
  assert.ok(foot - top > 100 && Number.isFinite(top), `high and low: ${top} ${foot}`);
  copy.destroy();
});

test("a gap in the data stays a gap: two lines and none across it, and a lone value is a point", () => {
  const { curves, root } = open({ names: months, series: [{ name: "Harbor", values: [4, 20, null, 8, null] }] });
  page.frames(200);
  assert.equal((curves()[0]!.match(/M/g) ?? []).length, 1, "the run before the gap");
  const lone = root.all("lone")[0]!.getAttribute("d")!;
  assert.equal((lone.match(/M/g) ?? []).length, 1, `the lone value after it: ${lone}`);
  const xs = pointsOf(curves()[0]!).map(([x]) => x);
  assert.ok(Math.max(...xs) < Number(lone.match(/M(-?[\d.]+)/)![1]) - 20, "none reaches over the gap");
});

test("the keys read every value, each said once with its name, and the point lies on the line", () => {
  const heard: Read[] = [];
  const { key, range, root, says, isReading, copy } = open(two);
  root.addEventListener(READ, (event) => heard.push((event as CustomEvent<Read>).detail));
  assert.equal(range.getAttribute("aria-label"), "Temperature");
  const said = (): string | null => range.getAttribute("aria-valuetext");
  key("ArrowRight");
  assert.equal(said(), "Jan: Harbor 4, Hillside 2");
  key("ArrowRight");
  key("ArrowRight");
  page.frames(120);
  assert.equal(said(), "Mar: Harbor No data, Hillside 12");
  assert.equal(root.all("value")[1]!.textContent, "12");
  key("End");
  page.frames(120);
  assert.equal(says(0), "12");
  const dot = root.all("dot")[0]!;
  const px = (name: string): number => Number.parseFloat(dot.style.properties.get(name)!);
  assert.ok(px("--xpui-line-chart-x") > 100 && px("bottom") > 24, "the point is on the line");
  copy.read(null);
  assert.equal(isReading(), false);
  assert.deepEqual(heard.map(({ name }) => name), ["Jan", "Feb", "Mar", "May", ""]);
});

test("the numbers stand at the ends and only say something else: the latest at rest, the one at the cut under the hand", () => {
  const { root } = open(two);
  page.frames(200);
  const drawing = root.one("drawing");
  const px = (part: Part, name: string): number => Number.parseFloat(part.style.properties.get(name)!);
  const point = (type: string, clientX = 0): void => void drawing.dispatchEvent(Object.assign(new Event(type), { pointerType: "mouse", clientX, clientY: 100, buttons: 0 }));
  const numbers = (): string[] => root.all("value").map(({ textContent }) => textContent);
  const places = (): number[] => root.all("value").map((value) => px(value, "bottom"));
  const [start, cell] = [px(drawing, "--xpui-line-chart-start"), px(drawing, "--xpui-line-chart-cell")];
  const [latest, stands] = [numbers(), places()];
  assert.ok(Math.abs(stands[0]! - stands[1]!) >= 20 - 1e-6, "never on each other");
  for (const share of [0.1, 0.5, 0.9]) {
    point("pointermove", start + cell * (1 + share));
    page.frames(60);
    assert.equal(px(drawing, "--xpui-line-chart-lit-to"), Math.round((start + cell * 1.5) * 100) / 100, "the cut is at the value, wherever the hand is on it");
  }
  const read = numbers();
  assert.notDeepEqual(read, latest);
  point("pointermove", start + cell * 3.5);
  assert.notDeepEqual(numbers(), read, "at once");
  page.frames(2);
  const way = px(drawing, "--xpui-line-chart-lit-to");
  assert.ok(way > start + cell * 1.5 && way < start + cell * 3.5, "the cut goes there along the lines");
  page.frames(60);
  assert.equal(page.waiting(), 0);
  assert.deepEqual(places(), stands);
  point("pointerleave");
  assert.deepEqual([numbers(), places()], [latest, stands]);
});

test("Shift with the arrows pulls a stretch and says its change; new data runs, ends it, and waiting keeps the names and the scale", () => {
  const { copy, curves, table, root, key } = open(one);
  page.frames(200);
  key("ArrowRight");
  key("ArrowRight", true);
  key("ArrowRight", true);
  const isPulled = (): boolean => root.classList.contains("xpui-is-pulled");
  assert.ok(isPulled());
  assert.deepEqual(root.one("compare").inside.map((part) => part.textContent), ["Jan to Mar", "+16"]);
  key("ArrowLeft", true);
  assert.deepEqual(root.one("compare").inside.map((part) => part.textContent), ["Jan to Feb", "+16"]);
  key("ArrowRight");
  assert.equal(isPulled(), false, "a plain key lets go of it");
  key("ArrowRight", true);
  const before = curves()[0];
  copy.set({ names: ["Jan", "Feb"], series: [{ name: "Harbor", values: [30, 6] }] });
  assert.equal(isPulled(), false, "new data ends it");
  page.frames(6);
  assert.notEqual(curves()[0], before);
  page.frames(300);
  assert.deepEqual(table.tBodies[0]!.inside.map((row) => row.inside.map((cell) => cell.textContent)), [["Jan", "30"], ["Feb", "6"]]);
  const scale = root.all("says").length;
  copy.wait();
  page.frames(300);
  copy.read(1);
  assert.deepEqual([root.one("say").textContent, root.all("name").length, root.all("says").length, root.one("drawing").classList.contains("xpui-is-reading")], ["Loading", 2, scale, false]);
  assert.equal(page.waiting(), 0);
});

test("pressing a name hides its line, the scale follows, and the last one that is shown stays", () => {
  const { copy, root, curves } = open(two);
  page.frames(200);
  const top = (): number => Math.max(...root.all("says").filter((says) => !says.classList.contains("xpui-is-out")).map((says) => Number.parseFloat(says.textContent)));
  assert.equal(top(), 20);
  copy.show(0, false);
  page.frames(300);
  assert.ok(top() < 20, "the scale followed");
  assert.equal(root.all("series-group")[0]!.getAttribute("opacity"), "0");
  assert.ok(curves()[1]!.length > 10);
  copy.show(1, false);
  page.frames(300);
  assert.equal(root.all("series-group")[1]!.getAttribute("opacity"), "1", "the last one is still there");
  // the fourth line has the teal of the library, which is apart from the others also for those who see colour weakly
  const four = open({ names: months, series: ["a", "b", "c", "d"].map((name) => ({ name, values: [1, 2, 3, 4, 5] })) });
  assert.deepEqual(four.root.all("series-group").slice(0, 4).map((group) => group.getAttribute("data-xpui-accent")), [null, null, null, "teal"]);
});

test("the demo", () =>
  checkDemo(demo, () => {
    page = openPage();
    const { copy, root, isReading, says, key } = open(one);
    return { page, copy, use: () => key("ArrowRight"), look: () => ({ isReading: isReading(), says: isReading() && says(), dots: root.all("dot").map((dot) => dot.classList.contains("xpui-is-gone")) }) };
  }));
