import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import type { ChartData } from "../../behaviours/chart-base/data.ts";
import { mount, READ, type Read } from "./bar-chart.ts";
import { demo } from "./demo.ts";

/** Each cell is 40px wide, after the scale, and a step of the drawing is 1px for each unit: 200 high. */
const WIDE = 320;
const TALL = 252;

/** As much of an element as the chart builds and measures. */
class Part extends FakeElement {
  readonly tag: string;
  readonly inside: Part[] = [];
  textContent = "";
  className = "";
  value = "";
  max = "";
  disabled = false;
  wrote: unknown;
  clientWidth = WIDE;
  clientHeight = TALL;

  constructor(own: FakeDocument, tag: string, attributes: Readonly<Record<string, string>> = {}) {
    super(own, attributes);
    this.tag = tag;
    Object.defineProperty(this, "children", { value: this.inside });
  }
  offsetHeight = TALL;
  getBoundingClientRect(): object {
    return { left: 0, top: 0, width: WIDE, height: TALL };
  }
  get offsetWidth(): number {
    return this.className.endsWith("__drawing") ? WIDE : this.textContent.length * 8;
  }
  append(...parts: Part[]): void {
    for (const part of parts) {
      const was = (part.parent as Part | undefined)?.inside;
      if (was && was !== this.inside && was.includes(part)) was.splice(was.indexOf(part), 1); // a move, as in a page
      this.inside.push(part);
      part.parent = this;
    }
  }
  replaceChildren(...parts: Part[]): void {
    this.inside.length = 0;
    this.append(...parts);
  }
  remove(): void {
    const among = (this.parent as Part).inside;
    among.splice(among.indexOf(this), 1);
  }
  contains(): boolean {
    return true;
  }
  matches(): boolean {
    return false;
  }
  override closest(): null {
    return null;
  }
  override querySelector(tag: string): FakeElement | null {
    return this.inside.find((part) => part.tag === tag) ?? this.inside.map((part) => part.querySelector(tag)).find(Boolean) ?? null;
  }
  all(name: string): Part[] {
    return [...(this.className.endsWith(`__${name}`) ? [this] : []), ...this.inside.flatMap((part) => part.all(name))];
  }
  one(name: string): Part {
    return this.all(name)[0]!;
  }
}

/** A table, as far as the chart asks one. */
class Table extends Part {
  caption = { textContent: "Visits per day" };
  readonly tHead: Part;
  readonly tBodies: readonly Part[];

  constructor(own: FakeDocument, { names, series }: ChartData) {
    super(own, "table");
    const cell = (tag: string, text: string): Part => Object.assign(new Part(own, tag), { textContent: text });
    const row = (...cells: Part[]): Part => {
      const made = new Part(own, "tr");
      made.append(...cells);
      return made;
    };
    this.tHead = new Part(own, "thead");
    this.tHead.append(row(cell("th", "Day"), ...series.map(({ name }) => cell("th", name))));
    const body = new Part(own, "tbody");
    body.append(...names.map((name, i) => row(cell("th", name), ...series.map(({ values }) => cell("td", values[i] == null ? "" : String(values[i]))))));
    this.tBodies = [body];
  }
}
Object.defineProperties(Part.prototype, {
  rows: { get(this: Part) { return this.inside; } },
  cells: { get(this: Part) { return this.inside; } },
});

const week: ChartData = { names: ["Monday", "Tuesday", "Wednesday", "Thursday"], series: [{ name: "Visits", values: [180, 20, null, 120] }] };
const devices: ChartData = { names: ["Monday", "Tuesday"], series: [{ name: "Phone", values: [120, 60] }, { name: "Laptop", values: [80, null] }] };

let page: FakePage;
beforeEach(() => {
  page = openPage();
  mock.timers.enable({ apis: ["setTimeout"] });
});
afterEach(() => mock.timers.reset());

function open(data: ChartData, options: Parameters<typeof mount>[1] = {}) {
  const base = page.html.ownerDocument;
  const view = Object.assign(new EventTarget(), base.defaultView, {
    devicePixelRatio: 1,
    ResizeObserver: class { observe(): void {} disconnect(): void {} },
    getComputedStyle: () => ({ direction: "ltr", width: "34px", getPropertyValue: () => "200ms" }),
  });
  const own: FakeDocument = Object.assign(new EventTarget(), base, { defaultView: view, createElement: (tag: string) => new Part(own, tag) }) as unknown as FakeDocument;
  const root = new Part(own, "figure");
  root.parent = page.html;
  const table = new Table(own, data);
  root.append(table);
  const copy = mount(asRoot(root), options);
  const range = root.one("range");
  return {
    root,
    table,
    range,
    copy,
    bars: () => root.all("bar").map((bar) => Math.round(Number.parseFloat(bar.style.properties.get("height")!))),
    says: () => root.one("number").textContent,
    isReading: () => root.one("drawing").classList.contains("xpui-is-reading"),
    key: (key: string): void => void range.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key })),
  };
}

