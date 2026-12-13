import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { createTurn, TURNING, type Turn, type TurnOptions } from "../src/behaviours/turn.ts";
import { createMount } from "../src/core/runtime/index.ts";
import { defineSpring } from "../src/core/spring.ts";
import { springs } from "../src/tokens/motion.ts";
import { asRoot, openPage, type FakePage } from "./support/page.ts";

const PROPERTY = "--xpui-test-edge";

let page: FakePage;
beforeEach(() => {
  page = openPage();
  mock.timers.enable({ apis: ["setTimeout"] });
  mock.method(performance, "now", () => 0);
});
afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});

/** A turn on a root, and a list of what it did and where the edge stood each time. */
function open(more: Partial<TurnOptions> = {}) {
  const root = page.add();
  const told: string[] = [];
  const stood: number[] = [];
  const written = (): number => Number(root.style.properties.get(PROPERTY) ?? 0);
  const say = (what: string) => (): void => void (told.push(what), stood.push(written()));
  const copy = createMount({}, (context) => ({
    turn: createTurn(context, { property: PROPERTY, spring: springs.touch, width: () => 300, begin: say("begin"), swap: say("swap"), ...more }),
  }))(asRoot(root));
  /** Frames until nothing is waiting, each edge written down. */
  const run = (most = 300): number[] => {
    const seen: number[] = [];
    let frames = 0;
    while (page.waiting() > 0 && frames++ < most) (page.frames(1), seen.push(written()));
    return seen;
  };
  return { root, copy, turn: copy.turn as Turn, told, stood, written, run, turning: (): boolean => root.hasAttribute(TURNING) };
}

test("the edge runs out, the words change while every one is under it, once, and it goes home", () => {
  const one = open();
  assert.equal(one.turn.cover(), true);
  assert.deepEqual([one.told, one.written(), one.turning(), one.turn.busy()], [["begin"], 0, false, true], "begun, nothing moved yet");
  const seen = one.run();
  assert.deepEqual(one.told, ["begin", "swap"]);
  assert.equal(one.stood[1], 1, "the words change with the edge all the way across");
  const peak = seen.indexOf(1);
  assert.ok(peak > 0 && peak < seen.length - 1, "out, then back");
  assert.ok(seen.slice(0, peak).every((now, i, all) => now >= (all[i - 1] ?? 0)), "out in one direction");
  assert.ok(seen.slice(peak).every((now, i, all) => now <= (all[i - 1] ?? 1)), "home in one direction");
  assert.ok(seen.every((now) => now >= 0 && now <= 1));
  assert.deepEqual([seen.at(-1), one.turning(), one.turn.busy(), one.turn.edge(), page.waiting()], [0, false, false, 0, 0]);
  assert.ok(seen.length * 16 < 700, `${seen.length} frames`);
});

test("the edge is on the root for as long as it is out, and nowhere else", () => {
  const one = open();
  one.turn.cover();
  page.frames(1);
  assert.equal(one.turning(), true);
  one.run();
  assert.equal(one.turning(), false);
});

test("no word of the old text is uncovered at the swap: it waits for the share the page names, no sooner", () => {
  const one = open({ covered: () => 0.8 });
  one.turn.cover();
  const seen = one.run();
  assert.ok(one.stood[1]! >= 0.8 && one.stood[1]! < 1, `swapped with the edge at ${one.stood[1]}`);
  assert.equal(Math.max(...seen), one.stood[1], "it turns back at once: the first frame past the share it was asked for is the farthest it went");
  assert.equal(seen.filter((_, i) => i > 0 && seen[i - 1]! < 0.8 && seen[i]! >= 0.8).length, 1);
});

test("a share that is none counts as the whole way across; a share beyond the ends is held to them", () => {
  for (const [asked, at] of [[Number.NaN, 1], [Infinity, 1], [7, 1], [-3, 0]] as const) {
    page = openPage();
    const one = open({ covered: () => asked });
    one.turn.cover();
    one.run();
    assert.deepEqual([one.told, one.stood[1]! >= at], [["begin", "swap"], true], `${asked}`);
    assert.ok(one.stood[1]! <= 1);
  }
});

test("asked while a pass is on, it is not started twice; the page's own question decides about another", () => {
  let more = true;
  const one = open({ due: () => (more ? ((more = false), true) : false) });
  one.turn.cover();
  page.frames(2);
  assert.equal(one.turn.cover(), false, "out");
  while (!one.told.includes("swap")) page.frames(1);
  assert.equal(one.turn.cover(), false, "on its way home");
  one.run();
  assert.deepEqual(one.told, ["begin", "swap", "begin", "swap"], "once more, because the page asked once the edge was home");
  assert.deepEqual([one.turn.busy(), one.written(), page.waiting()], [false, 0, 0]);
});

