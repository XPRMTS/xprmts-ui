import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { FakeElement, openPage, asRoot, type FakePage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { DWELL_MS, watchArrival } from "../../behaviours/arrival.ts";
import { sectionTitleInside } from "./markup.ts";
import { piece } from "./piece.ts";
import { mount } from "./section-title.ts";

/*
 * Two parts: the trigger (the kit's src/behaviours/arrival.ts) is tested against the
 * rules it has to keep, and the title against what a visitor sees. Real layout and motion are checked in a real browser.
 */

let page: FakePage;
/** The time the observers put on a report: one value for all the reports of a frame, as a browser does. Nothing until a test sets it. */
const frame: { time?: number | undefined } = {};
beforeEach(() => {
  frame.time = undefined;
  mock.timers.enable({ apis: ["setTimeout"] });
  page = openPage();
});
afterEach(() => mock.timers.reset());

interface Rect { top: number; bottom: number; left: number; right: number; width: number; height: number }

/** An element with a place on the screen, parts inside, and animations that run on a clock the test turns. */
class Box extends FakeElement {
  className = "";
  rect: Rect = { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
  readonly kids: Box[] = [];
  readonly runs: Run[] = [];
  id = "";
  /** A link, the address or `:target` names this part. */
  targeted = false;
  isConnected = true;

  getBoundingClientRect(): Rect {
    return { ...this.rect };
  }
  place(top: number, height = this.rect.height, width = this.rect.width): void {
    this.rect = { top, bottom: top + height, left: 0, right: width, width, height };
  }
  contains(other: unknown): boolean {
    return other === this || this.kids.some((kid) => kid.contains(other));
  }
  matches(selector: string): boolean {
    return selector === ":target" && this.targeted;
  }
  override querySelector(selector: string): Box | null {
    if (selector === ":target") return this.kids.find((kid) => kid.targeted || kid.querySelector(selector)) ?? null;
    for (const kid of this.kids) {
      if (`.${kid.className}` === selector) return kid;
      const deeper = kid.querySelector(selector);
      if (deeper) return deeper;
    }
    return null;
  }
  find(id: string): Box | null {
    if (this.id === id) return this;
    for (const kid of this.kids) {
      const found = kid.find(id);
      if (found) return found;
    }
    return null;
  }
  animate(frames: readonly Record<string, string | number>[], timing: { duration: number; easing: string }): Run {
    const run = new Run(frames, timing);
    this.runs.push(run);
    return run;
  }
}

class Run {
  playState: "running" | "finished" | "idle" = "running";
  readonly finished: Promise<Run>;
  #done!: (run: Run) => void;
  #fail!: (error: Error) => void;
  readonly frames: readonly Record<string, string | number>[];
  readonly timing: { duration: number; easing: string };
  constructor(frames: readonly Record<string, string | number>[], timing: { duration: number; easing: string }) {
    this.frames = frames;
    this.timing = timing;
    this.finished = new Promise((done, fail) => ((this.#done = done), (this.#fail = fail)));
    this.finished.catch(() => {});
  }
  finish(): void {
    if (this.playState !== "running") return;
    this.playState = "finished";
    this.#done(this);
  }
  cancel(): void {
    if (this.playState === "running") this.#fail(new Error("AbortError"));
    this.playState = "idle";
  }
}

/**
 * An IntersectionObserver as a browser has one: it reports later, not inside observe(), once when it starts watching and then at
 * each change of "in or out", with the part's box, the root's bounds (the screen grown or shrunk by rootMargin) and intersectionRect.
 */
class Sight {
  readonly targets = new Map<Box, boolean | undefined>();
  readonly queue: object[] = [];
  cut = false;
  readonly tell: (entries: object[]) => void;
  readonly margins: { top: string; bottom: string };
  constructor(tell: (entries: object[]) => void, options: { rootMargin?: string } = {}) {
    this.tell = tell;
    const [top = "0px", , bottom = top] = (options.rootMargin ?? "0px").trim().split(/\s+/);
    this.margins = { top, bottom };
  }
  observe(target: Box): void {
    if (this.targets.has(target)) return;
    this.targets.set(target, undefined);
    this.note(target);
  }
  unobserve(target: Box): void {
    this.targets.delete(target);
  }
  disconnect(): void {
    this.targets.clear();
    this.queue.length = 0;
    this.cut = true;
  }
  #length(margin: string): number {
    return margin.endsWith("%") ? (Number.parseFloat(margin) / 100) * view.height : Number.parseFloat(margin);
  }
  /** The root: the screen, grown or shrunk by the margins. */
  bounds(): { top: number; bottom: number; height: number } {
    const top = -this.#length(this.margins.top);
    const bottom = view.height + this.#length(this.margins.bottom);
    return { top, bottom, height: bottom - top };
  }
  /** Queues a report if the part went in or out (or is new). */
  note(target: Box): void {
    if (!this.targets.has(target)) return;
    const root = this.bounds();
    const box = target.getBoundingClientRect();
    const inside = box.top < root.bottom && box.bottom > root.top;
    if (inside === this.targets.get(target)) return;
    this.targets.set(target, inside);
    const seen = Math.max(0, Math.min(box.bottom, root.bottom) - Math.max(box.top, root.top));
    this.queue.push({ target, time: frame.time, isIntersecting: inside, boundingClientRect: box, rootBounds: root, intersectionRect: { ...box, top: Math.max(box.top, root.top), height: inside ? seen : 0 } });
  }
  flush(): void {
    const entries = this.queue.splice(0);
    if (entries.length > 0 && !this.cut) this.tell(entries);
  }
}

const view = { height: 800 };

/** A page 5000px long, 800px high, with the window, the document and the observers a piece asks of a browser. */
function scene({ hash = "", noObserver = false, foot = false } = {}) {
  const doc = page.html.ownerDocument as unknown as Record<string, unknown>;
  const win = doc["defaultView"] as EventTarget & Record<string, unknown>;
  const docEvents = new EventTarget();
  const sights: Sight[] = [];
  const times: Record<string, string> = { "--xpui-time-quick": "320ms", "--xpui-time-base": "520ms" };
  const scroller = { scrollTop: foot ? 4200 : 0, scrollHeight: 5000 };
  const top = new Box(page.html.ownerDocument, {}, page.html);
  /** The room the words keep above and below while they wait and lift: 0.3 and 0.25 of a 30 px title. */
  const pads = { paddingTop: "9px", paddingBottom: "7.5px" };
  Object.assign(win, {
    innerHeight: view.height,
    location: { hash },
    setTimeout: (run: () => void, ms: number) => setTimeout(run, ms),
    clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
    getComputedStyle: () => ({ ...pads, getPropertyValue: (name: string) => times[name] ?? "" }),
    IntersectionObserver: noObserver
      ? undefined
      : class extends Sight {
          constructor(tell: (entries: object[]) => void, options: { rootMargin?: string }) {
            super(tell, options);
            sights.push(this);
          }
        },
  });
  win["document"] = doc;
  Object.assign(doc, {
    addEventListener: docEvents.addEventListener.bind(docEvents),
    removeEventListener: docEvents.removeEventListener.bind(docEvents),
    dispatchEvent: docEvents.dispatchEvent.bind(docEvents),
    activeElement: null,
    scrollingElement: scroller,
    getElementById: (id: string) => top.find(id),
    createRange: () => {
      let on: Box | undefined;
      return { selectNodeContents: (box: Box) => void (on = box), getClientRects: () => (on ? [{ width: 240 }, { width: 180 }] : []) };
    },
  });
  const box = (parent: Box = top): Box => {
    const made = new Box(page.html.ownerDocument, {}, parent);
    parent.kids.push(made);
    return made;
  };
  /** The observers report what they have queued, as a browser does after the current work. */
  const flush = (): void => {
    for (let round = 0; round < 4; round++) for (const sight of [...sights]) sight.flush();
  };
  return {
    win,
    doc,
    docEvents,
    sights,
    times,
    scroller,
    box,
    flush,
    /** Moves a part, and the observers then say what changed. */
    move(part: Box, top: number): void {
      const shift = top - part.rect.top;
      const all = (at: Box): void => {
        at.place(at.rect.top + shift);
        for (const kid of at.kids) all(kid);
      };
      all(part);
      for (const sight of sights) sight.note(part);
      flush();
    },
    /** The screen moved by a jump: every part shifts at once, and the observers say what changed in one frame. */
    jump(parts: Box[], shift: number): void {
      const all = (at: Box): void => {
        at.place(at.rect.top + shift);
        for (const kid of at.kids) all(kid);
      };
      for (const part of parts) all(part);
      for (const sight of sights) for (const part of parts) sight.note(part);
      flush();
    },
    send: (type: string, init: object = {}) => win.dispatchEvent(Object.assign(new Event(type), init)),
    /** Focus moving to an element inside a part, as the browser tells the document. */
    focus(target: Box, path: Box[]): void {
      const event = new Event("focusin");
      Object.defineProperty(event, "target", { value: target });
      Object.defineProperty(event, "composedPath", { value: () => path });
      docEvents.dispatchEvent(event);
    },
  };
}

/** A motion that the test turns. */
function stillness(reduced = false) {
  const listeners: ((still: boolean) => void)[] = [];
  return {
    motion: { reduced, onChange: (listener: (still: boolean) => void) => void listeners.push(listener) },
    turn(still: boolean): void {
      this.motion.reduced = still;
      for (const listener of listeners) listener(still);
    },
  };
}

/** What a watched part has been told, in order, driven as the piece drives the kit's watcher. */
function watcher(part: Box, { signal = new AbortController().signal, still = false, boxes = [] as number[], motion = stillness(still).motion } = {}) {
  const told: string[] = [];
  const view = part.ownerDocument.defaultView as unknown as Window & typeof globalThis;
  const watching = watchArrival(view, signal, {
    motion,
    wait: (one) => told.push(one === asRoot(part) ? "wait" : "wait another"),
    arrive: (arriving) => {
      for (const { part: one, box } of arriving) {
        told.push(one === asRoot(part) ? "arrive" : "arrive another");
        boxes.push(box.top);
      }
    },
    now: (one) => told.push(one === asRoot(part) ? "now" : "now another"),
  });
  return { told, watching };
}
function watch(part: Box, flush: () => void, options: Parameters<typeof watcher>[1] = {}): string[] {
  const { told, watching } = watcher(part, options);
  watching.watch(asRoot(part));
  flush();
  return told;
}

// ---------------------------------------------------------------- the trigger's rules (they hold for the kit's watchArrival too)

test("a part in view when it is first watched is never made to wait, and never lifts", () => {
  const { box, flush } = scene();
  const part = box();
  part.place(300, 120, 300);
  const told = watch(part, flush);
  assert.ok(!told.includes("wait") && !told.includes("arrive"), told.join());
});

test("only a part wholly below the screen waits: one whose top shows by a pixel is not made to wait", () => {
  const { box, flush } = scene();
  const below = box();
  below.place(800, 120, 300);
  const showing = box();
  showing.place(799, 120, 300);
  assert.deepEqual(watch(below, flush), ["wait"]);
  assert.ok(!watch(showing, flush).includes("wait"));
});

test("a waiting part seen coming in at the bottom lifts when its top crosses the line 10% above the bottom, not before", () => {
  const { box, move, flush } = scene();
  const part = box();
  part.place(2000, 120, 300);
  const boxes: number[] = [];
  const told = watch(part, flush, { boxes });
  move(part, 760); // in at the bottom edge, under the line at 720
  assert.deepEqual(told, ["wait"]);
  move(part, 715);
  assert.deepEqual(told, ["wait", "arrive"]);
  assert.deepEqual(boxes, [715], "with the box it had as it crossed");
});

test("it lifts once per watcher: scrolled away and back, or moved and watched again by the same watcher, it is not asked again", () => {
  const { box, move, sights, flush } = scene();
  const part = box();
  part.place(2000, 120, 300);
  const { told, watching } = watcher(part);
  watching.watch(asRoot(part));
  flush();
  move(part, 760);
  move(part, 700);
  move(part, 2000);
  move(part, 760);
  move(part, 700);
  assert.deepEqual(told, ["wait", "arrive"]);
  assert.ok(sights.every((sight) => sight.targets.size === 0), "nothing watches it any more");
  move(part, 2400); // moved in the page, and watched again
  watching.watch(asRoot(part));
  flush();
  assert.deepEqual(told, ["wait", "arrive"], "the same watcher never watches it again");
  // "once" is per watcher: a new watcher (a title mounted again) may let it wait again
  assert.deepEqual(watch(part, flush), ["wait"]);
});

test("a part reported past the line without a bottom-edge report first (a link, find in page) is whole at once", () => {
  const { box, move, flush } = scene();
  const part = box();
  part.place(2000, 120, 300);
  const told = watch(part, flush);
  move(part, 140);
  assert.deepEqual(told, ["wait", "now"]);
});

test("a waiting part carried above the screen in one go is whole at once", () => {
  const { box, move, flush } = scene();
  const part = box();
  part.place(2000, 120, 300);
  const told = watch(part, flush);
  move(part, -600);
  move(part, -60);
  assert.deepEqual(told.slice(0, 2), ["wait", "now"]);
  assert.ok(!told.includes("arrive"));
});

test("focus that comes into a waiting part, by Tab or by a script, makes it whole at once", () => {
  const { box, focus, flush } = scene();
  const part = box();
  part.place(2000, 120, 300);
  const link = box(part);
  const told = watch(part, flush);
  focus(link, [link, part]);
  assert.deepEqual(told, ["wait", "now"]);
});

test(`at the foot of the page, where the line is never reached, a part in view under it lifts within ${DWELL_MS} ms`, () => {
  const { box, move, scroller, flush } = scene();
  const part = box();
  part.place(2000, 40, 300);
  const told = watch(part, flush);
  scroller.scrollTop = 4200; // the end of the page
  move(part, 750); // under the line, and it can go no higher
  mock.timers.tick(DWELL_MS);
  assert.deepEqual(told, ["wait", "arrive"]);
});

test("after an abort nothing arrives and nothing waits: observers cut, nothing told after it but a last now", () => {
  const { box, move, sights, send, focus, flush } = scene();
  const part = box();
  part.place(2000, 120, 300);
  const life = new AbortController();
  const told = watch(part, flush, { signal: life.signal });
  life.abort();
  const atAbort = told.length;
  assert.ok(sights.every((sight) => sight.cut));
  move(part, 760);
  move(part, 700);
  send("hashchange");
  send("beforeprint");
  focus(part, [part]);
  mock.timers.tick(DWELL_MS * 2);
  assert.equal(told.length, atAbort, told.join());
  assert.ok(!told.includes("arrive"));
});

test("a later turn to stillness makes every waiting part whole at once; a turn back changes nothing", () => {
  const { box, flush } = scene();
  const part = box();
  part.place(2000, 120, 300);
  const still = stillness();
  const told = watch(part, flush, { motion: still.motion });
  still.turn(false);
  assert.deepEqual(told, ["wait"]);
  still.turn(true);
  assert.deepEqual(told, ["wait", "now"]);
});

test("release stops watching a part, and tells it nothing more", () => {
  const { box, move, flush } = scene();
  const part = box();
  part.place(2000, 120, 300);
  const { told, watching } = watcher(part);
  watching.watch(asRoot(part));
  flush();
  watching.release(asRoot(part));
  move(part, 760);
  move(part, 700);
  assert.deepEqual(told, ["wait"]);
});

test("a browser that cannot watch never makes a part wait", () => {
  const { box, flush } = scene({ noObserver: true });
  const part = box();
  part.place(2000, 120, 300);
  assert.ok(!watch(part, flush).includes("wait"));
});

// ---------------------------------------------------------------- the title

/** A section title as the markup lays it out: number 0-25, rule 33-36, title 52-128 (two lines), lead below. */
function title(at = 2000, options: Parameters<typeof scene>[0] = {}, connected = true, parts = scene(options)) {
  const root = parts.box();
  root.isConnected = connected;
  root.setAttribute("data-xpui", "section-title");
  root.setAttribute("class", "xpui-section-title");
  const made = (name: string, parent: Box = root): Box => Object.assign(parts.box(parent), { className: `xpui-section-title__${name}` });
  const number = made("number");
  const rule = made("rule");
  const words = made("words");
  const heading = made("title", words);
  heading.id = "sorted";
  const text = made("text", heading);
  const lead = made("lead");
  root.place(at, 160, 300);
  number.place(at, 25, 44);
  rule.place(at + 33, 3, 32);
  words.place(at + 52 - 9, 76 + 9 + 7.5, 300); // with its room above and below while it waits and lifts
  heading.place(at + 52, 76, 300);
  text.place(at + 52, 76, 300);
  lead.place(at + 136, 24, 300);
  const before = [...root.given.entries()].join();
  const copy = mount(asRoot(root));
  parts.flush();
  /** Scrolls it in as a reader does: in at the bottom edge, then over the line. */
  const scrollIn = (): void => {
    parts.move(root, 760);
    parts.move(root, 700);
  };
  return { ...parts, root, rule, words, heading, text, lead, before, copy, scrollIn, attributes: () => [...root.given.entries()].join() };
}

const transformOf = (frame: Record<string, string | number>): { y: number; x: number } => {
  const text = String(frame["transform"]);
  return { y: Number(/translateY\((-?[\d.e-]+)px\)/.exec(text)?.[1] ?? 0), x: Number(/scaleX\(([\d.e-]+)\)/.exec(text)?.[1] ?? 1) };
};

test("the markup is whole without a script: a real heading, h2 unless asked, with its own address and the number linking to it", () => {
  const html = render(piece, {}, "html");
  assert.match(html, /<h2 class="xpui-section-title__title" id="[a-z-]+"><span class="xpui-section-title__text">How the archive is sorted, box by box<\/span><\/h2>/);
  const id = /<h2[^>]* id="([a-z-]+)"/.exec(html)![1];
  // its name begins with what is seen, so a voice that says "click 02" finds it
  assert.match(html, new RegExp(`<a class="xpui-section-title__number" href="#${id}" aria-label="02, link to this section: How the archive is sorted, box by box">02</a>`));
  assert.match(render(piece, { level: "3" }, "html"), /<h3 class="xpui-section-title__title"/);
  assert.doesNotMatch(html, /data-xpui-waiting|translate|hidden/, "nothing in the markup hides or moves it");
  const bare = sectionTitleInside({ title: "Plain", id: "plain" }).toString();
  assert.doesNotMatch(bare, /<a |<p /, "a missing number and lead are left out, never invented");
  assert.match(bare, /xpui-section-title__rule/, "the rule stands alone");
});

test("in view when it mounts, it stands as it is: no attribute, no animation, and nothing left running", () => {
  const { root, rule, text, attributes, before, sights, copy } = title(200);
  assert.equal(attributes(), before);
  assert.equal(rule.runs.length + text.runs.length, 0);
  assert.equal(copy.state(), "rest");
  assert.ok(sights.every((sight) => sight.targets.size === 0));
  assert.equal(page.waiting(), 0);
  assert.ok(root);
});

test("below the screen it waits hidden under the line it will stand on, with the same size", () => {
  const { root, copy } = title();
  assert.equal(root.getAttribute("data-xpui-waiting"), "");
  assert.equal(copy.state(), "waiting");
});

test("at the line the rule is drawn to the longest line of the title, lifts it out of that line first line first, and parks short", () => {
  const { root, rule, heading, text, scrollIn, copy } = title();
  scrollIn();
  assert.equal(copy.state(), "lifting");
  assert.equal(root.hasAttribute("data-xpui-waiting"), false);
  assert.equal(root.getAttribute("data-xpui-lifting"), "");
  const [ruleRun] = rule.runs;
  const [titleRun] = text.runs;
  assert.equal(heading.runs.length, 0, "the heading's own box, the link target, never moves: only the words inside it");
  assert.ok(ruleRun && titleRun);
  assert.equal(ruleRun.frames.length, titleRun.frames.length, "one value drives both");
  assert.equal(ruleRun.timing.duration, titleRun.timing.duration);
  assert.equal(ruleRun.timing.easing, "linear");
  const ruleAt = ruleRun.frames.map(transformOf);
  const titleAt = titleRun.frames.map(transformOf);
  // starts standing on the foot of the words' own box (their room for the cut is not counted), not drawn yet
  assert.equal(ruleAt[0]!.y, 128 - 3 - 33);
  assert.equal(ruleAt[0]!.x, 0);
  // the words start wholly under the cut, accents included: their top, less the room for accents, at or under the cut's foot
  assert.ok(2052 + titleAt[0]!.y - 9 >= 2128 + 7.5, `the title starts at ${titleAt[0]!.y}`);
  // drawn as long as the longest line of the title, never longer
  const widest = Math.max(...ruleAt.map(({ x }) => x * 32));
  assert.ok(Math.abs(widest - 240) < 0.5, `drawn to ${widest}px`);
  // in every frame the words, with room for their accents, are under the rule: cut by it, never covered or crossed
  for (const [i, { y }] of ruleAt.entries()) assert.ok(2052 + titleAt[i]!.y - 9 >= 2033 + y + 3 - 1e-9, `frame ${i}`);
  // and the rule never goes below the words' own box, where the lead begins
  assert.ok(ruleAt.every(({ y }) => 2033 + y + 3 <= 2128 + 1e-9));
  // the end is the rest: nothing jumps when the animation lets go
  assert.deepEqual(ruleAt.at(-1), { y: 0, x: 1 });
  assert.equal(titleAt.at(-1)!.y, 0);
  // the rule never goes up past its place, nor the title past its own
  assert.ok(ruleAt.every(({ y }) => y >= 0) && titleAt.every(({ y }) => y >= 0));
});

test("its time follows the page's speed tokens: two quick and most of a base", () => {
  const { rule, scrollIn, times } = title();
  times["--xpui-time-quick"] = "640ms";
  times["--xpui-time-base"] = "1040ms";
  scrollIn();
  assert.equal(rule.runs[0]!.timing.duration, 640 * 2 + 1040 * 0.7);
});

test("once the lift has run, the markup is as the server wrote it and nothing runs: no frame, no observer", async () => {
  const { root, rule, text, move, scrollIn, before, attributes, sights, copy } = title();
  scrollIn();
  for (const run of [...rule.runs, ...text.runs]) run.finish();
  await new Promise(setImmediate);
  assert.equal(attributes(), before);
  assert.equal(copy.state(), "rest");
  assert.ok([...rule.runs, ...text.runs].every((run) => run.playState !== "running"));
  assert.ok(sights.every((sight) => sight.targets.size === 0));
  assert.equal(page.waiting(), 0);
  move(root, 2000);
  move(root, 760);
  scrollIn();
  assert.equal(rule.runs.length, 1, "scrolled back, it does not move again");
});

test("with less movement it never hides and never moves", () => {
  page.prefersReduced(true);
  const { rule, scrollIn, before, attributes, copy } = title();
  assert.equal(attributes(), before);
  scrollIn();
  assert.equal(rule.runs.length, 0);
  assert.equal(copy.state(), "rest");
});

test("less movement asked for while it waits or lifts shows it whole at once", async () => {
  const waiting = title();
  page.prefersReduced(true);
  assert.equal(waiting.attributes(), waiting.before);
  page.prefersReduced(false);

  const lifting = title(2600);
  lifting.scrollIn();
  page.prefersReduced(true);
  await new Promise(setImmediate);
  assert.equal(lifting.attributes(), lifting.before);
  assert.ok(lifting.rule.runs.every((run) => run.playState !== "running"));
});

test("a part reported past the line without a bottom-edge report first (a link jump, find in page) is whole at once, with no lift", () => {
  const { root, rule, text, before, attributes, move, scrollIn } = title();
  move(root, 16); // the jump lands it near the top of the screen: the first report it gets is far past the line
  assert.equal(attributes(), before);
  assert.equal(rule.runs.length + text.runs.length, 0);
  move(root, 2000);
  move(root, 760);
  scrollIn();
  assert.equal(rule.runs.length, 0, "and it never lifts after");
});

test("a rise that has begun is ended at once when the kit tells it `now` in the same task: whole, nothing left running, nothing waiting", async () => {
  // one frame: the first title is whole in view under the line (it arrives and begins to rise); a second one is then found shown
  // past the line without having been seen coming, so the screen was moved and not scrolled, and the first is `now` after all
  const parts = scene();
  const first = title(2000, {}, true, parts);
  const second = title(2600, {}, true, parts);
  frame.time = 7;
  first.root.place(740, 50, 300);
  for (const sight of parts.sights) sight.note(first.root);
  parts.flush();
  assert.equal(first.copy.state(), "lifting", "it began to rise");
  const runs = [...first.rule.runs, ...first.text.runs];
  assert.equal(runs.length, 2);
  assert.ok(runs.every((run) => run.playState === "running"));
  parts.jump([second.root], 100 - 2600);
  assert.equal(first.copy.state(), "rest");
  assert.equal(first.attributes(), first.before, "back to the markup the server wrote");
  assert.ok(runs.every((run) => run.playState === "idle"), "no frame of the rise is left to draw");
  assert.equal(second.attributes(), second.before, "and the one that was jumped to is whole too");
  await new Promise(setImmediate);
  assert.equal(first.attributes(), first.before, "and nothing it still had pending puts it back");
  assert.ok(parts.sights.every((sight) => sight.targets.size === 0), "nothing watches either of them any more");
});

test("a link jump to a part near the foot of the page: the titles it skipped, and the one it lands on, stand whole at once, with no rise", async () => {
  for (const named of [true, false]) {
    // a link names the one at the foot; or a script's jump names nothing, and the skipped titles say the screen moved
    for (const order of [[0, 1, 2], [2, 0, 1]]) {
      const parts = scene({ foot: false });
      const at = [1500, 3000, 4940];
      const mounted: ReturnType<typeof title>[] = [];
      for (const index of order) mounted[index] = title(at[index], {}, true, parts);
      const [skippedOne, skippedTwo, foot] = mounted as [ReturnType<typeof title>, ReturnType<typeof title>, ReturnType<typeof title>];
      foot.root.place(4940, 50, 300); // a short title at the very foot, which the page can lift no higher than 740 on the screen
      foot.heading.targeted = named;
      for (const one of mounted) assert.equal(one.copy.state(), "waiting", "all wait below the screen");
      parts.scroller.scrollTop = 4200;
      frame.time = (frame.time ?? 8) + 1; // each jump is a frame of its own: the page remembers the last one that was a move
      parts.jump(
        mounted.map((one) => one.root),
        -4200,
      );
      const label = `${named ? "a link" : "a script"}, order ${order.join("")}`;
      for (const one of mounted) {
        assert.equal(one.attributes(), one.before, `${label}: whole`);
        assert.equal(one.copy.state(), "rest", label);
        const runs = [...one.rule.runs, ...one.text.runs];
        // a rise the kit let begin before it found the jump (the foot's own report came first) is ended in the same task
        assert.ok(runs.every((run) => run.playState === "idle"), `${label}: no frame of a rise is left to draw`);
        if (named || one !== foot || order[0] !== 2) assert.equal(runs.length, 0, `${label}: no rise began`);
      }
      assert.equal(skippedOne.root.hasAttribute("data-xpui-lifting") || skippedTwo.root.hasAttribute("data-xpui-lifting"), false);
      await new Promise(setImmediate);
      assert.ok(parts.sights.every((sight) => sight.targets.size === 0), `${label}: nothing watches them any more`);
      const begun = foot.rule.runs.length;
      mock.timers.tick(DWELL_MS * 2);
      assert.equal(foot.rule.runs.length, begun, `${label}: and the wait of ${DWELL_MS} ms starts nothing more`);
      for (const one of mounted) one.copy.destroy();
    }
  }
});

test("scrolled to the foot of the page by hand, with nothing skipped and no link, the title there still rises: the jump rule is the jump's only", () => {
  const parts = scene();
  const foot = title(4940, {}, true, parts);
  foot.root.place(4940, 50, 300);
  parts.move(foot.root, 1500); // seen coming at the bottom of the screen on the way
  frame.time = 11;
  parts.move(foot.root, 740);
  assert.equal(foot.copy.state(), "lifting");
});

test("destroy, while it waits or while it lifts, gives back the markup it found and stops everything", async () => {
  const waiting = title();
  waiting.copy.destroy();
  assert.equal(waiting.attributes(), waiting.before);
  assert.ok(waiting.sights.every((sight) => sight.cut));

  const lifting = title(2600);
  lifting.scrollIn();
  lifting.copy.destroy();
  await new Promise(setImmediate);
  assert.equal(lifting.attributes(), lifting.before);
  assert.ok([...lifting.rule.runs, ...lifting.text.runs].every((run) => run.playState === "idle"));
});

test("a copy mounted before it is on the page is watched from the frame it lands, and looked for two seconds whatever the frame rate", () => {
  const parts = title(2000, {}, false);
  assert.equal(parts.root.hasAttribute("data-xpui-waiting"), false, "off the page it stands whole");
  page.frames(200, 4); // 240 frames a second: 0.8 s
  assert.equal(page.waiting(), 1, "still looking");
  assert.equal(parts.root.hasAttribute("data-xpui-waiting"), false);
  parts.root.isConnected = true;
  page.frames(1);
  parts.flush();
  assert.equal(parts.root.getAttribute("data-xpui-waiting"), "");
  assert.equal(page.waiting(), 0, "it stops looking once it has landed");

  const never = title(2000, {}, false);
  page.frames(120, 16);
  assert.equal(page.waiting(), 1, "1.9 s: still looking");
  page.frames(10, 16);
  assert.equal(page.waiting(), 0, "past two seconds it stops looking");
  never.copy.destroy();
  assert.equal(never.attributes(), never.before);
});

test("the stylesheet keeps it whole on paper, keeps the finger's area inside the piece, and cuts only at the foot", () => {
  const css = readFileSync(new URL("./section-title.css", import.meta.url), "utf8");
  const print = /@media print\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
  assert.match(print, /\[data-xpui-waiting\][\s\S]*\[data-xpui-lifting\]/, "a print rule for both states");
  assert.match(print, /__text[^{]*\{[^}]*translate: none !important;[^}]*transform: none !important;/);
  assert.match(print, /__rule[^{]*\{[^}]*visibility: visible !important;[^}]*transform: none !important;/);
  assert.match(css, /overflow: visible clip;/);
  // the room around the cut is in the title's own type: above for accents (É, Å), below for the tails of g, y and p
  assert.match(css, /padding-block: calc\(var\(--xpui-title-size\) \* 0\.3\) calc\(var\(--xpui-title-size\) \* 0\.25\);\s*margin-block: calc\(var\(--xpui-title-size\) \* -0\.3\) calc\(var\(--xpui-title-size\) \* -0\.25\);/);
  // waiting, the words with their accents lie wholly under that cut
  assert.match(css, /\[data-xpui-waiting\] \.xpui-section-title__text \{ translate: 0 calc\(100% \+ 0\.6em\); \}/);
  // at rest an accent stays clear of the rule, and the lead clear of the tails
  assert.match(css, /__rule \{[^}]*margin-block: var\(--xpui-space-2\) max\(var\(--xpui-space-3\), calc\(var\(--xpui-title-size\) \* 0\.3\)\);/);
  assert.match(css, /__lead \{[^}]*margin: max\(var\(--xpui-space-2\), calc\(var\(--xpui-title-size\) \* 0\.25\)\) 0 0;/);
  const area = /__number::after\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  assert.match(area, /inset: 0 0 /, "it grows only downwards, over the rule, never above the piece or sideways");
  assert.match(area, /max\(1\.8em - var\(--xpui-hit\), -1 \* \(var\(--xpui-space-2\) \+ 3px \+ max\(var\(--xpui-space-3\), calc\(var\(--xpui-title-size\) \* 0\.3\)\)\)\)/, "and never further than the room below it, at any spacing");
  assert.match(css, /\.xpui-section-title__number\s*\{[^}]*display: block;[^}]*inline-size: fit-content;/);
});

test("a copy without its parts, or in a browser without animations, stands whole and does nothing", () => {
  const { box } = scene();
  const root = box();
  root.place(2000, 160, 300);
  const copy = mount(asRoot(root));
  assert.equal(root.hasAttribute("data-xpui-waiting"), false);
  copy.destroy();
});
