import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { attributes, render } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { curves } from "../../tokens/motion.ts";
import { tokensCss } from "../../tokens/index.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { DWELL_MS, watchArrival } from "../../behaviours/arrival.ts";
import { mount, ORDER, STATE, STEPS } from "./scroll-reveal.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const read = (name: string): string => readFileSync(new URL(name, import.meta.url), "utf8");

const SCREEN = 800;
const LINE = SCREEN * 0.9;
const WIDTH = 1000;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** What an IntersectionObserver of a browser reports: first for each part, then when it crosses the edge of its root. */
class Watch {
  readonly seen = new Set<Item>();
  readonly told = new Map<Item, boolean>();
  disconnected = false;
  readonly tell: (entries: object[]) => void;
  readonly bottom: number;
  readonly isEdge: boolean;
  constructor(tell: (entries: object[]) => void, init: { rootMargin?: string } = {}) {
    this.tell = tell;
    // the edge reaches far above the screen; the line is the screen less its lowest tenth
    this.isEdge = init.rootMargin?.startsWith("1000000px") ?? false;
    this.bottom = this.isEdge ? SCREEN : LINE;
  }
  observe(part: Item): void {
    this.seen.add(part);
  }
  unobserve(part: Item): void {
    // a browser throws for anything that is not an element (a text node between the parts)
    if ((part as { nodeType?: number }).nodeType !== 1) throw new TypeError("Failed to execute 'unobserve' on 'IntersectionObserver': parameter 1 is not of type 'Element'.");
    this.seen.delete(part);
    this.told.delete(part);
  }
  disconnect(): void {
    this.seen.clear();
    this.disconnected = true;
  }
}

/** A mutation observer of the root's children only: the test says what came and went. */
class Changes {
  disconnected = false;
  watches: { childList?: boolean; subtree?: boolean } | undefined;
  readonly tell: (records: object[]) => void;
  constructor(tell: (records: object[]) => void) {
    this.tell = tell;
  }
  observe(_: unknown, how: { childList?: boolean; subtree?: boolean }): void {
    this.watches = how;
  }
  disconnect(): void {
    this.disconnected = true;
  }
}

const markup = (values: object = {}): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};

interface Open {
  readonly page: Page;
  readonly root: Item;
  /** Title, line and rows. */
  readonly parts: readonly [Item, Item, Item];
  readonly watches: Watch[];
  readonly changes: Changes[];
  readonly copy: ReturnType<typeof mount>;
  /** Puts parts where the test says (top, in px of the screen) and lets the observers report, the edge first unless told. */
  see(tops: readonly (number | Partial<Box> | undefined)[], order?: "edge first" | "line first"): void;
  state(part: Item): string | null;
  states(): (string | null)[];
}

/** What the fake page keeps of a style attribute. */
interface Style {
  readonly properties: Map<string, string>;
  getPropertyValue(name: string): string;
  setProperty(name: string, value: string): void;
}
const styleOf = (part: Item): Style => part.style as unknown as Style;
const childrenOf = (root: Item): Item[] => root.nodes.filter((node): node is Item => typeof node !== "string");

const show = (box: Box): Box & { bottom: number; right: number } => ({ ...box, bottom: box.top + box.height, right: box.left + box.width });
const meets = (box: Box, bottom: number, above = false): boolean => box.height > 0 && box.top < bottom && (above || box.top + box.height > 0) && box.left < WIDTH && box.left + box.width > 0;

function open(values: object = {}, { mounted = true, dir, heights = [30, 60, 90] }: { mounted?: boolean; dir?: string; heights?: number[] } = {}): Open {
  const page = fakePage();
  const watches: Watch[] = [];
  const changes: Changes[] = [];
  Object.assign(page.window, {
    IntersectionObserver: class extends Watch {
      constructor(tell: (entries: object[]) => void, init?: { rootMargin?: string }) {
        super(tell, init);
        watches.push(this);
      }
    },
    MutationObserver: class extends Changes {
      constructor(tell: (records: object[]) => void) {
        super(tell);
        changes.push(this);
      }
    },
  });
  const [root] = page.read(markup(values)) as [Item];
  if (dir) root.setAttribute("dir", dir);
  page.body.append(root);
  const parts = childrenOf(root) as [Item, Item, Item];
  parts.forEach((part, i) => (part.box = { left: 0, top: SCREEN * 2, width: 300, height: heights[i]! }));
  const copy = mounted ? mount(asRoot(root)) : (undefined as never);

  let clock = 0;
  function see(tops: readonly (number | Partial<Box> | undefined)[], order: "edge first" | "line first" = "edge first"): void {
    clock += 16; // the observers of one frame report with the same time
    parts.forEach((part, i) => {
      const at = tops[i];
      if (at !== undefined) part.box = { ...part.box, ...(typeof at === "number" ? { top: at } : at) };
    });
    // the edge is the first observer made, the line the second
    for (const watch of order === "edge first" ? watches : [...watches].reverse()) {
      const entries = [...watch.seen].flatMap((part) => {
        const isIntersecting = meets(part.box, watch.bottom, watch.isEdge);
        if (watch.told.get(part) === isIntersecting) return [];
        watch.told.set(part, isIntersecting);
        const visible = Math.max(0, Math.min(part.box.top + part.box.height, watch.bottom) - Math.max(part.box.top, 0));
        return [
          {
            target: part,
            time: clock,
            isIntersecting,
            boundingClientRect: show(part.box),
            intersectionRect: { height: isIntersecting ? visible : 0 },
            rootBounds: { height: watch.bottom, bottom: watch.bottom },
          },
        ];
      });
      if (entries.length > 0) watch.tell(entries);
    }
  }
  const state = (part: Item): string | null => part.getAttribute(STATE);
  return { page, root, parts, watches, changes, copy, see, state, states: () => parts.map(state) };
}

