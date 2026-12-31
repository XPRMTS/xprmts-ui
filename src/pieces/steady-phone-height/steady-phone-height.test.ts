import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { CARD_LINE } from "./markup.ts";
import { piece } from "./piece.ts";
import { HEIGHT_EVENT, mount, STYLE_ID } from "./steady-phone-height.ts";

interface Options {
  /** A phone has a coarse pointer, or no mouse that can hover. */
  readonly phone?: boolean;
  /** A mouse that can hover is there as well (a tablet with a trackpad). */
  readonly mouseToo?: boolean;
  /** The window as the page opens, and the small viewport 100svh stands for (they are the same until a bar moves). */
  readonly width?: number;
  readonly height?: number;
  /** The screen's own size, portrait. */
  readonly screen?: { readonly width: number; readonly height: number };
  readonly svh?: boolean;
  readonly attributes?: Record<string, string>;
  /** What is in focus when the page opens. */
  readonly field?: boolean;
  /** A browser without constructable stylesheets gets a <style> element instead. */
  readonly adopt?: boolean;
  /** The page refuses a <style> element (a strict Content Security Policy): it is in the page and has no sheet. */
  readonly blocked?: boolean;
}

/** A thing that can have the focus: a tag, an input's type, and the `contenteditable` attribute where it has one. */
interface Kind {
  readonly tag: string;
  readonly type?: string;
  readonly contenteditable?: string;
  /** What has the focus inside this one's shadow root: from outside, only the host is the active element. */
  readonly inside?: Kind;
}
const TEXT: Kind = { tag: "input", type: "text" };
const BODY: Kind = { tag: "body" };

/** Splits at the commas that stand outside brackets and parentheses. */
const parts = (selector: string): string[] => {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (const [i, c] of [...selector].entries()) {
    if (c === "(" || c === "[") depth++;
    if (c === ")" || c === "]") depth--;
    if (c === "," && depth === 0) out.push(selector.slice(from, i)), (from = i + 1);
  }
  return [...out, selector.slice(from)];
};

/** Answers `matches` for the few kinds of selector the module asks with: a tag, `input:not([type=a],[type=b])`, `[contenteditable]:not([contenteditable=false])`. */
interface Focused {
  readonly localName: string;
  readonly shadowRoot: { readonly activeElement: Focused } | null;
  matches(selector: string): boolean;
}
const element = (kind: Kind | boolean): Focused => {
  const here = kind === true ? TEXT : kind === false ? BODY : kind;
  return {
    localName: here.tag,
    shadowRoot: here.inside ? { activeElement: element(here.inside) } : null,
    matches: (selector: string): boolean =>
      parts(selector).some((part) => {
        const not = part.match(/^input:not\((.*)\)$/);
        if (not) return here.tag === "input" && !parts(not[1]!).some((one) => one === `[type=${here.type}]`);
        if (part === "textarea" || part === "select") return here.tag === part;
        if (part === "[contenteditable]:not([contenteditable=false])") return here.contenteditable !== undefined && here.contenteditable !== "false";
        throw new Error(`the test cannot answer for ${part}`);
      }),
  };
};

/**
 * A page with a phone's window on a clock the test turns by hand: the timers, `performance.now`, and a probe that stands for
 * `height: 100svh`. Every listener is counted, so that what the module asks of the browser is on the table.
 */
