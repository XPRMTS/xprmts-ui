import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage, type FakeElement } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { throughLight, type Lab } from "./glow.ts";
import { acrossOf, bulgesOf, flatOf, outlineOf, standOf, states } from "./halves.ts";
import { statusDrawing, statusInside } from "./markup.ts";
import { mountStatusLights } from "./inside.ts";
import { paintSmall } from "./small.ts";
import { mount } from "./status-light.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const words: Record<string, string> = { online: "Online", busy: "Busy", away: "Away", offline: "Offline" };

/** The brightness of everything that was painted, and where one runs over the other: how far into the breath it began, in seconds. */
const painted: { on: unknown; level: number; over: number }[] = [];
const told: Record<string, readonly number[]> = {};
const gl = new Proxy({} as Record<string, unknown>, {
  get: (_, name: string) =>
    name === "isContextLost" ? () => false : name === "getUniformLocation" ? (_: unknown, of: string) => of : name.startsWith("uniform") ? (of: string, values: readonly number[]) => void (told[of] = values) : () => ({}),
});

/** A light on a page without WebGL, where the drawing has to do. With `paints` it has a canvas, and colours to paint with. */
function light(given: Record<string, string> = {}, of?: string, paints = false) {
  const page = openPage();
  const root = page.add(given);
  let see: (entries: { isIntersecting: boolean }[]) => void = () => {};
  const watching = { on: false };
  const asked = { styles: 0 };
  Object.assign(root.ownerDocument.defaultView!, {
    addEventListener: () => {},
    getComputedStyle: () => (asked.styles++, { color: paints ? "oklab(0.8 -0.1 0.05)" : "rgb(0, 0, 0)", getPropertyValue: () => "" }),
    devicePixelRatio: 1,
    IntersectionObserver: class {
      constructor(tell: typeof see) {
        see = tell;
      }
      observe = (): void => void (watching.on = true);
      disconnect = (): void => void (watching.on = false);
    },
  });
  const part = (name: string, text = ""): FakeElement & { textContent: string; style: object } => {
    const style: Record<string, string> = {};
    const made = Object.assign(page.add({}, root), { textContent: text, style: { ...style, setProperty: (key: string, value: string) => void (style[key] = value), removeProperty: (key: string) => delete style[key] } });
    root.children[`.xpui-status-light__${name}`] = made;
    return made as never;
  };
  for (const name of ["point", "picture", "bed"]) part(name);
  const outlines = [part("front"), part("back")];
  /** What fades over the picture, and the time it has. */
  const over: { runs: { currentTime: number; duration: number } | undefined } = { runs: undefined };
  if (paints) {
    Object.assign(root.ownerDocument, { createElement: () => ({ getContext: () => gl }) });
    const canvas = (on: object): object =>
      Object.assign(on, {
        getContext: () => Object.assign(pen().canvas.getContext("2d")!, { drawImage: () => painted.push({ on, level: told.glow![0]!, over: told.over![0]! }) }),
        cloneNode: () => canvas({}),
        after() {},
        remove() {},
        animate: (_: object, { duration }: { duration: number }) => (over.runs = { currentTime: 0, duration, ...{ cancel: () => void (over.runs = undefined) } }),
      });
    canvas(root.children[".xpui-status-light__picture"]!);
  }
  for (const state of states) part(`word--${state}`, words[state]);
  const said = part("said", words[given["data-xpui-state"] ?? "online"]);
  if (of) said.setAttribute("data-xpui-of", of);
  const copy = mount(asRoot(root));
  const look = (): unknown => [root.getAttribute("data-xpui-state"), ...outlines.map((one) => one.getAttribute("d")), said.textContent];
  return { page, root, copy, look, said, outlines, watching, asked, over, see: (isIntersecting: boolean) => see([{ isIntersecting }]) };
}

const drawn = (state: (typeof states)[number], isLarge = false): string[] => (["front", "back"] as const).map((half) => outlineOf(standOf(state, isLarge), half));

test("its demo can be stopped anywhere, and leaves the light as it was, whatever it said", async () => {
  for (const given of [{}, { "data-xpui-state": "away" }]) {
    await checkDemo(demo, () => {
      const { page, copy, look, said } = light(given);
      return { page, copy, look, speaks: () => said.textContent };
    });
  }
});

test("without a script it already has the shape that the script draws", () => {
  for (const state of states) for (const size of ["small", "large"] as const) for (const d of drawn(state, size === "large")) assert.ok(String(statusInside({ state, size })).includes(`d="${d}"`), `${state}, ${size}`);
});

test("four shapes, so nobody needs the colour", () => {
  for (const isLarge of [false, true]) assert.equal(new Set(states.map((state) => drawn(state, isLarge).join())).size, 4);
});

