import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, mock, test } from "node:test";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { mount } from "./audio-player.ts";
import { render } from "../../core/index.ts";
import { measure } from "./measure.ts";
import { outline } from "./outline.ts";
import { piece } from "./piece.ts";
import { file, seconds, shape } from "./samples.ts";
import { readShape, shapeOf, stretches } from "./shape.ts";
import { arrowStep, bothTimes, bigStep, clock, marksIn, NEAR_END, wayOf, wide } from "./way.ts";

const near = (a: number, b: number, by = 1e-6): boolean => Math.abs(a - b) <= by;

test("a time is written as a clock, with tenths only when asked", () => {
  assert.equal(clock(0), "0:00");
  assert.equal(clock(7), "0:07");
  assert.equal(clock(59.99), "0:59");
  assert.equal(clock(3725), "1:02:05");
  assert.equal(clock(7.5, true), "0:07.5");
  assert.equal(clock(8.9999, true), "0:08.9");
});

test("played and left always make the whole, cut to the same second or tenth", () => {
  for (const whole of [20, 0.9, 241.37, 3600]) {
    for (const tenths of [false, true]) {
      const parts = tenths ? 10 : 1;
      for (let i = 0; i <= 200; i++) {
        const at = (whole * i) / 200;
        const [played, left] = bothTimes(at, whole, tenths);
        assert.ok(left.startsWith("−"), "left is written with a minus sign");
        const read = (text: string): number => text.replace("−", "").split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
        assert.ok(near(read(played) + read(left), Math.round(whole * parts) / parts, 1e-6), `${at} of ${whole}: ${played} ${left}`);
      }
    }
  }
  // a browser sent to second 8 may say 7.9999
  assert.deepEqual(bothTimes(7.9999, 20), ["0:08", "−0:12"]);
  assert.deepEqual(bothTimes(20, 20), ["0:20", "−0:00"]);
  // End sends the sound a little before the end, and that is the end
  assert.deepEqual(bothTimes(20 - NEAR_END, 20), ["0:20", "−0:00"]);
  assert.deepEqual(bothTimes(20 - NEAR_END, 20, true), ["0:20.0", "−0:00.0"]);
  assert.deepEqual(bothTimes(25, 20), ["0:20", "−0:00"]);
});

test("an arrow goes 5% of the sound, from 1 to 5 seconds, and with Shift a quarter of it, up to 10", () => {
  assert.deepEqual([20, 60, 100, 240, 3600].map(arrowStep), [1, 3, 5, 5, 5]);
  assert.deepEqual([20, 60, 100, 240, 3600].map(bigStep), [5, 10, 10, 10, 10]);
  assert.deepEqual([4, 0.9].map(arrowStep), [1, 1], "never under a second");
  assert.deepEqual([4, 12].map(bigStep), [1, 3], "a quarter of a short sound");
  assert.deepEqual([0.9, 2, 3].map(bigStep), [1, 1, 1], "Shift never goes less than a plain arrow");
  for (const long of [0.5, 2, 3.9, 4, 12, 20, 3600]) assert.ok(bigStep(long) >= arrowStep(long), `${long} s`);
  assert.ok(30 >= bigStep(3600), "Page Up and Down, 30 s, are never less than Shift");
});

test("the slider and the button draw the library's own keyboard ring in the stylesheet, and nothing takes it away", () => {
  const css = readFileSync(new URL("./audio-player.css", import.meta.url), "utf8");
  for (const name of ["range", "button"]) {
    const rule = css.match(new RegExp(`\\.xpui-audio-player__${name}:focus-visible \\{([^}]*)\\}`))?.[1] ?? "";
    assert.match(rule, /outline: var\(--xpui-focus-width\) solid var\(--xpui-focus\)/, name);
    assert.match(rule, /outline-offset: 3px/, name);
  }
  assert.doesNotMatch(css, /outline:\s*(none|0)/);
  assert.match(css, /\.xpui-audio-player__played \{[^}]*left: 8px;[^}]*width: 0;/s, "the block of the colour is empty until the script gives it a width");
});

test("closed, every second is equally wide; open, the time under the hand never moves", () => {
  const closed = wayOf(336, 20);
  for (const t of [0, 3, 10, 17.5, 20]) assert.ok(near(closed.x(t), (t / 20) * 336), `${t}`);
  for (const hand of [0, 0.1, 0.45, 0.9, 1]) {
    const under = hand * 20;
    for (const open of [0, 0.25, 0.5, 0.75, 1]) {
      const way = wayOf(336, 20, hand, open);
      assert.ok(near(way.x(0), 0) && near(way.x(20), 336), "the whole sound stays on the plate");
      assert.ok(near(way.time(way.x(under)), under, 1e-6), `the time under the hand at ${hand}, ${open} open`);
      let last = -1;
      for (let t = 0; t <= 20; t += 0.25) {
        const x = way.x(t);
        assert.ok(x >= last, "later is never further left");
        assert.ok(near(way.time(x), t, 1e-6), "a place and its time are one");
        last = x;
      }
    }
  }
});

test("open, the stretch under the hand is wider, so a second can be hit", () => {
  for (const [width, long] of [[336, 20], [336, 240], [336, 3600]] as const) {
    const way = wayOf(width, long, 0.45, 1);
    const perSecond = (way.to - way.from) / (way.time(way.to) - way.time(way.from));
    assert.ok(perSecond >= 16, `${long} s: ${perSecond} px a second`);
  }
});

