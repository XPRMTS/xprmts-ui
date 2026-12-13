import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { DWELL_MS } from "../../behaviours/arrival.ts";
import { attributes, normalizeValues, rootAttributes } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { mount } from "./text-reveal.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const SCREEN = 800;

/**
 * A ResizeObserver report under way. A target first observed during one is not deeper than what was just reported, so a browser
 * leaves its first report undelivered and throws "ResizeObserver loop completed with undelivered notifications".
 */
const report = { on: false, observedInside: 0 };

/**
 * Where the words are on the screen, apart from their own box (which stays where the measuring expects it). `clip` is a scroll
 * panel around them: only what shows through it can intersect. `beside` puts them in a sideways row, off the screen.
 */
interface Place { top: number; clip?: { top: number; bottom: number }; beside?: boolean }

/** An IntersectionObserver as a browser has one: it reports after the current work, once at first and then at each change of in or out. */
class Sight {
  static all = new Set<Sight>();
  readonly targets = new Map<Item, boolean | undefined>();
  readonly queue: object[] = [];
  readonly tell: (entries: object[]) => void;
  readonly top: number;
  readonly bottom: number;
  constructor(tell: (entries: object[]) => void, options: { rootMargin?: string } = {}) {
    this.tell = tell;
    const [top = "0px", , bottom = top] = (options.rootMargin ?? "0px").trim().split(/\s+/);
    const length = (margin: string) => margin.endsWith("%") ? parseFloat(margin) / 100 * SCREEN : parseFloat(margin);
    this.top = -length(top);
    this.bottom = SCREEN + length(bottom);
    Sight.all.add(this);
  }
  observe(target: Item) { this.targets.set(target, undefined); }
  unobserve(target: Item) { this.targets.delete(target); }
  disconnect() { this.targets.clear(); this.queue.length = 0; Sight.all.delete(this); }
  note(at: Place, time: number) {
    for (const [target, was] of this.targets) {
      const box = { ...target.box, top: at.top, bottom: at.top + target.box.height, left: 0, right: target.box.width };
      const from = Math.max(box.top, this.top, at.clip?.top ?? -Infinity);
      const to = Math.min(box.bottom, this.bottom, at.clip?.bottom ?? Infinity);
      const inside = !at.beside && to > from;
      if (inside === was) continue;
      this.targets.set(target, inside);
      this.queue.push({
        target, time, isIntersecting: inside, boundingClientRect: box, rootBounds: { top: this.top, bottom: this.bottom },
        intersectionRect: { ...box, top: inside ? from : 0, height: inside ? to - from : 0 },
      });
    }
  }
  flush() {
    const entries = this.queue.splice(0);
    if (entries.length) this.tell(entries);
  }
}

function open({ sample = false, reduced = false, forced = false, lines = 3, at = { top: 1200 } as Place } = {}) {
  const page = fakePage();
  const values = normalizeValues(piece, {});
  const html = sample ? piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()
    : '<p class="xpui-text-reveal" dir="rtl">حبر على ورق</p>';
  const [root] = page.read(html) as [Item];
  page.body.append(root);
  const original = root.textContent;
  const passage = sample ? root.querySelector("p")! : root;
  const words = sample ? root.querySelector(".xpui-text-reveal__page")! : root;
  passage.box = { left: 0, top: 0, width: 300, height: lines * 26 };
  if (sample) words.box = { left: 0, top: 0, width: 300, height: 80 + lines * 26 };
  let now = 0;
  let serial = 0;
  let reads = 0;
  let time = 0;
  const frames = new Map<number, FrameRequestCallback>();
  const advance = (ms: number) => {
    now += ms;
    for (const [key, draw] of [...frames]) {
      frames.delete(key);
      draw(now);
    }
  };
  /** Puts the words somewhere on the screen and lets every observer report it, as in one frame. */
  const move = (place: Place) => {
    time++;
    for (const sight of Sight.all) sight.note(place, time);
    for (const sight of [...Sight.all]) sight.flush();
  };
  const view = asRoot(root).ownerDocument.defaultView!;
  const media = view.matchMedia;
  page.prefersReduced(reduced);
  Sight.all.clear();
  Object.assign(page.window, {
    matchMedia: (query: string) => query.includes("forced-colors") ? Object.assign(new EventTarget(), { matches: forced }) : media(query),
    performance: { now: () => now },
    requestAnimationFrame: (draw: FrameRequestCallback) => { frames.set(++serial, draw); return serial; },
    cancelAnimationFrame: (key: number) => frames.delete(key),
    getComputedStyle: (of: Item) => ({
      direction: of.getAttribute("dir") ?? "ltr", fontSize: of === passage ? "18px" : "64px", getPropertyValue: () => "",
    }),
    IntersectionObserver: Sight,
    ResizeObserver: class extends (page.window as unknown as { ResizeObserver: new (told: (entries: object[]) => void) => { observe(): void } }).ResizeObserver {
      override observe() {
        if (report.on) report.observedInside++;
        super.observe();
      }
    },
  });
  report.observedInside = 0;
  Object.assign(page.document, {
    createElementNS: (_: string, name: string) => view.document.createElement(name),
    createRange() {
      let on: Item;
      return {
        selectNodeContents(text: Item) { on = text; },
        getClientRects() {
          reads++;
          return Array.from({ length: on === passage ? lines : 1 }, (_, i) => ({
            left: 0, right: on.box.width, width: on.box.width, height: 18, top: 4 + i * 26, bottom: 22 + i * 26,
          }));
        },
      };
    },
  });
  const copy = mount(asRoot(root));
  move(at);
  const plates = () => root.querySelectorAll(".xpui-text-reveal__plate").length;
  const look = () => [plates(), passage.textContent, root.hasAttribute("data-xpui-replay")];
  const watched = () => [...Sight.all].reduce((n, sight) => n + sight.targets.size, 0);
  const idle = () => assert.deepEqual([plates(), frames.size, watched(), page.watching.size], [0, 0, 0, 0]);
  return { page, copy, root, passage, original, move, advance, look, plates, idle, frames, watched, reads: () => reads };
}

