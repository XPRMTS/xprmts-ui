import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { animateSpring, autoMount, createMount, everyFrame } from "../src/core/runtime/index.ts";
import { springs } from "../src/tokens/index.ts";
import { mount as mountLamp } from "./fixtures/pieces/lamp/lamp.ts";
import { asRoot, FakeElement, openPage, templateDocument, type FakePage } from "./support/page.ts";

let page: FakePage;
beforeEach(() => {
  page = openPage();
});

const defaults = { holdMs: 1200, vibrate: true, direction: "up", spring: springs.settle };

test("options come from the defaults, then the element, then the caller", () => {
  const mount = createMount(defaults, ({ options }) => ({ options }));
  const read = (attributes: Record<string, string>, given = {}): object => mount(asRoot(page.add(attributes)), given).options;
  assert.deepEqual(read({}), defaults);
  assert.deepEqual(read({ "data-xpui-hold-ms": "900", "data-xpui-vibrate": "false", "data-xpui-spring": "200/1" }), {
    ...defaults,
    holdMs: 900,
    vibrate: false,
    spring: { stiffness: 200, zeta: 1 },
  });
  assert.deepEqual(read({ "data-xpui-hold-ms": "900" }, { holdMs: 500 }), { ...defaults, holdMs: 500 });
  assert.deepEqual(read({ "data-xpui-hold-ms": "soon", "data-xpui-vibrate": "maybe", "data-xpui-spring": "200/0.2" }), defaults);
});

test("copies are separate, and one element is mounted once", () => {
  const mount = createMount({}, () => ({ presses: 0 }));
  const [a, b] = [page.add(), page.add()];
  const first = mount(asRoot(a));
  first.presses = 3;
  assert.equal(mount(asRoot(a)), first);
  assert.equal(mount(asRoot(b)).presses, 0);
  first.destroy();
  assert.notEqual(mount(asRoot(a)), first);
});

test("a copy destroyed twice does not disown the copy that came after it", () => {
  const mount = createMount({}, () => ({}));
  const root = asRoot(page.add());
  const first = mount(root);
  first.destroy();
  const second = mount(root);
  first.destroy();
  assert.ok(mount(root) === second);
});

test("from the first press in a copy the page is watched for how the focus comes, and no longer once the copy ends", () => {
  const own = Object.assign(new EventTarget(), page.html.ownerDocument);
  const above = new FakeElement(own, {}, page.html);
  const piece: FakeElement = Object.assign(new FakeElement(own, {}, above), { parentElement: above, closest: (asked: string) => (asked === "[data-xpui]" ? piece : null) });
  const tell = (on: EventTarget, type: string): void => void on.dispatchEvent(Object.assign(new Event(type), { composedPath: () => [piece] }));
  const isByHand = (): boolean => above.hasAttribute("data-xpui-hand");
  const mount = createMount({}, () => ({}));
  const copy = mount(asRoot(piece));
  tell(own, "pointerdown");
  tell(own, "focusin");
  assert.ok(!isByHand(), "nothing has been used yet");
  tell(piece, "pointerdown");
  tell(own, "focusin");
  assert.ok(isByHand(), "right above the piece");
  assert.ok(!page.html.hasAttribute("data-xpui-hand"), "and not on the whole page");
  copy.destroy();
  assert.ok(!isByHand());
  tell(own, "pointerdown");
  tell(own, "focusin");
  assert.ok(!isByHand(), "nobody listens any more");
  const next = mount(asRoot(piece));
  tell(piece, "pointerdown");
  tell(own, "focusin");
  assert.ok(isByHand(), "a copy that comes after it starts anew");
  next.destroy();
});

test("an option given as undefined is an option not given", () => {
  const mount = createMount(defaults, ({ options }) => ({ options }));
  const given = { holdMs: undefined, direction: "out" } as unknown as Partial<typeof defaults>;
  assert.deepEqual(mount(asRoot(page.add({ "data-xpui-vibrate": "false" })), given).options, { ...defaults, vibrate: false, direction: "out" });
});

test("a spring that would bounce or never settle is refused, at mount and in motion", () => {
  const mount = createMount(defaults, () => ({}));
  const { signal } = new AbortController();
  for (const zeta of [0.3, 1.1, NaN]) {
    const spring = { stiffness: 300, zeta };
    assert.throws(() => mount(asRoot(page.add()), { spring }), RangeError);
    assert.throws(() => animateSpring(spring, { from: 0, to: 1, signal, onFrame: () => {} }), RangeError);
  }
  assert.equal(page.waiting(), 0);
});