/** What the player asks for: the room of a time, in device pixels, 12 px figures and 4 px beside the tick. */
const roomFor = (long: number, ratio = 1) => (tenths: boolean): number => (12 * wide(clock(long, tenths)) + 8) * ratio;

test("the ticks in the opening stand inside it, each with room to both sides, and only some carry a time", () => {
  for (const [width, long, hand] of [[320, 20, 0.45], [320, 20, 0], [320, 20, 1], [320, 240, 0.3], [320, 3600, 0.7], [320, 0.9, 0.5], [1400, 20, 0.5], [1100, 20, 0.5], [1100, 10, 0.3], [1100, 5, 0.8], [1100, 240, 0.5]] as const) {
    const way = wayOf(width, long, hand, 1);
    const room = roomFor(long);
    const { ticks, labels } = marksIn(way, room);
    const span = way.time(way.to) - way.time(way.from);
    for (const time of ticks) {
      assert.ok(way.x(time) - room(false) >= way.from - 1e-6 && way.x(time) + room(false) <= way.to + 1e-6, `${width}/${long} s: ${time} is inside`);
    }
    ticks.slice(1).forEach((time, i) => assert.ok(way.x(time) - way.x(ticks[i]!) >= room(false) - 1e-6 || ticks.length > labels.length, `${width}/${long} s: ${ticks[i]} and ${time} keep apart`));
    for (const time of labels) {
      assert.ok(ticks.some((tick) => near(tick, time)), `${width}/${long} s: ${time} stands on a tick`);
      const half = !near(time, Math.round(time));
      assert.ok(!half || span < 3, `${width}/${long} s: half a second ${time} only when under 3 s show (${span.toFixed(2)})`);
      assert.ok(way.x(time) - room(half) >= way.from - 1e-6 && way.x(time) + room(half) <= way.to + 1e-6, `${width}/${long} s: label ${time} is inside`);
    }
    labels.slice(1).forEach((time, i) => {
      const half = !near(time, Math.round(time)) || !near(labels[i]!, Math.round(labels[i]!));
      assert.ok(way.x(time) - way.x(labels[i]!) >= room(half) - 1e-6, `${width}/${long} s: labels ${labels[i]} and ${time} keep their room`);
    });
    if (long === 20) assert.ok(labels.length >= 2, "a short sound shows its seconds");
  }
});

test("a time is on whole seconds, and on halves only where under 3 seconds show, and fewer when they would touch", () => {
  const at = (width: number, long: number, hand = 0.5, ratio = 1) => {
    const way = wayOf(width, long, hand, 1, ratio);
    return { ...marksIn(way, roomFor(long, ratio)), span: way.time(way.to) - way.time(way.from) };
  };
  // a wide screen: 20 s, about 4 s open, ticks every 0.2 s and a time on each whole second
  const wideScreen = at(1400, 20);
  assert.ok(wideScreen.span > 3);
  assert.ok(wideScreen.ticks.length > 2 * wideScreen.labels.length, "more ticks than times");
  assert.ok(wideScreen.labels.every((time) => near(time, Math.round(time))), `${wideScreen.labels}`);
  assert.ok(wideScreen.ticks.some((time) => near(time, 9.2) || near(time, 10.2)), "the 0.2 ticks are still there");
  assert.equal(wideScreen.ticks.filter((time) => near(time, Math.round(time))).length, wideScreen.labels.length, "every whole second has its time");
  // a phone: 1 s apart, each tick has its time, as before
  const phone = at(336, 20);
  assert.deepEqual(phone.labels, phone.ticks);
  assert.ok(phone.labels.every((time) => near(time, Math.round(time))));
  // under 3 s open, on a wide screen: halves
  const near3 = at(1100, 10);
  assert.ok(near3.span < 3);
  assert.ok(near3.labels.some((time) => !near(time, Math.round(time))), "halves");
  assert.ok(near3.labels.every((time) => near(time * 2, Math.round(time * 2))), "only halves");
  // under 3 s open, but too narrow for halves: whole seconds
  const narrow = at(336, 8);
  assert.ok(narrow.span < 3);
  assert.ok(narrow.labels.every((time) => near(time, Math.round(time))), `${narrow.labels}`);
  // a long sound: the times thin out to whole minutes' multiples, never to fractions
  for (const long of [240, 3600]) assert.ok(at(336, long).labels.every((time) => near(time, Math.round(time))));
});

test("the times are no smaller than the house's label size, 11 px", () => {
  const size = Number(readFileSync(new URL("./audio-player.ts", import.meta.url), "utf8").match(/^const FIGURES = (\d+);/m)?.[1]);
  assert.ok(size >= 11, `${size}`);
});

test("only a whole list of swings is a shape: anything else is none, so no wrong shape is ever drawn", () => {
  assert.deepEqual(readShape("0 0 12 40, 99 3"), [0, 0, 12, 40, 99, 3]);
  for (const wrong of ["", null, "12", "1 2 3", "1 2 3 100", "1 -2", "a b", "1 2 x 4"]) assert.equal(readShape(wrong).length, 0, `${wrong}`);
});

test("a measured shape keeps every peak, its loudest is 99, and silence is 0", () => {
  const length = 4000;
  const one = new Float32Array(length);
  one[1500] = 0.5;
  one[3200] = -0.25;
  const swings = shapeOf([one, new Float32Array(length)], 4);
  assert.equal(swings.length, 8);
  assert.deepEqual(swings, [0, 0, 99, 0, 0, 0, 0, 50]);
  assert.deepEqual(shapeOf([new Float32Array(100)], 2), [0, 0, 0, 0]);
  assert.equal(stretches(20), 800);
  assert.equal(stretches(1), 200);
  assert.equal(stretches(3600), 1200);
});