function steady({ phone = true, mouseToo = false, width = 430, height = 739, screen = { width: 430, height: 932 }, svh = true, attributes = {}, field = false, adopt = true, blocked = false }: Options = {}) {
  const page = openPage();
  const root = page.add(attributes);
  const doc = root.ownerDocument as unknown as Record<string, unknown> & EventTarget;
  const win = root.ownerDocument.defaultView as unknown as Record<string, unknown> & EventTarget;

  const seen = { window: [] as string[], document: [] as string[] };
  const listen = (target: EventTarget, into: string[]): void => {
    const original = target.addEventListener.bind(target);
    target.addEventListener = ((type: string, run: EventListener, options?: AddEventListenerOptions) => {
      into.push(type);
      original(type, run, options);
    }) as typeof target.addEventListener;
  };
  const events = new EventTarget();
  listen(events, seen.document);

  /** The window, as a browser has it. `small` is what `100svh` is. */
  const view = { width, height, small: height, clock: 1000 };
  const orientation = new EventTarget();
  listen(win, seen.window);
  listen(orientation, seen.window);

  const timers = new Map<number, { at: number; run: () => void }>();
  let ids = 0;
  type Made = { id: string; textContent: string; removed: boolean };
  /** What carries the number: constructable sheets, or <style> elements. */
  const styles: Made[] = [];
  let adopted: Made[] = [];
  /** What was put in the page's head: nothing, where a constructable sheet carries the number. */
  const headAppends: Made[] = [];
  const probes: Made[] = [];
  const queries = new Map<string, EventTarget & { matches: boolean }>();
  const query = (name: string): EventTarget & { matches: boolean } => {
    if (!queries.has(name)) queries.set(name, Object.assign(new EventTarget(), { matches: false }));
    return queries.get(name)!;
  };
  query("(pointer: coarse)").matches = phone;
  query("(pointer: fine) and (hover: hover)").matches = !phone || mouseToo;
  const original = win.matchMedia as (name: string) => EventTarget & { matches: boolean };

  Object.assign(win, {
    matchMedia: (name: string) => (name.startsWith("(prefers-reduced-motion") ? original(name) : query(name)),
    screen: { width: screen.width, height: screen.height, orientation },
    CSS: { supports: () => svh },
    ...(adopt
      ? {
          CSSStyleSheet: class {
            id = "";
            textContent = "";
            removed = false;
            replaceSync(text: string): void {
              this.textContent = text;
            }
          },
        }
      : {}),
    performance: { now: () => view.clock },
    setTimeout: (run: () => void, ms: number) => (timers.set(++ids, { at: view.clock + ms, run }), ids),
    clearTimeout: (id: number) => void timers.delete(id),
  });
  Object.defineProperties(win, { innerWidth: { get: () => view.width, configurable: true }, innerHeight: { get: () => view.height, configurable: true } });
  let active: Focused = field ? element(true) : element(false);
  if (adopt) {
    Object.defineProperty(doc, "adoptedStyleSheets", {
      get: () => adopted,
      set: (next: Made[]) => {
        for (const sheet of adopted) if (!next.includes(sheet)) sheet.removed = true;
        for (const sheet of next) if (!adopted.includes(sheet)) styles.push(sheet);
        adopted = next;
      },
      configurable: true,
    });
  }
  Object.defineProperty(doc, "activeElement", { get: () => active, configurable: true });
  Object.assign(doc, {
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
    head: { append: (style: Made) => void (styles.push(style), headAppends.push(style)) },
    documentElement: Object.assign(root.getRootNode(), {
      append: (probe: Made) => void probes.push(probe),
    }),
    createElement: () => {
      const one = { id: "", textContent: "", style: { cssText: "" }, removed: false, remove: () => void (one.removed = true), getBoundingClientRect: () => ({ height: view.small }) };
      // a <style> element that the page allows has a sheet with its rules; one that it refuses has none
      Object.defineProperty(one, "sheet", { get: () => (blocked || one.textContent === "" ? null : { cssRules: { length: 1 } }) });
      return one;
    },
  });

  // what the window is told: every event with a name, to whoever listens
  const heard: { height: number; why: string }[] = [];
  win.addEventListener(HEIGHT_EVENT, (event) => heard.push((event as CustomEvent<{ height: number; why: string }>).detail));

  const copy = mount(asRoot(root));
  const send = (type: string): void => void win.dispatchEvent(new Event(type));
  const advance = (ms: number): void => {
    const until = view.clock + ms;
    for (;;) {
      const next = [...timers.entries()].filter(([, { at }]) => at <= until).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
      if (!next) break;
      timers.delete(next[0]);
      view.clock = Math.max(view.clock, next[1].at);
      next[1].run();
    }
    view.clock = until;
  };
  return {
    page, root, copy, win, doc, view, seen, timers, styles, headAppends, probes, heard, orientation, advance, send,
    /** Reads made so far: every read stands a probe in the page and takes it away again. */
    reads: (): number => probes.length,
    written: (): string | undefined => styles[0]?.textContent,
    /** The browser's bar slides: the window gets taller or shorter, its width stays. */
    bar: (to: number, small = to): void => {
      view.height = to;
      view.small = small;
      send("resize");
    },
    /** The phone turns, as WebKit and Chromium tell it: the window changes shape, then the page hears about it. */
    turn: (to: { width: number; height: number }): void => {
      Object.assign(view, { width: to.width, height: to.height, small: to.height });
      send("resize");
    },
    focus: (kind: Kind | boolean): void => void (active = element(kind)),
    focusout: (): void => void events.dispatchEvent(new Event("focusout")),
    tick: (ms: number): void => void (view.clock += ms),
  };
}