test("without a question from the page, nothing goes out by itself", () => {
  const one = open();
  one.turn.cover();
  one.run();
  page.frames(200);
  assert.deepEqual([one.told, page.waiting()], [["begin", "swap"], 0]);
});

test("less movement: begun and changed at once, the edge never leaves home", () => {
  page.prefersReduced(true);
  const one = open();
  assert.equal(one.turn.cover(), true);
  assert.deepEqual([one.told, one.written(), one.turning(), one.turn.busy(), page.waiting()], [["begin", "swap"], 0, false, false, 0]);
});

test("less movement asked halfway: the words are changed, the edge is home, nothing is left to draw", () => {
  const one = open();
  one.turn.cover();
  page.frames(3);
  assert.deepEqual(one.told, ["begin"]);
  page.prefersReduced(true);
  page.frames(2);
  assert.deepEqual([one.told, one.written(), one.turning(), one.turn.busy(), page.waiting()], [["begin", "swap"], 0, false, false, 0]);
  page.prefersReduced(false);
  assert.equal(one.turn.cover(), true, "and it can go again");
});

test("uncover: the edge begins across and goes home; no word is changed on the way", () => {
  const one = open();
  assert.equal(one.turn.uncover(), true);
  assert.deepEqual([one.written(), one.turning(), one.turn.busy()], [1, true, true], "across in the same draw as the call");
  const seen = one.run();
  assert.ok(seen.every((now, i) => now <= (seen[i - 1] ?? 1)) && seen.length > 3, "home in one direction");
  assert.deepEqual([one.told, seen.at(-1), one.turning(), one.turn.busy(), page.waiting()], [[], 0, false, false, 0]);
});

test("uncover again on its way: it begins across again, from the words it is now", () => {
  const one = open();
  one.turn.uncover();
  page.frames(6);
  const was = one.written();
  assert.ok(was > 0 && was < 1);
  assert.equal(one.turn.uncover(), true);
  assert.equal(one.written(), 1);
  one.run();
  assert.deepEqual([one.written(), page.waiting()], [0, 0]);
});

test("an uncover never cuts into a cover, nor a cover into an uncover", () => {
  const one = open();
  one.turn.cover();
  page.frames(2);
  assert.equal(one.turn.uncover(), false, "out");
  while (!one.told.includes("swap")) page.frames(1);
  assert.equal(one.turn.uncover(), false, "home from a cover");
  one.run();
  assert.deepEqual(one.told, ["begin", "swap"]);
  one.turn.uncover();
  page.frames(2);
  assert.equal(one.turn.cover(), false);
  one.run();
  assert.deepEqual([one.told, one.written()], [["begin", "swap"], 0]);
});

test("less movement: an uncover is home at once", () => {
  page.prefersReduced(true);
  const one = open();
  one.turn.uncover();
  assert.deepEqual([one.written(), one.turning(), one.turn.busy(), page.waiting()], [0, false, false, 0]);
});

test("stop puts the edge home at once, drops the pass, and then no frame is drawn", () => {
  const one = open();
  one.turn.cover();
  page.frames(4);
  one.turn.stop();
  assert.deepEqual([one.written(), one.turning(), one.turn.busy(), one.turn.edge()], [0, false, false, 0]);
  page.frames(60);
  assert.deepEqual([one.told, one.written()], [["begin"], 0], "the swap of a dropped pass never comes");
  assert.equal(one.turn.cover(), true, "and a new one can begin");
});

test("ended on its way, it leaves nothing on the root, draws nothing, and a second mount starts clean", () => {
  const one = open();
  one.turn.cover();
  page.frames(3);
  assert.equal(one.root.style.properties.has(PROPERTY), true);
  one.copy.destroy();
  page.frames(60);
  assert.deepEqual([one.root.style.properties.has(PROPERTY), one.turning(), one.told, page.waiting()], [false, false, ["begin"], 0]);
  const again = open();
  assert.equal(again.turn.cover(), true);
  again.run();
  assert.deepEqual(again.told, ["begin", "swap"]);
});

/** A root as a browser keeps its style: the attribute follows the properties, and stays as style="" when the last one goes. */
function mirrored(root: ReturnType<typeof open>["root"], from: string | null): void {
  const write = (): void => void root.setAttribute("style", [...root.style.properties].map(([name, value]) => `${name}: ${value};`).join(" "));
  const { setProperty, removeProperty } = root.style;
  root.style.setProperty = (name, value) => (setProperty(name, value), write());
  root.style.removeProperty = (name) => (removeProperty(name), write());
  if (from !== null) root.setAttribute("style", from);
}

