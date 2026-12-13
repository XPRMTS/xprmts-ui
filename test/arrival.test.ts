import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { type Arrival, DWELL_MS, LINE, watchArrival } from "../src/behaviours/arrival.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const SCREEN = 800;
const BELOW_LINE = SCREEN * (1 - LINE);

interface Part {
  top: number;
  height: number;
  inside: Part[];
  isTarget: boolean;
  matches(selector: string): boolean;
  querySelector(selector: string): Part | null;
  contains(node: Part): boolean;
}
/** A part, with whatever is inside it (a link): the page tells where it is, and which nodes it holds. */
const part = (top: number, height = 60): HTMLElement => {
  const it: Part & { nodeType: number } = {
    nodeType: 1,
    top,
    height,
    inside: [],
    isTarget: false,
    contains: (node) => node === it || it.inside.includes(node),
    matches: (selector) => selector === ":target" && it.isTarget,
    querySelector: (selector) => (selector === ":target" ? (it.inside.find((node) => node.isTarget) ?? null) : null),
  };
  return it as unknown as HTMLElement;
};
const boxOf = (it: HTMLElement): Part => it as unknown as Part;

/** What an IntersectionObserver reports: once for each part it watches, then each time one crosses the edge of its root. */
class Watch {
  readonly seen = new Set<HTMLElement>();
  readonly told = new Map<HTMLElement, boolean>();
  disconnected = false;
  readonly tell: (entries: object[]) => void;
  readonly bottom: number;
  readonly isEdge: boolean;
  constructor(tell: (entries: object[]) => void, init: { rootMargin?: string } = {}) {
    this.tell = tell;
    this.isEdge = init.rootMargin?.startsWith("1000000px") ?? false;
    this.bottom = this.isEdge ? SCREEN : BELOW_LINE;
  }
  observe(it: HTMLElement): void {
    this.seen.add(it);
  }
  unobserve(it: HTMLElement): void {
    // a browser throws for anything that is not an element
    if (it.nodeType !== 1) throw new TypeError("parameter 1 is not of type 'Element'");
    this.seen.delete(it);
    this.told.delete(it);
  }
  disconnect(): void {
    this.seen.clear();
    this.disconnected = true;
  }
}

/** What the piece's `motion` is: where stillness is asked for now, and who is told when that changes. */
function stillness() {
  const told: ((reduced: boolean) => void)[] = [];
  const motion = {
    reduced: false,
    onChange: (listener: (reduced: boolean) => void) => void told.push(listener),
  };
  return { motion, ask: (reduced: boolean) => { motion.reduced = reduced; for (const listener of told) listener(reduced); } };
}