test("autoMount mounts every copy, and one that fails does not stop the rest", () => {
  const reported: unknown[] = [];
  Object.assign(globalThis, { reportError: (error: unknown) => reported.push(error) });
  const broken = page.add();
  page.found.push(page.add(), broken, page.add());
  const seen: unknown[] = [];
  autoMount("thing", (root) => {
    if (root === asRoot(broken)) throw new Error("no button");
    seen.push(root);
  });
  assert.deepEqual(seen, [page.found[0], page.found[2]]);
  assert.match(String(reported), /no button/);
});

test("destroy ends listeners, observers and animations", () => {
  const root = page.add();
  let pressed = 0;
  const mount = createMount({}, ({ root: element, signal }) => {
    element.addEventListener("click", () => pressed++, { signal });
    everyFrame(() => true, signal);
    return {};
  });
  const copy = mount(asRoot(root), { motion: "reduced" });
  root.dispatchEvent(new Event("click"));
  page.frames(3);
  assert.equal(page.waiting(), 1);
  copy.destroy();
  page.frames(1);
  root.dispatchEvent(new Event("click"));
  assert.equal(pressed, 1);
  assert.equal(page.waiting(), 0);
  assert.equal(root.observers.size + page.html.observers.size, 0);
  assert.equal(root.hasAttribute("data-xpui-motion"), false);
});

test("a setup that throws leaves nothing behind", () => {
  const mount = createMount({}, (): object => {
    throw new Error("no button");
  });
  const root = page.add();
  assert.throws(() => mount(asRoot(root)), /no button/);
  assert.equal(root.observers.size + page.html.observers.size, 0);
});

test("stillness can be asked for on anything around the piece", () => {
  const wrapper = page.add();
  const heard: boolean[] = [];
  const mount = createMount({}, ({ motion }) => {
    motion.onChange((reduced) => heard.push(reduced));
    return { motion };
  });
  const { motion } = mount(asRoot(page.add({}, wrapper)));
  wrapper.setAttribute("data-xpui-motion", "reduced");
  assert.equal(motion.reduced, true);
  wrapper.removeAttribute("data-xpui-motion");
  assert.equal(motion.reduced, false);
  assert.deepEqual(heard, [true, false]);
});

/** Mounts a piece that only listens, and writes down what it hears. */
function listenIn(root: FakeElement): { heard: boolean[]; isStill(): boolean; destroy(): void } {
  const heard: boolean[] = [];
  const { motion, destroy } = createMount({}, (context) => {
    context.motion.onChange((reduced) => heard.push(reduced));
    return { motion: context.motion };
  })(asRoot(root));
  return { heard, isStill: () => motion.reduced, destroy };
}

/** Asks the element for stillness and takes it back. */
function ask(element: FakeElement): void {
  element.setAttribute("data-xpui-motion", "reduced");
  element.removeAttribute("data-xpui-motion");
}

test("a piece in a shadow tree hears its root, its wrapper, its host and the page", () => {
  const around = page.add();
  const host = page.add({}, around);
  const inner = page.add({}, page.shadow(host));
  const innerHost = page.add({}, inner);
  const wrapper = page.add({}, page.shadow(innerHost));
  const root = page.add({}, wrapper);
  const { heard, isStill, destroy } = listenIn(root);
  for (const element of [root, wrapper, innerHost, inner, host, around, page.html]) {
    ask(element);
    assert.deepEqual(heard.splice(0), [true, false]);
  }
  around.setAttribute("data-xpui-motion", "reduced");
  assert.equal(isStill(), true);
  destroy();
  assert.equal([root, wrapper, innerHost, inner, host, around, page.html].reduce((sum, { observers }) => sum + observers.size, 0), 0);
});

test("a piece mounted inside an iframe answers to the iframe's page and not to the one around it", () => {
  const frame = page.frame();
  const { heard, isStill } = listenIn(frame.add());
  frame.html.classList.toggle("still", true);
  frame.html.classList.toggle("still", false);
  ask(frame.html);
  frame.prefersReduced(true);
  frame.prefersReduced(false);
  assert.deepEqual(heard.splice(0), [true, false, true, false, true, false]);
  page.html.classList.toggle("still", true);
  assert.equal(isStill(), false);
  assert.deepEqual(heard, []);
});

test("a piece that is mounted first and put on the page afterwards hears what is around it", () => {
  const root = page.add({}, "nowhere");
  const { heard } = listenIn(root);
  ask(root);
  root.parent = page.add();
  ask(root.parent);
  assert.deepEqual(heard, [true, false, true, false]);
});

test("a piece cloned from a template can be mounted before it is on the page, and hears the page afterwards", () => {
  const root = new FakeElement(templateDocument);
  const { heard, isStill } = listenIn(root);
  root.parent = page.add();
  root.ownerDocument = page.html.ownerDocument;
  ask(root);
  ask(root.parent);
  page.html.classList.toggle("still", true);
  page.html.classList.toggle("still", false);
  page.prefersReduced(true);
  assert.equal(isStill(), true);
  assert.deepEqual(heard, [true, false, true, false, true, false, true]);
});