test("ended after a pass, an empty style attribute is not left on the root; one the page had stays", () => {
  for (const [from, left] of [[null, null], ["", ""], ["color: red;", "color: red;"]] as const) {
    const root = page.add();
    mirrored(root, from);
    if (from) root.style.properties.set("color", "red");
    const copy = createMount({}, (context) => ({ turn: createTurn(context, { property: PROPERTY, spring: springs.touch, width: () => 300 }) }))(asRoot(root));
    copy.turn.cover();
    page.frames(3);
    assert.match(root.getAttribute("style") ?? "", new RegExp(PROPERTY), "a pass wrote the edge");
    copy.destroy();
    assert.equal(root.getAttribute("style"), left, `style was ${JSON.stringify(from)}`);
  }
});

test("a long way and a short one both end exactly home, within the half pixel the spring settles at", () => {
  for (const way of [24, 305, 2400]) {
    page = openPage();
    const one = open({ width: () => way });
    one.turn.cover();
    const seen = one.run();
    assert.equal(seen.at(-1), 0, `${way}px`);
    assert.ok(seen.length < 120, `${way}px took ${seen.length} frames`);
  }
});

test("a width that is none, or never ends, does not stop it: the edge still goes out, changes the words and comes home", () => {
  for (const way of [0, Number.NaN, Infinity, -Infinity]) {
    page = openPage();
    const one = open({ width: () => way });
    one.turn.cover();
    one.run();
    assert.deepEqual([one.told, one.written(), page.waiting()], [["begin", "swap"], 0, 0], `${way}`);
  }
});

test("the root says how the new words arrive, for as long as the edge is out: the edge's own cut unless the page asks for the fade", () => {
  for (const [ending, said] of [[undefined, "edge"], ["edge", "edge"], ["fade", "fade"]] as const) {
    page = openPage();
    const one = open(ending ? { ending } : {});
    assert.equal(one.root.getAttribute(TURNING), null, "nothing before it moves");
    one.turn.uncover();
    assert.equal(one.root.getAttribute(TURNING), said, `${ending}`);
    one.run();
    assert.equal(one.root.getAttribute(TURNING), null);
    one.turn.cover();
    page.frames(2);
    assert.equal(one.root.getAttribute(TURNING), said, `${ending}, covering`);
  }
});

test("a quicker way home brings the edge home sooner, in an uncover and after a cover, and the swap still waits for the whole way across", () => {
  const frames = (more: Partial<TurnOptions>, how: "cover" | "uncover"): { frames: number; at: number | undefined } => {
    page = openPage();
    const one = open(more);
    one.turn[how]();
    const seen = one.run();
    return { frames: seen.length, at: one.stood[1] };
  };
  const quick = defineSpring(1600, 1);
  for (const how of ["cover", "uncover"] as const) {
    const [slow, fast] = [frames({}, how), frames({ home: quick }, how)];
    assert.ok(fast.frames < slow.frames, `${how}: ${fast.frames} frames against ${slow.frames}`);
  }
  assert.equal(frames({ home: quick }, "cover").at, 1);
});

test("a width that never ends does not stall an uncover either: the edge comes home", () => {
  const one = open({ width: () => Infinity });
  one.turn.uncover();
  const seen = one.run();
  assert.deepEqual([seen.at(-1), one.turn.busy(), one.turning(), page.waiting()], [0, false, false, 0]);
});

test("stop after the mount is gone writes nothing back", () => {
  const one = open();
  one.turn.cover();
  page.frames(3);
  one.copy.destroy();
  one.turn.stop();
  page.frames(5);
  assert.deepEqual([one.root.style.properties.has(PROPERTY), one.turning(), page.waiting()], [false, false, 0]);
});

test("a cover asked during an uncover is not lost: the page's question decides once the edge is home", () => {
  let asked = false;
  const one = open({ due: () => asked });
  one.turn.uncover();
  page.frames(3);
  assert.equal(one.turn.cover(), false, "refused while the uncover is on");
  asked = true;
  const seen = (() => {
    const all: number[] = [];
    while (!one.told.includes("begin") && page.waiting() > 0) (page.frames(1), all.push(one.written()));
    return all;
  })();
  asked = false;
  assert.equal(one.told[0], "begin", `no begin after ${seen.length} frames`);
  one.run();
  assert.deepEqual([one.told, one.written(), one.turn.busy(), page.waiting()], [["begin", "swap"], 0, false, 0]);
});