test("the first reduced-motion frame matches the settled chart, including gaps", () => {
  const normal = open(week);
  page.frames(200);
  const expected = normal.bars();
  normal.copy.destroy();
  page.prefersReduced(true);
  const still = open(week);
  assert.deepEqual(still.bars(), expected);
  still.key("End");
  assert.ok(still.isReading());
  still.copy.destroy();
});

test("bars start at zero, are as long as their values, and a missing one is none and no zero", () => {
  const { bars, copy, says, root } = open(week);
  page.frames(120);
  assert.deepEqual(bars(), [180, 20, 0, 120]);
  copy.read(2);
  assert.equal(says(), "No data");
  copy.set({ ...week, series: [{ name: "Visits", values: [-100, 100, 50, 0] }] });
  page.frames(120);
  assert.deepEqual(bars(), [100, 100, 50, 0]);
  const [down, up] = root.all("bar");
  assert.equal(Number.parseFloat(down!.style.properties.get("bottom")!) + 100, Number.parseFloat(up!.style.properties.get("bottom")!), "one hangs from the line the other stands on");
});

test("new data runs from the old to the new, goes into the table, and leaves no bar behind", () => {
  const { copy, bars, table } = open(week);
  page.frames(120);
  copy.set({ names: ["Monday", "Tuesday"], series: [{ name: "Visits", values: [90, 180] }] });
  page.frames(6);
  const [first, second] = bars();
  assert.ok(first! < 180 && first! > 90 && second! > 20 && second! < 180, `on its way: ${first}, ${second}`);
  page.frames(200);
  assert.deepEqual(bars(), [90, 180]);
  assert.deepEqual(table.tBodies[0]!.inside.map((row) => row.inside.map((cell) => cell.textContent)), [["Monday", "90"], ["Tuesday", "180"]]);
  assert.equal(page.waiting(), 0);
});

test("the keys read every value, each said once with its name, and the whole of a stack", () => {
  const heard: Read[] = [];
  const { key, range, root, says, isReading } = open(devices, { stacked: true });
  root.addEventListener(READ, (event) => heard.push((event as CustomEvent<Read>).detail));
  const said = (): string | null => range.getAttribute("aria-valuetext");
  key("ArrowRight");
  assert.equal(said(), "Monday, Phone: 120");
  key("ArrowUp");
  key("ArrowUp");
  page.frames(60);
  assert.deepEqual([said(), says()], ["Monday, Together: 200", "200"]);
  key("ArrowUp");
  key("End");
  key("ArrowDown");
  assert.equal(said(), "Tuesday, Laptop: No data");
  key("Escape");
  assert.equal(isReading(), false);
  assert.deepEqual(heard.map(({ value }) => value), [120, 80, 200, 60, null, null]);
  assert.equal(heard.at(-1)!.name, "");
});

test("the number is never missing on a quick way along the row, and what it ends on is true", () => {
  const { copy, says, isReading } = open(week);
  page.frames(120);
  for (const i of [0, 1, 3, 1, 0, 3]) {
    copy.read(i);
    page.frames(2);
    assert.ok(isReading() && says() !== "");
  }
  page.frames(30);
  assert.equal(says(), "120");
});

const px = (part: FakeElement, name: string): number => Number.parseFloat(part.style.properties.get(name)!);
const point = (root: Part, clientX: number): void => void root.one("drawing").dispatchEvent(Object.assign(new Event("pointermove"), { pointerType: "mouse", clientX, clientY: 100 }));
const weekOf = (values: readonly (number | null)[]): ChartData => ({ names: values.map((_, i) => `Day ${i}`), series: [{ name: "Visits", values }] });

test("the number stands in the middle of the bar that is read, at one height for all of them, wherever the hand is on it", () => {
  for (const { values, isIn } of [{ values: [40, 180, 60, 120, 200, 70], isIn: true }, { values: [40, 180, 5, 120, 200, 70], isIn: false }, { values: [40, -18, 60, 120, 200, 70], isIn: false }]) {
    const { root, says } = open(weekOf(values));
    page.frames(120);
    const number = root.one("number");
    point(root, WIDE / 2);
    const [start, cell, longest] = ["start", "cell", "longest"].map((name) => px(root.one("drawing"), `--xpui-bar-chart-${name}`)) as [number, number, number];
    const heights = new Set<number>();
    for (const step of [2, 9, 31]) {
      for (let at = start + 4; at < start + cell * values.length; at += step) {
        point(root, at);
        page.frames(1);
        mock.timers.tick(160);
        const i = Math.floor((at - start) / cell);
        assert.equal(px(number, "--xpui-bar-chart-left") + longest / 2, start + cell * (i + 0.5), `at ${at}`);
        assert.equal(says().replace("\u2212", "-"), String(values[i]));
        heights.add(px(number, "--xpui-bar-chart-y"));
      }
    }
    assert.equal(heights.size, 1);
    assert.equal(number.classList.contains("xpui-is-in"), isIn);
    assert.equal(heights.values().next().value! > TALL - 28, !isIn, "above the drawing, or at the foot of the bars");
  }
});