test("a press right after stillness is asked for is already still, before any observer has reported", () => {
  const root = page.add();
  const { motion } = createMount({}, (context) => ({ motion: context.motion }))(asRoot(root));
  page.holdObservers();
  root.setAttribute("data-xpui-motion", "reduced");
  assert.equal(motion.reduced, true);
});

test("stillness has three sources and is followed live", () => {
  const root = page.add();
  const heard: boolean[] = [];
  const mount = createMount({}, ({ motion }) => {
    motion.onChange((reduced) => heard.push(reduced));
    return { motion };
  });
  const { motion } = mount(asRoot(root));
  assert.equal(motion.reduced, false);

  page.prefersReduced(true);
  assert.equal(motion.reduced, true);
  page.html.classList.toggle("still", true); // already still: nothing to tell
  page.prefersReduced(false);
  assert.equal(motion.reduced, true);
  page.html.classList.toggle("still", false);
  root.setAttribute("data-xpui-motion", "reduced");
  root.removeAttribute("data-xpui-motion");
  assert.deepEqual(heard, [true, false, true, false]);
});

test("a spring arrives, says so once and then costs nothing", () => {
  const { signal } = new AbortController();
  const seen: number[] = [];
  let rests = 0;
  animateSpring(springs.sheet, { from: 0, to: 300, signal, onFrame: (value) => seen.push(value), onRest: () => rests++ });
  page.frames(120);
  assert.equal(seen.at(-1), 300);
  assert.equal(rests, 1);
  assert.equal(page.waiting(), 0);
  assert.ok(Math.max(...seen) <= 300);
});

test("a run that is stopped or destroyed in its last frame never says it came to rest", () => {
  for (const end of ["stop", "abort"] as const) {
    const life = new AbortController();
    let rests = 0;
    const run = animateSpring(springs.sheet, {
      from: 0,
      to: 1,
      signal: life.signal,
      onFrame: (value) => void (value === 1 && (end === "stop" ? run.stop() : life.abort())),
      onRest: () => rests++,
    });
    page.frames(120);
    assert.equal(rests, 0, end);
    assert.equal(page.waiting(), 0, end);
  }
});

test("a spring caught in flight carries on without a jump", () => {
  const { signal } = new AbortController();
  const seen: number[] = [];
  const onFrame = (value: number): void => void seen.push(value);
  const run = animateSpring(springs.settle, { from: 0, to: 300, signal, onFrame });
  page.frames(8);
  const { value, velocity } = run.stop();
  assert.equal(value, seen.at(-1));
  assert.ok(velocity > 0);
  animateSpring(springs.settle, { from: value, to: 0, velocity, signal, onFrame });
  page.frames(120);
  const steps = seen.map((at, i) => at - (seen[i - 1] ?? 0));
  const turn = steps[8]!;
  assert.ok(turn > 0, "it still rises for a moment, at the speed it had");
  assert.ok(Math.max(...steps.map(Math.abs)) < 60);
  assert.equal(seen.at(-1), 0);
});

test("a tab that comes back does not jump to the end", () => {
  const { signal } = new AbortController();
  const seen: number[] = [];
  animateSpring(springs.settle, { from: 0, to: 1, signal, onFrame: (value) => seen.push(value) });
  page.frames(2);
  page.frames(1, 60_000);
  assert.ok(seen.at(-1)! < 0.75);
});

test("the stand-in piece lights, turns round in flight, and lights at once when motion is reduced", () => {
  const button = page.add({ "aria-pressed": "false" });
  const root = page.add({ "data-xpui-brightness": "0.5" });
  root.children["button"] = button;
  const copy = mountLamp(asRoot(root));
  const level = (): number => Number(root.style.properties.get("--xpui-lamp-level"));

  button.dispatchEvent(new Event("click"));
  page.frames(6);
  assert.ok(level() > 0 && level() < 0.5);
  button.dispatchEvent(new Event("click"));
  page.frames(120);
  assert.equal(level(), 0);

  page.prefersReduced(true);
  button.dispatchEvent(new Event("click"));
  assert.equal(level(), 0.5);
  assert.equal(page.waiting(), 0);

  page.prefersReduced(false);
  button.dispatchEvent(new Event("click"));
  page.frames(4);
  assert.ok(level() > 0 && level() < 0.5);
  page.prefersReduced(true);
  assert.equal(level(), 0, "stillness in mid-flight ends the flight");

  copy.destroy();
  assert.equal(root.style.properties.size, 0);
});