/** One report of an observer whose root ends at `bottom`, for one part. */
const entryOf = (part: Item, isIntersecting: boolean, bottom = SCREEN): object => {
  const visible = Math.max(0, Math.min(part.box.top + part.box.height, bottom) - Math.max(part.box.top, 0));
  return { target: part, isIntersecting, boundingClientRect: show(part.box), intersectionRect: { height: isIntersecting ? visible : 0 }, rootBounds: { height: bottom, bottom } };
};

const rises = (it: Open, which: number): void => {
  const part = it.parts[which]!;
  part.dispatchEvent(Object.assign(new Event("transitionend", { bubbles: true }), { propertyName: "translate" }));
};

// content is visible if the script fails, or is late

test("the markup carries no mark of its own: nothing is dim until a script sets it", () => {
  assert.equal(markup().includes("data-xpui-reveal"), false);
  assert.equal(render(piece, {}, "html").includes(STATE), false);
});

test("nothing in the stylesheet dims anything without the mark the script sets", () => {
  const css = read("scroll-reveal.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector!.trim(), body: body! }));
  const dims = rules.filter(({ selector, body }) => /(^|[\s;])(opacity|translate)\s*:/.test(body) && !/__(title|line|rows)/.test(selector));
  assert.ok(dims.length >= 3, "the states are there");
  for (const { selector } of dims) {
    for (const one of selector.split(",")) assert.match(one, /\[data-xpui-reveal="(waiting|rising|going)"\]|\[data-xpui-reveal\]/, `${one.trim()} dims only a marked part`);
  }
});

test("a script that never runs leaves every part as written", () => {
  const it = open({}, { mounted: false });
  it.see([SCREEN + 100, SCREEN + 400, SCREEN + 900]);
  assert.deepEqual(it.states(), [null, null, null]);
  assert.equal(it.watches.length, 0);
});

test("a browser with no IntersectionObserver leaves every part as written, and does not throw", () => {
  const page = fakePage();
  Object.assign(page.window, { IntersectionObserver: undefined });
  const [root] = page.read(markup()) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  assert.deepEqual(childrenOf(root).map((part) => part.getAttribute(STATE)), [null, null, null]);
  copy.destroy();
});

// only what lies wholly below the screen is ever hidden

test("only parts wholly below the screen wait: not what is in view, above it, beside it or without a size", () => {
  const it = open({}, { heights: [30, 60, 90] });
  const [title, line, rows] = it.parts;
  // a script that comes late: the reader is somewhere in the page already
  it.see([{ top: 100 }, { top: -400, height: 60 }, { top: SCREEN + 1 }]);
  assert.deepEqual([it.state(title), it.state(line), it.state(rows)], [null, null, "waiting"]);

  const beside = open();
  beside.see([{ top: 100, left: WIDTH + 200 }, { top: 100, height: 0 }, { top: SCREEN }]);
  assert.deepEqual(beside.states(), [null, null, "waiting"], "a part beside the screen, one with no size, and one that starts exactly at the edge");

  const half = open();
  half.see([{ top: SCREEN - 1 }, { top: SCREEN - 40 }, { top: SCREEN + 200 }]);
  assert.deepEqual(half.states(), [null, null, "waiting"], "one pixel in view is in view");
});

test("every part that is wholly below the screen waits, and is not hidden from anyone", () => {
  const it = open();
  it.see([SCREEN + 20, SCREEN + 80, SCREEN + 200]);
  assert.deepEqual(it.states(), ["waiting", "waiting", "waiting"]);
  for (const part of it.parts) {
    for (const name of ["aria-hidden", "hidden", "inert", "style"]) assert.equal(part.hasAttribute(name), false, `${name} is not set on a dim part`);
    assert.equal(styleOf(part).properties.size, 0, "nothing inline but the order, and it is not set here");
  }
});

test("the script never hides anything by any means but its one mark", () => {
  const code = (read("scroll-reveal.ts") + read("../../behaviours/arrival.ts")).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  const css = read("scroll-reveal.css");
  for (const bad of ["aria-hidden", "ariaHidden", "visibility", "display", "inert", "hidden", ".style.opacity", "classList"]) assert.equal(code.includes(bad), false, bad);
  const states = [...css.matchAll(/\[data-xpui-reveal[^{]*\{([^}]*)\}/g)].map(([, body]) => body).join("\n");
  for (const bad of ["visibility", "display", "will-change", "pointer-events", "clip", "height", "width", "margin", "position"]) assert.equal(states.includes(bad), false, bad);
  assert.equal(css.includes(":has("), false);
});

test("a part that is in view while it waits for a report never turns dim later", () => {
  const it = open();
  it.see([100, 400, 700]);
  assert.deepEqual(it.states(), [null, null, null]);
  it.see([-300, -200, -100]);
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  assert.deepEqual(it.states(), [null, null, null], "a part that was seen is never dimmed again, wherever it goes");
});

// where less movement is asked for, nothing is marked and nothing is dim

test("system reduced motion: nothing is marked", () => {
  const it = open({}, { mounted: false });
  it.page.prefersReduced(true);
  mount(asRoot(it.root));
  it.see([SCREEN + 100, SCREEN + 400, SCREEN + 900]);
  assert.deepEqual(it.states(), [null, null, null]);
  assert.equal(it.watches.every((watch) => watch.seen.size === 0), true, "and nothing is watched after the first report");
});

test("the page's own switch, html.still, marks nothing either", () => {
  const it = open({}, { mounted: false });
  (it.page.document as unknown as { documentElement: Item }).documentElement.classList.toggle("still", true);
  mount(asRoot(it.root));
  it.see([SCREEN + 100, SCREEN + 400, SCREEN + 900]);
  assert.deepEqual(it.states(), [null, null, null]);
});

test("motion: reduced on the root, and data-xpui-motion around it, mark nothing", () => {
  const it = open({}, { mounted: false });
  mount(asRoot(it.root), { motion: "reduced" });
  it.see([SCREEN + 100, SCREEN + 400, SCREEN + 900]);
  assert.deepEqual(it.states(), [null, null, null]);

  const around = open({}, { mounted: false });
  around.page.body.setAttribute("data-xpui-motion", "reduced");
  mount(asRoot(around.root));
  around.see([SCREEN + 100, SCREEN + 400, SCREEN + 900]);
  assert.deepEqual(around.states(), [null, null, null]);
});

test("stillness switched on while parts wait or rise puts all of them there at once", () => {
  const it = open();
  it.see([SCREEN + 20, SCREEN + 400, SCREEN + 900]);
  it.see([SCREEN - 50]); // the title is coming in at the edge, the others wait
  it.see([LINE - 100]); // and it rises
  assert.deepEqual(it.states(), ["rising", "waiting", "waiting"]);
  it.page.prefersReduced(true);
  assert.deepEqual(it.states(), [null, null, null]);
  assert.equal(styleOf(it.parts[1]!).properties.size, 0);
  assert.equal(it.watches.every((watch) => watch.seen.size === 0), true);
});

test("the stylesheet is tied to the motion token as well, so a part marked by hand stays in place", () => {
  const css = read("scroll-reveal.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const waiting = css.match(/\[data-xpui-reveal="waiting"\]\s*\{([^}]*)\}/)![1]!;
  assert.match(waiting, /opacity:\s*calc\(1 - var\(--xpui-motion\)\)/);
  assert.match(waiting, /translate:\s*0 calc\(min\(var\(--xpui-scroll-reveal-travel\), var\(--xpui-scroll-reveal-room, 100vmax\), 40%\) \* var\(--xpui-motion\)\)/);
});

// the rise: by time, once, in reading order

test("a part rises when its top crosses the line, with the edge and the line reporting in either order", () => {
  for (const order of ["edge first", "line first"] as const) {
    const it = open({}, { heights: [300, 60, 300] });
    it.see([SCREEN + 20, SCREEN + 400, SCREEN + 800]);
    it.see([SCREEN - 30], order); // the title is at the edge, still below the line
    assert.equal(it.state(it.parts[0]), "waiting", `${order}: in view, below the line`);
    it.see([LINE - 5], order);
    assert.equal(it.state(it.parts[0]), "rising", `${order}: past the line`);
    assert.equal(it.state(it.parts[1]), "waiting");
  }
});

test("a part that comes in already past the line is simply there: a link, find in page", () => {
  for (const order of ["edge first", "line first"] as const) {
    const it = open();
    it.see([SCREEN + 100, SCREEN + 300, SCREEN + 500]);
    it.see([200, 260, 340], order);
    assert.deepEqual(it.states(), [null, null, null], `${order}: no rise, no attribute`);
    assert.equal(styleOf(it.parts[1]!).properties.size, 0);
  }
});

test("a part whole in view at the foot of the page rises at once, and a tall one that never crosses the line, after 450 ms", () => {
  const it = open({}, { heights: [30, 60, 400] });
  it.see([SCREEN + 100, SCREEN + 300, SCREEN + 500]);
  it.see([LINE + 20]); // 30px tall at 740: whole in view, below the line
  assert.equal(it.state(it.parts[0]), "rising");

  it.see([undefined, undefined, SCREEN - 40]);
  assert.equal(it.state(it.parts[2]), "waiting", "tall, only partly in view");
  mock.timers.tick(DWELL_MS - 1);
  assert.equal(it.state(it.parts[2]), "waiting");
  mock.timers.tick(1);
  assert.equal(it.state(it.parts[2]), "rising");
});

test("a tall part that leaves the edge again before the wait is over does not rise", () => {
  const it = open({}, { heights: [30, 60, 400] });
  it.see([SCREEN + 100, SCREEN + 300, SCREEN + 500]);
  it.see([undefined, undefined, SCREEN - 40]);
  mock.timers.tick(200);
  it.see([undefined, undefined, SCREEN + 100]);
  mock.timers.tick(DWELL_MS * 3);
  assert.equal(it.state(it.parts[2]), "waiting");
});

test("parts that arrive together follow each other top to bottom, a step apart, at most four steps", () => {
  const it = open();
  it.see([SCREEN + 100, SCREEN + 300, SCREEN + 500]);
  it.see([LINE - 200, LINE - 150, LINE - 100]);
  assert.deepEqual(it.states(), [null, null, null], "all three came in past the line at once: there at once");

  const slow = open({}, { heights: [20, 20, 20] });
  slow.see([SCREEN + 100, SCREEN + 120, SCREEN + 140]);
  slow.see([LINE + 5, LINE + 30, LINE + 55]); // all whole in view, below the line, in the wrong order of reports
  slow.parts.forEach((part) => assert.equal(slow.state(part), "rising"));
  assert.equal(styleOf(slow.parts[0]!).getPropertyValue(ORDER), "");
  assert.equal(styleOf(slow.parts[1]!).getPropertyValue(ORDER), "1");
  assert.equal(styleOf(slow.parts[2]!).getPropertyValue(ORDER), "2");

  // more parts than steps, added by the page and then coming in all in the same moment
  const many = open();
  const extra = [0, 1, 2, 3, 4, 5].map((i) => {
    const part = many.page.read(`<p>${i}</p>`)[0]!;
    part.box = { left: 0, top: SCREEN + 100 + i * 10, width: 300, height: 5 };
    many.root.append(part);
    return part;
  });
  many.changes[0]!.tell([{ addedNodes: extra, removedNodes: [] }]);
  const [edge] = many.watches;
  edge!.tell(extra.map((part) => entryOf(part, false)));
  assert.deepEqual(extra.map((part) => part.getAttribute(STATE)), Array(6).fill("waiting"));
  extra.forEach((part, i) => (part.box = { ...part.box, top: LINE + 1 + i }));
  edge!.tell(extra.map((part) => entryOf(part, true)));
  assert.deepEqual(extra.map((part) => styleOf(part).getPropertyValue(ORDER)), ["", "1", "2", "3", "4", "4"], `the steps stop at ${STEPS}`);
});

test("in a right-to-left page, parts in one row follow each other from the right", () => {
  const it = open({}, { dir: "rtl", heights: [20, 20, 20] });
  it.see([SCREEN + 100, SCREEN + 100, SCREEN + 100]);
  it.see([{ top: LINE + 5, left: 0 }, { top: LINE + 5, left: 300 }, { top: LINE + 5, left: 600 }]);
  assert.deepEqual(it.parts.map((part) => styleOf(part).getPropertyValue(ORDER)), ["2", "1", ""]);
});

test("it runs by time: the rise ends on its transition, or on its own timer, and never on a scroll", () => {
  const it = open({}, { heights: [20, 20, 20] });
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  it.see([LINE + 5]);
  assert.equal(it.state(it.parts[0]), "rising");
  it.see([LINE - 300]); // more scrolling changes nothing about a part that is rising
  assert.equal(it.state(it.parts[0]), "rising");
  rises(it, 0);
  assert.equal(it.state(it.parts[0]), null, "the transition ended: the part is as the page wrote it");

  it.see([undefined, LINE + 5]);
  assert.equal(it.state(it.parts[1]), "rising");
  mock.timers.tick(1399);
  assert.equal(it.state(it.parts[1]), "rising");
  mock.timers.tick(1);
  assert.equal(it.state(it.parts[1]), null, "a transition that never reports its end is over once the longest has run (900 x 4/3 + 200 ms)");
});

test("the timer follows the page's speed: tokens at 1800 ms keep the part marked for 2600 ms", () => {
  const it = open({}, { heights: [20, 20, 20] });
  Object.assign(it.page.window, {
    getComputedStyle: () => ({ direction: "ltr", getPropertyValue: (name: string) => (name === "--xpui-time-reveal" ? "1.8s" : "") }),
  });
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  it.see([LINE + 5]);
  mock.timers.tick(2599);
  assert.equal(it.state(it.parts[0]), "rising");
  mock.timers.tick(1);
  assert.equal(it.state(it.parts[0]), null);
});

test("only the part's own translate ends its rise, not a transition of something inside it", () => {
  const it = open({}, { heights: [20, 20, 20] });
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  it.see([LINE + 5]);
  const inner = it.page.read("<b>x</b>")[0]!;
  it.parts[0]!.append(inner);
  inner.dispatchEvent(Object.assign(new Event("transitionend", { bubbles: true }), { propertyName: "translate" }));
  assert.equal(it.state(it.parts[0]), "rising");
  it.parts[0]!.dispatchEvent(Object.assign(new Event("transitionend", { bubbles: true }), { propertyName: "opacity" }));
  assert.equal(it.state(it.parts[0]), "rising", "the light is up first and is not the end");
  rises(it, 0);
  assert.equal(it.state(it.parts[0]), null);
});

test("once only: a part that has risen is forgotten, and scrolling away and back does nothing", () => {
  const it = open({}, { heights: [20, 20, 20] });
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  it.see([LINE + 5]);
  rises(it, 0);
  const [edge, line] = it.watches;
  assert.equal(edge!.seen.has(it.parts[0]!) || line!.seen.has(it.parts[0]!), false, "no observer watches it any more");
  for (let times = 0; times < 3; times++) {
    it.parts[0]!.box = { ...it.parts[0]!.box, top: SCREEN + 100 };
    it.see([]);
    it.parts[0]!.box = { ...it.parts[0]!.box, top: LINE + 5 };
    it.see([]);
    mock.timers.tick(5000);
  }
  assert.equal(it.state(it.parts[0]), null);
  assert.equal(styleOf(it.parts[0]!).properties.size, 0);
  // an observer that still reported it would find nothing waiting
  edge!.tell([entryOf(it.parts[0]!, false)]);
  assert.equal(it.state(it.parts[0]), null);
});

test("a part is marked once whatever happens: no second mark after it rose by the timer either", () => {
  const it = open({}, { heights: [20, 20, 20] });
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  it.see([LINE + 5]);
  mock.timers.tick(1400);
  assert.equal(it.state(it.parts[0]), null);
  it.see([SCREEN + 500]);
  it.see([LINE + 5]);
  assert.equal(it.state(it.parts[0]), null);
});

test("the keyboard: a part that waits is there at once when focus reaches something in it", () => {
  const it = open({}, { heights: [20, 20, 20] });
  const link = it.page.read('<a href="#x">Link</a>')[0]!;
  it.parts[2]!.append(link);
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  assert.equal(it.state(it.parts[2]), "waiting");
  link.focus();
  assert.equal(it.state(it.parts[2]), null);
  assert.equal(it.state(it.parts[1]), "waiting", "the others still wait");
  const css = read("scroll-reveal.css");
  assert.match(css, /\[data-xpui-reveal="waiting"\]:focus-within/, "and the stylesheet shows it before the script has noticed");
});

// parts the page adds or takes away

test("children the page adds later follow the same rule, and only the root's own children are watched", () => {
  const it = open();
  assert.deepEqual(it.changes[0]!.watches, { childList: true }, "no subtree");
  const below = it.page.read("<p>below</p>")[0]!;
  const inView = it.page.read("<p>in view</p>")[0]!;
  below.box = { left: 0, top: SCREEN + 300, width: 300, height: 40 };
  inView.box = { left: 0, top: 300, width: 300, height: 40 };
  it.root.append(below, inView);
  it.changes[0]!.tell([{ addedNodes: [below, inView, "text"], removedNodes: [] }]);
  assert.equal(it.watches[0]!.seen.has(below), true);
  it.see([]);
  assert.deepEqual([it.state(below), it.state(inView)], ["waiting", null]);
});

test("what is asked to be there at once ends a rise that is running, and touches no other animation", () => {
  const it = open({}, { heights: [20, 20, 20] });
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  it.see([LINE + 5]);
  const cancelled: string[] = [];
  const run = (name: string, transitionProperty?: string) => ({ ...(transitionProperty && { transitionProperty }), cancel: () => void cancelled.push(name) });
  const [title] = it.parts;
  (title as unknown as { getAnimations(): object[] }).getAnimations = () => [run("light", "opacity"), run("travel", "translate"), run("color", "color"), run("the page's own")];
  it.page.prefersReduced(true);
  assert.deepEqual(cancelled, ["light", "travel"]);
  assert.equal(it.state(title!), null);
});

test("a part that began to rise in a frame in which another watcher found the screen moved is put back at once, its rise cancelled", () => {
  const it = open({}, { heights: [20, 20, 20] });
  const cancelled: string[] = [];
  const run = (name: string, transitionProperty: string) => ({ transitionProperty, cancel: () => void cancelled.push(name) });
  const foot = it.parts[2]!;
  (foot as unknown as { getAnimations(): object[] }).getAnimations = () => [run("light", "opacity"), run("travel", "translate")];
  // a second caller of the behaviour (a title), made after the piece, so that its observers report after the piece's
  const above = it.page.read("<h2>title</h2>")[0] as Item;
  above.box = { left: 0, top: SCREEN + 400, width: 300, height: 30 };
  it.page.body.append(above);
  const title = watchArrival(it.page.window as never, new AbortController().signal, { motion: { reduced: false, onChange: () => undefined }, wait: () => undefined, arrive: () => undefined, now: () => undefined });
  title.watch(above as never);
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 3000]);
  above.box = { ...above.box, top: -2000 }; // the jump passes the title
  it.see([undefined, undefined, 765]); // and lands the foot part whole in view under the line: the piece lets it rise first
  assert.equal(it.state(foot), null, "put back in the same frame");
  assert.deepEqual(cancelled, ["light", "travel"], "and the rise it began is ended");
  assert.equal(styleOf(foot).properties.size, 0);
  mock.timers.tick(10_000);
  assert.equal(it.state(foot), null);
});

test("a part taken away while it waits or rises is left clean", () => {
  const it = open({}, { heights: [20, 20, 20] });
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  it.see([LINE + 5]);
  assert.deepEqual([it.state(it.parts[0]), it.state(it.parts[1])], ["rising", "waiting"]);
  it.changes[0]!.tell([{ addedNodes: [], removedNodes: [it.parts[0], it.parts[1]] }]);
  assert.deepEqual([it.state(it.parts[0]), it.state(it.parts[1])], [null, null]);
  assert.equal(it.watches.some((watch) => watch.seen.has(it.parts[0]!) || watch.seen.has(it.parts[1]!)), false);
  mock.timers.tick(5000);
});

test("replaceChildren on the shipped markup: the text between the parts goes with them, nothing throws, and the new parts are watched", () => {
  const it = open({}, { heights: [20, 20, 20] });
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  const space = { nodeType: 3 } as unknown as Item; // the whitespace the markup has between its children
  const fresh = it.page.read("<p>new</p>")[0]!;
  fresh.box = { left: 0, top: SCREEN + 400, width: 300, height: 20 };
  it.root.append(fresh);
  assert.doesNotThrow(() => it.changes[0]!.tell([{ addedNodes: [fresh], removedNodes: [space, it.parts[0], space, it.parts[1], space, it.parts[2], space] }]));
  assert.deepEqual(it.states(), [null, null, null], "the parts that went are as written");
  assert.equal(it.watches.every((watch) => watch.seen.size === 1 && watch.seen.has(fresh)), true, "only the new part is watched");
  it.see([]);
  assert.equal(it.state(fresh), "waiting");
});

test("parts: self makes the root the one part, and anything else is children", () => {
  const self = open({ parts: "self" }, { mounted: false });
  self.root.box = { left: 0, top: SCREEN + 100, width: 300, height: 200 };
  const copy = mount(asRoot(self.root));
  assert.equal(self.changes[0]!.watches, undefined, "nothing to watch for children");
  assert.deepEqual([...self.watches[0]!.seen].map((part) => part === self.root), [true]);
  for (const watch of self.watches) watch.tell([entryOf(self.root, meets(self.root.box, watch.bottom, watch.isEdge), watch.bottom)]);
  assert.equal(self.root.getAttribute(STATE), "waiting");
  assert.deepEqual(self.parts.map((part) => part.getAttribute(STATE)), [null, null, null]);
  copy.destroy();
  assert.equal(self.root.getAttribute(STATE), null);

  const odd = open({}, { mounted: false });
  odd.root.setAttribute("data-xpui-parts", "whatever");
  mount(asRoot(odd.root));
  assert.deepEqual([...odd.watches[0]!.seen].length, 3, "children");
});

// inside a surface

test("inside a surface the travel is 16px, less than its 18px of room, and a part never moves further than it", () => {
  const CARD_ROOM = 18; // a card's padding on the start page
  const card = piece.presets!.find(({ id }) => id === "card")!;
  const values = normalizeValues(piece, card.values as never);
  assert.equal(values["surface"], true);
  assert.match(rootAttributes(piece, values)["data-xpui-surface"]!, /true/);
  const css = read("scroll-reveal.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const room = css.match(/\[data-xpui-surface="true"\]\s*\{([^}]*)\}/)![1]!;
  assert.match(room, /--xpui-scroll-reveal-room:\s*min\(var\(--xpui-space-3\), 16px\)/, "16px, and never more where the spacing grows");
  assert.ok(tokensCss().includes("--xpui-space-3: 16px"));
  assert.ok(16 < CARD_ROOM);
  const waiting = css.match(/\[data-xpui-reveal="waiting"\]\s*\{([^}]*)\}/)![1]!;
  // the part sits at most min(travel, room, 40% of itself) below its place, in the first frame and in every one after it
  assert.match(waiting, /min\(var\(--xpui-scroll-reveal-travel\), var\(--xpui-scroll-reveal-room, 100vmax\), 40%\)/);
  assert.equal(piece.params.find(({ id }) => id === "travel")!.default, 22, "the default is 22px, as the travel token");
  // the curve starts at its largest distance and never goes past it: no overshoot
  const [x1, y1, x2, y2] = curves.cine;
  let farthest = 0;
  for (let t = 0; t <= 1; t += 0.001) {
    const y = 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t ** 2 * y2 + t ** 3;
    const x = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t ** 2 * x2 + t ** 3;
    assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1, "the cine curve never overshoots");
    farthest = Math.max(farthest, 16 * (1 - y));
  }
  assert.ok(farthest <= 16, `farthest ${farthest}`);
});