const IPHONE = { width: 430, height: 739 };
const SIDEWAYS = { width: 814, height: 380 };

test("on a phone it reads the small viewport once, as it is, and writes it for the stylesheet", () => {
  const { copy, written, reads, styles, headAppends, timers, heard } = steady({ width: 430, height: 739.33 });
  assert.equal(reads(), 1, "one read, with the page already there");
  assert.equal(written(), ":root:root{--xpui-steady-h:739.33px;--xpui-steady-cover:932px}", "the number 100svh had, not rounded: nothing moves when it arrives");
  assert.deepEqual([styles.length, headAppends.length, copy.state(), copy.height(), timers.size, heard.length], [1, 0, "locked", 739.33, 0, 0], "a constructable sheet, and nothing in the head");
});

test("a backdrop reaches the screen's own height, and never less than the small viewport", () => {
  const tall = steady({ height: 739, screen: { width: 430, height: 932 } });
  assert.match(tall.written()!, /--xpui-steady-cover:932px/);
  const short = steady({ height: 900, screen: { width: 390, height: 844 } });
  assert.match(short.written()!, /--xpui-steady-h:900px;--xpui-steady-cover:900px/);
});

test("the browser's bar moving is never read: twelve resizes of the height alone read nothing, write nothing and ask for no timer", () => {
  const { bar, reads, written, timers, heard, copy, advance } = steady();
  const before = written();
  for (const to of [739, 760, 784, 806, 828, 806, 784, 760, 739, 751, 800, 828]) bar(to, to - 3);
  advance(5000);
  assert.deepEqual([reads(), written() === before, timers.size, heard.length, copy.height()], [1, true, 0, 0, 739]);
});

test("the phone turns: one read at 60 ms and one at 500 ms, one event for the new number, and the first read is the only one that writes", () => {
  const { turn, advance, send, orientation, reads, written, heard, copy } = steady();
  turn(SIDEWAYS);
  send("orientationchange"); // the same turn, told twice more
  orientation.dispatchEvent(new Event("change"));
  assert.deepEqual([reads(), copy.height()], [1, 739], "nothing is read at once: the page is still being redrawn for its new shape");
  advance(59);
  assert.equal(reads(), 1);
  advance(1);
  assert.deepEqual([reads(), copy.height(), heard.length], [2, 380, 1]);
  assert.equal(written(), ":root:root{--xpui-steady-h:380px;--xpui-steady-cover:430px}", "the screen's short side, 430, but never under the small viewport");
  assert.deepEqual(heard[0], { height: 380, why: "width" });
  advance(440);
  assert.deepEqual([reads(), heard.length], [3, 1], "the second read finds the same number and says nothing");
});

