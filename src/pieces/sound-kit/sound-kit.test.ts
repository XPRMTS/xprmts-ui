import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { attributes, normalizeValues, render } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { soundState, VOICES } from "../../behaviours/sound.ts";
import { demo } from "./demo.ts";
import { shapePath, SHOWN } from "./markup.ts";
import { piece } from "./piece.ts";
import { place } from "./place.ts";
import { AXIS_MS, HEARD_ATTRIBUTE, mount, SOUND_KEY } from "./sound-kit.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** Only what the card asks of Web Audio: how many sounds it started, and nothing that plays. */
class Context {
  state = "running";
  readonly sampleRate = 48000;
  readonly currentTime = 0;
  readonly destination = {};
  started = 0;
  createBuffer(_: number, length: number) { const data = new Float32Array(length); return { getChannelData: () => data }; }
  createBufferSource() {
    return { buffer: null, onended: null, connect: () => {}, disconnect: () => {}, start: () => void this.started++, stop: () => {} };
  }
  createGain() { return { gain: { cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: () => {}, disconnect: () => {} }; }
  resume(): Promise<void> { return Promise.resolve(); }
  suspend(): Promise<void> { return Promise.resolve(); }
}

/** A Web Animation as the card asks of it: its frames, its timing, and a `finished` the test settles. */
class Lit {
  readonly frames: readonly Record<string, unknown>[];
  readonly timing: { duration: number; delay?: number; easing: string; fill: string };
  cancelled = false;
  readonly finished: Promise<void>;
  end!: () => void;
  constructor(frames: readonly Record<string, unknown>[], timing: Lit["timing"]) {
    this.frames = frames;
    this.timing = timing;
    this.finished = new Promise<void>((resolve, reject) => {
      this.end = resolve;
      this.cancel = () => {
        this.cancelled = true;
        reject(new DOMException("cancelled", "AbortError"));
      };
    });
    this.finished.catch(() => {}); // a browser marks this rejection as handled, as the Web Animations spec says
  }
  cancel!: () => void;
}

interface Setup {
  readonly offer?: string | null;
  readonly stored?: string | null;
  readonly audio?: boolean;
}

function open({ offer = null, stored = null, audio = true }: Setup = {}) {
  const page: Page = fakePage();
  const contexts: Context[] = [];
  const Made = class extends Context {
    constructor() {
      super();
      contexts.push(this);
    }
  };
  const storage = { value: stored, getItem: (key: string) => (key === SOUND_KEY ? storage.value : null), setItem: (_: string, value: string) => void (storage.value = value), removeItem: () => void (storage.value = null) };
  const activation = { isActive: true };
  Object.assign(page.window, { localStorage: storage, ...(audio && { AudioContext: Made }) });
  Object.assign((page.window as unknown as { navigator: object }).navigator, { userActivation: activation });
  const style = (page.window as unknown as { getComputedStyle: (of: Item) => { getPropertyValue(name: string): string } }).getComputedStyle;
  Object.assign(page.window, {
    getComputedStyle: (of: Item) => ({ ...style(of), getPropertyValue: (name: string) => (name === "--xpui-time-light" ? "420ms" : "") }),
  });
  const html = page.document.querySelector("html")!;
  if (offer !== null) html.setAttribute("data-xpui-sound", offer);

  const values = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  page.body.append(root);
  const plates = root.querySelectorAll(".xpui-sound-kit__plate");
  const lights = new Map<Item, Lit[]>();
  for (const plate of plates) {
    const heard = plate.querySelector(".xpui-sound-kit__heard")!;
    lights.set(plate, []);
    Object.assign(heard, { animate: (frames: Lit["frames"], timing: Lit["timing"]) => (lights.get(plate)!.push(new Lit(frames, timing)), lights.get(plate)!.at(-1)) });
  }
  const copy = mount(asRoot(root));
  const [openPlate, closePlate] = plates as [Item, Item];
  return {
    page, root, copy, contexts, activation, storage, html, plates, openPlate, closePlate, lights,
    started: (): number => contexts.reduce((sum, context) => sum + context.started, 0),
    /** What a visitor can see: which plates can be pressed, and which are lit. */
    look: () => plates.map((plate) => [plate.hasAttribute("disabled"), plate.hasAttribute(HEARD_ATTRIBUTE)]),
  };
}

const settle = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

test("the markup is the picture: two plates, disabled until the script has them, each with its shape, name and length", () => {
  const html = render(piece, {}, "html");
  for (const { sound, name } of SHOWN) {
    assert.ok(html.includes(`data-xpui-sound-name="${sound}"`));
    assert.ok(html.includes(`<path d="${shapePath(sound)}"/>`), `${sound}'s shape is drawn from its own numbers`);
    assert.ok(html.includes(`<span class="xpui-sound-kit__said">Play the ${name} sound, ${VOICES[sound].ms} ms</span>`));
    assert.ok(html.includes(`>${VOICES[sound].ms} ms</span>`));
  }
  assert.equal(html.match(/<button[^>]* disabled>/g)?.length, 2);
  assert.equal(html.match(/class="xpui-sound-kit__face" aria-hidden="true"/g)?.length, 1 * 2, "what is drawn and written on a plate is not read twice");
  assert.equal(html.match(/class="xpui-sound-kit__heard" aria-hidden="true"/g)?.length, 2);
  assert.doesNotMatch(html, /<audio|autoplay/);
});

test("mounted, the plates can be pressed, and nothing is made until one is", () => {
  const it = open();
  assert.deepEqual(it.look(), [[false, false], [false, false]]);
  assert.ok(it.root.hasAttribute("data-xpui-set"));
  assert.equal(it.contexts.length, 0);
  assert.equal(soundState(it.page.document as unknown as Document), "none");
});

test("without Web Audio the plates stay a picture", () => {
  const it = open({ audio: false });
  assert.deepEqual(it.look(), [[true, false], [true, false]]);
});

test("a press plays the plate's sound, without the page's word and past a mute, and lights what has been heard in real time", async () => {
  const it = open({ offer: null, stored: "off" });
  it.page.click(it.openPlate);
  assert.equal(it.started(), 1);
  assert.deepEqual(it.look(), [[false, true], [false, false]]);
  const [sweep, out] = it.lights.get(it.openPlate)! as [Lit, Lit];
  assert.deepEqual(sweep.frames, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }]);
  assert.deepEqual(sweep.timing, { duration: AXIS_MS, easing: "linear", fill: "both" });
  assert.deepEqual(out.frames, [{ opacity: 1 }, { opacity: 0 }]);
  assert.deepEqual(out.timing, { duration: 420, delay: AXIS_MS, easing: "cubic-bezier(0.55, 0, 0.75, 0.2)", fill: "both" });
  out.end();
  await settle();
  assert.deepEqual(it.look(), [[false, false], [false, false]], "at rest once the light is out");
  assert.ok(sweep.cancelled && out.cancelled, "nothing is held");
});

