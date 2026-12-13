import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mock, test } from "node:test";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { installClock } from "../../../test/support/speed-clock.ts";
import { render } from "../../core/index.ts";
import { defaults, mount } from "./film-grain.ts";
import { JUMPS, JUMPS_AT, jumpsFor, LOOP_MS, STRENGTH } from "./rate.ts";
import { piece } from "./piece.ts";
import { tileFor, tileSide } from "./tile.ts";

/**
 * An animation on a clock the test turns by hand. Like WebKit's, it is pending until its first frame, and a pause that came
 * while it was pending is counted into its time when it runs again: the bug that a pause before `ready` would cause.
 */
interface Run {
  readonly frames: readonly { offset: number; transform: string; easing: string }[];
  playState: "running" | "paused" | "idle" | "finished";
  /** What `updateTiming` has set: the loops it is to run, and what it holds when it is over. */
  readonly timing: { iterations: number; fill: string };
  readonly currentTime: number;
  readonly effect: { updateTiming(timing: Partial<Run["timing"]>): void };
  readonly finished: Promise<void>;
  pending: boolean;
  cancelled: boolean;
  /** Whether each pause came while the animation was pending. */
  readonly pauses: boolean[];
  /** Its time, in ms. */
  time: number;
  readonly ready: Promise<void>;
}

interface Options {
  readonly ratio?: number;
  readonly saveData?: boolean;
  readonly motionLook?: string;
  readonly visible?: boolean;
  readonly strength?: number | undefined;
  /** How many of the first tiles the browser fails to make (toBlob says null). */
  readonly nulls?: number;
  readonly attributes?: Record<string, string>;
}

/** A page with what the grain asks of a browser: a canvas to draw on, idle time, and the layer that is moved. */
function grain({ ratio = 1, saveData = false, motionLook = "xpui-grain 1.2s steps(6) infinite", visible = true, strength, nulls = 0, attributes = {} }: Options = {}) {
  const page = openPage();
  const root = page.add(attributes);
  const doc = root.ownerDocument as unknown as Record<string, unknown>;
  let nullsLeft = nulls;
  const win = root.ownerDocument.defaultView as unknown as Record<string, unknown> & EventTarget & { matchMedia(query: string): EventTarget & { matches: boolean } };
  const motionQuery = win.matchMedia("(prefers-reduced-motion: reduce)");
  const queries = new Map<string, EventTarget & { matches: boolean }>();
  const query = (name: string): EventTarget & { matches: boolean } => {
    if (!queries.has(name)) queries.set(name, Object.assign(new EventTarget(), { matches: false }));
    return queries.get(name)!;
  };
  const dppx: (EventTarget & { matches: boolean })[] = [];

  const events = new EventTarget();
  const connection = Object.assign(new EventTarget(), { saveData });
  const idle: { id: number; run: (deadline: { timeRemaining(): number }) => void }[] = [];
  const canvases: { width: number; height: number; data: Uint8ClampedArray; blobs: number }[] = [];
  const runs: Run[] = [];
  const firstFrames: (() => void)[] = [];
  const watching = { on: false };
  let see: (entries: { isIntersecting: boolean }[]) => void = () => {};
  let looks = motionLook;
  let ids = 0;

  Object.assign(doc, {
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    visibilityState: visible ? "visible" : "hidden",
    createElement: () => {
      const made = { width: 0, height: 0, data: new Uint8ClampedArray(0), blobs: 0 };
      canvases.push(made);
      return Object.assign(made, {
        getContext: () => ({
          createImageData: (w: number, h: number) => (made.data = new Uint8ClampedArray(w * h * 4)) && { data: made.data },
          putImageData() {},
        }),
        toBlob: (done: (blob: Blob | null) => void) => (made.blobs++, done(nullsLeft-- > 0 ? null : new Blob(["tile"]))),
      });
    },
  });
  Object.assign(win, {
    matchMedia: (name: string) => {
      if (name.startsWith("(prefers-reduced-motion")) return motionQuery;
      if (name.startsWith("(resolution")) return dppx[dppx.push(Object.assign(new EventTarget(), { matches: false })) - 1]!;
      return query(name);
    },
    devicePixelRatio: ratio,
    navigator: { connection },
    getComputedStyle: () => ({ getPropertyValue: () => looks }),
    requestIdleCallback: (run: (deadline: { timeRemaining(): number }) => void) => (idle.push({ id: ++ids, run }), ids),
    cancelIdleCallback: (id: number) => void idle.splice(0, idle.length, ...idle.filter((one) => one.id !== id)),
    IntersectionObserver: class {
      constructor(tell: typeof see) {
        see = tell;
      }
      observe = (): void => void (watching.on = true);
      disconnect = (): void => void (watching.on = false);
    },
  });
  const clock = installClock(win);
  const layer = Object.assign(page.add({}, root), {
    animate(frames: Run["frames"], timing: { iterations?: number } = {}): Run {
      let first!: () => void;
      let over!: () => void;
      let abort!: () => void;
      let counted = false; // WebKit: a pause that came while pending
      // a cancelled animation's `finished` is rejected, and the browser marks it as handled
      const finished = new Promise<void>((resolve, reject) => ((over = resolve), (abort = reject)));
      finished.catch(() => {});
      const run: Run = Object.assign(
        { frames, playState: "running" as const, pending: true, cancelled: false, pauses: [] as boolean[], time: 0, currentTime: 0, timing: { iterations: timing.iterations ?? 1, fill: "none" } },
        {
          ready: new Promise<void>((resolve) => (first = resolve)),
          finished,
          effect: { updateTiming: (set: Partial<Run["timing"]>) => void Object.assign(run.timing, set) },
          play() { run.playState = "running"; },
          pause() { run.pauses.push(run.pending); counted ||= run.pending; run.playState = "paused"; },
          cancel() { run.playState = "idle"; run.cancelled = true; abort(); },
          /** Time passes. A loop that has been told how many times to run ends when it has. */
          tick(ms: number) {
            if (run.playState === "running" && !run.pending) run.time += ms;
            else if (run.playState === "paused" && counted) run.time += ms;
            if (run.playState === "running" && run.time >= run.timing.iterations * LOOP_MS) {
              run.time = run.timing.iterations * LOOP_MS;
              run.playState = "finished";
              over();
            }
          },
        },
      );
      Object.defineProperty(run, "currentTime", { get: () => run.time });
      runs.push(run);
      firstFrames.push(() => {
        run.pending = false;
        first();
      });
      return run;
    },
  });
  root.children[".xpui-film-grain__layer"] = layer;
  // the page's fake knows only `[name="value"]`: a pin of the speed is `[data-xpui-speed]`
  const closest = root.closest.bind(root);
  Object.assign(root, { closest: (selector: string) => { const name = selector.match(/^\[([\w-]+)\]$/)?.[1]; if (!name) return closest(selector); for (let at: typeof root | undefined = root; at; at = at.parent) if (at.hasAttribute(name)) return at; return null; } });
  Object.assign(root, { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 188 }), offsetWidth: 400, offsetHeight: 188 });

  /** Idle time passes until the tile is drawn, as it is in a browser, a slice at a time. */
  const draw = async (): Promise<number> => {
    let slices = 0;
    while (idle.length > 0) {
      idle.shift()!.run({ timeRemaining: () => 5 });
      slices++;
    }
    await new Promise(setImmediate); // the tile's address comes a moment after the last slice
    return slices;
  };
  const copy = mount(asRoot(root), strength === undefined ? {} : { strength });
  const pointer = (type: string, clientX: number, pointerType = "mouse"): void => void root.dispatchEvent(Object.assign(new Event(type), { pointerType, clientX, clientY: 90 }));
  return {
    page, root, copy, layer, doc, runs, canvases, pointer, idle, draw, watching, connection, clock,
    live: (): Run[] => runs.filter((run) => !run.cancelled),
    /** The first frame has been drawn: every animation that was pending is ready. */
    paint: async (): Promise<void> => {
      for (const frame of firstFrames.splice(0)) frame();
      await new Promise(setImmediate);
    },
    /** Time passes. */
    pass: (ms: number): void => void runs.forEach((run) => (run as unknown as { tick(ms: number): void }).tick(ms)),
    on: (): boolean => root.hasAttribute("data-xpui-on"),
    hear: (type: string): boolean => events.dispatchEvent(new Event(type)),
    hide: (hidden: boolean): void => {
      doc.visibilityState = hidden ? "hidden" : "visible";
      events.dispatchEvent(new Event("visibilitychange"));
    },
    see: (isIntersecting: boolean): void => see([{ isIntersecting }]),
    query: (name: string, on: boolean): void => {
      query(name).matches = on;
      query(name).dispatchEvent(new Event("change"));
    },
    look: (value: string): void => void (looks = value),
    zoom: (to: number): void => {
      win.devicePixelRatio = to;
      dppx.at(-1)!.dispatchEvent(new Event("change"));
    },
  };
}