/** A front's edge in px of the passage: the filter gives it as a share of the box. */
const front = (root: Item, name: string, attr: string) => Number(root.querySelector(`[result="${name}"]`)!.getAttribute(attr)) * 300;
const ink = (root: Item, name: string) => root.querySelector(`[result="${name}"]`)!.getAttribute("flood-opacity");

test("below the screen the words wait pressed and still; the pass starts as they cross the line, and two neighbouring lines overlap from the right", () => {
  const { root, original, frames, move, advance, idle, reads, copy, plates } = open();
  assert.equal(plates(), 1);
  assert.equal(root.querySelector("svg")?.getAttribute("aria-hidden"), "true");
  move({ top: 760 });
  assert.equal(frames.size, 0, "seen at the bottom edge, not yet at the line");
  move({ top: 700 });
  advance(150);
  const first = front(root, "first", "x");
  assert.ok(first > 150 && first < 300);
  assert.equal(ink(root, "second"), "0");
  copy.play();
  advance(165);
  assert.ok(front(root, "first", "x") < first && front(root, "second", "width") > 0 && ink(root, "second") === "1");
  assert.equal(root.textContent, original);
  assert.equal(reads(), 1);
  advance(584);
  assert.equal(frames.size, 1);
  advance(1);
  move({ top: 1200 });
  move({ top: 100 });
  idle();
  assert.equal(root.nodes.length, 1);
  assert.equal(root.textContent, original);
});

test("the filter works in shares of the words' own box, no part of it is ever of no size, and the ink has no soft edge", () => {
  const { root, move, advance } = open({ lines: 4 });
  const filter = root.querySelector("filter")!;
  assert.equal(filter.getAttribute("filterUnits"), "objectBoundingBox");
  assert.equal(filter.getAttribute("primitiveUnits"), "objectBoundingBox");
  assert.equal(root.querySelector("feGaussianBlur"), null);
  assert.ok(Number(filter.getAttribute("x")) < 0 && Number(filter.getAttribute("width")) > 1);
  const sizes = () => [...filter.querySelectorAll("*")].flatMap((part) => ["width", "height"].map((side) => part.getAttribute(side)))
    .filter((size) => size !== null).map(Number);
  assert.ok(sizes().every((size) => size > 0));
  move({ top: 760 });
  move({ top: 400 });
  for (let i = 0; i < 20; i++) {
    advance(60);
    if (root.querySelector("filter")) assert.ok(sizes().every((size) => size > 0), `frame ${i}`);
  }
});

test("on a replay the ink leaves behind a hard edge: no flood is ever partly see-through, and the pressed letters show from the start of the line", () => {
  const { root, copy, advance, idle } = open({ at: { top: 100 } });
  copy.play();
  const opacities = new Set<string>();
  const edges: number[] = [];
  for (let i = 0; i < 100 && root.querySelector("filter"); i++) {
    for (const flood of root.querySelectorAll("feFlood")) {
      const opacity = flood.getAttribute("flood-opacity");
      if (opacity !== null) opacities.add(opacity);
    }
    const wash = root.querySelector('[result="wash"]')!;
    if (wash.getAttribute("flood-opacity") === "1") edges.push(Number(wash.getAttribute("width")));
    advance(16);
  }
  assert.deepEqual([...opacities].filter((opacity) => opacity !== "0" && opacity !== "1"), []);
  assert.ok(edges.length > 2, "the ink stays a few frames while its edge leaves");
  assert.ok(edges.every((width, i) => i === 0 || width < edges[i - 1]!), "the wash only ever gets narrower");
  idle();
});

