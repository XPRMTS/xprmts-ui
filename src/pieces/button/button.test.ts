import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, mock, test } from "node:test";
import { attributes } from "../../core/index.ts";
import { FINGER_MS } from "../../behaviours/touch.ts";
import { times } from "../../tokens/motion.ts";
import { asRoot, FakeElement, openPage, templateDocument, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { mount } from "./button.ts";
import { demo } from "./demo.ts";
import { buttonMarkup, buttonTag } from "./markup.ts";

/** As much of an element as a layer and a light need. */
class Part extends FakeElement {
  readonly inside: Part[] = [];
  className = "";
  offsetWidth = 0;
  offsetHeight = 0;
  offsetLeft = 0;
  text = "Save";
  gone = Promise.withResolvers<void>();
  remove = (): void => {};
  getAnimations(): object[] {
    return [{ finished: this.gone.promise }];
  }
  getBoundingClientRect(): object {
    return { left: 100, top: 50, right: 300, width: 200, height: 40 };
  }
  #add(part: Part): void {
    part.remove = () => void this.inside.splice(this.inside.indexOf(part), 1);
    this.inside.push(part);
  }
  append = (part: Part): void => this.#add(part);
  prepend = (part: Part): void => this.#add(part);
  replaceChildren(): void {
    this.inside.length = 0;
  }
  cloneNode(): Part {
    return Object.assign(new Part(this.ownerDocument), { className: "words", text: this.text });
  }
  isEqualNode(other: Part): boolean {
    return other.text === this.text;
  }
  override querySelector(selector: string): Part | null {
    return (selector in this.children ? (this.children[selector] as Part) : this.inside.find(({ className }) => className === "words")) ?? null;
  }
  querySelectorAll(): Part[] {
    return this.lights;
  }
  get lights(): Part[] {
    return this.inside.filter(({ className }) => className === "xpui-light");
  }
}

class Button extends Part {
  disabled = false;
  ring = false;
  matches(selector: string): boolean {
    return selector === ":disabled" ? this.disabled : this.ring;
  }
}

let page: FakePage;
let own: FakeDocument & EventTarget;
function freshPage(): void {
  page = openPage();
  const { defaultView } = page.html.ownerDocument;
  own = Object.assign(new EventTarget(), page.html.ownerDocument, {
    createElement: () => new Part(own),
    defaultView: { ...defaultView!, getComputedStyle: () => ({ direction: "ltr", getPropertyValue: () => "200ms" }) },
  });
}
beforeEach(() => {
  freshPage();
  mock.timers.enable({ apis: ["setTimeout"] });
});
afterEach(() => mock.timers.reset());

/** A short tap is seen first: the release is told after that moment, and the light has one of its own. */
function landed(): void {
  mock.timers.tick(150);
  mock.timers.tick(150);
}

function open(given: Readonly<Record<string, string>> = {}, options = {}) {
  const root = new Button(own, given, page.html);
  const [block, slice, words] = [new Part(own), new Part(own), new Part(own)];
  Object.assign(root.children, { ".xpui-button__block": block, ".xpui-button__slice": slice, ".xpui-button__words": words });
  const copy = mount(asRoot(root), options);

  const send = (on: EventTarget, type: string, more: object): Event => {
    const event = Object.assign(new Event(type, { cancelable: true }), more);
    on.dispatchEvent(event);
    return event;
  };
  const pointer = (type: string, pointerType = "mouse"): Event => send(type === "pointerup" || type === "pointercancel" ? own : root, type, { pointerId: 1, pointerType, isPrimary: true, button: 0, clientX: 120, clientY: 60 });
  const number = (name: string): number => Number(root.style.properties.get(`--xpui-button-${name}`) ?? 0);
  return {
    root, block, slice, words, copy, pointer,
    key: (type: "keydown" | "keyup", key: string): Event => send(type === "keyup" ? own : root, type, { key, repeat: false }),
    click: (): boolean => !send(root, "click", {}).defaultPrevented,
    /** Lets `ms` pass, and what moves arrive. */
    wait(ms: number): void {
      mock.timers.tick(ms);
      page.frames(240);
    },
    state: (): string | null => root.getAttribute("data-xpui-state"),
    busy: (): (string | null)[] => ["aria-busy", "aria-disabled"].map((name) => root.getAttribute(name)),
    breath: (): object => ({ breath: number("breath"), aside: number("aside") }),
    cut: (): object => ({ grown: number("grown"), share: number("share"), open: number("open") }),
  };
}