test("a bar that was read leaves its height as a line to the next one, once the hand rests there. On a quick way there is none", () => {
  const values = [100, 180, 60, 120];
  const { root, copy } = open(weekOf(values));
  page.frames(120);
  const line = (): { readonly y: number; readonly start: number; readonly end: number } | null => {
    const shown = root.all("level").find((part) => part.classList.contains("xpui-is-shown"));
    if (!shown) return null;
    const start = px(shown, "--xpui-bar-chart-level-x");
    return { y: px(shown, "--xpui-bar-chart-level-y"), start, end: start + px(shown, "--xpui-bar-chart-level-long") };
  };
  const middle = (i: number): number => px(root.one("drawing"), "--xpui-bar-chart-start") + px(root.one("drawing"), "--xpui-bar-chart-cell") * (i + 0.5);
  // one after the other, because each of the waits begins with the end of the one before
  const rest = (...waits: readonly number[]): void => waits.forEach((ms) => mock.timers.tick(ms));
  copy.read(0);
  rest(100);
  copy.read(1);
  rest(170);
  assert.equal(line(), null, "the first was only passed");
  rest(200);
  for (const i of [2, 3, 2, 0, 2, 3, 2]) {
    copy.read(i);
    page.frames(6);
    rest(100);
    assert.equal(line(), null, "none on a quick way");
  }
  rest(70);
  page.frames(120);
  const first = line()!;
  assert.deepEqual([first.start, first.end], [middle(1) + 17, middle(2) + 17], "from the one that was read, over the whole of this one");
  rest(200, 1100);
  assert.equal(line(), null, "gone by itself");
  assert.equal(page.waiting(), 0);
  copy.read(0);
  rest(170);
  page.frames(120);
  assert.deepEqual([line()!.start, line()!.end], [middle(0) - 17, middle(2) - 17], "to the other side");
  assert.equal(root.all("ink").some((ink) => ink.classList.contains("xpui-is-shown")), true, "on the higher bar, in its ink");
  copy.read(null);
  assert.equal(line(), null);
});

test("waiting and empty keep the names and the scale, and nothing can be read; destroy leaves the table alone", () => {
  const { copy, root, isReading, bars } = open(week);
  page.frames(120);
  const scale = root.all("says").length;
  copy.wait();
  page.frames(120);
  copy.read(1);
  assert.deepEqual([root.one("say").textContent, root.all("name").length, root.all("says").length, isReading(), Math.max(...bars())], ["Loading", 4, scale, false, 0]);
  copy.set({ ...week, series: [{ name: "Visits", values: [null, null, null, null] }] });
  assert.equal(root.one("say").textContent, "No data yet");
  copy.destroy();
  assert.deepEqual(root.inside.map(({ tag }) => tag), ["table"]);
});

test("after loading and new data a new mount does not wait for good, and the slider says what is true", () => {
  const { copy, root, bars } = open(week);
  copy.destroy();
  root.setAttribute("data-xpui-state", "loading");
  const loading = mount(asRoot(root));
  loading.set(week);
  loading.destroy();
  assert.equal(root.getAttribute("data-xpui-state"), null);
  mount(asRoot(root));
  page.frames(200);
  assert.deepEqual([root.one("say").textContent, root.getAttribute("aria-busy")], ["", "false"]);
  assert.equal(Math.max(...bars()), 180);
  const next = open(week);
  next.copy.set({ names: ["Monday", "Tuesday"], series: [{ name: "Visits", values: [7, 8] }] });
  assert.equal(next.range.getAttribute("aria-valuetext"), "Monday: 7");
});

test("a value that is not a number in new data is a gap, and does not throw", () => {
  const { copy, bars } = open(week);
  copy.set({ names: ["Monday", "Tuesday"], series: [{ name: "Visits", values: [Number.NaN, 90] }] });
  page.frames(200);
  assert.deepEqual(bars(), [0, 180], "a gap is no bar, and 90 of a scale up to 100 on 200 px is 180");
});

test("the demo", () =>
  checkDemo(demo, () => {
    page = openPage();
    const { copy, root, isReading, says, key } = open(week);
    return { page, copy, use: () => key("ArrowRight"), look: () => ({ isReading: isReading(), says: isReading() && says(), bars: root.all("bar").map((bar) => bar.classList.contains("xpui-is-read")) }) };
  }));