test("on a page that can be seen, it draws its tile in idle time and then moves: twelve frames in one second, in a loop", async () => {
  const { copy, on, draw, live, root, canvases } = grain();
  assert.deepEqual([copy.state(), on(), canvases.length], ["off", false, 0]); // nothing yet: the tile is drawn when the page has time
  assert.ok((await draw()) > 1, "in slices, not in one go");
  assert.deepEqual([copy.state(), on(), canvases.length, live().length], ["moving", true, 1, 1]);
  const [run] = live();
  assert.equal(run!.frames.length, JUMPS + 1);
  assert.deepEqual(run!.frames.map(({ offset }) => Math.round(offset * JUMPS * 100) / 100), [...Array(JUMPS + 1).keys()]);
  assert.ok(run!.frames.every(({ easing }) => easing === "steps(1, end)"), "each frame is held until the next");
  assert.equal(run!.frames.at(-1)!.transform, run!.frames[0]!.transform, "the loop closes where it began");
  assert.equal(new Set(run!.frames.slice(0, JUMPS).map(({ transform }) => transform)).size, JUMPS, "each place is its own");
  assert.match(root.style.properties.get("--xpui-film-grain-tile")!, /^url\(blob:/);
  assert.equal(root.style.properties.get("--xpui-film-grain-size"), "256px");
});

test("every frame is a whole number of device pixels, at 1, 1.25, 1.5 and 3, and none is near the one before it", async () => {
  for (const ratio of [1, 1.25, 1.5, 2, 3]) {
    const n = tileSide(ratio);
    const { draw, live } = grain({ ratio });
    await draw();
    const jumps = jumpsFor(n);
    assert.equal(jumps.length, JUMPS);
    const run = live()[0]!;
    for (const [i, { x, y }] of jumps.entries()) {
      assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < n && y < n, `${ratio}: frame ${i}`);
      assert.equal(run.frames[i]!.transform, `translate3d(${x / ratio}px, ${y / ratio}px, 0)`);
      const device = [x / ratio, y / ratio].map((css) => Math.round(css * ratio * 1e6) / 1e6);
      assert.deepEqual(device, [x, y], `${ratio}: frame ${i} lies on whole device pixels`);
      const before = jumps[(i + JUMPS - 1) % JUMPS]!;
      const apart = (a: number, b: number): number => Math.min(Math.abs(a - b), n - Math.abs(a - b));
      assert.ok(Math.hypot(apart(x, before.x), apart(y, before.y)) >= n / 4 - 1, `${ratio}: frame ${i} is a quarter tile from the one before`);
    }
  }
});

test("less movement: the grain is drawn and shown, and it does not move, from the start and when it is switched on later", async () => {
  const first = grain();
  first.page.prefersReduced(true);
  await first.draw();
  assert.deepEqual([first.copy.state(), first.on(), first.canvases.length, first.runs.length], ["still", true, 1, 0]);

  const live = grain();
  await live.draw();
  assert.equal(live.copy.state(), "moving");
  live.page.prefersReduced(true);
  assert.deepEqual([live.copy.state(), live.on(), live.live().length, live.runs[0]!.cancelled], ["still", true, 0, true]);
  live.page.prefersReduced(false);
  assert.deepEqual([live.copy.state(), live.live().length], ["moving", 1]);

  for (const ask of ["still on the html element", "data-xpui-motion around it"]) {
    const one = grain();
    await one.draw();
    if (ask.startsWith("still")) one.page.html.classList.toggle("still", true);
    else one.root.setAttribute("data-xpui-motion", "reduced");
    assert.deepEqual([one.copy.state(), one.on(), one.live().length], ["still", true, 0], ask);
  }
});