test("it is whole at rest, parts under a pointer, and closes again", () => {
  const { pointer, cut, wait } = open();
  pointer("pointerenter");
  wait(0);
  assert.deepEqual(cut(), { grown: 4, share: 0, open: 1 });
  pointer("pointerleave");
  wait(0);
  assert.deepEqual(cut(), { grown: 0, share: 0, open: 0 });
  assert.equal(page.waiting(), 0);
});

test("a press opens it further and lights both layers; letting go runs the light to the end; the click is free", () => {
  const { root, block, slice, pointer, cut, wait, click } = open();
  pointer("pointerdown", "touch");
  wait(FINGER_MS);
  assert.deepEqual(cut(), { grown: 7, share: 0, open: 1 });
  assert.equal(root.getAttribute("data-xpui-held"), "true");
  assert.deepEqual([block, slice].map(({ lights }) => lights[0]!.style.properties.get("--xpui-light-x")), ["20px", "20px"]);
  pointer("pointerup", "touch");
  assert.ok(click());
  landed();
  assert.equal(root.getAttribute("data-xpui-held"), "false");
  assert.ok(block.lights[0]!.style.properties.has("--xpui-light-run"));
  wait(0);
  assert.deepEqual(cut(), { grown: 0, share: 0, open: 0 });
});

test("a scroll takes the press back, and its light goes out where it is", () => {
  const { block, pointer, wait } = open();
  pointer("pointerdown", "touch");
  wait(FINGER_MS);
  pointer("pointercancel", "touch");
  landed();
  assert.equal(block.lights[0]!.getAttribute("data-xpui-lit"), "gone");
  assert.ok(!block.lights[0]!.style.properties.has("--xpui-light-run"));
});

test("the keyboard lights it from the middle, and its focus parts it", () => {
  const { root, block, key, cut, wait } = open();
  root.ring = true;
  root.dispatchEvent(new Event("focus"));
  wait(0);
  assert.deepEqual(cut(), { grown: 4, share: 0, open: 1 });
  key("keydown", " ");
  assert.equal(block.lights[0]!.style.properties.get("--xpui-light-x"), "50%");
  key("keyup", " ");
});

test("work shows nothing new for 150ms, but takes no second press from the start", () => {
  const { copy, state, busy, click, wait } = open();
  copy.setWorking(true);
  assert.deepEqual([state(), busy(), click()], [null, ["true", "true"], false]);
  wait(149);
  assert.equal(state(), null);
  wait(1);
  assert.equal(state(), "working");
});

test("with no known length it breathes between two widths, its words step aside, and it never claims a share", () => {
  const { copy, cut, breath, wait } = open();
  copy.setWorking(true);
  wait(150);
  const seen: object[] = [];
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(cut(), { grown: 0, share: 0, open: 1 });
    seen.push(breath());
    wait(620);
  }
  assert.deepEqual(seen, [1, 0.2, 1, 0.2].map((breath) => ({ breath, aside: 1 })));
  copy.setWorking(true, 0.5); // now it is known: the words go back to their place, and stand still
  wait(0);
  assert.deepEqual([cut(), breath()], [{ grown: 0, share: 0.5, open: 1 }, { breath: 0, aside: 0 }]);
});

test("a kind without a slice waits without a movement nobody sees", () => {
  const { copy, wait } = open({ "data-xpui-kind": "quiet" });
  copy.setWorking(true);
  wait(150);
  mock.timers.tick(5000);
  assert.equal(page.waiting(), 0);
});