function open(options: { motion?: ReturnType<typeof stillness>["motion"] } = {}) {
  const watches: Watch[] = [];
  const focusin: ((event: object) => void)[] = [];
  const focusOptions: { signal?: AbortSignal }[] = [];
  const view = {
    innerHeight: SCREEN,
    document: { addEventListener: (_: string, listener: (event: object) => void, how: { signal?: AbortSignal }) => void (focusin.push(listener), focusOptions.push(how)) },
    IntersectionObserver: class extends Watch {
      constructor(tell: (entries: object[]) => void, init?: { rootMargin?: string }) {
        super(tell, init);
        watches.push(this);
      }
    },
  } as unknown as Window & typeof globalThis;
  const control = new AbortController();
  const log: string[] = [];
  const names = new Map<HTMLElement, string>();
  const name = (it: HTMLElement): string => names.get(it) ?? "?";
  const hooks = {
    motion: options.motion ?? stillness().motion,
    wait: (it: HTMLElement) => log.push(`wait ${name(it)}`),
    arrive: (group: readonly Arrival[]) => log.push(`arrive ${group.map(({ part }) => name(part)).join("+")}`),
    now: (it: HTMLElement) => log.push(`now ${name(it)}`),
  };
  const watching = watchArrival(view, control.signal, hooks);
  /** Another caller on the same page (a section title beside a reveal): its own parts and observers, the same page. */
  function another(copy: typeof watchArrival = watchArrival): (label: string, it: HTMLElement) => HTMLElement {
    const second = copy(view, control.signal, hooks);
    return (label, it) => {
      names.set(it, label);
      second.watch(it);
      return it;
    };
  }
  function add(label: string, it: HTMLElement): HTMLElement {
    names.set(it, label);
    watching.watch(it);
    return it;
  }
  let clock = 0;
  /** Lets the observers report, the edge first unless told. */
  function see(order: "edge first" | "line first" = "edge first"): void {
    clock += 16; // the observers of one frame report with the same time
    for (const watch of order === "edge first" ? watches : [...watches].reverse()) {
      const entries = [...watch.seen].flatMap((it) => {
        const { top, height } = boxOf(it);
        const isIntersecting = height > 0 && top < watch.bottom && (watch.isEdge || top + height > 0);
        if (watch.told.get(it) === isIntersecting) return [];
        watch.told.set(it, isIntersecting);
        const shown = Math.max(0, Math.min(top + height, watch.bottom) - Math.max(top, 0));
        return [{ target: it, time: clock, isIntersecting, boundingClientRect: { top, height, left: 0, bottom: top + height }, intersectionRect: { height: isIntersecting ? shown : 0 }, rootBounds: { bottom: watch.bottom } }];
      });
      if (entries.length > 0) watch.tell(entries);
    }
  }
  const moveTo = (it: HTMLElement, top: number): void => void (boxOf(it).top = top);
  /** Focus reaches `on`. Inside an open shadow tree the page's target is the host and the path says where it really is. */
  const focus = (on: HTMLElement, path?: object[]): void => focusin.forEach((listener) => listener({ target: on, composedPath: () => path ?? [] }));
  return { watches, watching, control, log, add, another, see, moveTo, focus, focusOptions };
}

test("the observers are the bottom edge, reaching far above the screen, and the line above the bottom", () => {
  const it = open();
  assert.equal(it.watches.length, 2);
  assert.equal(it.watches[0]!.isEdge, true);
  assert.equal(it.watches[1]!.isEdge, false);
  assert.equal(it.watches[1]!.bottom, 720, "the line is a tenth of the screen above its bottom");
});

test("a part wholly below the screen waits; in view, above it, beside it or without a size it does not, and is not watched on", () => {
  const it = open();
  it.add("below", part(SCREEN + 20));
  it.add("edge", part(SCREEN));
  it.add("view", part(300));
  it.add("past", part(-400));
  it.add("empty", part(SCREEN + 50, 0));
  it.add("one px", part(SCREEN - 1));
  it.see();
  assert.deepEqual(it.log, ["wait below", "wait edge"]);
  assert.equal(it.watches[0]!.seen.size, 2, "the three that were not dimmed are forgotten, the two that wait are watched");
});

test("a part in view at load shows nothing to do, and never dims later, wherever it goes", () => {
  const it = open();
  const seen = it.add("view", part(300));
  it.see();
  it.moveTo(seen, -300);
  it.see();
  it.moveTo(seen, SCREEN + 500);
  it.see();
  assert.deepEqual(it.log, []);
});

test("where less movement is asked for, nothing waits, also when it is asked for after the part was added", () => {
  const still = stillness();
  const it = open({ motion: still.motion });
  it.add("one", part(SCREEN + 100));
  still.motion.reduced = true;
  it.see();
  assert.deepEqual(it.log, []);
  assert.equal(it.watches[0]!.seen.size, 0);
});

test("stillness asked for later: every waiting part is now, and the one that is not yet reported never waits", () => {
  const still = stillness();
  const it = open({ motion: still.motion });
  it.add("a", part(SCREEN + 100));
  it.add("b", part(SCREEN + 200));
  it.see();
  it.add("c", part(SCREEN + 300));
  still.ask(true);
  assert.deepEqual(it.log, ["wait a", "wait b", "now a", "now b"]);
  it.see();
  assert.deepEqual(it.log, ["wait a", "wait b", "now a", "now b"], "c is not made to wait");
  assert.equal(it.watches.every((watch) => watch.seen.size === 0), true);
  still.ask(false); // and turning motion on again changes nothing that was shown
  assert.equal(it.log.length, 4);
});

