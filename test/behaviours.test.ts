import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { transform } from "esbuild";
import { createLight } from "../src/behaviours/light.ts";
import { pointIn } from "../src/behaviours/point.ts";
import { createSprings, millisecondsOf } from "../src/behaviours/springs.ts";
import { FINGER_MS, onTouch, SEEN_MS } from "../src/behaviours/touch.ts";
import { createMount, watchPage } from "../src/core/runtime/index.ts";
import { LANDS_PX } from "../src/core/spring.ts";
import { springs as tokens, times, tokensCss } from "../src/tokens/index.ts";
import { readCss } from "../scripts/lint/css.ts";
import { asRoot, FakeElement, openPage, type FakePage } from "./support/page.ts";

let page: FakePage;
let clock = 0;
beforeEach(() => {
  page = openPage();
  clock = 0;
  mock.timers.enable({ apis: ["setTimeout"] });
  mock.method(performance, "now", () => clock);
});
afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});
/** Time goes by, for the timers and for the clock they are measured with. */
function wait(ms: number): void {
  clock += ms;
  mock.timers.tick(ms);
}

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

test("told how many pixels its way is, its last step is under one pixel, however long the way", () => {
  for (const spring of [tokens.sheet, tokens.turn, tokens.settle, tokens.glide]) {
    for (const way of [40, 656, 2400]) {
      const { copy, drawn } = sprung();
      copy.to({ slice: 1 }, spring, { slice: way });
      page.frames(240);
      const left = drawn.map(({ slice }) => Math.abs(1 - slice) * way);
      assert.equal(left.at(-1), 0);
      assert.ok(left.at(-2)! < 2 * LANDS_PX, `${left.at(-2)}px of ${way}px set in one frame`);
      assert.equal(page.waiting(), 0);
    }
  }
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

test("an error as a movement starts is told once, and the next movement arrives", () => {
  const root = page.add();
  let broken = true;
  const fail = (): never => {
    throw new Error("not today");
  };
  const view = { ...root.ownerDocument.defaultView!, getComputedStyle: () => (broken ? fail() : { getPropertyValue: () => "200ms" }) };
  root.ownerDocument = { ...root.ownerDocument, defaultView: view };
  const styled = createMount({}, (context) => createSprings(context, { slice: 0 }, () => {}))(asRoot(root));
  assert.throws(() => styled.to({ slice: 10 }, tokens.touch), /not today/, "the page's speed can't be read");
  broken = false;
  styled.to({ slice: 10 }, tokens.touch);
  page.frames(200);
  assert.equal(styled.now.slice, 10);

  const frame = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = fail;
  assert.throws(() => styled.to({ slice: 0 }, tokens.touch), /not today/, "no frame can be asked for");
  globalThis.requestAnimationFrame = frame;
  styled.to({ slice: 0 }, tokens.touch);
  page.frames(200);
  assert.deepEqual([styled.now.slice, page.waiting()], [0, 0]);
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

test("a value that is no number is left out, and nothing runs on because of it", () => {
  const { copy, last } = sprung();
  copy.to({ slice: 0 / 0, gap: 3 }, tokens.touch);
  copy.to({ slice: 1 / 0 }, tokens.touch);
  page.frames(60);
  assert.deepEqual([last(), page.waiting()], [{ slice: 0, gap: 3 }, 0]);
  copy.set({ slice: NaN, gap: 1 });
  assert.deepEqual(last(), { slice: 0, gap: 1 });
});

test("a start that is no number is 0, and one drawing that fails does not stop the next", () => {
  page.prefersReduced(true);
  let fails = true;
  const drawn: number[] = [];
  const copy = createMount({}, (context) =>
    createSprings(context, { slice: 0 / 0 }, ({ slice }) => {
      if (fails) throw new Error("once");
      drawn.push(slice);
    }),
  )(asRoot(page.add()));
  assert.equal(copy.now.slice, 0);
  assert.throws(() => copy.to({ slice: 5 }, tokens.touch), /once/);
  fails = false;
  copy.to({ slice: 10 }, tokens.touch);
  assert.deepEqual(drawn, [10]);
});

test("a movement that turns round where it arrives ends when less movement is asked for", () => {
  page.prefersReduced(true);
  let drawn = 0;
  const copy = createMount({}, (context) => {
    const turning = createSprings(context, { slice: 0 }, (now) => {
      drawn++;
      turning.to({ slice: now.slice === 10 ? 4 : 10 }, tokens.breathe);
    });
    return turning;
  })(asRoot(page.add()));
  copy.to({ slice: 10 }, tokens.breathe);
  assert.equal(drawn, 2);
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
  const root = Object.assign(new FakeElement(own, {}, page.html), { ring: false, matches: (selector: string): boolean => (selector === ":focus-visible" ? root.ring : root.hasAttribute("disabled")) });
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
    send(type === "pointerup" || type === "pointercancel" ? own : root, type, { pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1, clientX, clientY: 0, ...more });
  const key = (type: "keydown" | "keyup", name: string, repeat = false): void => {
    const event = Object.assign(new Event(type), { key: name, repeat });
    (type === "keyup" ? own : root).dispatchEvent(event);
  };
  return { root, told, life, send, pointer, key };
}

test("a press is told with its place, and let go on it counts", () => {
  const { told, pointer } = touched();
  for (const [type, x] of [["pointerenter", 0], ["pointerdown", 5], ["pointermove", 6]] as const) pointer(type, x);
  wait(SEEN_MS);
  pointer("pointerup", 6);
  pointer("pointerleave");
  assert.deepEqual(told, ["near", "down 5", "drag 6", "up", "far"]);
});

test("sliding off takes it back, and sliding on again presses it again", () => {
  const { told, pointer } = touched();
  for (const type of ["pointerenter", "pointerdown", "pointerleave", "pointerenter", "pointerleave"]) pointer(type);
  pointer("pointerup");
  pointer("pointerenter", 0, { buttons: 0 });
  assert.deepEqual(told, ["near", "down 0", "off", "far", "down 0", "near", "off", "far", "near"]);
});

test("a finger has no hover, and a scroll takes its press back", () => {
  const { told, pointer } = touched();
  for (const type of ["pointerenter", "pointerdown"]) pointer(type, 0, { pointerType: "touch" });
  assert.deepEqual(told, []);
  wait(FINGER_MS);
  assert.deepEqual(told, ["down 0"]);
  pointer("pointercancel", 0, { pointerType: "touch" });
  assert.deepEqual(told, ["down 0", "off"]);
});

test("a finger that flicks the page, or leaves at once, is never told, and neither is one still waiting when the piece ends", () => {
  const finger = { pointerType: "touch" };
  for (const end of ["pointercancel", "pointerleave", "dragstart"]) {
    const { root, told, pointer, send } = touched();
    pointer("pointerdown", 0, finger);
    wait(FINGER_MS - 20);
    pointer("pointermove", 4, finger);
    if (end === "dragstart") send(root, end, {});
    else pointer(end, 4, finger);
    wait(SEEN_MS * 2);
    assert.deepEqual(told, [], end);
  }
  const { told, life, pointer } = touched();
  pointer("pointerdown", 0, finger);
  life.abort();
  wait(FINGER_MS);
  assert.deepEqual(told, []);
});

test("a finger that stays goes down where it is by then, and mouse and pen go down at once", () => {
  const { told, pointer } = touched();
  pointer("pointerdown", 1, { pointerType: "touch" });
  pointer("pointermove", 3, { pointerType: "touch" });
  wait(FINGER_MS);
  pointer("pointermove", 4, { pointerType: "touch" });
  assert.deepEqual(told, ["down 3", "drag 4"]);
  for (const pointerType of ["mouse", "pen"]) {
    const { told, pointer } = touched();
    pointer("pointerdown", 1, { pointerType });
    assert.deepEqual(told, ["down 1"], pointerType);
  }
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
  wait(SEEN_MS);
  key("keyup", "Enter");
  key("keydown", " ");
  assert.deepEqual(told, ["down", "up"]);
});

test("the keyboard's focus is as near as a pointer, and a mouse's focus is not", () => {
  const { root, told, send } = touched();
  send(root, "focusin", {});
  send(root, "blur", {});
  root.ring = true;
  send(root, "focusin", {});
  send(root, "blur", {});
  assert.deepEqual(told, ["near", "far"]);
  const inside = new Event("focusin");
  Object.defineProperty(inside, "target", { value: page.add() });
  root.dispatchEvent(inside);
  assert.deepEqual(told, ["near", "far"]);
});

test("a key that nobody counts, after a press, is no keyboard: no ring and not near. Tab is both", () => {
  const { root, told, send } = touched();
  const own = root.ownerDocument as unknown as Document;
  const above = new FakeElement(root.ownerDocument, {}, page.html);
  Object.assign(root, { parent: above, parentElement: above });
  /** What is seen: the browser lights it, and the stylesheet takes it away in anything that has the mark. */
  const hasRing = (): boolean => {
    for (let at: FakeElement | undefined = root; at; at = at.parent) if (at.hasAttribute("data-xpui-hand")) return false;
    return root.ring;
  };
  /** The page hears it before the piece does, as in a browser. */
  const tell = (type: string, more: object = {}): void => {
    for (const on of [own, root]) send(on, type, { composedPath: () => [root], ...more });
  };
  const arrive = (): void => (send(root, "focus", {}), tell("focusin")); // `focus` comes first, and the page knows only with the second
  const end = watchPage(own);
  send(own, "pointerdown", { composedPath: () => [root] });
  root.ring = true; // so says the browser, when a script gives the focus on
  arrive();
  assert.deepEqual([hasRing(), told], [false, []]);
  const keys = { ctrlKey: false, metaKey: false, altKey: false };
  for (const key of ["Shift", "F5", "a"]) {
    tell("keydown", { key, ...keys });
    assert.ok(!hasRing(), key);
  }
  tell("keydown", { key: "Escape", ...keys });
  send(root, "blur", {});
  arrive(); // given back by a script
  assert.deepEqual([hasRing(), told], [false, []]);
  tell("keydown", { key: "Tab", ...keys });
  send(root, "blur", {});
  arrive();
  assert.deepEqual([hasRing(), told], [true, ["near"]]);
  end();
});

test("it stops watching when the piece ends, on the page as well", () => {
  const { told, life, pointer } = touched();
  pointer("pointerdown");
  life.abort();
  pointer("pointerup");
  pointer("pointerdown");
  assert.deepEqual(told, ["down 0"]);
});

test("a short tap is told as let go once it has been seen, however the pointer leaves", () => {
  const { told, pointer } = touched();
  const finger = { pointerType: "touch" };
  pointer("pointerenter", 0, finger);
  pointer("pointerdown", 0, finger);
  wait(20);
  assert.deepEqual(told, []);
  for (const type of ["pointerup", "pointerleave"]) pointer(type, 0, finger);
  wait(SEEN_MS - 1);
  assert.deepEqual(told, ["down 0"]);
  wait(1);
  assert.deepEqual(told, ["down 0", "up"]);
});

test("a mouse that clicks and leaves at once is far away only after the click was seen", () => {
  const { told, pointer } = touched();
  for (const type of ["pointerenter", "pointerdown", "pointerup", "pointerleave"]) pointer(type);
  assert.deepEqual(told, ["near", "down 0"]);
  wait(SEEN_MS);
  assert.deepEqual(told, ["near", "down 0", "up", "far"]);
});

test("a second tap ends the first before it begins, and a piece that ends is told nothing more", () => {
  const { told, life, pointer } = touched();
  for (const type of ["pointerdown", "pointerup", "pointerdown", "pointerup"]) pointer(type);
  assert.deepEqual(told, ["down 0", "up", "down 0"]);
  life.abort();
  wait(SEEN_MS);
  assert.equal(told.length, 3);
});

test("only the pointer that went down ends the press, and the keyboard holds its own", () => {
  const { told, pointer, key } = touched();
  pointer("pointerdown");
  pointer("pointerleave", 0, { pointerId: 2 });
  assert.deepEqual(told, ["down 0"]);
  pointer("pointercancel");
  key("keydown", " ");
  pointer("pointerenter");
  pointer("pointerleave");
  assert.deepEqual(told, ["down 0", "off", "down", "near", "far"]);
});

test("a press that came up unheard is not taken up again by a pointer with no button down", () => {
  const { told, pointer } = touched();
  for (const type of ["pointerdown", "pointerleave"]) pointer(type);
  pointer("pointerenter", 0, { buttons: 0 });
  pointer("pointerenter");
  assert.deepEqual(told, ["down 0", "off", "near"]);
});

test("a press whose end never comes is over with the next thing heard of that pointer, and the next press is told", () => {
  for (const [what, hear] of [
    ["moved with no button down", (pointer) => pointer("pointermove", 0, { buttons: 0 })],
    ["entered with no button down", (pointer) => pointer("pointerenter", 0, { buttons: 0 })],
    ["dragged away as a link", (_, drag) => drag("dragstart")],
    ["dropped", (_, drag) => drag("dragend")],
  ] as [string, (pointer: ReturnType<typeof touched>["pointer"], drag: (type: string) => void) => void][]) {
    const { root, told, pointer, send } = touched();
    pointer("pointerdown");
    hear(pointer, (type) => send(root, type, {}));
    assert.deepEqual(told.filter((word) => word !== "near"), ["down 0", "off"], what);
    pointer("pointerdown", 7);
    assert.equal(told.at(-1), "down 7", what);
  }
  const { told, pointer } = touched();
  pointer("pointerdown", 1, { pointerType: "touch" });
  wait(FINGER_MS);
  pointer("pointerdown", 2, { pointerType: "touch", pointerId: 5 });
  wait(FINGER_MS);
  assert.deepEqual(told, ["down 1", "off", "down 2"]);
});

test("a piece that ends itself when it is let go is told nothing after that", () => {
  const root = Object.assign(new FakeElement(Object.assign(new EventTarget(), page.html.ownerDocument), {}, page.html), { matches: () => false });
  const told: string[] = [];
  const life = new AbortController();
  onTouch(asRoot(root), life.signal, { near: (on) => told.push(String(on)), release: () => life.abort() });
  for (const type of ["pointerenter", "pointerdown", "pointerleave"]) root.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1 }));
  assert.deepEqual([told, life.signal.aborted], [["true"], true]);
});

test("what is switched off is neither near nor pressed, and is near at once when it is switched on", () => {
  for (const [name, value] of [["disabled", ""], ["aria-disabled", "true"]] as const) {
    const { root, told, pointer, key } = touched();
    root.setAttribute(name, value);
    for (const type of ["pointerenter", "pointerdown", "pointerup"]) pointer(type);
    key("keydown", "Enter");
    assert.deepEqual(told, [], name);
    root.removeAttribute(name);
    assert.deepEqual(told, ["near"], name);
    root.setAttribute(name, value);
    assert.deepEqual(told, ["near", "far"], name);
  }
});

test("a piece that mounts under the keyboard's focus or a resting mouse hears of it", async () => {
  const { root, told } = touched();
  root.ring = true;
  await Promise.resolve();
  assert.deepEqual(told, ["near"]);
  const other = touched();
  other.pointer("pointermove", 0, { pointerType: "touch" });
  assert.deepEqual(other.told, []);
  other.pointer("pointermove");
  assert.deepEqual(other.told, ["near"]);
});

test("a point is told in the element's own pixels, however the page around it is scaled or zoomed", () => {
  const spotIn = (offset: number | undefined, seen: number): unknown => {
    const box = { left: 10, top: 20, width: seen, height: seen / 2 };
    const element = Object.assign(page.add(), { offsetWidth: offset, offsetHeight: offset && offset / 2, getBoundingClientRect: () => box });
    return pointIn(asRoot(element), { clientX: 10 + seen / 4, clientY: 20 + seen / 4 });
  };
  for (const scale of [0.5, 1, 1.5]) assert.deepEqual(spotIn(200, 200 * scale), { x: 50, y: 50, width: 200, height: 100 }, `${scale}`);
  assert.deepEqual(spotIn(201, 200.5), { x: 50.125, y: 50.125, width: 200.5, height: 100.25 }, "a rounded width is no scale");
  for (const offset of [0, undefined]) assert.deepEqual(spotIn(offset, 0), { x: 0, y: 0, width: 0, height: 0 }, "nothing to see");
});

/** A layer that keeps the lights put into it. */
function litLayer() {
  const lights: (FakeElement & { remove(): void })[] = [];
  const box = { left: 10, top: 20, right: 110, bottom: 60, width: 100, height: 40 };
  const layer = Object.assign(page.add(), { getBoundingClientRect: () => box, prepend: (light: (typeof lights)[number]) => void lights.push(light), querySelectorAll: () => [...lights] });
  const createElement = (): FakeElement => {
    const light: FakeElement = Object.assign(page.add(), { getAnimations: () => [], getBoundingClientRect: () => ({ left: 10, right: 30 }), remove: () => void lights.splice(lights.indexOf(light as (typeof lights)[number]), 1) });
    return light;
  };
  layer.ownerDocument = { ...layer.ownerDocument, defaultView: { ...layer.ownerDocument.defaultView!, getComputedStyle: () => ({ direction: "ltr" }) }, createElement } as typeof layer.ownerDocument;
  const life = new AbortController();
  return { lights, life, layer, light: createLight([{ layer: asRoot(layer), on: "accent" }], life.signal), state: () => lights.map((light) => light.getAttribute("data-xpui-lit")) };
}

test("the light comes up under the point, stays until it has been seen, runs to the end and is gone", async () => {
  const { light, lights, state } = litLayer();
  light.hold({ clientX: 25, clientY: 30 });
  assert.deepEqual(["x", "y"].map((name) => lights[0]!.style.properties.get(`--xpui-light-${name}`)), ["15px", "10px"]);
  wait(30);
  light.leave("end");
  assert.deepEqual(state(), ["held"]);
  wait(SEEN_MS - 30);
  assert.deepEqual(state(), ["gone"]);
  assert.equal(lights[0]!.style.properties.get("--xpui-light-run"), "90px");
  await new Promise(setImmediate);
  assert.equal(lights.length, 0);
});

test("after a longer press it goes at once, and the wait for a tap that was told late is not added to", () => {
  const { light, state } = litLayer();
  light.hold();
  wait(SEEN_MS);
  light.leave();
  assert.deepEqual(state(), ["gone"]);
});

test("under a page that is scaled the light still comes up under the finger and runs to the end", () => {
  for (const [scale, at, run] of [[0.5, 30, 180], [1.5, 10, 60]] as const) {
    const { light, lights, layer } = litLayer();
    // the layer is 100px wide on the screen, whatever its own pixels are
    Object.assign(layer, { offsetWidth: 100 / scale, offsetHeight: layer.getBoundingClientRect().height / scale });
    light.hold({ clientX: 25, clientY: 30 });
    wait(SEEN_MS);
    light.leave("end");
    const written = ["x", "run"].map((name) => parseFloat(lights[0]!.style.properties.get(`--xpui-light-${name}`)!));
    assert.deepEqual(written.map((px) => px.toFixed(3)), [at, run].map((px) => px.toFixed(3)));
  }
});

test("a piece that ends takes its lights with it, also one that was still to be seen", () => {
  const { light, lights, life } = litLayer();
  light.hold();
  light.leave();
  light.hold();
  life.abort();
  wait(SEEN_MS);
  assert.equal(lights.length, 0);
});
