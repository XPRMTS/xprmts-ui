import assert from "node:assert/strict";
import { test } from "node:test";
import { decide, lean, onKeys, onPull, onSides, type Pull, type Way } from "../src/behaviours/gestures.ts";
import { asRoot } from "./support/page.ts";
import { fakePage, type Item } from "./support/panels.ts";

/** An element 400 by 300 with a button in it, pulled sideways unless told otherwise. What it was told, in words. */
function open(more: Partial<Pull> = {}) {
  const page = fakePage();
  const [element] = page.read('<div class="pulled"><button>Act</button></div>') as [Item];
  page.body.append(element);
  element.box = { left: 0, top: 0, width: 400, height: 300 };
  const button = element.querySelector("button")!;
  const told: string[] = [];
  const held: number[] = [];
  Object.assign(element, { setPointerCapture: (id: number) => void held.push(id) });
  const life = new AbortController();
  onPull(asRoot(element), life.signal, { axis: "x", ways: () => [-1, 1], move: (x) => void told.push(`lean ${Math.round(x)}`), end: (way, speed) => void told.push(`end ${way} at ${speed.toFixed(2)}`), ...more });
  let at = 1000;
  /** A hand along these points, `ms` apart, and up at the last unless it stays down. */
  const hand = (points: readonly (readonly [number, number])[], { ms = 16, down = true, up = true, pointerType = "mouse" } = {}): void => {
    for (const [i, [clientX, clientY]] of points.entries()) page.pointer(i === 0 && down ? "pointerdown" : "pointermove", element, { clientX, clientY, pointerType, at: i === 0 && down ? at : (at += ms) });
    if (!up) return;
    const [clientX, clientY] = points.at(-1)!;
    page.pointer("pointerup", element, { clientX, clientY, buttons: 0, pointerType, at: (at += ms) });
    page.pointer("click", element, { clientX, clientY, detail: 1, pointerType, at });
    at += 1000;
  };
  /** Lets go here, `ms` after the last move. */
  const up = (clientX: number, ms: number): void => void page.pointer("pointerup", element, { clientX, clientY: 150, buttons: 0, at: (at += ms) });
  const ends = (): string[] => told.filter((line) => line.startsWith("end"));
  return { page, element, button, told, held, hand, up, ends, life };
}
const line = (from: number, to: number, steps: number, y = 150): [number, number][] => Array.from({ length: steps + 1 }, (_, i) => [from + ((to - from) * i) / steps, y]);

test("a release commits past the distance or with a flick, a hand that rested has no speed, and it leans from where it was caught", () => {
  assert.deepEqual(
    [decide(-40, -0.1, 120, [-1, 1]), decide(-120, -0.1, 120, [-1, 1]), decide(-20, -0.8, 120, [-1, 1]), decide(-200, 0.8, 120, [-1, 1]), decide(200, 0.1, 120, [-1])],
    [0, -1, -1, 0, 0],
    "short, far, a flick, thrown back, a way that can't commit",
  );
  assert.deepEqual([lean(100, 120, 0.6, true), lean(300, 120, 1, true) < 240, lean(-300, 120, 0.6, false) > -120], [60, true, true], "free, past the distance, against");
  const { hand, up, told, ends } = open();
  hand(line(300, 250, 10), { ms: 40 });
  assert.deepEqual(told.slice(0, 2), ["lean 0", "lean -3"], "from where it became a drag: nothing jumps");
  hand(line(300, 170, 13), { ms: 40 });
  hand(line(300, 270, 3), { ms: 8 });
  hand(line(300, 260, 2), { ms: 5, up: false });
  up(260, 80);
  assert.deepEqual(ends().map((end) => end.split(" ")[1]), ["0", "-1", "-1", "0"], "short and slow, far, short and fast, fast and then rested");
});

test("a pull with its own distance commits there, and leans freely up to it", () => {
  const { hand, told, ends } = open({ ways: () => [-1], distance: () => 80, follow: 1 });
  hand(line(300, 210, 9), { ms: 40 });
  assert.equal(ends().at(-1)!.split(" ")[1], "-1", "90px of an 80px distance");
  assert.ok(told.includes("lean -80"), "with the hand up to the distance");
  hand(line(300, 230, 7), { ms: 40 });
  assert.equal(ends().at(-1)!.split(" ")[1], "0", "70px is short of it");
});