test("a bar that settles late after a turn is read again, once, and a turn back gives the first height again", () => {
  const { turn, advance, bar, reads, copy, heard } = steady();
  turn(SIDEWAYS);
  advance(100);
  bar(430, 430); // on its side the bar hid: still inside the second after the turn
  bar(424, 424);
  bar(410, 410);
  advance(60);
  assert.equal(reads(), 3, "three resizes at once are one read");
  assert.equal(copy.height(), 410);
  advance(2000);
  const settled = reads();
  bar(380, 380);
  bar(430, 430);
  advance(2000);
  assert.deepEqual([reads(), copy.height()], [settled, 410], "a second after the turn, a bar is left alone again");
  turn(IPHONE);
  advance(60);
  assert.deepEqual([copy.height(), heard.map(({ height }) => height)], [739, [380, 410, 739]]);
});

test("a read under the floor is a passing size and is not written: 320 for a phone upright, 200 on its side", () => {
  const upright = steady();
  upright.turn({ width: 360, height: 300 });
  upright.advance(500);
  assert.deepEqual([upright.copy.height(), upright.heard.length], [739, 0]);

  const side = steady();
  side.turn({ width: 863, height: 190 });
  side.advance(500);
  assert.equal(side.copy.height(), 739, "190 is under 200");
  side.turn({ width: 863, height: 360 });
  side.advance(1000);
  assert.equal(side.copy.height(), 360);
});

test("a browser without constructable sheets gets one <style> element, and the same number, the same reads and the same event", () => {
  const { copy, written, styles, headAppends, turn, advance, heard } = steady({ adopt: false });
  assert.deepEqual([styles.length, headAppends.length, styles[0]!.id === STYLE_ID, copy.state(), copy.height()], [1, 1, true, "locked", 739]);
  assert.equal(written(), ":root:root{--xpui-steady-h:739px;--xpui-steady-cover:932px}");
  turn(SIDEWAYS);
  advance(60);
  assert.deepEqual([copy.height(), written(), heard.length], [380, ":root:root{--xpui-steady-h:380px;--xpui-steady-cover:430px}", 1]);
  copy.destroy();
  assert.equal(styles[0]!.removed, true);
});

test("a page that refuses the <style> element (a strict Content Security Policy) is not told it is locked: no height, no event, the state says css", () => {
  const { copy, turn, advance, heard, styles } = steady({ adopt: false, blocked: true });
  assert.deepEqual([styles.length, copy.state(), copy.height()], [1, "css", null]);
  turn(SIDEWAYS);
  advance(1000);
  assert.deepEqual([copy.state(), copy.height(), heard.length], ["css", null, 0]);
});

test("a page loaded while hidden has no height yet and reads on a resize until it has one", () => {
  const { copy, view, send, advance, heard, reads } = steady({ height: 300 });
  assert.deepEqual([copy.state(), copy.height(), reads()], ["css", null, 1]);
  Object.assign(view, { height: 330, small: 330 });
  send("resize");
  send("resize");
  assert.equal(reads(), 1, "not at once");
  advance(60);
  assert.deepEqual([copy.state(), copy.height(), reads(), heard.length], ["locked", 330, 2, 0], "a small change, and still read: there was no height yet");
  advance(2000);
  Object.assign(view, { height: 350, small: 350 });
  send("resize");
  advance(5000);
  assert.deepEqual([reads(), copy.height()], [2, 330], "once it has one, a bar is left alone again");
});

test("a window that changes height by more than any bar can, width the same, is a real resize: split screen, a dragged divider", () => {
  const { copy, bar, advance, reads, heard, timers } = steady();
  bar(739 + 120, 739 + 120);
  advance(5000);
  assert.deepEqual([reads(), copy.height()], [1, 739], "the largest bar change is left alone (the limit is 120)");
  bar(739 + 121, 739 + 121);
  assert.equal(reads(), 1, "not at once");
  advance(60);
  assert.deepEqual([reads(), copy.height(), heard.at(-1)], [2, 860, { height: 860, why: "settle" }]);
  // the divider is dragged: every step is small, the whole drag is not, and the last height is read a moment after it stops
  for (const to of [820, 760, 700, 640, 590, 540]) {
    bar(to, to);
    advance(16);
  }
  advance(60);
  assert.equal(copy.height(), 540);
  advance(2000);
  assert.equal(timers.size, 0, "nothing is left running a second after the last resize");
  const settled = reads();
  bar(540 + 80, 540 + 80);
  bar(540, 540);
  advance(5000);
  assert.equal(reads(), settled, "a bar's own moves are ignored again, measured from where it was last read");
});