test("the outline is drawn in whole pixels, over the whole plate, and opens only under the hand", () => {
  const way = wayOf(320, seconds, 0.45, 1);
  for (const gap of [0, 13]) {
    const d = outline(shape, way, seconds, { width: 320, middle: 60, high: 40, line: 1, gap });
    const numbers = d.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    assert.ok(numbers.every(Number.isInteger), "no edge is soft");
    assert.equal(d.match(/h1/g)!.length, 640, "one column per pixel, up and down");
    if (gap) assert.match(d, new RegExp(`H${Math.round(way.to)}V${60 - gap}H${Math.round(way.from)}`));
  }
  // without a list it is a plain line
  const plain = outline([], wayOf(320, 1), 1, { width: 320, middle: 60, high: 40, line: 1, gap: 0 });
  assert.ok(plain.includes("V59h1") && !/V(?!59|60)\d+h1/.test(plain));
});

test("the example is our own sound, small, and its shape is what measure.ts says about that very file", { skip: spawnSync("ffmpeg", ["-version"]).status !== 0 && "no ffmpeg" }, () => {
  assert.match(file, /^data:audio\/mpeg;base64,/);
  const bytes = Buffer.from(file.slice(file.indexOf(",") + 1), "base64");
  assert.ok(bytes.length < 80_000, `${bytes.length} bytes`);
  assert.equal(readShape(shape.join(" ")).length, shape.length);
  assert.equal(shape.length, stretches(seconds) * 2);
  const folder = mkdtempSync(join(tmpdir(), "xpui-audio-"));
  try {
    writeFileSync(join(folder, "notes.mp3"), bytes);
    const measured = measure(join(folder, "notes.mp3"));
    assert.ok(near(measured.seconds, seconds, 0.06), `${measured.seconds}`);
    assert.equal(measured.shape.join(" "), shape.join(" "));
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test("the copied lines name no file that isn't there: they ask for the page's own track", () => {
  const text = render(piece, {}, "html");
  assert.doesNotMatch(text, /plain-notes\.mp3/);
  assert.match(text, /<!-- Point src at your own file[^>]*-->\s*<audio class="xpui-audio-player__own" preload="none" src="your-track\.mp3"/);
  // the site's card keeps its own sample: ours, in the page, nothing to fetch
  assert.match(file, /^data:audio\/mpeg;base64,[A-Za-z0-9+/]+=*$/);
});

test("the markup loads nothing before a press, and without a script it is the browser's own player", () => {
  const text = render(piece, {}, "html");
  const audio = text.match(/<audio[^>]*>/)![0];
  assert.match(audio, /preload="none"/);
  assert.match(audio, /\scontrols[\s>]/);
  assert.doesNotMatch(audio, /autoplay/);
  assert.match(text, /<input class="xpui-audio-player__range" type="range"[^>]*aria-label="Place in Plain notes"/);
  assert.match(text, /data-xpui-seconds="20"/);
  assert.equal(readShape(text.match(/data-xpui-shape="([^"]*)"/)![1]!).length, shape.length);
  assert.match(text, /role="group" aria-label="Plain notes"/);
  assert.doesNotMatch(text, /\u2014|colour|grey/);
  for (const word of ["Play", "Pause", "Loading", "Try again"]) assert.ok(text.includes(`>${word}</span>`), word);
});

// ---------------------------------------------------------------------------------------------------------------------------
// The player itself, mounted on a few fake elements and a fake audio element that a test moves by hand, as the browser would.

/** An element with what the player asks of it. */
class Part extends FakeElement {
  textContent = "";
  value = "0";
  max = "100";
  readonly dataset: Record<string, string> = {};
  readonly all = new Map<string, Part[]>();
  constructor(document: FakeDocument, attributes: Readonly<Record<string, string>> = {}, parent?: FakeElement) {
    super(document, attributes, parent);
    for (const [name, value] of Object.entries(attributes)) if (name.startsWith("data-xpui-")) this.dataset[name.slice(10).replace(/-(\w)/g, (_, c: string) => c.toUpperCase()).replace(/^\w/, (c) => `xpui${c.toUpperCase()}`)] = value;
  }
  get parentNode(): FakeElement | undefined {
    return this.parent;
  }
  get valueAsNumber(): number {
    return Number(this.value);
  }
  /** Children by number, beside the parts that `querySelector` finds by their selector. */
  get kids(): FakeElement[] {
    return Object.keys(this.children).filter((name) => /^\d+$/.test(name)).map((name) => this.children[name]!);
  }
  get childElementCount(): number {
    return this.kids.length;
  }
  get lastElementChild(): FakeElement | undefined {
    return this.kids.at(-1);
  }
  /** Only the keyboard ring: it is there where the element has the focus and was not given it without the ring. */
  matches(selector = ""): boolean {
    return selector === ":focus-visible" && (this.ownerDocument as unknown as { activeElement: unknown }).activeElement === this && (this.focused as { focusVisible?: boolean } | undefined)?.focusVisible !== false;
  }
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.setAttribute(name, "");
    else this.removeAttribute(name);
  }
  querySelectorAll(selector: string): Part[] {
    return this.all.get(selector) ?? [];
  }
  appendChild(kid: Part): Part {
    this.children[`${this.childElementCount}`] = kid;
    kid.parent = this as FakeElement;
    return kid;
  }
  append(kid: Part): void {
    this.appendChild(kid);
  }
  remove(): void {
    const parent = this.parent;
    for (const [name, kid] of Object.entries(parent?.children ?? {})) if ((kid as unknown) === this) delete parent!.children[name];
    this.parent = undefined;
  }
  replaceChildren(): void {
    for (const name of Object.keys(this.children)) if (/^\d+$/.test(name)) delete this.children[name];
  }
  click(): void {
    this.dispatchEvent(new Event("click"));
  }
  /** The options of the last focus, to see that a press asks for no keyboard ring. */
  focused: unknown;
  blur(): void {
    const document = this.ownerDocument as unknown as { activeElement: unknown };
    if (document.activeElement === this) document.activeElement = null;
  }
  focus(options?: unknown): void {
    this.focused = options;
    (this.ownerDocument as unknown as { activeElement: unknown }).activeElement = this;
  }
  getBoundingClientRect(): { left: number; top: number; width: number; height: number } {
    return { left: 0, top: 0, width: 336, height: 136 };
  }
  get offsetWidth(): number {
    return 336;
  }
  get offsetHeight(): number {
    return 136;
  }
}

/** The browser's audio element, moved by the test: it loads and sounds only when the test says so. */
class Sound extends Part {
  paused = true;
  ended = false;
  duration = Number.NaN;
  readyState = 0;
  volume = 1;
  error: unknown = null;
  currentSrc = "notes.mp3";
  at = 0;
  /** What the page asked of it. */
  plays = 0;
  loads = 0;
  readonly seeks: number[] = [];
  get currentTime(): number {
    return this.at;
  }
  set currentTime(to: number) {
    this.seeks.push(to);
    this.at = to;
  }
  play(): Promise<void> {
    this.plays++;
    if (this.paused) {
      this.paused = false;
      this.dispatchEvent(new Event("play"));
    }
    return Promise.resolve();
  }
  pauses = 0;
  pause(): void {
    if (this.paused) return;
    this.pauses++;
    this.paused = true;
    this.dispatchEvent(new Event("pause"));
  }
  load(): void {
    this.loads++;
  }
  /** The file has come: it knows how long it is, and can sound. */
  arrives(seconds = 20): void {
    this.duration = seconds;
    this.readyState = 4;
    this.dispatchEvent(new Event("loadedmetadata"));
    if (!this.paused) this.dispatchEvent(new Event("playing"));
  }
  /** It sounds on, by `seconds`. */
  goes(seconds: number): void {
    this.at += seconds;
    this.dispatchEvent(new Event("timeupdate"));
  }
}

/** The fake element's style, as the page writes it. */
const css = (part: Part): Record<string, string> => part.style as unknown as Record<string, string>;
const pointer = (type: string, x: number, y = 60, more: Record<string, unknown> = {}): Event =>
  Object.assign(new Event(type, { cancelable: true }), { pointerId: 7, isPrimary: true, button: 0, pointerType: "mouse", clientX: x, clientY: y, ...more });
/** A key on one of the player's own elements. The fake page has no tree for it to bubble through, so the root hears it with its target. */
const key = (target: Part, name: string, more: Record<string, unknown> = {}): Event => {
  const event = Object.assign(new Event("keydown", { cancelable: true }), { key: name, repeat: false, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...more });
  Object.defineProperty(event, "target", { value: target });
  return event;
};

interface Player {
  readonly page: FakePage;
  readonly root: Part;
  readonly audio: Sound;
  readonly range: Part;
  readonly plate: Part;
  readonly button: Part;
  readonly view: EventTarget;
  readonly fetched: string[];
  /** Time goes on: timers, frames, and the clock the fade reads. */
  wait(ms: number): void;
  text(): string;
  again(): ReturnType<typeof mount>;
  copy: ReturnType<typeof mount>;
}

let now = 0;
function openPlayer({ listed = true }: { listed?: boolean } = {}): Player {
  const page = openPage();
  const document = page.html.ownerDocument as FakeDocument & Record<string, unknown>;
  const fetched: string[] = [];
  const view = document.defaultView as unknown as EventTarget & Record<string, unknown>;
  Object.assign(view, {
    devicePixelRatio: 1,
    fetch: (url: string) => (fetched.push(url), new Promise(() => {})),
    ResizeObserver: class {
      readonly told: (entries: { contentRect: { width: number; height: number } }[]) => void;
      constructor(told: (entries: { contentRect: { width: number; height: number } }[]) => void) {
        this.told = told;
      }
      observe(): void {
        this.told([{ contentRect: { width: 336, height: 136 } }]);
      }
      disconnect(): void {}
    },
  });
  const body = new Part(document, {}, page.html);
  Object.assign(document, { activeElement: null, body, createElement: () => new Part(document), createElementNS: () => new Part(document), querySelectorAll: () => [] });
  const root = new Part(document, { class: "xpui-audio-player", ...(listed && { "data-xpui-seconds": `${seconds}`, "data-xpui-shape": shape.join(" ") }) }, body);
  const part = (name: string, made: Part = new Part(document, {}, root)): Part => (root.children[`.xpui-audio-player__${name}`] = made);
  const audio = part("own", new Sound(document, {}, root)) as Sound;
  const range = part("range");
  range.value = "0";
  const plate = part("plate");
  const button = part("button");
  for (const name of ["played", "at", "left", "problem"]) part(name);
  button.all.set("[data-xpui-word]", ["again", "play", "load", "pause"].map((word) => new Part(document, { "data-xpui-word": word }, button)));
  root.all.set(".xpui-audio-player__drawing", [0, 1].map(() => {
    const svg = new Part(document, {}, root);
    svg.children["path"] = new Part(document, {}, svg);
    svg.children["svg"] = new Part(document, {}, svg);
    return svg;
  }));
  root.all.set(".xpui-audio-player__near", [new Part(document, {}, root), new Part(document, {}, root)]);
  const player: Player = {
    page, root, audio, range, plate, button, view, fetched,
    wait(ms) {
      for (let left = ms; left > 0; left -= 16) {
        const step = Math.min(16, left);
        now += step;
        mock.timers.tick(step);
        page.frames(1, step);
      }
    },
    text: () => `${(root.children[".xpui-audio-player__at"] as Part).textContent} ${(root.children[".xpui-audio-player__left"] as Part).textContent}`,
    again: () => (player.copy.destroy(), (player.copy = mount(asRoot(root)))),
    copy: mount(asRoot(root)),
  };
  return player;
}

describe("the player in a page", () => {
  beforeEach(() => {
    mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
    mock.method(performance, "now", () => now);
  });
  afterEach(() => {
    mock.timers.reset();
    mock.restoreAll();
  });

  test("nothing is asked for and nothing sounds before the first press, and the element says preload none", () => {
    const { audio, wait, fetched, range, root, copy } = openPlayer();
    wait(2000);
    range.focus();
    root.dispatchEvent(key(range, "ArrowRight"));
    wait(500);
    assert.equal(audio.plays + audio.loads + fetched.length, 0);
    assert.ok(audio.paused);
    copy.destroy();
    const text = render(piece, {}, "html");
    assert.match(text.match(/<audio[^>]*>/)![0], /preload="none"/);
  });

  test("Escape stops it, and so does leaving the page", () => {
    const { audio, button, range, root, view, wait } = openPlayer();
    button.dispatchEvent(new Event("click"));
    audio.arrives();
    wait(300);
    assert.equal(audio.paused, false);
    range.focus();
    root.dispatchEvent(key(range, "Escape"));
    assert.ok(audio.paused, "Escape");
    button.dispatchEvent(new Event("click"));
    wait(100);
    assert.equal(audio.paused, false);
    view.dispatchEvent(new Event("pagehide"));
    assert.ok(audio.paused, "pagehide");
  });

  test("a thumb that rests and then scrolls the page plays nothing, and the page may scroll", () => {
    const { audio, plate, wait, text } = openPlayer();
    plate.dispatchEvent(pointer("pointerdown", 150, 60, { pointerType: "touch" }));
    wait(200);
    const moves = [1, 2, 3, 4].map((i) => {
      plate.dispatchEvent(pointer("pointermove", 150 + i * 0.5, 60 - i * 12, { pointerType: "touch" }));
      const touch = new Event("touchmove", { cancelable: true });
      plate.dispatchEvent(touch);
      return touch.defaultPrevented;
    });
    assert.deepEqual(moves, [false, false, false, false], "the page scrolls");
    plate.dispatchEvent(pointer("pointerup", 152, 12, { pointerType: "touch" }));
    wait(300);
    assert.equal(audio.plays, 0);
    // a finger that rests and slides sideways still has the sound
    plate.dispatchEvent(pointer("pointerdown", 150, 60, { pointerType: "touch", pointerId: 8 }));
    wait(200);
    plate.dispatchEvent(pointer("pointermove", 170, 61, { pointerType: "touch", pointerId: 8 }));
    const touch = new Event("touchmove", { cancelable: true });
    plate.dispatchEvent(touch);
    assert.ok(touch.defaultPrevented, "sideways, the page stays");
    plate.dispatchEvent(pointer("pointerup", 170, 61, { pointerType: "touch", pointerId: 8 }));
    assert.equal(audio.plays, 0, "a sound that was not playing is moved, not played");
    assert.notEqual(text(), "0:00 −0:20");
  });

  test("a finger held still to aim keeps its press through a few pixels of drift", () => {
    const { audio, plate, root, wait, text } = openPlayer();
    plate.dispatchEvent(pointer("pointerdown", 150, 60, { pointerType: "touch" }));
    wait(400);
    assert.ok(root.hasAttribute("data-xpui-open"));
    plate.dispatchEvent(pointer("pointermove", 151, 64, { pointerType: "touch" }));
    plate.dispatchEvent(pointer("pointermove", 150, 69, { pointerType: "touch" }));
    plate.dispatchEvent(pointer("pointerup", 150, 69, { pointerType: "touch" }));
    assert.equal(audio.plays, 0, "a sound that was not playing is moved, not played");
    assert.ok(Math.abs(Number(text().slice(2, 4)) - 9) <= 1, `the place of the hand: ${text()}`);
  });

  test("a thumb that rests on a playing sound and scrolls on lets it play without a break", () => {
    const { audio, button, plate, wait } = openPlayer();
    button.dispatchEvent(new Event("click"));
    audio.arrives();
    wait(300);
    plate.dispatchEvent(pointer("pointerdown", 150, 60, { pointerType: "touch" }));
    wait(200);
    // as a real thumb does: a move each frame, from 200 ms on, past the moment a resting hand would open the sound
    for (let i = 1; i <= 10; i++) (plate.dispatchEvent(pointer("pointermove", 150, 60 - i * 4, { pointerType: "touch" })), wait(16));
    plate.dispatchEvent(pointer("pointercancel", 150, 12, { pointerType: "touch" }));
    wait(100);
    assert.equal(audio.pauses, 0);
    assert.equal(audio.paused, false);
  });

  test("a press on a sound that is not playing only moves the place: nothing loads, nothing sounds, and the button plays from there", () => {
    const { audio, button, plate, wait, text, fetched } = openPlayer();
    plate.dispatchEvent(pointer("pointerdown", 168, 60));
    plate.dispatchEvent(pointer("pointerup", 168, 60));
    wait(300);
    assert.equal(audio.plays + audio.loads + fetched.length, 0, "a press loads nothing and plays nothing");
    assert.equal(text(), "0:10 −0:10", "the place is shown");
    button.dispatchEvent(new Event("click"));
    wait(300);
    audio.arrives(); // the browser is sent to 0:10 now
    wait(64);
    assert.equal(audio.plays, 1);
    assert.ok(near(audio.currentTime, 10, 0.05), `from ${audio.currentTime}`);
    assert.equal(audio.volume, 0, "nothing sounds yet");
    audio.goes(0.05);
    wait(200);
    assert.equal(audio.volume, 1, "and it rises when it sounds");
  });

  test("scrubbing a sound that is paused, by a click, a drag or a finger, leaves it paused at the place of the hand", () => {
    const { audio, button, plate, root, wait, text } = openPlayer();
    button.dispatchEvent(new Event("click"));
    audio.arrives();
    wait(300);
    audio.goes(3);
    button.dispatchEvent(new Event("click"));
    wait(100);
    assert.ok(audio.paused);
    const plays = audio.plays;
    // a click
    plate.dispatchEvent(pointer("pointerdown", 168, 60));
    plate.dispatchEvent(pointer("pointerup", 168, 60));
    wait(100);
    assert.ok(audio.paused, "click");
    assert.ok(near(audio.currentTime, 10, 0.05), `click: ${audio.currentTime}`);
    // a drag, long enough to open the sound
    plate.dispatchEvent(pointer("pointerdown", 100, 60));
    wait(200);
    assert.ok(root.hasAttribute("data-xpui-open"));
    plate.dispatchEvent(pointer("pointermove", 250, 60));
    plate.dispatchEvent(pointer("pointerup", 250, 60));
    wait(100);
    assert.ok(audio.paused, "drag");
    assert.ok(audio.currentTime > 5 && audio.currentTime < 19 && Math.abs(audio.currentTime - 10) > 0.5, `drag: ${audio.currentTime}`);
    assert.equal(text().slice(0, 4), `0:${`${Math.floor(audio.currentTime)}`.padStart(2, "0")}`);
    // a finger
    plate.dispatchEvent(pointer("pointerdown", 100, 60, { pointerType: "touch", pointerId: 9 }));
    wait(200);
    plate.dispatchEvent(pointer("pointermove", 120, 60, { pointerType: "touch", pointerId: 9 }));
    plate.dispatchEvent(pointer("pointerup", 120, 60, { pointerType: "touch", pointerId: 9 }));
    wait(100);
    assert.ok(audio.paused, "finger");
    assert.equal(audio.plays, plays, "nothing was played by any of them");
  });

  test("scrubbing a sound that plays keeps it playing, from the place of the hand", () => {
    const { audio, button, plate, wait } = openPlayer();
    button.dispatchEvent(new Event("click"));
    audio.arrives();
    wait(300);
    plate.dispatchEvent(pointer("pointerdown", 100, 60));
    wait(200);
    plate.dispatchEvent(pointer("pointermove", 250, 60));
    plate.dispatchEvent(pointer("pointerup", 250, 60));
    wait(100);
    assert.equal(audio.paused, false, "a drag");
    assert.ok(audio.currentTime > 5 && audio.currentTime < 19, `drag: ${audio.currentTime}`);
    plate.dispatchEvent(pointer("pointerdown", 40, 60));
    plate.dispatchEvent(pointer("pointerup", 40, 60));
    wait(100);
    assert.equal(audio.paused, false, "a click");
    assert.ok(audio.currentTime < 3, `click: ${audio.currentTime}`);
  });

  test("keys move a paused sound without playing it, and a playing one goes on", () => {
    const { audio, button, range, root, wait } = openPlayer();
    button.dispatchEvent(new Event("click"));
    audio.arrives();
    wait(300);
    button.dispatchEvent(new Event("click"));
    wait(100);
    const plays = audio.plays;
    range.focus();
    const at = audio.currentTime;
    root.dispatchEvent(key(range, "ArrowRight"));
    root.dispatchEvent(key(range, "End"));
    root.dispatchEvent(key(range, "Home"));
    wait(100);
    assert.ok(audio.paused);
    assert.equal(audio.plays, plays);
    assert.ok(at >= 0);
    button.dispatchEvent(new Event("click"));
    wait(100);
    root.dispatchEvent(key(range, "ArrowRight"));
    assert.equal(audio.paused, false);
  });

  test("an arrow goes 1 second on the 20 second sound, Shift with it 5, Page Up and Down 30, and a length unknown moves nothing", () => {
    const { audio, button, range, root, wait } = openPlayer();
    button.dispatchEvent(new Event("click"));
    audio.arrives();
    wait(300);
    button.dispatchEvent(new Event("click"));
    audio.at = 10;
    wait(100);
    range.focus();
    const from = (name: string, more: Record<string, unknown> = {}): number => {
      audio.at = 10;
      wait(50);
      const event = key(range, name, more);
      root.dispatchEvent(event);
      assert.ok(event.defaultPrevented, name);
      return audio.currentTime;
    };
    assert.equal(from("ArrowRight"), 11);
    assert.equal(from("ArrowLeft"), 9);
    assert.equal(from("ArrowUp"), 11);
    assert.equal(from("ArrowDown"), 9);
    assert.equal(from("ArrowRight", { shiftKey: true }), 15);
    assert.equal(from("ArrowLeft", { shiftKey: true }), 5);
    assert.ok(from("PageUp") >= 19.9, "Page Up goes 30, to the end");
    assert.equal(from("PageDown"), 0);
    assert.equal(from("Home"), 0);
    assert.ok(from("End") >= 19.9);
  });

  test("at 0:00 and at rest nothing is played: the block of the colour is empty, and it grows by exactly the share played", () => {
    const { audio, button, plate, range, root, wait, copy } = openPlayer();
    const played = root.children[".xpui-audio-player__played"] as Part;
    const [rest, block] = root.all.get(".xpui-audio-player__drawing")!;
    // the shape starts 8 px in, on both layers: the block starts there too, and the shape in it
    assert.equal(css(played).left, "8px");
    assert.equal(css(rest!).left, "8px");
    assert.equal(css(block!).left, "0px", "the shape in the block starts where the block does");
    assert.equal(css(played).width, "0px", "at rest");
    plate.dispatchEvent(pointer("pointerdown", 8, 60)); // at the very start of the shape
    plate.dispatchEvent(pointer("pointerup", 8, 60));
    wait(100);
    assert.equal(css(played).width, "0px", "a press at 0:00");
    copy.seek(10);
    wait(50);
    assert.equal(css(played).width, "160px", "half of the 320 px of the shape");
    copy.seek(20);
    wait(50);
    assert.equal(css(played).width, "320px", "all of it");
    copy.seek(0);
    wait(50);
    assert.equal(css(played).width, "0px", "back at 0:00");
    button.dispatchEvent(new Event("click"));
    audio.arrives();
    wait(300);
    button.dispatchEvent(new Event("click"));
    range.focus();
    root.dispatchEvent(key(range, "Home"));
    wait(50);
    assert.equal(css(played).width, "0px", "Home");
  });

  test("guards the listener: a press on the bar keeps the focus on the slider, without the keyboard ring, and the browser's own focus move after it is cancelled (the fake page cannot model that move)", () => {
    const { plate, range, page } = openPlayer();
    const document = page.html.ownerDocument as unknown as { activeElement: unknown };
    // the bar is under the pointer, the slider on it ignores the pointer: left alone, the browser would move the focus to whatever is focusable around
    for (const pointerType of ["mouse", "touch"]) {
      document.activeElement = null;
      plate.dispatchEvent(pointer("pointerdown", 168, 60, { pointerType }));
      plate.dispatchEvent(pointer("pointerup", 168, 60, { pointerType }));
      const follows = Object.assign(new Event("mousedown", { cancelable: true }), { button: 0 });
      plate.dispatchEvent(follows);
      assert.ok(follows.defaultPrevented, `${pointerType}: the mouse press that follows may not take the focus`);
      assert.equal(document.activeElement, range, `${pointerType}: the slider has the focus after the press`);
      assert.equal((range.focused as { focusVisible?: boolean }).focusVisible, false, `${pointerType}: a press shows no keyboard ring`);
    }
    // another button is the browser's (the menu)
    const other = Object.assign(new Event("mousedown", { cancelable: true }), { button: 2 });
    plate.dispatchEvent(other);
    assert.ok(!other.defaultPrevented);
  });

  test("a finger: held with jitter it opens, a slow scroll lets go, a tap on the playing sound comes in softly", () => {
    const { audio, button, plate, root, wait } = openPlayer();
    const finger = (type: string, x: number, y: number, id: number): boolean => {
      plate.dispatchEvent(pointer(type, x, y, { pointerType: "touch", pointerId: id }));
      const touch = new Event("touchmove", { cancelable: true });
      if (type === "pointermove") plate.dispatchEvent(touch);
      return touch.defaultPrevented;
    };
    // held, drifting 5 px, then a pixel of jitter each frame: it rests, so it opens
    finger("pointerdown", 150, 60, 1);
    wait(110);
    finger("pointermove", 150, 65, 1);
    for (let i = 0; i < 30; i++) (finger("pointermove", 150 + (i % 2), 65 + (i % 3 === 0 ? 1 : 0), 1), wait(16));
    assert.ok(root.hasAttribute("data-xpui-open"), "the jittering finger opens the sound");
    finger("pointerup", 151, 65, 1);
    assert.equal(audio.plays, 0, "a sound that does not play is moved, not played");
    button.dispatchEvent(new Event("click"));
    assert.equal(audio.plays, 1);
    audio.arrives();
    audio.goes(0.1);
    wait(300);
    assert.equal(audio.volume, 1);
    // a thumb that rests and starts a slow scroll lets go, and the sound plays on
    finger("pointerdown", 150, 90, 2);
    wait(150);
    const prevented = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => (wait(16), finger("pointermove", 150, 90 - i * 3, 2)));
    finger("pointercancel", 150, 66, 2);
    assert.deepEqual(prevented, prevented.map(() => false), "the page scrolls");
    assert.equal(audio.pauses, 0);
    assert.ok(!root.hasAttribute("data-xpui-open"));
    // a tap on the playing sound: from silence, softly, like a mouse
    finger("pointerdown", 250, 60, 3);
    wait(40);
    finger("pointerup", 250, 60, 3);
    assert.equal(audio.volume, 0, "silent at the jump");
    audio.goes(0.05);
    wait(32);
    assert.ok(audio.volume > 0 && audio.volume < 0.5, `rises: ${audio.volume}`);
    wait(250);
    assert.equal(audio.volume, 1);
    void button;
  });

  test("while it plays the slider's value and its spoken text go on together, a second at a time", () => {
    const { audio, range, root, wait } = openPlayer();
    range.focus();
    root.dispatchEvent(key(range, " "));
    audio.arrives();
    for (let i = 0; i < 17; i++) (audio.goes(0.25), wait(250));
    assert.equal(range.value, "4");
    assert.equal(range.getAttribute("aria-valuetext"), "0:04 of 0:20");
  });

  test("it comes in softly from when it really sounds, also when the file takes a while", () => {
    const { audio, button, wait } = openPlayer();
    button.dispatchEvent(new Event("click"));
    wait(700); // the file is on its way
    assert.equal(audio.volume, 0, "silent while nothing sounds");
    audio.arrives();
    audio.goes(0.05);
    wait(32);
    assert.ok(audio.volume > 0 && audio.volume < 0.5, `rises: ${audio.volume}`);
    wait(200);
    assert.equal(audio.volume, 1);
  });

  test("after a press on the shape the first key brings the keyboard ring to the slider, and a press alone shows none", () => {
    const { audio, button, plate, range, root, wait } = openPlayer();
    button.dispatchEvent(new Event("click"));
    audio.arrives();
    wait(300);
    plate.dispatchEvent(pointer("pointerdown", 168, 60));
    plate.dispatchEvent(pointer("pointerup", 168, 60));
    assert.ok(!range.matches(":focus-visible"), "a press alone shows no ring");
    root.dispatchEvent(key(range, "a"));
    assert.ok(!range.matches(":focus-visible"), "a key that is none of the player's");
    root.dispatchEvent(key(range, "ArrowRight"));
    assert.ok(range.matches(":focus-visible"), "an arrow brings it");
    // and again after the next press: the same
    plate.dispatchEvent(pointer("pointerdown", 100, 60));
    plate.dispatchEvent(pointer("pointerup", 100, 60));
    assert.ok(!range.matches(":focus-visible"));
    root.dispatchEvent(key(range, "Home"));
    assert.ok(range.matches(":focus-visible"), "Home");
    plate.dispatchEvent(pointer("pointerdown", 100, 60));
    plate.dispatchEvent(pointer("pointerup", 100, 60));
    root.dispatchEvent(key(range, " "));
    assert.ok(range.matches(":focus-visible"), "Space");
  });

  test("Escape in the middle of a drag puts the sound back, and the click that ends the press does not move it again", () => {
    const { audio, button, plate, range, root, wait } = openPlayer();
    button.dispatchEvent(new Event("click"));
    audio.arrives();
    wait(300);
    audio.at = 3;
    button.dispatchEvent(new Event("click"));
    wait(100);
    assert.ok(audio.paused);
    plate.dispatchEvent(pointer("pointerdown", 88, 60)); // 25%
    plate.dispatchEvent(pointer("pointermove", 248, 60)); // 75%
    root.dispatchEvent(key(range, "Escape"));
    plate.dispatchEvent(pointer("pointerup", 248, 60));
    plate.dispatchEvent(Object.assign(new Event("click", { cancelable: true }), { detail: 1, clientX: 248, clientY: 60 }));
    wait(100);
    assert.ok(audio.paused);
    assert.ok(near(audio.currentTime, 3, 0.05), `back at 3 s: ${audio.currentTime}`);
  });

  test("a screen reader's step on the slider goes from where the sound is, also while it plays", () => {
    const { audio, button, range, wait } = openPlayer();
    range.focus();
    button.dispatchEvent(new Event("click"));
    audio.arrives();
    for (let i = 0; i < 13; i++) (audio.goes(0.25), wait(250));
    const at = audio.currentTime;
    range.value = `${Number(range.value) + 1}`;
    range.dispatchEvent(new Event("input"));
    assert.ok(Math.abs(audio.currentTime - (at + 1)) < 0.6, `from ${at} to ${audio.currentTime}`);
  });

  test("without a list, mounted again after destroy, it still knows its length", () => {
    const player = openPlayer({ listed: false });
    player.button.dispatchEvent(new Event("click"));
    player.audio.arrives();
    player.wait(100);
    player.button.dispatchEvent(new Event("click"));
    player.again();
    player.wait(50);
    assert.equal(player.range.max, "20");
    assert.match(player.text(), /^0:\d\d −0:\d\d$/);
  });

  test("without a list, a key before the first press moves nothing, not even the browser's own slider", () => {
    const { range, root, audio } = openPlayer({ listed: false });
    range.focus();
    const right = key(range, "ArrowRight");
    root.dispatchEvent(right);
    assert.ok(right.defaultPrevented);
    range.value = "1";
    range.dispatchEvent(new Event("input"));
    audio.arrives();
    assert.equal(audio.seeks.filter((to) => to > 0).length, 0);
  });
});