test("focus reaching a waiting part, or anything in it, shows it now; elsewhere it does nothing", () => {
  const it = open();
  const one = it.add("one", part(SCREEN + 100));
  const two = it.add("two", part(SCREEN + 200));
  const link = part(SCREEN + 210, 10);
  boxOf(two).inside.push(boxOf(link));
  const outside = part(10);
  it.see();
  it.focus(outside);
  assert.deepEqual(it.log, ["wait one", "wait two"]);
  it.focus(link);
  assert.deepEqual(it.log, ["wait one", "wait two", "now two"]);
  it.focus(link);
  it.focus(one);
  assert.deepEqual(it.log, ["wait one", "wait two", "now two", "now one"], "each once");
  assert.equal(it.watches.every((watch) => watch.seen.size === 0), true);
});

test("focus inside an open shadow tree in a part counts: the target is the host, the path holds the part", () => {
  const it = open();
  const one = it.add("one", part(SCREEN + 100));
  const two = it.add("two", part(SCREEN + 200));
  const host = part(10); // where the page says the focus is: not in any part
  const inner = part(SCREEN + 110, 10);
  it.see();
  it.focus(host, [inner, host]);
  assert.deepEqual(it.log, ["wait one", "wait two"], "a path that holds no part does nothing");
  it.focus(host, [inner, {} as HTMLElement, one, host]);
  assert.deepEqual(it.log, ["wait one", "wait two", "now one"]);
  void two;
});

test("the focus listener ends with the signal", () => {
  const it = open();
  assert.equal(it.focusOptions.length, 1);
  assert.equal(it.focusOptions[0]!.signal, it.control.signal);
});

test("motion turning back on from reduced: a part not yet reported waits, and nothing is shown that waits", () => {
  const still = stillness();
  still.motion.reduced = true;
  const it = open({ motion: still.motion });
  it.add("early", part(SCREEN + 100));
  still.ask(false);
  it.see();
  assert.deepEqual(it.log, ["wait early"]);
  it.add("later", part(SCREEN + 200));
  still.ask(true);
  still.ask(false);
  assert.deepEqual(it.log, ["wait early", "now early"]);
});

test("text nodes and parts that were never held are ignored by watch and release, which would throw in a browser", () => {
  const it = open();
  const text = { nodeType: 3 } as unknown as HTMLElement;
  const stranger = part(SCREEN + 100);
  assert.doesNotThrow(() => {
    it.watching.watch(text);
    it.watching.release(text);
    it.watching.release(stranger);
  });
  assert.equal(it.watches.every((watch) => watch.seen.size === 0), true);
  const one = it.add("one", part(SCREEN + 100));
  it.watching.release(text);
  it.see();
  assert.deepEqual(it.log, ["wait one"], "what is held is not disturbed");
  void one;
});

test("a part added after the end is not watched", () => {
  const it = open();
  it.control.abort();
  it.add("late", part(SCREEN + 100));
  it.see();
  assert.deepEqual(it.log, []);
  assert.equal(it.watches.every((watch) => watch.seen.size === 0), true);
});

test("a part that left the bottom edge and is then jumped to is now, whichever observer reports first", () => {
  for (const order of ["edge first", "line first"] as const) {
    const it = open();
    const one = it.add("one", part(SCREEN + 300, 300));
    it.see();
    it.moveTo(one, 760); // seen coming in at the bottom edge
    it.see();
    it.moveTo(one, SCREEN + 300); // scrolled back below
    it.see();
    it.moveTo(one, 100); // and then a link took the reader there
    it.see(order);
    assert.deepEqual(it.log, ["wait one", "now one"], order);
  }
});