test("with a known length the slice is exactly that share, and nonsense is not a share", () => {
  const { copy, cut, wait } = open();
  copy.setWorking(true, 0.2);
  wait(150);
  assert.deepEqual(cut(), { grown: 0, share: 0.2, open: 1 });
  copy.setWorking(true, 0.65);
  wait(5000);
  assert.deepEqual(cut(), { grown: 0, share: 0.65, open: 1 });
  copy.setWorking(true, 7);
  wait(0);
  assert.equal((cut() as { share: number }).share, 1);
  copy.setWorking(true, NaN);
  wait(0);
  assert.equal((cut() as { share: number }).share, 0);
});

test("work that is over at once never says that it was under way", () => {
  const { copy, root, state, click, wait } = open();
  const said: (string | null)[] = [];
  root.observers.add((name) => name === "data-xpui-state" && said.push(state()));
  copy.setWorking(true);
  wait(60);
  copy.done();
  wait(0);
  assert.equal(click(), false);
  wait(1150);
  assert.deepEqual([...new Set(said.filter(Boolean)), state()], ["done", null]);
  assert.ok(click());
});

test("done fills it, stays for as long as it was told to, and closes", () => {
  const { copy, state, cut, busy, wait } = open({}, { holdMs: 800 });
  copy.setWorking(true, 0.5);
  wait(200);
  copy.done();
  wait(799);
  assert.deepEqual([state(), cut(), busy()], ["done", { grown: 0, share: 1, open: 1 }, [null, "true"]]);
  wait(1);
  assert.deepEqual([state(), cut(), busy()], [null, { grown: 0, share: 0, open: 0 }, [null, null]]);
});

test("failed stays open, takes a press, and keeps saying so until the work shows again", () => {
  const { copy, state, cut, click, wait } = open();
  copy.setWorking(true, 0.6);
  wait(200);
  copy.fail();
  wait(10_000);
  assert.deepEqual([state(), cut(), click()], ["failed", { grown: 5, share: 0, open: 1 }, true]);
  copy.setWorking(true);
  assert.equal(state(), "failed");
  wait(150);
  assert.equal(state(), "working");
});

test("setWorking(false) puts it back, and cuts neither the good nor the bad news short", () => {
  const { copy, state, cut, busy, wait } = open();
  copy.setWorking(true);
  wait(200);
  copy.setWorking(false);
  wait(0);
  assert.deepEqual([state(), cut(), busy()], [null, { grown: 0, share: 0, open: 0 }, [null, null]]);
  copy.done();
  copy.setWorking(false);
  assert.equal(state(), "done");
  copy.fail();
  copy.setWorking(false);
  assert.equal(state(), "failed");
});

test("resting is quiet, takes no press, and waits until the good news is over", () => {
  const { copy, state, cut, busy, click, pointer, wait } = open();
  copy.setResting(true);
  wait(0);
  pointer("pointerenter");
  wait(0);
  assert.deepEqual([state(), cut(), busy(), click()], ["resting", { grown: -9, share: 0, open: 0 }, [null, "true"], false]);
  copy.setResting(false);
  wait(0);
  assert.deepEqual([state(), cut(), click()], [null, { grown: 4, share: 0, open: 1 }, true]);
  copy.done();
  copy.setResting(true);
  assert.equal(state(), "done");
  wait(1150);
  assert.equal(state(), "resting");
});

test("caught halfway, it carries on from where it is", () => {
  const { copy, root } = open();
  const share = (): number => Number(root.style.properties.get("--xpui-button-share"));
  copy.setWorking(true, 0.9);
  mock.timers.tick(150);
  page.frames(12);
  const at = share();
  assert.ok(at > 0.1 && at < 0.8);
  copy.fail();
  page.frames(1);
  assert.ok(Math.abs(share() - at) < 0.1);
});