test("a part the page moves inside the root never rises or dims twice", () => {
  for (const how of ["append", "prepend"] as const) {
    const it = open({}, { heights: [20, 20, 20] });
    it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
    it.see([LINE + 5]);
    rises(it, 0);
    assert.equal(it.state(it.parts[0]), null);
    const [first, second, third] = it.parts;
    // a reorder: the first part goes to the end (or before the third), and the page's observer reports it taken away and put back
    if (how === "append") it.root.append(first!);
    else it.root.prepend(first!);
    it.changes[0]!.tell([{ addedNodes: [], removedNodes: [first] }, { addedNodes: [first], removedNodes: [] }]);
    first!.box = { ...first!.box, top: SCREEN + 400 };
    it.see([]);
    assert.equal(it.state(first!), null, `${how}: it was seen, so it is never dark again`);
    assert.equal(it.watches[0]!.seen.has(first!), false);
    // one that is still waiting when moved is shown, and not made to wait again
    it.changes[0]!.tell([{ addedNodes: [], removedNodes: [second] }, { addedNodes: [second], removedNodes: [] }]);
    assert.equal(it.state(second!), null);
    it.see([undefined, SCREEN + 500]);
    assert.equal(it.state(second!), null);
    assert.equal(it.state(third!), "waiting", "the others are as they were");
  }
});