test("a part crossing the line arrives once, and is not watched afterwards", () => {
  const it = open();
  const one = it.add("one", part(SCREEN + 100));
  it.see();
  it.moveTo(one, SCREEN - 20); // seen coming in at the bottom edge, 60 px tall: not whole in view
  it.see();
  assert.deepEqual(it.log, ["wait one"]);
  it.moveTo(one, BELOW_LINE - 10); // across the line
  it.see();
  assert.deepEqual(it.log, ["wait one", "arrive one"]);
  assert.equal(it.watches.every((watch) => watch.seen.size === 0), true);
  it.moveTo(one, SCREEN + 100);
  it.see();
  it.moveTo(one, BELOW_LINE - 100);
  it.see();
  assert.deepEqual(it.log, ["wait one", "arrive one"], "up and down again does nothing");
});

test("parts that cross the line in one report arrive together, in one call", () => {
  const it = open();
  const a = it.add("a", part(SCREEN + 100));
  const b = it.add("b", part(SCREEN + 200));
  it.see();
  it.moveTo(a, SCREEN - 20);
  it.moveTo(b, SCREEN - 10);
  it.see();
  it.moveTo(a, BELOW_LINE - 30);
  it.moveTo(b, BELOW_LINE - 20);
  it.see();
  assert.deepEqual(it.log, ["wait a", "wait b", "arrive a+b"]);
});

test("the line observer reporting before the edge decides the same way", () => {
  const it = open();
  const one = it.add("one", part(SCREEN + 100));
  it.see();
  it.moveTo(one, SCREEN - 20);
  it.see("line first");
  it.moveTo(one, BELOW_LINE - 30);
  it.see("line first");
  assert.deepEqual(it.log, ["wait one", "arrive one"]);
});

test("a part ever watched is never watched again: moved inside the page, taken away and put back, it does not wait again", () => {
  const it = open();
  const one = it.add("one", part(SCREEN + 100));
  const two = it.add("two", part(SCREEN + 300));
  it.see();
  it.moveTo(one, SCREEN - 20);
  it.see();
  it.moveTo(one, BELOW_LINE - 30);
  it.see();
  assert.deepEqual(it.log, ["wait one", "wait two", "arrive one"]);
  // the page moves both: removed, then added again
  it.watching.release(one);
  it.watching.watch(one);
  it.watching.release(two);
  it.watching.watch(two);
  it.moveTo(one, SCREEN + 400);
  it.moveTo(two, SCREEN + 400);
  it.see();
  assert.deepEqual(it.log, ["wait one", "wait two", "arrive one"], "neither waits again; the one that waited is left as the caller put it");
  assert.equal(it.watches.every((watch) => watch.seen.size === 0), true);
});

test("a part that is shown past the line without being seen at the bottom edge was jumped to: now, with no arrival", () => {
  for (const order of ["edge first", "line first"] as const) {
    const it = open();
    const one = it.add("one", part(SCREEN + 2000));
    it.add("two", part(SCREEN + 2100));
    it.see();
    it.moveTo(one, 200); // a link, find in page, :target
    it.see(order);
    assert.deepEqual(it.log, ["wait one", "wait two", "now one"], order);
    assert.equal(it.watches[0]!.seen.has(one), false);
  }
});

test("a part that waits and is carried above the screen is shown at once", () => {
  const it = open();
  const one = it.add("one", part(SCREEN + 500));
  it.see();
  it.moveTo(one, -2000);
  it.see();
  assert.deepEqual(it.log, ["wait one", "now one"]);
});

test("the foot of the page: a part in view that never reaches the line arrives after the dwell, and a whole one at once", () => {
  const it = open();
  const tall = it.add("tall", part(SCREEN + 100, 300));
  const small = it.add("small", part(SCREEN + 200, 20));
  it.see();
  it.moveTo(tall, 760); // 40 px of 300 in view, below the line
  it.moveTo(small, 770); // whole in view, below the line
  it.see();
  assert.deepEqual(it.log, ["wait tall", "wait small", "arrive small"]);
  mock.timers.tick(DWELL_MS - 1);
  assert.equal(it.log.length, 3, "not before the dwell");
  mock.timers.tick(1);
  assert.deepEqual(it.log.slice(3), ["arrive tall"]);
  mock.timers.tick(DWELL_MS * 5);
  assert.equal(it.log.length, 4, "once");
});