test("a press again starts the sound and its light over", async () => {
  const it = open();
  it.page.click(it.closePlate);
  const [sweep, out] = it.lights.get(it.closePlate)! as [Lit, Lit];
  it.page.click(it.closePlate);
  assert.equal(it.started(), 2);
  assert.ok(sweep.cancelled && out.cancelled);
  const [, , again, againOut] = it.lights.get(it.closePlate)! as [Lit, Lit, Lit, Lit];
  await settle();
  assert.deepEqual(it.look(), [[false, false], [false, true]], "the old light's end does not put out the new one");
  againOut.end();
  await settle();
  assert.deepEqual(it.look(), [[false, false], [false, false]]);
  assert.ok(again.cancelled);
});

test("with less motion the light comes whole, for as long, and goes out", () => {
  const it = open();
  it.page.prefersReduced(true);
  it.page.click(it.openPlate);
  const [sweep] = it.lights.get(it.openPlate)! as [Lit];
  assert.deepEqual(sweep.frames[0], { clipPath: "inset(0)" });
  assert.equal(sweep.timing.duration, AXIS_MS);
});

test("outside a press nothing plays and nothing lights", () => {
  const it = open();
  it.activation.isActive = false;
  it.page.click(it.openPlate);
  assert.equal(it.contexts.length, 0);
  assert.deepEqual(it.look(), [[false, false], [false, false]]);
});

test("the handle plays the page's own sounds only where the page allows them and the visitor turned them on, and keeps that", () => {
  const off = open({ stored: "on" });
  assert.equal(off.copy.play("open"), false, "the page did not allow sound");
  assert.equal(off.contexts.length, 0);

  const it = open({ offer: "" });
  assert.equal(it.copy.on, false, "a visitor who never chose hears nothing");
  assert.equal(it.copy.play("open"), false);
  assert.equal(it.contexts.length, 0);
  it.copy.choose("on");
  assert.equal(it.storage.value, "on");
  assert.equal(it.copy.on, true);
  assert.equal(it.copy.play("open"), true);
  it.copy.choose("off");
  assert.equal(it.copy.choice, "off");
  assert.equal(it.copy.play("close"), false);
  assert.equal(it.started(), 1);
});

test("destroyed, it lets go of everything: no listener, no light, and the plates are a picture again", () => {
  const it = open();
  it.page.click(it.openPlate);
  const [sweep, out] = it.lights.get(it.openPlate)! as [Lit, Lit];
  it.copy.destroy();
  assert.ok(sweep.cancelled && out.cancelled);
  assert.deepEqual(it.look(), [[true, false], [true, false]]);
  assert.ok(!it.root.hasAttribute("data-xpui-set"));
  it.page.click(it.closePlate);
  assert.equal(it.started(), 1, "a press after that plays nothing");
  assert.equal(it.copy.play("open"), false);
  for (const plate of it.plates) assert.equal(plate.listeners.length, 0);
});

test("it fits two plates side by side, follows every page setting, and has no settings of its own", () => {
  assert.deepEqual(place, { width: { least: 240, best: 400 }, shows: "itself", ignores: [] });
  assert.deepEqual(piece.params.map(({ id }) => id), ["look", "accent", "display"]);
});

test("the demo", async () => {
  await checkDemo(demo, () => {
    const it = open();
    return { page: it.page, copy: it.copy, look: it.look };
  });
});