test("a finger every 16ms is judged on its first moves, and the page does not scroll from then on; a flick commits", () => {
  const { page, element, hand, held, ends, told } = open({ axis: "y", ways: () => [1], can: (way) => way === 1 });
  hand([[200, 100], [200, 108]], { pointerType: "touch", up: false });
  const scroll = new Event("touchmove", { cancelable: true });
  element.dispatchEvent(scroll);
  assert.deepEqual([scroll.defaultPrevented, held.length, element.hasAttribute("data-xpui-pulled")], [true, 1, true], "ours after 8px and 16ms");
  hand([[200, 120], [200, 140], [200, 160]], { pointerType: "touch", down: false });
  assert.ok(told.some((line) => line.startsWith("lean")));
  assert.equal(element.hasAttribute("data-xpui-pulled"), false);
  // a quick flick, told of only at the release
  page.pointer("pointerdown", element, { clientX: 200, clientY: 100, pointerType: "touch", at: 9000 });
  page.pointer("pointerup", element, { clientX: 200, clientY: 140, pointerType: "touch", buttons: 0, at: 9040 });
  assert.deepEqual([ends().at(-1), element.hasAttribute("data-xpui-pulled")], ["end 1 at 1.00", false], "40px in 40ms, and nothing left behind");
});

test("up the axis is the page's, the pointer is held only for a drag that is ours, a button inside keeps its click, and the click after a drag is no tap", () => {
  const { page, element, button, hand, held, told } = open();
  const steps: Way[] = [];
  onSides(asRoot(element), new AbortController().signal, (way) => void steps.push(way));
  let pressed = 0;
  button.addEventListener("click", (() => void pressed++) as never);
  page.pointer("pointerdown", button, { clientX: 380, clientY: 150, at: 100 });
  assert.deepEqual([held.length, steps.length], [0, 0], "nothing on pointerdown");
  page.pointer("pointerup", button, { clientX: 380, clientY: 150, buttons: 0, at: 160 });
  page.pointer("click", button, { clientX: 380, clientY: 150, detail: 1, at: 160 });
  assert.deepEqual([pressed, steps.length, held.length], [1, 0, 0], "the button's own, no side");
  hand([[380, 100], [382, 120], [384, 200]]);
  const scroll = new Event("touchmove", { cancelable: true });
  element.dispatchEvent(scroll);
  assert.deepEqual([told, held.length, scroll.defaultPrevented, steps.length], [[], 0, false, 0], "up and down: nothing leans, nothing held, no tap");
  hand([[380, 150]]);
  assert.deepEqual(steps, [1], "a tap on the right third, on the click");
  hand(line(300, 280, 4));
  assert.deepEqual([steps, held.length], [[1], 1], "a drag that ends there is no tap");
});

test("lost under the hand it goes home, taken out of the page it commits nothing, and its end leaves nothing", () => {
  const { page, element, button, hand, ends, life } = open();
  hand(line(300, 100, 10), { up: false });
  button.dispatchEvent(Object.assign(new Event("lostpointercapture", { bubbles: true }), { pointerId: 1 }));
  assert.deepEqual(ends(), [], "a finger's first hold on what it touched goes when the element takes it: that is no loss");
  page.pointer("pointercancel", element, { buttons: 0, at: 50_000 });
  assert.equal(ends().at(-1), "end 0 at 0.00", "the browser took it");
  hand(line(300, 100, 10), { up: false });
  element.remove();
  page.document.dispatchEvent(Object.assign(new Event("pointerup", { bubbles: true }), { pointerId: 1, clientX: 100, clientY: 150, buttons: 0 }));
  assert.equal(ends().at(-1)!.split(" ")[1], "0", "far enough, but no longer there");
  page.body.append(element);
  hand(line(300, 200, 5), { up: false });
  life.abort();
  assert.equal(element.hasAttribute("data-xpui-pulled"), false);
  const before = ends().length;
  hand(line(300, 100, 10));
  assert.equal(ends().length, before, "it hears nothing any more");
});

test("a key held down from before does nothing, and its own repeats go on", () => {
  const page = fakePage();
  const [element] = page.read('<div tabindex="0"></div>') as [Item];
  page.body.append(element);
  let pressed = 0;
  onKeys(asRoot(element), new AbortController().signal, { ArrowRight: () => (pressed++, true) });
  element.focus();
  const down = (repeat: boolean): boolean => element.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key: "ArrowRight", repeat }));
  down(true);
  assert.equal(pressed, 0);
  assert.equal(down(false), false, "taken");
  down(true);
  assert.equal(pressed, 2);
});