test("a part carried from below to above the screen while it waits is shown at once, before anyone scrolls back to it", () => {
  const it = open({}, { heights: [20, 20, 20] });
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  assert.deepEqual(it.states(), ["waiting", "waiting", "waiting"]);
  it.see([{ top: -500 }, { top: SCREEN + 210 }]);
  assert.deepEqual(it.states(), [null, "waiting", "waiting"]);
  const edge = it.watches[0]!;
  assert.match(String(edge.isEdge), /true/, "the edge observer reaches above the screen, which is how it hears of it");
  // and one that goes below the screen again from the edge is still waiting
  it.see([undefined, undefined, SCREEN - 10]);
  it.see([undefined, undefined, SCREEN + 50]);
  assert.equal(it.state(it.parts[2]), "waiting");
});

// nothing tied to the scroll

test("no scroll, wheel or touch listener and no animation frame, ever", () => {
  const it = open({}, { mounted: false });
  const added: string[] = [];
  for (const target of [it.page.window, it.page.document, it.page.body, it.root, ...childrenOf(it.root)]) {
    const add = target.addEventListener.bind(target) as (...given: unknown[]) => void;
    target.addEventListener = ((type: string, ...rest: unknown[]) => (added.push(type), add(type, ...rest))) as never;
  }
  const frames = mock.fn();
  globalThis.requestAnimationFrame = frames as never;
  const copy = mount(asRoot(it.root));
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  it.see([LINE + 5, SCREEN - 20]);
  mock.timers.tick(5000);
  copy.destroy();
  assert.ok(added.length >= 2, "the spy sees the listeners there are");
  for (const type of added) assert.equal(/scroll|wheel|touch|pointermove|mousemove/.test(type), false, type);
  assert.equal(frames.mock.callCount(), 0);
  const code = read("scroll-reveal.ts") + read("../../behaviours/arrival.ts");
  for (const word of ['scroll"', "wheel", "touchmove", "touchstart", "requestAnimationFrame", "everyFrame", "animateSpring", "setInterval"]) assert.equal(code.includes(word), false, word);
  const css = read("scroll-reveal.css");
  for (const word of ["animation-timeline", "@keyframes", "scroll-timeline", "view-timeline"]) assert.equal(css.includes(word), false, word);
});