test("a look that holds its grain still, as the studio's, gets a still grain, and so does it when less movement is asked for", async () => {
  const { draw, copy, on, runs, look, hear } = grain({ motionLook: "none" });
  await draw();
  assert.deepEqual([copy.state(), on(), runs.length], ["still", true, 0]);
  look("xpui-grain 1.2s steps(6) infinite");
  hear("visibilitychange");
  assert.deepEqual([copy.state(), runs.length], ["moving", 1]);
});

test("Save-Data: nothing is made, nothing is shown, and the tile is never drawn", async () => {
  const { copy, on, draw, canvases, runs, idle } = grain({ saveData: true });
  assert.deepEqual([idle.length, await draw(), copy.state(), on(), canvases.length, runs.length], [0, 0, "off", false, 0, 0]);

  const asked = grain();
  asked.query("(prefers-reduced-data: reduce)", true);
  assert.deepEqual([asked.idle.length, asked.copy.state()], [0, "off"], "prefers-reduced-data too, where a browser has it");
  assert.equal(await asked.draw(), 0);
  assert.equal(asked.canvases.length, 0);
});

test("Save-Data switched on while it moves: it goes off at once, and a tile still being drawn is given up", async () => {
  const moving = grain();
  await moving.draw();
  moving.connection.saveData = true;
  moving.connection.dispatchEvent(new Event("change"));
  assert.deepEqual([moving.copy.state(), moving.on(), moving.live().length], ["off", false, 0]);
  moving.connection.saveData = false;
  moving.connection.dispatchEvent(new Event("change"));
  assert.deepEqual([moving.copy.state(), moving.on(), moving.live().length], ["moving", true, 1]);

  const drawing = grain({ ratio: 3 });
  drawing.idle.shift()!.run({ timeRemaining: () => 0 });
  assert.equal(drawing.idle.length, 1, "half way");
  drawing.connection.saveData = true;
  drawing.connection.dispatchEvent(new Event("change"));
  assert.deepEqual([drawing.idle.length, drawing.copy.state(), drawing.canvases.every(({ blobs }) => blobs === 0)], [0, "off", true]);
});

test("forced colors: off, and back when they go", async () => {
  const { draw, query, copy, on, live } = grain();
  await draw();
  query("(forced-colors: active)", true);
  assert.deepEqual([copy.state(), on(), live().length], ["off", false, 0]);
  query("(forced-colors: active)", false);
  assert.deepEqual([copy.state(), on(), live().length], ["moving", true, 1]);
});

test("a hidden tab pauses it, still drawn, and it runs again when the tab is back; so does a box that is off screen", async () => {
  const { draw, paint, hide, see, copy, on, live, runs } = grain();
  await draw();
  await paint();
  const [run] = live();
  hide(true);
  assert.deepEqual([copy.state(), on(), run!.playState], ["paused", true, "paused"]);
  hide(false);
  assert.deepEqual([copy.state(), run!.playState, runs.length], ["moving", "running", 1]);

  see(false);
  assert.deepEqual([copy.state(), run!.playState], ["paused", "paused"]);
  hide(true);
  see(true);
  assert.deepEqual([copy.state(), run!.playState], ["paused", "paused"], "seen, and the tab is still hidden");
  hide(false);
  assert.deepEqual([copy.state(), run!.playState, runs.length], ["moving", "running", 1]);
});

test("a pause that comes before the first frame waits for it, and a resume starts the loop from now, not from the pause", async () => {
  const { draw, paint, hide, pass, live } = grain();
  await draw();
  const [run] = live();
  assert.equal(run!.pending, true, "the animation has not had its first frame");
  hide(true); // at once
  assert.deepEqual([run!.pauses, run!.playState], [[], "running"], "no pause while it is pending");
  await paint();
  assert.deepEqual([run!.pauses, run!.playState], [[false], "paused"], "paused as soon as it is ready, and not before");
  pass(1000); // an hour in a hidden tab
  hide(false);
  assert.equal(run!.playState, "running");
  pass(100);
  assert.equal(run!.time, 100, "100 ms after the resume it is 100 ms into the loop: the pause time is not counted");
  assert.deepEqual(run!.pauses, [false]);
});

test("hidden and back before the first frame: it was never paused, and it runs", async () => {
  const { draw, paint, hide, pass, live, copy } = grain();
  await draw();
  const [run] = live();
  hide(true);
  hide(false);
  await paint();
  assert.deepEqual([run!.pauses, run!.playState, copy.state()], [[], "running", "moving"], "wanted again by the time it was ready");
  pass(250);
  assert.equal(run!.time, 250);
});

test("the same for a box that is off screen, and for a grain that goes still before the first frame", async () => {
  const one = grain();
  await one.draw();
  const [run] = one.live();
  one.see(false);
  await one.paint();
  assert.deepEqual([run!.pauses, run!.playState], [[false], "paused"]);
  one.see(true);
  one.pass(100);
  assert.equal(run!.time, 100);

  const two = grain();
  await two.draw();
  const [other] = two.live();
  two.page.prefersReduced(true);
  await two.paint(); // the cancelled animation's ready is rejected in a browser: nothing is left to pause
  assert.deepEqual([other!.pauses, other!.cancelled, two.copy.state()], [[], true, "still"]);
});

test("opened in a tab that is hidden, it waits and does not make a movement", async () => {
  const { draw, hide, copy, runs, on } = grain({ visible: false });
  await draw();
  assert.deepEqual([copy.state(), on(), runs.length], ["paused", true, 0]);
  hide(false);
  assert.deepEqual([copy.state(), runs.length], ["moving", 1]);
});

test("destroy leaves nothing: the movement is cancelled, the layer is off, and no event wakes it again", async () => {
  const { draw, copy, root, live, runs, hide, see, page, connection, query, watching, idle } = grain();
  await draw();
  assert.equal(watching.on, true);
  copy.destroy();
  assert.deepEqual([runs.length, live().length, runs[0]!.cancelled], [1, 0, true]);
  assert.equal(root.hasAttribute("data-xpui-on"), false);
  assert.deepEqual([...root.style.properties.keys()], []);
  assert.equal(watching.on, false);
  hide(true);
  hide(false);
  page.prefersReduced(true);
  page.prefersReduced(false);
  connection.dispatchEvent(new Event("change"));
  query("(forced-colors: active)", true);
  query("(forced-colors: active)", false);
  assert.deepEqual([runs.length, root.hasAttribute("data-xpui-on"), idle.length], [1, false, 0]);
  see(true); // an observer that was disconnected cannot tell, and a late word changes nothing
  assert.equal(runs.length, 1);
});