test("asked for less movement, waiting stands still and a share is there at once", () => {
  page.prefersReduced(true);
  const { copy, cut } = open();
  copy.setWorking(true);
  mock.timers.tick(150);
  const still = cut();
  mock.timers.tick(5000);
  assert.deepEqual(cut(), still);
  copy.setWorking(true, 0.4);
  assert.equal((cut() as { share: number }).share, 0.4);
  assert.equal(page.waiting(), 0);
});

test("a disabled button answers no press", () => {
  const { root, block, pointer } = open();
  root.disabled = true;
  pointer("pointerdown");
  assert.equal(block.lights.length, 0);
});

test("new words reach the slice when the next state begins", () => {
  const { copy, words, slice } = open();
  words.text = "Send";
  copy.setWorking(true);
  assert.deepEqual(slice.inside.map(({ text }) => text), ["Send"]);
});

test("a page can open with the button at work or failed", () => {
  const working = open({ "data-xpui-state": "working", "aria-busy": "true", "aria-disabled": "true" });
  assert.equal(working.click(), false);
  const failed = open({ "data-xpui-state": "failed" });
  assert.ok(failed.click());
  assert.equal(failed.state(), "failed");
});

test("destroy leaves nothing running and nothing behind", () => {
  const { copy, root, block, slice, pointer, state, wait } = open();
  pointer("pointerdown");
  copy.done();
  page.frames(2);
  copy.destroy();
  wait(5000);
  assert.deepEqual([state(), block.lights.length, slice.inside.length, root.style.properties.size, page.waiting()], [null, 0, 0, 0, 0]);
});

