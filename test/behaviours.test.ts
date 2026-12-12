import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { transform } from "esbuild";
import { createSprings, millisecondsOf } from "../src/behaviours/springs.ts";
import { onTouch } from "../src/behaviours/touch.ts";
import { createMount } from "../src/core/runtime/index.ts";
import { springs as tokens, times, tokensCss } from "../src/tokens/index.ts";
import { readCss } from "../scripts/lint/css.ts";
import { asRoot, FakeElement, openPage, type FakePage } from "./support/page.ts";

let page: FakePage;
beforeEach(() => void (page = openPage()));

type Drawn = { readonly slice: number; readonly gap: number };
function sprung() {
  const drawn: Drawn[] = [];
  const copy = createMount({}, (context) => createSprings(context, { slice: 0, gap: 0 }, (now) => drawn.push({ ...now })))(asRoot(page.add()));
  return { drawn, copy, last: () => drawn.at(-1)! };
}

test("several values move on one ticker, which stops when the last of them is there", () => {
  const { copy, drawn, last } = sprung();
  copy.to({ slice: 10 }, tokens.touch);
  copy.to({ gap: 3 }, tokens.track);
  assert.equal(page.waiting(), 1);
  page.frames(1);
  assert.equal(drawn.length, 1);
  page.frames(60);
  assert.deepEqual(last(), { slice: 10, gap: 3 });
  assert.equal(page.waiting(), 0);
});

test("interrupted halfway it carries on from where it is, at the speed it has, and never jumps", () => {
  const { copy, drawn, last } = sprung();
  copy.to({ slice: 100 }, tokens.touch);
  page.frames(3);
  const before = last().slice;
  copy.to({ slice: 0 }, tokens.touch);
  page.frames(1);
  assert.ok(last().slice > before, "it still runs on for a moment");
  page.frames(60);
  const steps = drawn.map(({ slice }, i) => Math.abs(slice - (drawn[i - 1]?.slice ?? 0)));
  assert.ok(Math.max(...steps) < 30, `${Math.max(...steps)}`);
  assert.equal(last().slice, 0);
});

test("a value that is left out keeps its own way", () => {
  const { copy, last } = sprung();
  copy.to({ slice: 10, gap: 3 }, tokens.share);
  page.frames(5);
  copy.to({ gap: 0 }, tokens.touch);
  page.frames(120);
  assert.deepEqual(last(), { slice: 10, gap: 0 });
});

test("a value can be put somewhere without a movement, and leaves from there", () => {
  const { copy, last } = sprung();
  copy.to({ slice: 10 }, tokens.touch);
  page.frames(2);
  copy.set({ slice: 50 });
  assert.equal(last().slice, 50);
  page.frames(2);
  assert.equal(copy.now.slice, 50);
  copy.to({ slice: 60 }, tokens.touch);
  page.frames(1);
  assert.ok(last().slice > 50 && last().slice < 60);
});

test("asked for less movement, everything lands at once, also what was under way", () => {
  const { copy, last } = sprung();
  copy.to({ slice: 10 }, tokens.breathe);
  page.frames(2);
  page.prefersReduced(true);
  assert.equal(last().slice, 10);
  copy.to({ slice: 4 }, tokens.breathe);
  assert.equal(last().slice, 4);
  page.frames(2);
  assert.equal(page.waiting(), 0);
});

test("a page that slows its time tokens slows the springs", () => {
  const after = (time: string): number => {
    const root = page.add();
    const view = { ...root.ownerDocument.defaultView!, getComputedStyle: () => ({ getPropertyValue: () => time }) };
    root.ownerDocument = { ...root.ownerDocument, defaultView: view };
    const copy = createMount({}, (context) => createSprings(context, { slice: 0 }, () => {}))(asRoot(root));
    copy.to({ slice: 10 }, tokens.touch);
    page.frames(3);
    return copy.now.slice;
  };
  assert.ok(after("400ms") < after("200ms"));
  assert.ok(after("100ms") > after("200ms"));
  for (const same of ["", " .2s", "0.2s", "calc(200ms + 50ms)"]) assert.equal(after(same), after("200ms"), same);
  assert.equal(after("calc(.2s * 2)"), after("400ms"));
  for (const none of ["0s", "0ms", "0.01ms"]) assert.equal(after(none), 10, none);
});

test("a time token is read in whatever spelling a build tool left it", () => {
  // each of these came out of esbuild or Lightning CSS
  const spellings: Readonly<Record<string, number | undefined>> = {
    "200ms": 200, " .2s": 200, ".2s ": 200, "0.2s": 200, "90ms": 90, "1.029s": 1029, "1e3ms": 1000, ".01ms": 0.01, "0s": 0, "0ms": 0,
    "calc(.2s * 2)": 400, "calc(2 * .2s)": 400, "calc(.2s/2)": 100, "calc( 200ms * .5 * 3 )": 300,
    "": undefined, "200": undefined, "12px": undefined, "-1s": undefined, "calc(.2s + 50ms)": undefined, "calc(.2s * .2s)": undefined, "calc(.2s / 0)": undefined, "calc(.2s*var(--k))": undefined,
  };
  for (const [text, ms] of Object.entries(spellings)) {
    const read = millisecondsOf(text);
    if (ms === undefined) assert.equal(read, undefined, text);
    else assert.ok(read !== undefined && Math.abs(read - ms) < 1e-9, `${text} is ${read}`);
  }
});