test("destroyed while the tile is still being drawn: the drawing is given up, and the next grain draws its own", async () => {
  const one = grain({ ratio: 3 });
  one.idle.shift()!.run({ timeRemaining: () => 0 });
  assert.equal(one.idle.length, 1);
  one.copy.destroy();
  assert.deepEqual([one.idle.length, one.canvases.every(({ blobs }) => blobs === 0), one.root.hasAttribute("data-xpui-on")], [0, true, false]);
  const next = tileFor(one.doc as unknown as Document, 3, new AbortController().signal);
  assert.equal(one.idle.length, 1, "a new drawing is under way, not the one that was given up");
  await one.draw();
  assert.match((await next)!, /^blob:/);
});

test("two grains on one page draw one tile, and one going leaves the other its tile", () => {
  const page = openPage();
  const win = page.add({}).ownerDocument as unknown as { defaultView: Record<string, unknown> };
  const idle: (() => void)[] = [];
  Object.assign(win.defaultView, { requestIdleCallback: (go: (deadline: { timeRemaining(): number }) => void) => idle.push(() => go({ timeRemaining: () => 5 })), cancelIdleCallback() {} });
  const doc = Object.assign(win, { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }), toBlob: (done: (blob: Blob) => void) => done(new Blob(["a"])) }) });
  const asDocument = { defaultView: win.defaultView, createElement: doc.createElement } as unknown as Document;
  const first = new AbortController();
  const second = new AbortController();
  const a = tileFor(asDocument, 1, first.signal);
  const b = tileFor(asDocument, 1, second.signal);
  first.abort();
  while (idle.length > 0) idle.shift()!();
  return Promise.all([a, b]).then(([one, other]) => {
    assert.ok(one !== undefined && one === other, "the same tile");
    assert.ok(one.startsWith("blob:"));
  });
});

test("a new pixel ratio, by zoom or another screen, draws a new tile and new frames, and the old movement is dropped", async () => {
  const { draw, zoom, runs, live, copy, root } = grain();
  await draw();
  assert.equal(live().length, 1);
  zoom(2);
  assert.equal(copy.state(), "moving", "the old tile moves until the new one is drawn");
  await draw();
  assert.deepEqual([runs.length, live().length, runs[0]!.cancelled], [2, 1, true]);
  assert.equal(root.style.properties.get("--xpui-film-grain-size"), "256px");
  const n = tileSide(2);
  assert.equal(live()[0]!.frames[0]!.transform, `translate3d(${jumpsFor(n)[0]!.x / 2}px, ${jumpsFor(n)[0]!.y / 2}px, 0)`);
});

test("strength: left alone it is the look's own, and what is asked for is kept between 0 and 0.08", () => {
  for (const [asked, held] of [[undefined, undefined], [0.03, "0.03"], [0.5, "0.08"], [-1, "0"], [0, "0"], [Number.NaN, undefined], [defaults.strength, undefined]] as const) {
    const { root } = grain({ strength: asked });
    assert.equal(root.style.properties.get("--xpui-film-grain-strength"), held, String(asked));
  }
});

test("the tile: both light and dark specks, nothing in between, dark ones weaker, and it has no seam", async () => {
  const { draw, canvases } = grain();
  await draw();
  const { data } = canvases[0]!;
  const n = 256;
  let light = 0, dark = 0, lightAlpha = 0, darkAlpha = 0, darkMax = 0, lightMax = 0;
  for (let i = 0; i < n * n; i++) {
    const [r, g, b, a] = [data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!, data[i * 4 + 3]!];
    assert.ok((r === 0 || r === 255) && r === g && g === b, "light or dark, never gray");
    if (r === 255) (light++, (lightAlpha += a), (lightMax = Math.max(lightMax, a)));
    else (dark++, (darkAlpha += a), (darkMax = Math.max(darkMax, a)));
  }
  assert.ok(Math.abs(light / (light + dark) - 0.5) < 0.05, "about as many of each");
  assert.ok(darkMax <= 0.6 * 255 + 1, `dark specks stop at 0.6 of the strength (${darkMax})`);
  assert.ok(lightMax > 200, `light specks reach for the full strength (${lightMax})`);
  assert.ok(darkAlpha / dark < lightAlpha / light, "dark ones are weaker on average");
  // across the edge the tile is as alike as it is inside: wrapping, not a seam
  const step = (x1: number, x2: number): number => {
    let sum = 0;
    for (let y = 0; y < n; y++) sum += Math.abs(signed(data, y * n + x1) - signed(data, y * n + x2));
    return sum / n;
  };
  const inside = step(100, 101);
  const edge = step(n - 1, 0);
  assert.ok(Math.abs(edge - inside) < inside * 0.25 + 4, `edge ${edge.toFixed(1)}, inside ${inside.toFixed(1)}`);
});
const signed = (data: Uint8ClampedArray, i: number): number => (data[i * 4]! === 255 ? 1 : -1) * data[i * 4 + 3]!;

test("one slice of drawing never runs long, also with a processor that gives it little time", () => {
  const { idle, canvases } = grain({ ratio: 3 });
  let longest = 0;
  while (idle.length > 0) {
    const t = performance.now();
    idle.shift()!.run({ timeRemaining: () => 0 });
    longest = Math.max(longest, performance.now() - t);
  }
  assert.equal(canvases[0]!.blobs, 1);
  assert.ok(longest < 50, `the longest slice took ${longest.toFixed(1)} ms on this machine`);
});