test("a slow drag of the divider is read all the way: every resize in it keeps the second open", () => {
  const { copy, bar, advance } = steady();
  bar(900, 900);
  advance(60);
  for (const to of [860, 820, 780, 740, 700, 660]) {
    advance(700); // under a second between steps, and each step alone is small
    bar(to, to);
    advance(60);
    assert.equal(copy.height(), to);
  }
});

test("a keyboard is a big height change too, and is not read while a field has the focus: after the field lets go one read, which finds the same number", () => {
  const { copy, bar, advance, reads, focus, focusout, heard } = steady();
  focus(true);
  bar(739 - 300, 739 - 300);
  advance(5000);
  assert.deepEqual([reads(), copy.height()], [1, 739]);
  focus(false);
  focusout();
  bar(739, 739);
  advance(400);
  assert.deepEqual([reads(), copy.height(), heard.length], [2, 739, 0]);
});

test("only a field that is typed into holds back a read: not a checkbox, a radio, a range, a button, a closed editable or the page", () => {
  const typed: Kind[] = [TEXT, { tag: "input", type: "email" }, { tag: "input", type: "search" }, { tag: "textarea" }, { tag: "select" }, { tag: "div", contenteditable: "" }, { tag: "div", contenteditable: "true" }];
  const not: Kind[] = [
    { tag: "input", type: "checkbox" },
    { tag: "input", type: "radio" },
    { tag: "input", type: "button" },
    { tag: "input", type: "submit" },
    { tag: "input", type: "range" },
    { tag: "input", type: "color" },
    { tag: "input", type: "file" },
    { tag: "div", contenteditable: "false" },
    { tag: "button" },
    BODY,
  ];
  for (const [kinds, waits] of [[typed, true], [not, false]] as const) {
    for (const kind of kinds) {
      const { turn, advance, focus, seen } = steady();
      focus(kind);
      turn(SIDEWAYS);
      advance(500);
      assert.equal(seen.document.includes("focusout"), waits, `${kind.tag} ${kind.type ?? kind.contenteditable ?? ""}`);
    }
  }
});

test("the floor on its side is 200 from 480 wide, and 320 below that", () => {
  const wide = steady();
  wide.turn({ width: 480, height: 250 });
  wide.advance(500);
  assert.equal(wide.copy.height(), 250);
  const narrow = steady();
  narrow.turn({ width: 479, height: 250 });
  narrow.advance(500);
  assert.equal(narrow.copy.height(), 739);
});

test("a turn while the keyboard is up reads again 400 ms after the field lets go, also when the first read was refused", () => {
  const { turn, advance, focus, focusout, copy, view, heard, reads } = steady();
  focus(true);
  turn({ width: 863, height: 360 });
  view.small = 190; // the keyboard still shrinks the whole page: a read now is too short, and is under the floor
  advance(500);
  assert.deepEqual([copy.height(), reads()], [739, 3], "the upright height is kept");
  advance(5000);
  assert.equal(reads(), 3, "nothing polls while the field has the keyboard");
  focus(false);
  focusout();
  view.small = 360; // the page has its height back
  advance(399);
  assert.equal(copy.height(), 739);
  advance(1);
  assert.deepEqual([copy.height(), heard.at(-1)], [360, { height: 360, why: "focusout" }]);
});