test("a jump to the foot of the page: a part whole in view under the line is shown at once when the screen moved in the same report", () => {
  for (const order of ["edge first", "line first"] as const) {
    // the jump passes over the parts above it, or lands another one in the middle of the screen
    const it = open();
    const above = it.add("above", part(SCREEN + 1000));
    const middle = it.add("middle", part(SCREEN + 1500));
    const foot = it.add("foot", part(SCREEN + 3000, 40));
    it.see();
    it.moveTo(above, -2200);
    it.moveTo(middle, 300);
    it.moveTo(foot, 760); // whole in view, under the line: a flick would let it rise
    it.see(order);
    assert.deepEqual(it.log.slice(3).sort(), ["now above", "now foot", "now middle"], order);
    assert.equal(it.watches.every((watch) => watch.seen.size === 0), true);
    mock.timers.tick(DWELL_MS * 3);
    assert.equal(it.log.length, 6, "and nothing arrives later");
  }
});

test("the jump is seen across callers: a title of its own at the foot is shown at once when a reveal elsewhere on the page was jumped over", () => {
  for (const order of ["edge first", "line first"] as const) {
    const reveal = open();
    const title = reveal.another();
    const above = reveal.add("above", part(SCREEN + 1000));
    const foot = title("foot title", part(SCREEN + 3000, 30));
    reveal.see();
    reveal.moveTo(above, -2200);
    reveal.moveTo(foot, 765);
    reveal.see(order);
    // the caller that reports first may have let the foot come in before the other said the screen moved: it is then undone, in
    // the same frame, so it is never drawn rising
    const log = reveal.log.slice(2).filter((entry) => entry !== "arrive foot title");
    assert.deepEqual(log.sort(), ["now above", "now foot title"], order);
    assert.ok(reveal.log.indexOf("now foot title") > reveal.log.indexOf("arrive foot title") || !reveal.log.includes("arrive foot title"), order);
  }
  // and a title alone is a flick: no jump was seen
  const alone = open();
  const title = alone.another();
  const foot = title("foot title", part(SCREEN + 3000, 30));
  alone.see();
  alone.moveTo(foot, 765);
  alone.see();
  assert.deepEqual(alone.log, ["wait foot title", "arrive foot title"]);
});

test("separate copies of the module (each piece is a bundle of its own) share the page's record of the jump", async () => {
  // the same file loaded again under another address is a second copy, as two bundles each have their own
  const url = new URL("../src/behaviours/arrival.ts?copy=other", import.meta.url).href;
  const copy = ((await import(url)) as typeof import("../src/behaviours/arrival.ts")).watchArrival;
  assert.notEqual(copy, watchArrival, "a different copy of the code, with its own module state");
  for (const footInOther of [false, true]) {
    const it = open();
    const other = it.another(copy);
    const [foot, above] = footInOther ? [other("foot", part(SCREEN + 3000, 30)), it.add("above", part(SCREEN + 1000))] : [it.add("foot", part(SCREEN + 3000, 30)), other("above", part(SCREEN + 1000))];
    it.see();
    it.moveTo(above, -2200);
    it.moveTo(foot, 765);
    it.see();
    assert.ok(it.log.includes("now foot"), `the jump seen by one copy shows the other's part at once (foot in the other copy: ${footInOther})`);
    assert.ok(it.log.includes("now above"));
  }
});

test("a foot part that was left to dwell before another caller said the screen moved is shown at once, and its dwell is gone", () => {
  const it = open();
  const other = it.another();
  const foot = it.add("foot", part(SCREEN + 3000, 300));
  const above = other("above", part(SCREEN + 1000));
  it.see();
  it.moveTo(above, -2200);
  it.moveTo(foot, 740);
  it.see(); // the foot reports first: it dwells; then the other says the screen moved
  assert.deepEqual(it.log.slice(2), ["now foot", "now above"]);
  mock.timers.tick(DWELL_MS * 3);
  assert.equal(it.log.length, 4, "no arrival after the dwell");
});