test("without a script there is no grain, and in forced colors and on paper there is none either", () => {
  const css = readFileSync(new URL("./film-grain.css", import.meta.url), "utf8").replace(/\/\*[^]*?\*\//g, "");
  assert.match(css, /\.xpui-film-grain \{[^}]*display: none;/);
  assert.match(css, /\.xpui-film-grain\[data-xpui-on\] \{\s*display: block;/);
  assert.match(css, /@media \(forced-colors: active\), print \{\s*\.xpui-film-grain:not\(\[data-xpui-covers="stage"\]\) \{\s*display: none !important;/);
  assert.match(css, /pointer-events: none/);
  assert.doesNotMatch(css, /mix-blend-mode|blur|filter|prefers-reduced-motion/);
});

test("the strength is never above 0.08 in the stylesheet, whatever a look or a page says", () => {
  const css = readFileSync(new URL("./film-grain.css", import.meta.url), "utf8");
  assert.match(css, /opacity: min\(var\(--xpui-film-grain-strength, var\(--xpui-grain-opacity, 0\.05\)\), 0\.08\);/);
  assert.equal(STRENGTH.most, 0.08);
});

test("the markup: one hidden layer, and only what differs from the defaults is written", () => {
  const plain = render(piece, {}, "html");
  assert.match(plain, /<div class="xpui-film-grain" data-xpui="film-grain" aria-hidden="true"><span class="xpui-film-grain__layer"><\/span><\/div>/);
  assert.match(render(piece, { covers: "box" }, "html"), /data-xpui-covers="box"/);
  assert.match(render(piece, { strength: 0.03 }, "html"), /data-xpui-strength="0.03"/);
  assert.doesNotMatch(plain, /data-xpui-(covers|strength)|style=/);
});

test("the piece's own parameters are the two the design names, and the defaults are the library's", () => {
  assert.deepEqual(piece.params.slice(3).map(({ id }) => id), ["covers", "strength"]);
});

/** What is held: the addresses made for tiles and not yet revoked. */
function held() {
  const made = new Set<string>();
  let next = 0;
  const create = mock.method(URL, "createObjectURL", () => {
    const url = `blob:tile/${++next}`;
    made.add(url);
    return url;
  });
  const revoke = mock.method(URL, "revokeObjectURL", (url: string) => void made.delete(url));
  return { count: (): number => made.size, made: (): number => create.mock.callCount(), revoked: (): number => revoke.mock.callCount(), done: (): void => (create.mock.restore(), revoke.mock.restore()) };
}

test("a page that switches its look: the studio's holds the grain still at once, and back to another look it moves again", async () => {
  const { draw, copy, page, look, live, runs } = grain();
  await draw();
  assert.equal(copy.state(), "moving");
  look("none"); // what the studio's look says
  page.html.setAttribute("data-xpui-look", "studio");
  assert.deepEqual([copy.state(), live().length, runs[0]!.cancelled], ["still", 0, true]);
  look("xpui-grain 1.2s steps(6) infinite");
  page.html.setAttribute("data-xpui-look", "library");
  assert.deepEqual([copy.state(), live().length, runs.length], ["moving", 1, 2]);
  page.html.setAttribute("data-xpui-accent", "teal"); // anything else on the page is not its business
  assert.equal(runs.length, 2);
});

test("a page that switches its look after the grain is destroyed: nothing wakes it", async () => {
  const { draw, copy, page, look, runs } = grain();
  await draw();
  copy.destroy();
  look("none");
  page.html.setAttribute("data-xpui-look", "studio");
  look("x");
  page.html.setAttribute("data-xpui-look", "library");
  assert.equal(runs.length, 1);
});

test("zoomed through five pixel ratios it holds one tile, and destroyed it holds none", async () => {
  const addresses = held();
  try {
    const { draw, zoom, copy, canvases } = grain();
    await draw();
    assert.equal(addresses.count(), 1);
    for (const ratio of [1.25, 1.5, 2, 3, 1]) {
      zoom(ratio);
      await draw();
      assert.equal(addresses.count(), 1, `at ${ratio}`);
    }
    assert.deepEqual([addresses.made(), addresses.revoked(), canvases.length], [6, 5, 6]);
    copy.destroy();
    assert.equal(addresses.count(), 0, "destroy revokes the tile it held");
  } finally {
    addresses.done();
  }
});

test("a pixel ratio above 3 stretches the tile of 3 and draws nothing new, with jumps on whole device pixels", async () => {
  assert.deepEqual([tileSide(3), tileSide(4), tileSide(6), tileSide(10)], [768, 768, 768, 768]);
  const { draw, zoom, canvases, live, runs, root } = grain({ ratio: 3 });
  await draw();
  zoom(6);
  await draw();
  assert.deepEqual([canvases.length, runs.length, live().length, runs[0]!.cancelled], [1, 2, 1, true]);
  assert.equal(root.style.properties.get("--xpui-film-grain-size"), "256px");
  for (const { transform } of live()[0]!.frames) {
    for (const px of transform.match(/-?[\d.]+(?=px)/g)!) assert.ok(Number.isInteger(Math.round(+px * 6 * 1e6) / 1e6), `${transform} at 6`);
  }
});

test("two grains share one tile, and it is revoked when the last lets go", async () => {
  const addresses = held();
  try {
    const page = openPage();
    const root = page.add({});
    const win = root.ownerDocument.defaultView as unknown as Record<string, unknown>;
    const idle: (() => void)[] = [];
    Object.assign(win, { requestIdleCallback: (go: (deadline: { timeRemaining(): number }) => void) => idle.push(() => go({ timeRemaining: () => 5 })), cancelIdleCallback() {} });
    const doc = { defaultView: win, createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }), toBlob: (done: (blob: Blob) => void) => done(new Blob(["a"])) }) } as unknown as Document;
    const a = new AbortController();
    const b = new AbortController();
    const first = tileFor(doc, 1, a.signal);
    const second = tileFor(doc, 1, b.signal);
    while (idle.length > 0) idle.shift()!();
    await Promise.all([first, second]);
    assert.equal(addresses.count(), 1);
    a.abort();
    assert.equal(addresses.count(), 1, "the other still holds it");
    b.abort();
    assert.equal(addresses.count(), 0);
  } finally {
    addresses.done();
  }
});

test("a tile the browser cannot make is tried once more, and then left to the next event", async () => {
  const once = grain({ nulls: 1 });
  await once.draw();
  await once.draw();
  assert.deepEqual([once.copy.state(), once.canvases.length, once.live().length], ["moving", 2, 1]);

  const twice = grain({ nulls: 2 });
  await twice.draw();
  await twice.draw();
  assert.deepEqual([twice.copy.state(), twice.canvases.length, twice.live().length], ["off", 2, 0]);
  twice.hear("visibilitychange"); // anything that makes it look again asks again
  await twice.draw();
  assert.deepEqual([twice.copy.state(), twice.canvases.length], ["moving", 3]);
});