test("a keyboard that only moves to the next field is waited for again, and a turn with no field in focus asks for nothing more", () => {
  const typing = steady();
  typing.focus(true);
  typing.turn(SIDEWAYS);
  typing.advance(500);
  const first = typing.reads();
  typing.focusout();
  typing.focus(true); // the next field has it by the time of the read
  typing.advance(400);
  assert.equal(typing.reads(), first, "no read while the keyboard is still up");
  typing.focusout();
  typing.focus(false);
  typing.advance(400);
  assert.equal(typing.reads(), first + 1);
  typing.focusout();
  typing.advance(5000);
  assert.equal(typing.reads(), first + 1, "no field, nothing more to wait for");

  const idle = steady();
  idle.turn(SIDEWAYS);
  idle.advance(500);
  const done = idle.reads();
  idle.focus(true); // the page is read when it is turned, not when a field comes into focus
  idle.focusout();
  idle.advance(5000);
  assert.equal(idle.reads(), done);
});

test("field to field with a keyboard that shrinks the page: nothing short is written while the next field has it", () => {
  const { copy, bar, advance, focus, focusout, heard, reads, view } = steady();
  focus(true);
  bar(739 - 300, 739 - 300); // the keyboard opens and shrinks the page
  advance(5000);
  focusout(); // "next"
  focus(true);
  advance(400);
  assert.deepEqual([copy.height(), heard.length, reads()], [739, 0, 1]);
  focusout();
  advance(400); // and again, with the focus on its way
  focus(true);
  advance(400);
  assert.deepEqual([copy.height(), heard.length], [739, 0]);
  focus(false);
  focusout();
  view.small = 739;
  view.height = 739;
  advance(400);
  assert.deepEqual([copy.height(), heard.length], [739, 0], "the keyboard closed: the same number");
});

test("a field inside a shadow root, or a frame, is a keyboard too: from outside the host or the frame is what has the focus", () => {
  const cases: [string, Kind][] = [
    ["a shadow root", { tag: "my-field", inside: TEXT }],
    ["a shadow root in a shadow root", { tag: "my-form", inside: { tag: "my-field", inside: { tag: "textarea" } } }],
    ["a frame", { tag: "iframe" }],
  ];
  for (const [name, kind] of cases) {
    const { copy, bar, advance, focus, reads, seen } = steady();
    focus(kind);
    bar(739 - 300, 739 - 300);
    advance(5000);
    assert.deepEqual([copy.height(), reads(), seen.document.includes("focusout")], [739, 1, true], name);
  }
  // a host with nothing focused inside it is no keyboard
  const { copy, bar, advance, focus } = steady();
  focus({ tag: "my-field", inside: BODY });
  bar(739 - 300, 739 - 300);
  advance(100);
  assert.equal(copy.height(), 439, "a split screen");
});

test("a page that refuses the <style> element is not asked again: no more reads, no more writes, however the window moves", () => {
  const { copy, bar, turn, advance, reads, styles, timers } = steady({ adopt: false, blocked: true });
  assert.deepEqual([reads(), copy.state(), styles[0]!.removed], [1, "css", true]);
  for (const to of [739, 780, 828, 780, 739]) bar(to, to);
  assert.equal(timers.size, 0, "not even a timer is set for it");
  turn(SIDEWAYS);
  advance(5000);
  bar(739 - 300, 739 - 300);
  advance(5000);
  assert.deepEqual([reads(), copy.state(), copy.height()], [1, "css", null]);
});

test("a field in focus when the page opens is no reason to wait: the first read is the page as it is", () => {
  const { focusout, advance, reads } = steady({ field: true });
  focusout();
  advance(5000);
  assert.equal(reads(), 1);
});

test("on a desktop it does nothing: no listener, no style, no read, no timer, and a resize is left to CSS", () => {
  const { copy, seen, styles, probes, timers, win, view, send, advance } = steady({ phone: false, width: 1440, height: 900 });
  view.width = 900;
  send("resize");
  win.dispatchEvent(new Event("orientationchange"));
  advance(5000);
  assert.deepEqual(seen.window.filter((type) => type !== HEIGHT_EVENT), []);
  assert.deepEqual([styles.length, probes.length, timers.size, copy.state(), copy.height()], [0, 0, 0, "desktop", null]);
});