test("the token stylesheet says the same times after it has been minified", async () => {
  const timesIn = (css: string): string[] =>
    readCss(css).declarations.filter(({ property }) => /^--xpui-(?:time-|spring-.*-duration$)/.test(property)).map(({ property, value }) => `${property} ${millisecondsOf(value)?.toFixed(2)}`);
  const { code } = await transform(tokensCss(), { loader: "css", minify: true });
  assert.match(code, /--xpui-time-micro: ?\.2s/);
  const written = timesIn(tokensCss());
  assert.ok(written.length >= 2 * Object.keys(times).length && !written.some((line) => line.endsWith("undefined")));
  assert.deepEqual([...new Set(timesIn(code))].sort(), [...new Set(written)].sort());
});

test("destroy stops the ticker", () => {
  const { copy, drawn } = sprung();
  copy.to({ slice: 10 }, tokens.touch);
  page.frames(1);
  copy.destroy();
  page.frames(5);
  assert.equal(drawn.length, 1);
  assert.equal(page.waiting(), 0);
});

/** A button on a page that passes on what happens anywhere, and what it was told. */
function touched(keys?: readonly string[]) {
  const own = Object.assign(new EventTarget(), page.html.ownerDocument);
  const root = Object.assign(new FakeElement(own, {}, page.html), { ring: false, matches: () => root.ring });
  const told: string[] = [];
  const life = new AbortController();
  onTouch(
    asRoot(root),
    life.signal,
    {
      near: (on) => told.push(on ? "near" : "far"),
      press: (at) => told.push(at ? `down ${at.clientX}` : "down"),
      drag: (at) => told.push(`drag ${at.clientX}`),
      release: (done) => told.push(done ? "up" : "off"),
    },
    keys,
  );
  const send = (on: EventTarget, type: string, more: object): void => void on.dispatchEvent(Object.assign(new Event(type), more));
  const pointer = (type: string, clientX = 0, more: object = {}): void =>
    send(type === "pointerup" || type === "pointercancel" ? own : root, type, { pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, clientX, clientY: 0, ...more });
  const key = (type: "keydown" | "keyup", name: string, repeat = false): void => {
    const event = Object.assign(new Event(type), { key: name, repeat });
    (type === "keyup" ? own : root).dispatchEvent(event);
  };
  return { root, told, life, send, pointer, key };
}

test("a press is told with its place, and let go on it counts", () => {
  const { told, pointer } = touched();
  for (const [type, x] of [["pointerenter", 0], ["pointerdown", 5], ["pointermove", 6], ["pointerup", 6], ["pointerleave", 0]] as const) pointer(type, x);
  assert.deepEqual(told, ["near", "down 5", "drag 6", "up", "far"]);
});

test("sliding off takes it back, and sliding on again presses it again", () => {
  const { told, pointer } = touched();
  for (const type of ["pointerenter", "pointerdown", "pointerleave", "pointerenter", "pointerleave"]) pointer(type);
  pointer("pointerup");
  pointer("pointerenter");
  assert.deepEqual(told, ["near", "down 0", "off", "far", "down 0", "near", "off", "far", "near"]);
});

test("a finger has no hover, and a scroll takes its press back", () => {
  const { told, pointer } = touched();
  for (const type of ["pointerenter", "pointerdown", "pointercancel"]) pointer(type, 0, { pointerType: "touch" });
  assert.deepEqual(told, ["down 0", "off"]);
});

test("a second finger and the right button are not a press", () => {
  const { told, pointer } = touched();
  pointer("pointerdown", 0, { isPrimary: false });
  pointer("pointerdown", 0, { button: 2 });
  assert.deepEqual(told, []);
});

test("the keyboard presses without a place, once however long it is held, and only with its own keys", () => {
  const { told, key } = touched(["Enter"]);
  key("keydown", "Enter");
  key("keydown", "Enter", true);
  key("keyup", "Enter");
  key("keydown", " ");
  assert.deepEqual(told, ["down", "up"]);
});

test("the keyboard's focus is as near as a pointer, and a mouse's focus is not", () => {
  const { root, told, send } = touched();
  send(root, "focus", {});
  send(root, "blur", {});
  root.ring = true;
  send(root, "focus", {});
  send(root, "blur", {});
  assert.deepEqual(told, ["near", "far"]);
});

test("it stops watching when the piece ends, on the page as well", () => {
  const { told, life, pointer } = touched();
  pointer("pointerdown");
  life.abort();
  pointer("pointerup");
  pointer("pointerdown");
  assert.deepEqual(told, ["down 0"]);
});