test("while they turn over, neither half crosses the seam", () => {
  for (let over = 0; over <= Math.PI; over += 0.01) {
    const stand = { ...standOf("offline", true), over };
    assert.ok(flatOf(stand) - bulgesOf(stand)[1] > -1e-9, `at ${over.toFixed(2)}`);
  }
});

test("from every state to every other, also one it is called to on the way, it ends in the right shape and at rest", () => {
  for (const from of states) {
    for (const to of states) {
      const { page, copy, outlines, said } = light();
      copy.set(from);
      page.frames(6);
      copy.set(to);
      page.frames(400);
      assert.deepEqual(outlines.map((one) => one.getAttribute("d")), drawn(to), `${from} to ${to}`);
      assert.equal(said.textContent, words[to]);
      assert.equal(page.waiting(), 0);
    }
  }
});

test("the page can change the attribute itself, and what is said has the name in front", () => {
  const { page, root, said } = light({}, "Chat");
  assert.equal(said.textContent, "Online"); // nothing is announced as it is mounted
  root.setAttribute("data-xpui-state", "busy");
  assert.equal(said.textContent, "Chat: Busy");
  assert.equal(page.waiting(), 1);
});

test("less movement: it is there at once, and no frame is asked for", () => {
  const { page, copy, outlines } = light();
  page.prefersReduced(true);
  copy.set("busy");
  assert.deepEqual(outlines.map((one) => one.getAttribute("d")), drawn("busy"));
  assert.equal(page.waiting(), 0);
});

test("out of sight it lands at once, and so does what was on its way", () => {
  const { page, copy, outlines, see } = light();
  copy.set("offline");
  page.frames(3);
  see(false);
  assert.deepEqual(outlines.map((one) => one.getAttribute("d")), drawn("offline"));
  page.frames(2);
  copy.set("away");
  assert.deepEqual(outlines.map((one) => one.getAttribute("d")), drawn("away"));
  assert.equal(page.waiting(), 0);
  see(true);
  copy.set("online");
  assert.equal(page.waiting(), 1);
});

test("destroyed on its way it stands in the state it was called to, and can be mounted again", () => {
  const { page, root, copy, outlines, watching } = light();
  copy.set("offline");
  page.frames(5);
  copy.destroy();
  assert.deepEqual(outlines.map((one) => one.getAttribute("d")), drawn("offline"));
  assert.equal(watching.on, false);
  page.frames(2);
  assert.equal(page.waiting(), 0);
  root.setAttribute("data-xpui-state", "busy");
  assert.deepEqual(outlines.map((one) => one.getAttribute("d")), drawn("offline"));
  mount(asRoot(root));
  assert.deepEqual(outlines.map((one) => one.getAttribute("d")), drawn("busy"));
});