test("the stage: two halves and the layer in the one with the grain, and it is the library's own card, never the page", () => {
  const stage = render(piece, { covers: "stage" }, "html");
  assert.match(stage, /<div class="xpui-film-grain" data-xpui="film-grain" data-xpui-covers="stage" aria-hidden="true"><span class="xpui-film-grain__plain"><\/span><span class="xpui-film-grain__film"><span class="xpui-film-grain__layer"><\/span><\/span><\/div>/);
  assert.ok(piece.presets!.some(({ id, values }) => id === "card" && (values as { covers: string }).covers === "stage"));
});

test("the cut: a mouse pulls it between 15% and 85% on the spring that follows a finger, and it goes back to the middle", async () => {
  const { draw, page, root, pointer } = grain({ attributes: { "data-xpui-covers": "stage" } });
  await draw();
  const cut = (): string | undefined => root.style.properties.get("--xpui-film-grain-cut");
  pointer("pointermove", 120); // 30%
  page.frames(120);
  assert.equal(cut(), "30.000%");
  pointer("pointermove", 4);
  page.frames(120);
  assert.equal(cut(), "15.000%", "never closer to the edge than 15%");
  pointer("pointermove", 399);
  page.frames(120);
  assert.equal(cut(), "85.000%");
  pointer("pointerleave", 600);
  page.frames(120);
  assert.equal(cut(), "50.000%");
  assert.equal(page.waiting(), 0, "at rest nothing runs");
  const between: number[] = [];
  pointer("pointermove", 120);
  for (let i = 0; i < 40; i++) {
    page.frames(1);
    between.push(parseFloat(cut()!));
  }
  assert.ok(between.every((share) => share <= 50 && share >= 30 - 1e-6), "it goes there without overshooting");
  assert.ok(between[5]! > 30 && between[5]! < 50, "and it takes a moment to get there");
});

test("a finger and the keyboard get the stage at rest", async () => {
  const { draw, page, root, pointer } = grain({ attributes: { "data-xpui-covers": "stage" } });
  await draw();
  pointer("pointermove", 80, "touch");
  pointer("pointerleave", 80, "touch");
  root.dispatchEvent(Object.assign(new Event("keydown"), { key: "ArrowRight" }));
  page.frames(60);
  assert.equal(root.style.properties.get("--xpui-film-grain-cut"), undefined);
  assert.equal(page.waiting(), 0);
});

test("less movement: the cut lands at once, and the grain on its side is still, not off", async () => {
  const { draw, page, root, pointer, copy, on, live } = grain({ attributes: { "data-xpui-covers": "stage" } });
  page.prefersReduced(true);
  await draw();
  pointer("pointermove", 100);
  assert.equal(root.style.properties.get("--xpui-film-grain-cut"), "25.000%");
  assert.deepEqual([copy.state(), on(), live().length, page.waiting()], ["still", true, 0, 0]);
});

test("Save-Data: two plain halves, the tile never drawn, and the cut still follows a mouse", async () => {
  const { draw, page, root, pointer, copy, on, canvases } = grain({ saveData: true, attributes: { "data-xpui-covers": "stage" } });
  assert.equal(await draw(), 0);
  pointer("pointermove", 100);
  page.frames(100);
  assert.deepEqual([copy.state(), on(), canvases.length, root.style.properties.get("--xpui-film-grain-cut")], ["off", false, 0, "25.000%"]);
});

test("the stage by hand: pull(share) and pull(), and nothing outside a stage", async () => {
  const stage = grain({ attributes: { "data-xpui-covers": "stage" } });
  stage.page.prefersReduced(true);
  stage.copy.pull(0.7);
  assert.equal(stage.root.style.properties.get("--xpui-film-grain-cut"), "70.000%");
  stage.copy.pull();
  assert.equal(stage.root.style.properties.get("--xpui-film-grain-cut"), "50.000%");
  stage.copy.destroy();
  assert.equal(stage.root.style.properties.get("--xpui-film-grain-cut"), undefined, "destroy takes it away");

  const plain = grain();
  plain.copy.pull(0.7);
  assert.equal(plain.root.style.properties.get("--xpui-film-grain-cut"), undefined);
});

test("the stage's stylesheet: always there, 188px, two halves with the open cut, and the layer only when it is on", () => {
  const css = readFileSync(new URL("./film-grain.css", import.meta.url), "utf8").replace(/\/\*[^]*?\*\//g, "");
  assert.match(css, /\[data-xpui-covers="stage"\] \{[^}]*display: grid;[^}]*column-gap: var\(--xpui-gap-cut\);[^}]*height: 188px;/);
  assert.match(css, /\[data-xpui-covers="stage"\]:not\(\[data-xpui-on\]\) \.xpui-film-grain__layer \{\s*display: none;/);
  assert.match(css, /border-start-end-radius: var\(--xpui-radius-cut\)/);
  assert.match(css, /opacity: min\(var\(--xpui-film-grain-strength, var\(--xpui-grain-opacity, 0\.05\)\), 0\.08\)/, "the cap holds also without the token sheet");
});

/** The speed guard: how the grain follows the level, and that it changes level only where a loop ends. */
const SLOW_SCREEN = { work: 30 } as const;
const QUIET_SCREEN = { work: 3 } as const;
type Screen = typeof SLOW_SCREEN | typeof QUIET_SCREEN;

/** A moving grain whose first animation has had its first frame. */
async function moving(options: Options = {}) {
  const g = grain(options);
  await g.draw();
  await g.paint();
  return g;
}

/** Time passes for the screen, the guard and the animation together, 50 ms at a time, and what is waiting on a promise is let run, and a new animation has its first frame. */
async function advance(g: Awaited<ReturnType<typeof moving>>, ms: number, screen: Screen = QUIET_SCREEN): Promise<void> {
  for (let left = ms; left > 0; left -= 50) {
    g.clock.play(Math.min(50, left), screen);
    g.pass(Math.min(50, left));
    await g.paint(); // a new animation has its first frame
  }
}

/** Until the grain has `count` animations made. */
async function until(g: Awaited<ReturnType<typeof moving>>, count: number, screen: Screen = QUIET_SCREEN): Promise<void> {
  for (let waited = 0; g.runs.length < count; waited += 50) {
    assert.ok(waited < 300000, `still ${g.runs.length} animations`);
    await advance(g, 50, screen);
  }
}