test("only opacity and translate change, and nothing else of the page: no layout property in the states", () => {
  const css = read("scroll-reveal.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const states = [...css.matchAll(/\[data-xpui-reveal[^{]*\{([^}]*)\}/g)].flatMap(([, body]) => body!.split(";").map((line) => line.split(":")[0]!.trim()).filter(Boolean));
  const allowed = new Set(["opacity", "translate", "transition", "--xpui-scroll-reveal-delay"]);
  for (const property of states) assert.ok(allowed.has(property), `${property} is not one of the three the states may change`);
  const transitions = [...css.matchAll(/transition:([^;]*);/g)].map(([, text]) => text!);
  for (const text of transitions) assert.match(text, /^\s*(opacity [^,]*|none( !important)?)(,\s*translate [^,]*)?\s*$/);
});

test("it uses the time and curve tokens, and none of its own", () => {
  const css = read("scroll-reveal.css");
  for (const token of ["--xpui-time-base", "--xpui-ease-out", "--xpui-time-reveal", "--xpui-ease-cine"]) assert.ok(css.includes(token), token);
  assert.equal(/\d+ms|cubic-bezier/.test(css), false);
});

// destroy leaves nothing

test("destroy puts every part back exactly as the page wrote it, and stops everything", () => {
  const it = open({}, { heights: [20, 20, 20] });
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  it.see([LINE + 5]);
  styleOf(it.parts[0]!).setProperty("color", "red");
  assert.deepEqual(it.states(), ["rising", "waiting", "waiting"]);
  const listeners = it.root.listeners.length;
  it.copy.destroy();
  assert.deepEqual(it.states(), [null, null, null]);
  assert.equal(it.parts.every((part) => !styleOf(part).properties.has(ORDER)), true);
  assert.equal(styleOf(it.parts[0]!).getPropertyValue("color"), "red", "what the page wrote stays");
  assert.equal(it.watches.every((watch) => watch.disconnected && watch.seen.size === 0), true);
  assert.equal(it.changes.every((changes) => changes.disconnected), true);
  assert.ok(it.root.listeners.length < listeners, "the root's own listeners are gone");
  assert.equal(it.root.listeners.filter(({ type }) => type === "transitionend" || type === "focusin").length, 0);

  // nothing runs afterwards: not a timer, not a late report, not a part added
  const part = it.page.read("<p>late</p>")[0]!;
  it.root.append(part);
  it.changes[0]!.tell([{ addedNodes: [part], removedNodes: [] }]);
  assert.equal(it.watches[0]!.seen.has(part), false);
  it.see([SCREEN + 100]);
  mock.timers.tick(10_000);
  assert.deepEqual(it.states(), [null, null, null]);
});

test("destroy while the wait for the foot of the page is running leaves no mark", () => {
  const it = open({}, { heights: [20, 20, 400] });
  it.see([SCREEN + 100, SCREEN + 200, SCREEN + 300]);
  it.see([undefined, undefined, SCREEN - 40]);
  it.copy.destroy();
  mock.timers.tick(10_000);
  assert.deepEqual(it.states(), [null, null, null]);
});

test("mounting again gives the same copy, and a mount after destroy starts over", () => {
  const it = open();
  assert.ok(mount(asRoot(it.root)) === it.copy);
  it.copy.destroy();
  const again = mount(asRoot(it.root));
  assert.ok(again !== it.copy);
  again.destroy();
});

// the piece and its demo

test("the piece's parameters and presets write what the stylesheet reads", () => {
  assert.match(markup(), /class="xpui-scroll-reveal" data-xpui="scroll-reveal"/);
  assert.doesNotMatch(markup(), /style=|data-xpui-parts/, "defaults are not written");
  assert.match(markup({ surface: true }), /data-xpui-surface="true"/);
  assert.match(markup({ travel: 12 }), /--xpui-scroll-reveal-travel: 12px/);
  assert.match(markup({ parts: "self" }), /data-xpui-parts="self"/);
  assert.doesNotMatch(markup(), /\u2014|–/, "no em-dash in what a visitor reads");
});

test("the demo ends as it began, and the parts are as written after each scene", async () => {
  await checkDemo(demo, () => {
    const it = open();
    const look = () => it.parts.map((part) => [part.getAttribute(STATE), styleOf(part).getPropertyValue(ORDER)]);
    return { page: it.page, copy: it.copy, look };
  });
});

test("the demo goes dark, rises in reading order and does not move focus or announce", async () => {
  const it = open();
  const seen: string[] = [];
  const { showDemo } = await import("../../core/demo.ts");
  const show = showDemo(demo, it.copy);
  const before = it.page.active;
  const done = show.play();
  for (let i = 0; i < 400; i++) {
    mock.timers.tick(20);
    it.page.frames(1, 20);
    await new Promise(setImmediate);
    seen.push(it.states().join("|"));
  }
  await done;
  assert.ok(seen.some((now) => now === "going|going|going"));
  assert.ok(seen.some((now) => now === "waiting|waiting|waiting"));
  assert.ok(seen.some((now) => now === "rising|rising|rising"));
  assert.equal(styleOf(it.parts[1]!).getPropertyValue(ORDER), "", "put back");
  assert.deepEqual(it.states(), [null, null, null]);
  assert.ok(it.page.active === before);
  assert.equal(it.root.getAttribute("aria-live"), null);
});

test("the demo is drawn at most 16px low, and the mark goes with it; and it follows the option, not only the attribute", async () => {
  const it = open({}, { mounted: false });
  const copy = mount(asRoot(it.root), { parts: "self" });
  const { showDemo } = await import("../../core/demo.ts");
  const show = showDemo(demo, copy);
  const done = show.play();
  for (let i = 0; i < 6; i++) {
    mock.timers.tick(20);
    it.page.frames(1, 20);
    await new Promise(setImmediate);
  }
  assert.equal(it.root.getAttribute("data-xpui-surface"), "true", "while it plays");
  assert.equal(it.root.getAttribute(STATE), "going", "the root is the one part");
  assert.deepEqual(it.states(), [null, null, null]);
  show.stop();
  await done;
  assert.equal(it.root.hasAttribute("data-xpui-surface"), false);
  assert.equal(it.root.getAttribute(STATE), null);

  const own = open({ surface: true });
  const shown = showDemo(demo, own.copy);
  const played = shown.play();
  mock.timers.tick(20);
  own.page.frames(1, 20);
  shown.stop();
  await played;
  assert.equal(own.root.getAttribute("data-xpui-surface"), "true", "what the page set stays");
});