test("another piece can have the light alone: it says nothing itself, and ends with the piece around it", () => {
  const markup = String(statusDrawing({ state: "away", className: "xpui-avatar__light" }));
  assert.ok(markup.startsWith('<span class="xpui-status-light xpui-avatar__light" data-xpui-state="away">'));
  assert.ok(!/role=|__word|data-xpui="/.test(markup));

  const { root, copy, outlines, watching } = light();
  copy.destroy();
  delete root.children[".xpui-status-light__said"];
  const life = new AbortController();
  const [inner] = mountStatusLights({ querySelectorAll: () => [root] } as unknown as ParentNode, life.signal);
  inner!.set("busy");
  assert.equal(root.getAttribute("data-xpui-state"), "busy");
  assert.equal(watching.on, true);
  life.abort();
  assert.equal(watching.on, false);
  assert.deepEqual(outlines.map((one) => one.getAttribute("d")), drawn("busy"));
});

test("a small one leaves gaps of whole pixels around its middle, at every size and sharpness", () => {
  for (let size = 6; size <= 48; size += 0.25) {
    const across = acrossOf(size);
    assert.ok(across - size < 2 && across - size >= -0.5, `${across} for ${size}`);
    const inPixels = (units: number): number => (units * across) / 12;
    for (const state of ["busy", "offline"] as const) {
      const bar = inPixels(2 * standOf(state, false, across).apart);
      assert.ok(Math.abs(bar - Math.round(bar)) < 1e-9 && bar > 1.5, `${bar} at ${across}`);
      assert.equal((across - Math.round(bar)) % 2, 0, `as much above as below, at ${across}`);
    }
  }
  const bars = [8, 10, 12, 14, 16].map((size) => Math.round((standOf("busy", false, acrossOf(size)).apart * acrossOf(size)) / 6));
  assert.deepEqual(bars, [2, 2, 2, 3, 3]);
});

/** A pen that keeps what it was told. */
function pen() {
  const told: string[] = [];
  const inks: string[] = [];
  const context = new Proxy({} as Record<string, unknown>, {
    get: (own, name: string) => (name in own ? own[name] : (...given: unknown[]) => (told.push(`${name} ${given.join(" ")}`), { addColorStop: (_: number, ink: string) => inks.push(ink) })),
    set: (own, name: string, value) => {
      own[name] = value;
      if (name === "fillStyle" && typeof value === "string") inks.push(value);
      if (name === "globalCompositeOperation") told.push(String(value));
      return true;
    },
  });
  return { told, inks, canvas: { width: 0, height: 0, getContext: () => context } as unknown as HTMLCanvasElement };
}
const grey: Lab = [0.6, 0, 0.01];
const lit = { front: grey, back: grey, bed: grey, light: grey, onDark: true, level: 1, swell: 0, meet: 0, side: 0, grey: 0, pale: 0 };

test("a small one is one whole disc, and the halves only colour it", () => {
  for (const state of states) {
    const { told, canvas } = pen();
    assert.ok(paintSmall(canvas, 12, standOf(state, false), lit));
    assert.deepEqual([canvas.width, canvas.height], [24, 24]);
    const disc = told.indexOf("arc 0 0 6 0 7");
    assert.ok(disc >= 0 && disc < told.indexOf("source-atop") && told.indexOf("source-atop") < told.findIndex((what) => what.startsWith("ellipse")), state);
  }
});

test("a rim in its own colour runs all the way round, over the dark and under the halves", () => {
  for (const across of [8, 12, 15]) {
    const { told, inks, canvas } = pen();
    paintSmall(canvas, across, standOf("busy", false, across), { ...lit, front: [0.7, 0, 0], bed: [0.1, 0, 0] });
    const [dark, rim] = [inks[0]!, inks[1]!];
    assert.notEqual(dark, rim);
    const inner = told.indexOf(`arc 0 0 ${across / 2 - Math.max(1, across / 12)} 7 0 true`);
    assert.ok(inner > told.indexOf("source-atop") && told[inner + 1] === "fill evenodd" && inner < told.findIndex((what) => what.startsWith("ellipse")), `at ${across}`);
  }
});

test("a grey that lets the ground through is one grey, also where a half lies on the rim", () => {
  const { inks, canvas } = pen();
  paintSmall(canvas, 12, standOf("offline", false), { ...lit, level: 0, bed: [0.1, 0, 0], front: [0.9, 0, 0, 0.5], back: [0.9, 0, 0, 0.5] });
  const [dark, ...greys] = inks;
  assert.equal(new Set(greys).size, 1);
  assert.notEqual(greys[0], dark);
  assert.ok(inks.every((ink) => ink.endsWith("/ 1.000)")));
  assert.equal(throughLight([0.9, 0, 0, 0.5], 0, 1).length, 3);
});

test("a light that is mounted inside a template has no window yet, and that is no mistake", () => {
  const { root, copy } = light();
  copy.destroy();
  const window = root.ownerDocument.defaultView;
  Object.assign(globalThis, { window });
  root.ownerDocument = { ...root.ownerDocument, defaultView: null };
  mount(asRoot(root)).set("busy");
  assert.equal(root.getAttribute("data-xpui-state"), "busy");
});

test("coming into sight it is painted again, in the colours of the ground it has now", () => {
  const { root, see } = light({ "data-xpui-size": "large" });
  let asked = 0;
  const view = root.ownerDocument.defaultView as unknown as { getComputedStyle: () => object };
  view.getComputedStyle = () => (asked++, { color: "rgb(0, 0, 0)", getPropertyValue: () => "" });
  see(false);
  asked = 0;
  see(true);
  assert.ok(asked >= 3);
});

test("online written out shows its word as well as online left out", async () => {
  const css = await readFile(new URL("./status-light.css", import.meta.url), "utf8");
  const rule = css.match(/^.*__word--online,$/m)![0];
  assert.ok(!rule.includes(":not([data-xpui-state])"));
  for (const state of ["busy", "away", "offline"]) assert.ok(rule.includes(`[data-xpui-state="${state}"]`));
});

test("called somewhere and destroyed in the same breath, it says and shows where it was called to", () => {
  const { page, copy, said, outlines } = light();
  page.holdObservers();
  copy.set("offline");
  copy.destroy();
  assert.equal(said.textContent, "Offline");
  assert.deepEqual(outlines.map((one) => one.getAttribute("d")), drawn("offline"));
});

const large = { "data-xpui-size": "large" };

test("a large one that is online breathes without a frame: painted at both ends, and one fades over the other", () => {
  const { page, over, outlines, asked } = light(large, undefined, true);
  painted.length = 0;
  page.frames(10);
  assert.equal(page.waiting(), 0);
  assert.equal(painted.length, 2);
  const [high, low] = painted;
  assert.notEqual(low!.on, high!.on);
  assert.deepEqual([low!.level.toFixed(4), low!.over, high!.level.toFixed(4), high!.over.toFixed(4)], ["1.0750", 0, "1.0750", "1.4250"]); // 1.25, a seventh less and more
  assert.equal(over.runs!.duration, 7000);
  const [was, d] = [asked.styles, outlines[0]!.getAttribute("d")];
  outlines[0]!.setAttribute("d", "");
  page.frames(200);
  assert.deepEqual([asked.styles, outlines[0]!.getAttribute("d"), painted.length], [was, "", 2], `no drawing, and it was ${d}`);
});

test("nothing else breathes, and without WebGL nothing runs for it", () => {
  const rest = (given: Record<string, string>, paints = true): boolean => {
    const { page, over } = light(given, undefined, paints);
    page.frames(200);
    assert.equal(page.waiting(), 0);
    return over.runs !== undefined;
  };
  assert.equal(rest(large), true);
  assert.equal(rest(large, false), false);
  assert.equal(rest({}), false);
  assert.equal(rest({ ...large, "data-xpui-breathes": "false" }), false);
  for (const state of ["busy", "away", "offline"]) assert.equal(rest({ ...large, "data-xpui-state": state }), false, state);
});

test("a change takes the breath along from where it is, and at the end of one it goes on from there", () => {
  const { page, copy, over } = light(large, undefined, true);
  page.frames(5);
  assert.ok(over.runs!.currentTime < 100, "it begins halfway, going up");
  over.runs!.currentTime = 1750; // the highest
  painted.length = 0;
  copy.set("busy");
  page.frames(1);
  assert.equal(over.runs, undefined);
  assert.ok(painted[0]!.level > 1.4, `${painted[0]!.level}`);
  page.frames(400);
  assert.deepEqual([page.waiting(), over.runs], [0, undefined]);
  copy.set("online");
  while (page.waiting() > 0) page.frames(1);
  const last = painted.at(-3)!.level; // and then both ends
  const { currentTime } = over.runs!;
  assert.ok(Math.abs(1.25 * (1 + 0.14 * Math.sin((currentTime / 3500) * Math.PI)) - last) < 0.003, `${currentTime} after ${last}`);
});

test("it stops out of sight, with less movement and as it is destroyed, stands at its middle, and begins again", () => {
  const { page, copy, see, over } = light(large, undefined, true);
  const isRunning = (): boolean => (page.frames(3), assert.equal(page.waiting(), 0), over.runs !== undefined);
  assert.equal(isRunning(), true);
  for (const stop of [(on: boolean) => see(!on), page.prefersReduced]) {
    stop(true);
    assert.equal(over.runs, undefined);
    assert.equal(painted.at(-1)!.level, 1.25);
    assert.equal(isRunning(), false);
    stop(false);
    assert.equal(isRunning(), true);
  }
  copy.destroy();
  assert.equal(over.runs, undefined);
  assert.equal(isRunning(), false);
});

test("a ring lies under the disc and over the glow", () => {
  const { told, inks, canvas } = pen();
  paintSmall(canvas, 10, standOf("online", false, 10), lit, { color: "white", width: 2 });
  assert.ok(told.indexOf("destination-over") < told.indexOf("arc 0 0 7 0 7"));
  assert.ok(inks.indexOf("white") > 0 && inks.indexOf("white") < inks.length - 1);
});

/** How much a selector weighs: classes, attributes and what is in `:not()` and `:is()`. There are no ids here. */
const weightOf = (selector: string): number => selector.match(/\.[\w-]+|\[[^\]]+\]/g)!.length;

test("in forced colours every state has the system's ink: no rule of a state weighs more", async () => {
  const css = await readFile(new URL("./status-light.css", import.meta.url), "utf8");
  const [own, forced] = css.split("@media (forced-colors: active)") as [string, string];
  for (const half of ["front", "back"]) {
    const weights = (from: string): number[] => [...from.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(([, , does]) => /(?:^|[\s;])color:/.test(does!)).flatMap(([, on]) => on!.replace(/\/\*.*?\*\//gs, "").split(/,(?![^(]*\))/)).filter((one) => one.trim().endsWith(`__${half}`)).map(weightOf);
    assert.ok(Math.max(...weights(forced)) >= Math.max(...weights(own)), half);
  }
});