test("at full it is what it has always been: the same twelve places, the same loop, one animation", async () => {
  assert.deepEqual(
    jumpsFor(256),
    [[130, 135], [217, 137], [155, 115], [122, 215], [174, 41], [45, 70], [149, 32], [152, 147], [107, 216], [206, 196], [81, 159], [64, 14]].map(([x, y]) => ({ x, y })),
  );
  const g = await moving();
  const [run] = g.live();
  assert.deepEqual([g.runs.length, run!.frames.length, run!.timing.iterations], [1, JUMPS + 1, Infinity]);
  assert.equal(run!.frames[3]!.transform, "translate3d(122px, 215px, 0)");
  await advance(g, 120000);
  assert.deepEqual([g.runs.length, g.live()[0] === run, run!.timing.iterations], [1, true, Infinity], "a quiet screen: nothing changes, ever");
});

/** The twelve places as they were chosen before the speed guard, copied: at full nothing may change, at any size of tile. */
function shipped(n: number): { x: number; y: number }[] {
  let seed = 11;
  const next = (): number => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const around = (a: number, b: number): number => Math.min(Math.abs(a - b), n - Math.abs(a - b));
  const out: { x: number; y: number }[] = [];
  for (let last = { x: 0, y: 0 }; out.length < 12; ) {
    const at = { x: Math.floor(next() * n), y: Math.floor(next() * n) };
    if (out.length > 0 && Math.hypot(around(at.x, last.x), around(at.y, last.y)) < n / 4) continue;
    out.push(at);
    last = at;
  }
  return out;
}

test("the full loop is the one that shipped, at every tile size from 8 to 2048", () => {
  for (let n = 8; n <= 2048; n++) assert.deepEqual(jumpsFor(n), shipped(n), `${n}`);
  assert.deepEqual(jumpsFor(300, 12), shipped(300));
});

test("each level is the same grain with fewer jumps: 12, 8, 6 and 1 a second, the same first place, a quarter tile between all of them", () => {
  for (const n of [256, 320, 384, 512, 768]) {
    const places = Object.fromEntries(Object.entries(JUMPS_AT).map(([level, count]) => [level, jumpsFor(n, count)]));
    assert.deepEqual(Object.values(places).map((list) => list.length), [12, 8, 6, 1]);
    for (const [level, list] of Object.entries(places)) {
      assert.deepEqual(list[0], places.full![0], `${n}: ${level} begins where the others do`);
      assert.ok(new Set(list.map(({ x, y }) => `${x},${y}`)).size === list.length, `${n}: ${level} has no place twice`);
      for (const [i, { x, y }] of list.entries()) {
        const before = list[(i + list.length - 1) % list.length]!;
        const apart = (a: number, b: number): number => Math.min(Math.abs(a - b), n - Math.abs(a - b));
        if (list.length > 1) assert.ok(Math.hypot(apart(x, before.x), apart(y, before.y)) >= n / 4 - 1, `${n}: ${level} frame ${i}`);
        assert.ok(Number.isInteger(x) && Number.isInteger(y), `${n}: ${level} frame ${i} is a whole pixel`);
      }
    }
  }
});

test("it steps down only where the loop ends: the loop that runs is told to end, and nothing on the layer moves at the change", async () => {
  const g = await moving();
  const [full] = g.live();
  g.pass(400);
  g.clock.play(1500, SLOW_SCREEN); // the guard finds the frames slow
  assert.deepEqual([g.runs.length, full!.cancelled, full!.timing, full!.playState, full!.time], [1, false, { iterations: 1, fill: "forwards" }, "running", 400], "it is told to end with its loop, 400 ms in");
  assert.equal(g.layer.style.properties.has("transform"), false, "nothing is held or moved by hand");
  g.pass(599);
  await Promise.resolve();
  assert.deepEqual([g.runs.length, full!.playState, full!.cancelled], [1, "running", false], "599 ms later it is still in its loop");
  g.pass(1);
  await Promise.resolve();
  assert.deepEqual([g.runs.length, full!.cancelled, full!.playState], [2, true, "idle"], "at the end the next one begins");
  const [light] = g.live();
  assert.equal(light!.frames.length, JUMPS_AT.light + 1);
  assert.equal(light!.frames[0]!.transform, full!.frames[0]!.transform, "it begins where the loop ended");
  assert.equal(full!.frames.at(-1)!.transform, light!.frames[0]!.transform, "which is where the full loop closes");
  assert.deepEqual([light!.frames.at(-1)!.transform === light!.frames[0]!.transform, light!.timing.iterations], [true, Infinity]);
  assert.equal(g.layer.style.properties.has("transform"), false, "and the layer is the animation's again");
  assert.equal(g.copy.state(), "moving");
});

test("a change several loops in is made at the end of the loop it comes in, never in the middle: 2.4 seconds in, at 3.0", async () => {
  const g = await moving();
  const [full] = g.live();
  await advance(g, 2400);
  assert.deepEqual([g.runs.length, full!.time, full!.playState], [1, 2400, "running"], "two loops and 400 ms in, nothing changed yet");
  g.page.html.setAttribute("data-xpui-speed", "light");
  assert.deepEqual([full!.timing.iterations, full!.cancelled], [3, false], "it is to run the loop it is in, the third, and no more");
  await advance(g, 599);
  assert.deepEqual([g.runs.length, full!.playState, full!.time], [1, "running", 2999]);
  await advance(g, 1);
  assert.deepEqual([g.runs.length, full!.cancelled, g.live()[0]!.frames.length], [2, true, JUMPS_AT.light + 1]);
});

test("the same when it is the guard that says so: a grain that is many loops in ends at a whole number of loops", async () => {
  for (const before of [11300, 11650, 11950]) { // the guard looks at 0 s and at 12 s, so a slowness is found at the look after it began
    const g = await moving();
    const [full] = g.live();
    await advance(g, before);
    await advance(g, 4000, SLOW_SCREEN);
    assert.equal(full!.cancelled, true, `${before}`);
    assert.ok(full!.time >= before && full!.time % LOOP_MS === 0 && full!.time === full!.timing.iterations * LOOP_MS, `${before}: it ended at ${full!.time}`);
  }
});