test("the only sign of the move is a part shown in the middle of the screen, which the line observer reports first", () => {
  const it = open();
  const middle = it.add("middle", part(SCREEN + 1000));
  const foot = it.add("foot", part(SCREEN + 3000, 30));
  it.see();
  it.moveTo(middle, 300);
  it.moveTo(foot, 765);
  it.see("line first");
  assert.deepEqual(it.log.slice(2).sort(), ["now foot", "now middle"]);
});

test("the same for a foot part that is only partly in view: no dwell, it is there", () => {
  const it = open();
  const above = it.add("above", part(SCREEN + 1000));
  const foot = it.add("foot", part(SCREEN + 3000, 300));
  it.see();
  it.moveTo(above, -2200);
  it.moveTo(foot, 740);
  it.see();
  assert.deepEqual(it.log.slice(2).sort(), ["now above", "now foot"]);
  mock.timers.tick(DWELL_MS * 3);
  assert.equal(it.log.length, 4);
});

test("a part the page names (a link, the address, :target) is shown at once at the foot, and one that was seen coming rises as it does", () => {
  const it = open();
  const named = it.add("named", part(SCREEN + 900, 40));
  const inner = part(SCREEN + 905, 10);
  boxOf(inner).isTarget = true;
  boxOf(named).inside.push(boxOf(inner));
  const target = it.add("target", part(SCREEN + 1200, 40));
  boxOf(target).isTarget = true;
  const plain = it.add("plain", part(SCREEN + 1500, 40));
  it.see();
  it.moveTo(named, 750);
  it.moveTo(target, 700 + 70); // below the line, whole in view
  it.moveTo(plain, 760);
  it.see();
  assert.deepEqual(it.log.slice(3), ["now named", "now target", "arrive plain"], "a flick without a name is a flick");

  const seen = open();
  const coming = seen.add("coming", part(SCREEN + 1000, 40));
  const skipped = seen.add("skipped", part(SCREEN + 2000));
  seen.see();
  seen.moveTo(coming, 780); // seen at the bottom edge, partly
  seen.see();
  seen.moveTo(skipped, -3000);
  seen.moveTo(coming, 600); // over the line: the line observer says so
  seen.see();
  assert.deepEqual(seen.log.slice(2), ["now skipped", "arrive coming"], "it was seen coming, so it rises");
});

test("the dwell ends when the part leaves the bottom edge, or reaches the line first", () => {
  const it = open();
  const left = it.add("left", part(SCREEN + 100, 300));
  const crossed = it.add("crossed", part(SCREEN + 100, 300));
  it.see();
  it.moveTo(left, 760);
  it.moveTo(crossed, 760);
  it.see();
  it.moveTo(left, SCREEN + 100); // scrolled back
  it.moveTo(crossed, 500); // and this one went on, over the line
  it.see();
  mock.timers.tick(DWELL_MS * 3);
  assert.deepEqual(it.log, ["wait left", "wait crossed", "arrive crossed"]);
});

test("released by the caller while it waits: no later report, no dwell", () => {
  const it = open();
  const one = it.add("one", part(SCREEN + 100, 300));
  it.see();
  it.moveTo(one, 760);
  it.see();
  it.watching.release(one);
  mock.timers.tick(DWELL_MS * 3);
  it.moveTo(one, 100);
  it.see();
  assert.deepEqual(it.log, ["wait one"]);
});

test("abort disconnects both observers, shows the parts that still wait, stops the dwell and ignores late reports", () => {
  const it = open();
  const waiting = it.add("waiting", part(SCREEN + 100));
  const dwelling = it.add("dwelling", part(SCREEN + 100, 300));
  it.add("quiet", part(300));
  it.see();
  it.moveTo(dwelling, 760);
  it.see();
  it.add("unreported", part(SCREEN + 900)); // not reported yet: not dim, nothing to show
  it.control.abort();
  assert.equal(it.watches.every((watch) => watch.disconnected), true);
  assert.deepEqual(it.log, ["wait waiting", "wait dwelling", "now waiting", "now dwelling"]);
  mock.timers.tick(DWELL_MS * 3);
  it.moveTo(waiting, 100);
  it.see();
  assert.deepEqual(it.log, ["wait waiting", "wait dwelling", "now waiting", "now dwelling"], "nothing after the end");
});