test("words in view, above the screen or beside it when it mounts are left as written: never pressed, no pass", () => {
  for (const at of [{ top: 100 }, { top: -400 }, { top: 300, beside: true }, { top: 700 }]) {
    const { plates, frames, advance, move, idle } = open({ at });
    assert.equal(plates(), 0, JSON.stringify(at));
    move({ top: 200 });
    mock.timers.tick(DWELL_MS);
    advance(1400);
    assert.equal(frames.size, 0);
    idle();
  }
});

test("a long passage in a scroll panel (486 px of words seen through 120 px) gets its pass as the panel comes in", () => {
  const { plates, frames, move, advance, idle } = open({ lines: 18 });
  assert.equal(plates(), 1);
  move({ top: 780, clip: { top: 780, bottom: 900 } });
  assert.equal(frames.size, 0);
  move({ top: 600, clip: { top: 600, bottom: 720 } });
  assert.equal(frames.size, 1, "the line is crossed by what shows through the panel");
  advance(1400);
  idle();
});

test(`a passage that stays under the line at the foot of the page gets its pass after ${DWELL_MS} ms`, () => {
  const { plates, frames, move, advance, idle } = open();
  move({ top: 760, clip: { top: 760, bottom: 790 } });
  assert.equal(plates(), 1);
  mock.timers.tick(DWELL_MS - 1);
  assert.equal(frames.size, 0);
  mock.timers.tick(1);
  assert.equal(frames.size, 1);
  advance(1400);
  idle();
});

test("words jumped to past the line, or reached by the keyboard, are inked at once with no pass", () => {
  const jumped = open();
  jumped.move({ top: 200 });
  assert.equal(jumped.frames.size, 0);
  jumped.idle();
  const { root, idle, frames, plates } = open({ sample: true });
  assert.equal(plates(), 2);
  const title = root.querySelector("h2")!;
  title.setAttribute("tabindex", "-1");
  title.focus();
  assert.equal(frames.size, 0);
  idle();
});

test("a change of width, passing by, printing and less movement leave plain ink immediately", () => {
  const { page, copy, move, advance, idle, passage, plates, reads, frames } = open({ lines: 12 });
  const resize = () => {
    report.on = true;
    for (const watcher of [...page.watching]) (watcher as { told(entries: object[]): void }).told([{ target: passage, contentRect: { ...passage.box } }]);
    report.on = false;
  };
  // While it waits, a new width is measured again on the next frame, never inside the observer's own report, and it keeps waiting.
  resize();
  const measured = reads();
  passage.box.width -= 1;
  resize();
  assert.equal(report.observedInside, 0, "nothing observed during a report");
  assert.equal(reads(), measured, "not measured inside the report");
  assert.equal(plates(), 1);
  advance(16);
  assert.equal(reads(), measured + 1, "measured again on the next frame");
  assert.equal(plates(), 1);
  assert.equal(page.watching.size, 1);
  resize();
  assert.equal(frames.size, 0, "the new measure is the one it waits with");
  passage.box.width -= 1;
  resize();
  // Words that arrive before that frame are measured at once, then inked.
  move({ top: 760 });
  move({ top: 700 });
  assert.equal(reads(), measured + 2);
  assert.equal(frames.size, 1, "the pass runs");
  assert.equal(report.observedInside, 0);
  advance(150);
  passage.box.width -= 1;
  resize();
  idle();
  copy.play();
  advance(1400);
  idle();
  copy.play();
  move({ top: 1200 });
  idle();
  move({ top: 100 });
  copy.play();
  page.window.dispatchEvent(new Event("beforeprint"));
  idle();
  copy.play();
  page.prefersReduced(true);
  idle();
  for (const setting of [{ reduced: true }, { forced: true }]) {
    const still = open(setting);
    assert.equal(still.plates(), 0);
    still.copy.play();
    still.idle();
  }
  const waiting = open();
  assert.equal(waiting.plates(), 1);
  waiting.page.prefersReduced(true);
  waiting.idle();
});

test("the example replays from its own button, and destroying it leaves no drawing or pending frame", async () => {
  const { root, copy, plates, page, advance, idle, move } = open({ sample: true });
  assert.equal(plates(), 2);
  move({ top: 400 });
  advance(1400);
  idle();
  const button = root.querySelector("button")!;
  page.press("Tab");
  page.press("Enter");
  assert.ok(page.active === button);
  assert.equal(plates(), 2);
  advance(300);
  copy.destroy();
  copy.play();
  page.frames(60);
  idle();
  assert.equal(page.waiting(), 0);
  await checkDemo(demo, () => open({ sample: true }));
});