test("a second change while the first waits for the end of its loop changes nothing yet: one new animation, made for the level then", async () => {
  const g = await moving();
  const [full] = g.live();
  g.pass(100);
  g.page.html.setAttribute("data-xpui-speed", "light");
  g.page.html.setAttribute("data-xpui-speed", "lean");
  assert.deepEqual([g.runs.length, full!.timing.iterations], [1, 1]);
  await advance(g, 899);
  assert.deepEqual([g.runs.length, full!.cancelled], [1, false]);
  await advance(g, 1);
  assert.deepEqual([g.runs.length, full!.cancelled], [2, true]);
  assert.equal(g.live()[0]!.frames.length, JUMPS_AT.lean + 1, "the level it is at when the loop ends");
});

test("a level that is changed back before the loop ends is not left: the loop goes on", async () => {
  const g = await moving();
  const [full] = g.live();
  g.pass(100);
  g.page.html.setAttribute("data-xpui-speed", "lean");
  assert.equal(full!.timing.iterations, 1);
  g.page.html.removeAttribute("data-xpui-speed");
  assert.deepEqual([full!.timing.iterations, full!.timing.fill], [Infinity, "none"]);
  await advance(g, 3000);
  assert.deepEqual([g.runs.length, full!.cancelled], [1, false]);
});

test("a pinned grain is not timed at all, and a page that pins `still` holds the first frame", async () => {
  const g = grain({ attributes: { "data-xpui-speed": "lean" } });
  await g.draw();
  await g.paint();
  assert.deepEqual([g.live()[0]!.frames.length, g.clock.waiting().frames, g.clock.waiting().timers], [JUMPS_AT.lean + 1, 0, 0]);
  g.clock.play(60000, SLOW_SCREEN);
  assert.deepEqual([g.clock.counts.frames, g.clock.counts.timers, g.runs.length], [0, 0, 1]);

  const held = grain({ attributes: { "data-xpui-speed": "still" } });
  await held.draw();
  assert.deepEqual([held.copy.state(), held.runs.length, held.layer.style.properties.get("transform") === `translate3d(${jumpsFor(256)[0]!.x}px, ${jumpsFor(256)[0]!.y}px, 0)`], ["still", 0, true]);
  held.copy.destroy();
  assert.equal(held.layer.style.properties.has("transform"), false);
});

test("still: the first frame is held where the loop ended, no animation runs, and it is brought back at a loop's end", async () => {
  const g = await moving();
  const [full] = g.live();
  await advance(g, 40000, SLOW_SCREEN);
  assert.equal(g.copy.state(), "still");
  assert.deepEqual([g.live().length, g.runs.every(({ cancelled }) => cancelled)], [0, true]);
  assert.equal(g.layer.style.properties.get("transform"), full!.frames[0]!.transform, "held exactly where the full loop began and ended");
  assert.equal(g.on(), true, "still shown");
  const made = g.runs.length;
  assert.deepEqual([g.clock.waiting().frames + g.clock.waiting().timers > 0], [true], "the guard still looks now and then: it is the only way back");
  await until(g, made + 1);
  assert.equal(g.copy.state(), "moving");
  assert.equal(g.layer.style.properties.has("transform"), false);
  assert.equal(g.live()[0]!.frames[0]!.transform, full!.frames[0]!.transform, "it begins in the held place");
  assert.ok(g.live()[0]!.frames.length > 2, "and the jumps are back");
});

test("less motion that comes while a level waits for its loop's end takes the grain still at once: that is the visitor's, not a level", async () => {
  const g = await moving();
  const [full] = g.live();
  g.pass(300);
  g.clock.play(1500, SLOW_SCREEN);
  assert.equal(full!.timing.iterations, 1);
  g.page.prefersReduced(true);
  assert.deepEqual([g.copy.state(), full!.cancelled, g.live().length, g.layer.style.properties.has("transform")], ["still", true, 0, false]);
  g.pass(2000);
  await Promise.resolve();
  assert.equal(g.runs.length, 1, "nothing is made when the old loop would have ended");
});

test("the grain asks the guard for frames only while it moves: none at rest, hidden, off screen, still, destroyed, or in Save-Data", async () => {
  const waiting = (g: { clock: { waiting(): { frames: number; timers: number; channels: number } } }): number => Object.values(g.clock.waiting()).reduce((a, b) => a + b, 0);
  const g = await moving();
  assert.equal(g.clock.waiting().frames, 1, "moving: a look");
  g.hide(true);
  assert.equal(waiting(g), 0, "hidden");
  g.hide(false);
  assert.equal(g.clock.waiting().frames, 1);
  g.see(false);
  assert.equal(waiting(g), 0, "off screen");
  g.see(true);
  g.page.prefersReduced(true);
  assert.equal(waiting(g), 0, "less movement");
  g.clock.play(120000, QUIET_SCREEN);
  assert.deepEqual([g.clock.counts.frames - 1 > 0], [true]); // the looks it had before
  const before = [g.clock.counts.frames, g.clock.counts.timers];
  g.clock.play(120000, QUIET_SCREEN);
  assert.deepEqual([g.clock.counts.frames, g.clock.counts.timers], before, "and none after");
  g.page.prefersReduced(false);
  assert.equal(g.clock.waiting().frames, 1);
  g.copy.destroy();
  assert.equal(waiting(g), 0, "destroyed");

  const saving = grain({ saveData: true });
  await saving.draw();
  saving.clock.play(60000, SLOW_SCREEN);
  assert.deepEqual([saving.clock.counts.frames, saving.clock.counts.timers, saving.copy.state()], [0, 0, "off"]);
  const idle = grain();
  idle.clock.play(60000, SLOW_SCREEN);
  assert.deepEqual([idle.clock.counts.frames, idle.clock.counts.timers, idle.copy.state()], [0, 0, "off"], "before its tile is drawn");
});

test("a grain that was destroyed while a level waited leaves nothing on the layer", async () => {
  const g = await moving();
  g.pass(300);
  g.clock.play(1500, SLOW_SCREEN);
  g.copy.destroy();
  g.pass(2000);
  await Promise.resolve();
  assert.deepEqual([g.runs.length, g.layer.style.properties.has("transform"), g.live().length], [1, false, 0]);
});

test("a grain begins at full: the guard has timed nothing before the first animation", async () => {
  const g = grain();
  g.clock.play(5000, SLOW_SCREEN); // no run is open yet, so nothing is timed
  assert.equal(g.runs.length, 0);
  await g.draw();
  assert.equal(g.live()[0]!.frames.length, JUMPS + 1, "the guard has timed nothing yet: it starts at full");
});