test("a button for another piece has no mount hook, and takes its own attributes", () => {
  const contained = buttonMarkup({ label: "Close", kind: "bare", className: "xpui-dialog__close", extra: { "aria-controls": "a" } }).toString();
  assert.ok(!/data-xpui="/.test(contained));
  assert.match(contained, /^<button class="xpui-button xpui-dialog__close" data-xpui-kind="bare" type="button" aria-controls="a">/);
  assert.match(buttonTag(attributes({}), { label: "a < b" }, "disabled").toString(), / disabled="".*a &lt; b/);
  assert.match(buttonMarkup({ label: "Save", state: "working" }).toString(), /data-xpui-state="working" type="button" aria-busy="true" aria-disabled="true"/);
});

test("the tick belongs to the words for done, and to no others", () => {
  const all = buttonMarkup({ label: "Save", working: "Saving", done: "Saved", failed: "Try again" }).toString();
  assert.equal(all.match(/__tick/g)!.length, 1);
  assert.match(all, /__done"><svg class="xpui-button__tick"/);
});

test("a call that comes after destroy does nothing, also when the button was mounted again meanwhile", () => {
  for (const late of ["done", "fail", "setWorking", "setResting", "reset"] as const) {
    const { root, copy, state, busy, click, wait } = open();
    copy.setWorking(true);
    wait(150);
    copy.destroy();
    assert.deepEqual([state(), busy()], [null, [null, null]], "as it was written");
    const next = mount(asRoot(root));
    copy[late](true);
    wait(0);
    assert.deepEqual([state(), busy(), click(), page.waiting()], [null, [null, null], true, 0], late);
    next.destroy();
  }
});

test("reset goes back from any state, and the next press counts", () => {
  for (const way of ["unseen", "working", "done", "failed"]) {
    const { copy, state, busy, cut, click, wait } = open();
    copy.setWorking(true);
    if (way !== "unseen") wait(150);
    if (way === "done") copy.done();
    if (way === "failed") copy.fail();
    copy.reset();
    assert.deepEqual([state(), busy(), click()], [null, [null, null], true], way);
    wait(5000);
    assert.deepEqual([state(), cut(), page.waiting()], [null, { grown: 0, share: 0, open: 0 }, 0], way);
  }
});

test("its demo can be stopped anywhere, and leaves the button at rest", async () => {
  await checkDemo(demo, () => {
    freshPage();
    const { copy, root, state, busy, cut, breath, click } = open();
    return { page, copy, use: click, look: () => [state(), busy(), ...(state() === "done" ? ["all slice", root.style.properties.get("--xpui-button-share")] : [cut(), breath()]), root.getAttribute("data-xpui-held")] };
  });
});

test("only a word of 14 letters or more may be broken, whichever state it belongs to", () => {
  const isLong = (words: object): boolean => / data-xpui-long=""/.test(buttonMarkup({ label: "Save", ...words }).toString());
  assert.deepEqual([{}, { done: "Everything is saved now" }, { label: "Datenschutzeinstellungen" }, { failed: "Geschwindigkeitsbegrenzung" }].map(isLong), [false, false, true, true]);
});

test("a share that arrives while it says that the work is done is ignored", () => {
  const { copy, state, click, wait } = open();
  copy.setWorking(true, 0.5);
  wait(150);
  copy.done();
  copy.setWorking(true, 0.9);
  wait(1150);
  assert.deepEqual([state(), click()], [null, true]);
});

test("destroy forgets a failure that the server sent, once the work went well", () => {
  const { copy, state, wait } = open({ "data-xpui-state": "failed" });
  copy.setWorking(true);
  wait(150);
  copy.done();
  wait(1150);
  copy.destroy();
  assert.equal(state(), null);
});

test("destroy forgets what the server sent as soon as the work has failed", () => {
  const { root, copy, state, click, wait } = open({ "data-xpui-state": "working" });
  copy.fail();
  wait(0);
  copy.destroy();
  assert.equal(state(), null);
  const next = mount(asRoot(root));
  assert.ok(click());
  next.destroy();
});

test("a state without words of its own leaves the label where it is", () => {
  const css = readFileSync(join(import.meta.dirname, "button.css"), "utf8").replace(/\/\*[^]*?\*\//g, "");
  const touching = css.split(/[{}]/).flatMap((part) => part.split(/,(?![^()]*\))/)).map((selector) => selector.trim()).filter((selector) => /data-xpui-state.*__label$/.test(selector));
  assert.equal(touching.length, 8, "four states hide it, and the same four move it");
  for (const selector of touching) assert.match(selector, /^\.xpui-button\[data-xpui-state="(\w+)"\]:has\(\.xpui-button__\1\) \.xpui-button__label$/);
});

type Words = Readonly<Partial<Record<"label" | "working" | "done" | "failed", number>>>;
/** How wide "Save", "Saving", "Saved" with its tick and "Try again" with its sign are. */
const usual: Words = { label: 32, working: 45, done: 58, failed: 84 };

interface Laid {
  readonly direction?: "ltr" | "rtl";
  /** As wide as its widest word asks, if nothing is said. */
  readonly wide?: number;
  readonly widths?: Words;
  readonly text?: string;
  readonly state?: "failed";
}

/** A button as a browser lays it out: 20px, the words in the middle of what is left, 29px. With the fading of its words. */
function laidOut({ direction = "ltr", widths = usual, wide = Math.max(...Object.values(widths)) + 49, text = "Save", state }: Laid = {}) {
  const watching = new Map<() => void, Set<unknown>>();
  Object.assign(globalThis, {
    ResizeObserver: class {
      readonly #tell: () => void;
      constructor(tell: () => void) {
        this.#tell = tell;
        watching.set(tell, new Set());
      }
      observe(box: unknown): void {
        watching.get(this.#tell)!.add(box);
      }
      disconnect(): void {
        watching.delete(this.#tell);
      }
    },
  });
  const opened = open(state && { "data-xpui-state": state });
  const { root, block, words } = opened;
  const isRtl = direction === "rtl";
  if (own.defaultView) Object.assign(own.defaultView, { getComputedStyle: () => ({ direction: "ltr", paddingInlineStart: "20px", fontSize: "15px", getPropertyValue: () => "200ms" }) });
  Object.assign(block, { matches: (selector: string) => selector === ":dir(rtl)" && isRtl });
  let reads = 0;
  Object.defineProperty(root, "offsetWidth", { get: () => (reads++, wide) });
  const boxes = Object.keys(widths).map((name) => (words.children[`.xpui-button__${name}`] = Object.assign(new Part(own), { offsetHeight: 17, textContent: text })));
  Object.assign(words.children, { [Symbol.iterator]: () => boxes[Symbol.iterator]() });
  const layOut = (): void => {
    const widest = Math.max(...Object.values(widths));
    Object.assign(words, { offsetWidth: widest, offsetLeft: (isRtl ? 29 : 20) + (wide - 49 - widest) / 2 });
    Object.values(widths).forEach((width, i) => Object.assign(boxes[i]!, { offsetLeft: (widest - width) / 2, offsetWidth: width }));
  };
  layOut();

  const px = (name: string): number => Number.parseFloat(root.style.properties.get(`--xpui-button-${name}`) ?? "0");
  const high = 9.5 + (text === "Save" ? 0 : 3);
  const closed = (): number => px("half") / high;
  /** How many px of this word lie in the open cut. Below 0 it is that far away. */
  const lies = (name: string): number => {
    const end = wide * (1 - px("share")); // from the side where the words begin
    const middle = 20 + (wide - 49) / 2 - px("aside") * 8; // as the stylesheet moves them
    return Math.min(end, middle + widths[name as keyof Words]! / 2) - Math.max(end - 3, middle - widths[name as keyof Words]! / 2);
  };

  /** How much of each word can be seen. One is gone in 90ms, and then the next one comes, as the stylesheet says it. */
  const ink = new Map(Object.keys(widths).map((name) => [name, name === "label" ? 1 : 0]));
  let wanted = "label";
  let since = 0;
  function fade(ms: number): void {
    const state = root.getAttribute("data-xpui-state") ?? "label";
    const now = state in widths ? state : "label";
    if (now !== wanted) {
      [wanted, since] = [now, 0];
      return; // a browser begins to fade one picture later
    }
    since += ms;
    for (const [name, seen] of ink) ink.set(name, name !== now ? Math.max(0, seen - ms / times.press) : since < times.press ? seen : Math.min(1, seen + ms / 130));
  }
  /** Runs the page picture by picture, and looks at each. Says how far the cut was closed in each of them. */
  function watch(pictures: number, where: string): number[] {
    return Array.from({ length: pictures }, (_, i) => {
      fade(16);
      page.frames(1);
      for (const [name, seen] of ink) {
        if (seen > 0.05 && lies(name) > 0) assert.ok(closed() > 0.999, `${where}, picture ${i + 1}: ${lies(name).toFixed(1)}px of the cut on "${name}", ${closed().toFixed(2)} closed`);
      }
      return closed();
    });
  }
  /** The room changes: the words stand in the middle of what is left for them. */
  const resize = (to: number): void => {
    wide = to;
    layOut();
    for (const tell of watching.keys()) tell();
  };
  /** Time passes, and it is looked at. */
  const pass = (ms: number, where: string): void => {
    for (let gone = 0; gone < ms; gone += 10) {
      mock.timers.tick(Math.min(10, ms - gone));
      if (gone % 20 === 0) watch(1, where);
    }
  };
  return { ...opened, boxes, closed, lies, watch, pass, resize, reads: () => reads, watching };
}

/** By how much the cut closes again after it had begun to open. */
function closesAgain(steps: readonly number[]): number {
  let hasOpened = false;
  return steps.reduce((again, closed, i) => {
    const step = closed - (steps[i - 1] ?? closed);
    if (step < -0.001) hasOpened = true;
    return hasOpened && step > 0 ? again + step : again;
  }, 0);
}

test("the open cut never lies on a letter: not on the way, not where it stops, not when it runs back, in both directions", () => {
  for (const direction of ["ltr", "rtl"] as const) {
    const { copy, closed, lies, pass, reads, wait, watch } = laidOut({ direction });
    copy.setWorking(true, 0);
    wait(150);
    watch(20, "begins");
    const before = reads();
    for (let i = 0; i <= 20; i++) {
      copy.setWorking(true, i / 20);
      watch(80, `${direction}, ${i} twentieths`);
      if (lies("working") > 0) assert.equal(closed(), 1);
      if (lies("working") <= -13) assert.equal(closed(), 0, "beside the words it is open from edge to edge");
    }
    assert.equal(reads(), before, "nothing is measured on the way");
    copy.fail();
    watch(80, `${direction}, running back`);
    copy.setWorking(true);
    pass(150, `${direction}, begins again`);
    watch(60, `${direction}, waits`);
    copy.done();
    watch(60, `${direction}, done`);
    mock.timers.tick(1150);
    watch(80, `${direction}, closing`);
    assert.equal(closed(), 0, "whole again");
    copy.destroy();
    assert.equal(closed(), 0);
  }
});

const long: Words = { label: 141, working: 45, done: 58, failed: 84 };
const rooms: Readonly<Record<string, Laid>> = {
  "as wide as its words": {},
  "300px": { wide: 300 },
  "420px": { wide: 420 },
  "a long label": { widths: long },
  "a long label, and no word for done": { widths: { label: 141, working: 45 } },
  "no word for done": { widths: { label: 45, working: 45 } },
  "a wide word for done": { widths: { ...usual, done: 141 } },
};

test("wherever the work ends, no letter loses a piece, and the cut doesn't close again once it opens", () => {
  for (const [room, laid] of Object.entries(rooms)) {
    const { copy, closed, watch, pass, wait } = laidOut(laid);
    for (let share = 0; share <= 1.001; share += 0.05) {
      for (const end of ["done", "fail", "reset"] as const) {
        copy.reset();
        wait(0);
        watch(30, "at rest");
        copy.setWorking(true, share);
        pass(150, "begins");
        watch(90, "works");
        const where = `${room}, ${end} at ${share.toFixed(2)}`;
        const before = closed();
        copy[end]();
        const steps = [before, ...watch(80, where)];
        // a word much wider than the last is out of reach at first: then the cut may close for it, but letters are never cut
        if (laid.widths?.done !== 141) assert.ok(closesAgain(steps) < 0.08, `${where}: ${steps.slice(0, 14).map((step) => step.toFixed(2)).join(" ")}`);
      }
    }
    copy.destroy();
  }
});

test("while it waits the words step aside, and the cut finds them there: until a share is known, and until it is done, at any width", () => {
  for (const [room, laid] of Object.entries(rooms)) {
    for (const next of [0.3, 0.5, 0.7, 1, "done"] as const) {
      const { copy, watch, pass } = laidOut(laid);
      copy.setWorking(true);
      pass(150, "begins");
      watch(60, "waits");
      if (next === "done") copy.done();
      else copy.setWorking(true, next);
      watch(90, `${room}, waiting, then ${next}`);
      copy.destroy();
    }
  }
});

test("work that ends at any moment after the press meets no word that still fades", () => {
  for (const [room, laid] of Object.entries(rooms)) {
    for (let ms = 0; ms <= 300; ms += 10) {
      const { copy, watch, pass } = laidOut(laid);
      copy.setWorking(true);
      pass(ms, `${room}, begins`);
      copy.done();
      watch(60, `${room}, done after ${ms}ms`);
      copy.destroy();
    }
  }
});

test("it doesn't close for words that come when the cut has passed them", () => {
  const { copy, closed, wait, watch } = laidOut();
  copy.setWorking(true, 0.27); // where "Try again" will end, and on its way out before that can be seen
  wait(150);
  watch(10, "works");
  const before = closed();
  assert.ok(before > 0 && before < 1);
  copy.fail();
  const steps = [before, ...watch(60, "fails")];
  for (const [i, step] of steps.entries()) assert.ok(step <= (steps[i - 1] ?? before), `picture ${i}: ${step}`);
  assert.equal(closed(), 0);
});

test("in a very quick save the cut closes over several pictures, not in one", () => {
  const { copy, pass, watch } = laidOut();
  copy.setWorking(true);
  pass(60, "begins");
  copy.done();
  const steps = watch(30, "done");
  const partly = steps.slice(0, steps.findIndex((closed) => closed > 0.999)).filter((closed) => closed > 0);
  assert.ok(partly.length >= 3, steps.map((closed) => closed.toFixed(2)).join(" "));
});

test("where the room or a word changes while it works, the cut is closed where the words are now", () => {
  for (const direction of ["ltr", "rtl"] as const) {
    const { boxes, copy, closed, lies, resize, root, wait, watching, words } = laidOut({ direction });
    assert.equal(watching.size, 0, "a button that does nothing watches nothing");
    copy.setWorking(true, 0.15);
    wait(150);
    assert.equal(closed(), 0);
    const [watched] = watching.values();
    for (const [name, box] of Object.entries({ root, words, ...boxes })) assert.ok(watched!.has(box), name);
    copy.setWorking(true, 0.5);
    wait(0);
    for (const to of [300, 133, 220]) {
      resize(to);
      assert.ok(lies("working") > 0);
      assert.equal(closed(), 1, `${direction}, ${to}px, with nothing moving`);
    }
    copy.setWorking(true, 0.3); // 220px: well beside the words, and at 133px it was not
    wait(0);
    assert.equal(closed(), 0);
    copy.destroy();
    assert.equal(watching.size, 0);
  }
});

test("cloned from a template it can be mounted and used before it is on the page, and measures its words once it is", () => {
  const { defaultView, documentElement } = own;
  Object.assign(own, templateDocument);
  const { copy, closed, resize, root, wait } = laidOut({ state: "failed" });
  copy.done();
  wait(0);
  assert.equal(root.style.properties.get("--xpui-button-half"), "0px");
  Object.assign(own, { defaultView, documentElement });
  resize(133); // now it has a size
  copy.reset();
  copy.setWorking(true, 0.5);
  wait(150);
  assert.equal(closed(), 1);
  copy.destroy();
});

test("letters of other scripts get more air above and below, and Latin, Greek and Cyrillic ones don't", () => {
  for (const [text, half] of [["Saving", "9.5px"], ["L\u01b0u \u2026 \u0110ang l\u01b0u", "9.5px"], ["\u03a3\u03ce\u03b6\u03c9", "9.5px"], ["\u062c\u0627\u0631\u064d \u0627\u0644\u062d\u0641\u0638", "12.5px"], ["\u0e1a\u0e31\u0e19\u0e17\u0e36\u0e01", "12.5px"]] as const) {
    const { copy, root, wait } = laidOut({ text });
    copy.setWorking(true, 0.5);
    wait(150);
    assert.equal(root.style.properties.get("--xpui-button-half"), half, text);
    copy.destroy();
  }
});

test("behind the words the block goes on to the slice, as high as they are, and mirrored from right to left", () => {
  const css = readFileSync(join(import.meta.dirname, "button.css"), "utf8");
  const shape = css.match(/\.xpui-button \.xpui-button__block\.xpui-cut__block \{([^}]*clip-path: polygon[^}]*)\}/)?.[1] ?? "";
  assert.match(shape, /var\(--xpui-button-stop\) \+ var\(--xpui-cut-gap\) \+ 2px\)\) calc\(50% - var\(--xpui-button-half, 0px\)/);
  const points = shape.slice(shape.indexOf("polygon(")).split("\n").slice(1, -2);
  assert.equal(points.length, 20);
  for (const point of points) assert.match(point, /^ +calc\(50% \+ var\(--xpui-button-side\) \* \(/, "every point turns round with the side");
  assert.match(css, /\.xpui-button \.xpui-button__block\.xpui-cut__block:dir\(rtl\) \{ --xpui-button-side: -1; \}/);
});