test("a coarse pointer is a phone even where the browser also says a mouse can hover", () => {
  assert.equal(steady({ mouseToo: true }).copy.state(), "locked");
  assert.equal(steady({ phone: false }).copy.state(), "desktop");
});

test("it asks the browser for a resize, a turn and the screen's turn, and for nothing else: no scroll, no touch, no frame", () => {
  const { seen, page, copy } = steady();
  assert.deepEqual([...new Set(seen.window.filter((type) => type !== HEIGHT_EVENT))].sort(), ["change", "orientationchange", "resize"]);
  assert.deepEqual(seen.document, [], "and nothing on the document until a turn has found a field in focus");
  assert.equal(page.waiting(), 0, "no frame callback");
  copy.destroy();

  const source = readFileSync(new URL("./steady-phone-height.ts", import.meta.url), "utf8").replace(/\/\*[^]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  for (const word of ["scroll", "wheel", "touch", "pointer(?:down|move|up)", "requestAnimationFrame", "everyFrame", "preventDefault", "overflow", "overscroll", "position:\\s*fixed;?\\s*body", "setInterval", "ResizeObserver", "MutationObserver"]) {
    assert.doesNotMatch(source, new RegExp(word, "i"), word);
  }
});

test("two sections on a page share one lock; it goes when the last of them does", () => {
  const { page, root, copy, win, styles, probes, send, turn, advance } = steady();
  const second = mount(asRoot(page.add({}, root.parent)));
  assert.deepEqual([styles.length, probes.length], [1, 1], "one style and one read for both");
  assert.equal(second.height(), 739);
  copy.destroy();
  turn(SIDEWAYS);
  advance(60);
  assert.equal(second.height(), 380, "the second still has its lock");
  second.destroy();
  assert.deepEqual([styles[0]!.removed], [true]);
  const after = probes.length;
  turn(IPHONE);
  send("orientationchange");
  win.dispatchEvent(new Event("resize"));
  advance(5000);
  assert.equal(probes.length, after, "nothing is listening");
});

test("destroyed in the middle of a turn, nothing is read after it, and a field that was waited for is not waited for", () => {
  const { copy, turn, advance, reads, timers, focus, focusout, styles } = steady();
  focus(true);
  turn(SIDEWAYS);
  advance(60);
  const done = reads();
  assert.ok(timers.size > 0, "the second read and the end of the second are still to come");
  copy.destroy();
  assert.deepEqual([timers.size, styles[0]!.removed], [0, true]);
  focusout();
  advance(5000);
  assert.equal(reads(), done);
});

test("mounted again after a destroy it makes a fresh lock, and a second destroy is harmless", () => {
  const { copy, root, styles, reads } = steady();
  copy.destroy();
  copy.destroy();
  const again = mount(asRoot(root));
  assert.deepEqual([styles.length, reads(), again.state(), again.height()], [2, 2, "locked", 739]);
  assert.equal(styles[1]!.removed, false);
});

test("without svh (iOS before 15.4) it keeps the window's own height and stands no probe in the page", () => {
  const { copy, reads, written } = steady({ svh: false, height: 700 });
  assert.deepEqual([reads(), copy.height()], [0, 700]);
  assert.match(written()!, /--xpui-steady-h:700px/);
});

test("the start page's card is a picture: it measures nothing, listens to nothing and says it is a card", () => {
  const { copy, seen, styles, probes, timers } = steady({ attributes: { "data-xpui-view": "card" } });
  assert.deepEqual([copy.state(), copy.height(), seen.window.filter((type) => type !== HEIGHT_EVENT).length, styles.length, probes.length, timers.size], ["card", null, 0, 0, 0, 0]);
  copy.destroy();
});

test("the markup: a section with only what differs from the defaults written, and a card with one real line in each half", () => {
  const plain = render(piece, {}, "html");
  assert.match(plain, /\n<section class="xpui-steady-phone-height" data-xpui="steady-phone-height">/);
  assert.doesNotMatch(plain, /data-xpui-(fill|view)|style=/);
  assert.match(render(piece, { fill: "exact" }, "html"), /data-xpui-fill="exact"/);
  assert.match(render(piece, { share: 0.9, room: 80 }, "html"), /style="--xpui-steady-phone-height-room: 80px; --xpui-steady-phone-height-share: 0.9"|style="--xpui-steady-phone-height-share: 0.9; --xpui-steady-phone-height-room: 80px"/);

  const card = render(piece, { view: "card" }, "html");
  assert.match(card, /\n<div class="xpui-steady-phone-height" data-xpui="steady-phone-height" data-xpui-view="card" aria-hidden="true">/);
  assert.equal(card.match(/xpui-steady-phone-height__screen"/g)?.length, 2);
  assert.equal(card.match(new RegExp(`>${CARD_LINE}<`, "g"))?.length, 2, "the same line in each half");
  assert.doesNotMatch(card, /\u2014|bar-gray|__line|__bars/);
});

test("the piece's own parameters, in the order the design names them, with its defaults", () => {
  const own = piece.params.slice(3);
  assert.deepEqual(own.map(({ id }) => id), ["fill", "share", "room", "view"]);
  assert.deepEqual(own.map((param) => ("default" in param ? param.default : undefined)), ["least", 1, 0, "section"]);
  const share = own[1]!;
  assert.deepEqual(share.kind === "number" ? [share.min, share.max, share.step] : [], [0.5, 1, 0.05]);
  const room = own[2]!;
  assert.deepEqual(room.kind === "number" ? [room.min, room.max, room.step, (room as { unit?: string }).unit] : [], [0, 160, 4, "px"]);
});

test("the stylesheet: CSS's own screen first, the lock's number over it, the three fills, and nothing that holds the page", () => {
  const css = readFileSync(new URL("./steady-phone-height.css", import.meta.url), "utf8").replace(/\/\*[^]*?\*\//g, "");
  assert.match(css, /--xpui-steady-phone-height-screen: var\(--xpui-steady-h, 100vh\);/, "100vh where svh is unknown");
  assert.match(css, /@supports \(height: 100svh\) \{[^}]*--xpui-steady-phone-height-screen: var\(--xpui-steady-h, 100svh\);[^}]*var\(--xpui-steady-cover, 100lvh\)/);
  assert.match(css, /min-height: calc\(var\(--xpui-steady-phone-height-screen\) \* var\(--xpui-steady-phone-height-share\) - var\(--xpui-steady-phone-height-room\)\);/);
  assert.match(css, /\[data-xpui-fill="exact"\][^{]*\{\s*min-height: 0;\s*height: calc\(/);
  assert.match(css, /\[data-xpui-fill="cover"\][^{]*\{\s*min-height: 0;\s*height: var\(--xpui-steady-phone-height-backdrop\);/);
  assert.doesNotMatch(css, /position:\s*fixed|overscroll|:root|\bbody\b|\bhtml\b/, "no fixed body, no overflow on the page");
});

test("the card's stylesheet: 188px, two halves with the open cut, the bars swapped only for a real pointer, and at once for less movement", () => {
  const css = readFileSync(new URL("./steady-phone-height.css", import.meta.url), "utf8").replace(/\/\*[^]*?\*\//g, "");
  assert.match(css, /\[data-xpui-view="card"\] \{[^}]*display: grid;[^}]*column-gap: var\(--xpui-gap-cut\);[^}]*height: 188px;/);
  assert.match(css, /border-start-end-radius: var\(--xpui-radius-cut\)/);
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\) \{[^@]*:hover \.xpui-steady-phone-height__screen:first-child[^@]*:hover \.xpui-steady-phone-height__screen:last-child/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.xpui-steady-phone-height__bar \{\s*transition: none;/);
  assert.doesNotMatch(css, /animation|@keyframes|infinite/, "nothing loops, nothing plays at rest");
  assert.match(css, /transition: translate var\(--xpui-spring-touch-duration\) var\(--xpui-spring-touch\)/);
});
