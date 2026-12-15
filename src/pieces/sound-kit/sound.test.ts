import assert from "node:assert/strict";
import { test } from "node:test";
import { canSound, chooseSound, hearSound, playSound, render, shapeOf, SOUND_EVENT, SOUND_KEY, soundChoice, soundOn, SOUNDS, soundState, VOICES, type Sound } from "../../behaviours/sound.ts";

/** The shared tests for src/behaviours/sound.ts: what a page and a visitor say, the one context, and the sounds themselves. */

const dbOf = (samples: Float32Array): number => 20 * Math.log10(samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0));

class Param {
  readonly said: string[] = [];
  cancelScheduledValues(at: number): void { this.said.push(`cancel ${at}`); }
  setValueAtTime(value: number, at: number): void { this.said.push(`${value} at ${at}`); }
  linearRampToValueAtTime(value: number, at: number): void { this.said.push(`to ${value} by ${at}`); }
}
class Node {
  connected = 0;
  connect<To>(to: To): To { this.connected++; return to; }
  disconnect(): void { this.connected = 0; }
}
class Source extends Node {
  buffer: { readonly length: number } | null = null;
  startAt: number | undefined;
  stopAt: number | undefined;
  ended = false;
  onended: (() => void) | null = null;
  start(at = 0): void { this.startAt = at; }
  stop(at = 0): void { this.stopAt = at; }
  /** The browser says it has ended. */
  end(): void { this.ended = true; this.onended?.(); }
  get live(): boolean { return !this.ended && this.stopAt === undefined; }
}
class Gain extends Node { readonly gain = new Param(); }

/** A Web Audio context, as far as the kit asks of it, that writes down what it was asked. */
class Context {
  state = "running";
  readonly sampleRate = 48000;
  currentTime = 0;
  readonly destination = new Node();
  readonly sources: Source[] = [];
  readonly gains: Gain[] = [];
  readonly asked: string[] = [];
  readonly options: unknown;
  constructor(options?: unknown) { this.options = options; }
  createBuffer(_: number, length: number) { const data = new Float32Array(length); return { length, getChannelData: () => data }; }
  createBufferSource(): Source { const made = new Source(); this.sources.push(made); return made; }
  createGain(): Gain { const made = new Gain(); this.gains.push(made); return made; }
  resume(): Promise<void> { this.asked.push("resume"); this.state = "running"; return Promise.resolve(); }
  suspend(): Promise<void> { this.asked.push("suspend"); this.state = "suspended"; return Promise.resolve(); }
}

class Storage {
  value: string | null;
  blocked = false;
  constructor(value: string | null) { this.value = value; }
  getItem(key: string): string | null { if (this.blocked) throw new DOMException("denied", "SecurityError"); return key === SOUND_KEY ? this.value : null; }
  setItem(key: string, value: string): void { if (this.blocked) throw new DOMException("denied", "SecurityError"); if (key === SOUND_KEY) this.value = value; }
  removeItem(key: string): void { if (this.blocked) throw new DOMException("denied", "SecurityError"); if (key === SOUND_KEY) this.value = null; }
}

interface Setup {
  /** What `data-xpui-sound` on the html element says: `null` when it is not there. Any value allows sound. */
  readonly offer?: string | null;
  /** What the visitor chose, kept in the browser. On, unless a test says otherwise, so that sound can play. */
  readonly stored?: string | null;
  /** Whether a press is under way. `undefined`: the browser cannot tell. */
  readonly active?: boolean | undefined;
  /** `webkit`: only the old name, as in an older Safari. `none`: no Web Audio at all. */
  readonly audio?: "standard" | "webkit" | "none";
  readonly storage?: Storage;
}

function open({ offer = "", stored = "on", active = true, audio = "standard", storage = new Storage(stored) }: Setup = {}) {
  const contexts: Context[] = [];
  const Made = class extends Context {
    constructor(options?: unknown) {
      super(options);
      contexts.push(this);
    }
  };
  const attributes = new Map<string, string>(offer === null ? [] : [["data-xpui-sound", offer]]);
  const html = { getAttribute: (name: string) => attributes.get(name) ?? null, hasAttribute: (name: string) => attributes.has(name) };
  const activation = { isActive: active ?? false };
  const navigator = active === undefined ? {} : { userActivation: activation };
  const view = { localStorage: storage, navigator, ...(audio === "standard" && { AudioContext: Made }), ...(audio === "webkit" && { webkitAudioContext: Made }) };
  const page = Object.assign(new EventTarget(), { documentElement: html, defaultView: view }) as unknown as Document;
  const heard: unknown[] = [];
  page.addEventListener(SOUND_EVENT, (event) => heard.push((event as CustomEvent).detail));
  return { page, contexts, activation, storage, heard, attributes, context: (): Context => contexts[0]! };
}

test("off by default: without the page's word nothing plays and nothing is made, whatever the visitor chose", () => {
  for (const stored of [null, "on", "off"]) {
    const it = open({ offer: null, stored });
    assert.equal(soundOn(it.page), false);
    for (const sound of SOUNDS) assert.equal(playSound(it.page, sound), false);
    assert.equal(it.contexts.length, 0, String(stored));
    assert.equal(soundState(it.page), "none");
  }
});

test("off until the visitor turns sound on: the page's attribute only allows it, and the visitor's word turns it on and off", () => {
  const on = (offer: string | null, stored: string | null): boolean => soundOn(open({ offer, stored }).page);
  assert.deepEqual([on("", null), on("", "on"), on("", "off")], [false, true, false], "a visitor who never chose hears nothing");
  assert.deepEqual([on("chosen", null), on("chosen", "on"), on("yes", "on")], [false, true, true], "any value allows, none turns on");
  assert.deepEqual([on(null, "on"), on(null, null)], [false, false]);
  const never = open({ stored: null });
  assert.equal(playSound(never.page, "open"), false);
  assert.equal(never.contexts.length, 0);
  // anything else under the key is no choice
  for (const stored of ["", "ON", "true", "mute"]) assert.equal(soundChoice(open({ stored }).page), "unchosen");
});

test("no context before a gesture: outside a press nothing is made, inside one the first sound makes it", () => {
  const it = open({ active: false });
  assert.equal(playSound(it.page, "open"), false);
  assert.equal(hearSound(it.page, "open"), false);
  assert.equal(it.contexts.length, 0);
  assert.equal(soundState(it.page), "none", "asking for the state makes nothing");
  it.activation.isActive = true;
  assert.equal(playSound(it.page, "open"), true);
  assert.equal(it.contexts.length, 1);
  assert.deepEqual(it.context().options, { latencyHint: "interactive" });
  assert.equal(it.context().sources[0]!.startAt, 0);
  assert.equal(soundState(it.page), "running");
});

test("a browser that cannot tell a press is trusted, and an older Safari's context is used", () => {
  const unknown = open({ active: undefined });
  assert.equal(playSound(unknown.page, "close"), true);
  const webkit = open({ audio: "webkit" });
  assert.equal(canSound(webkit.page), true);
  assert.equal(playSound(webkit.page, "close"), true);
  assert.equal(webkit.contexts.length, 1);
  const none = open({ audio: "none" });
  assert.equal(canSound(none.page), false);
  assert.equal(playSound(none.page, "open"), false);
});

test("a sound that is not in the kit plays nothing", () => {
  const it = open();
  assert.equal(playSound(it.page, "beep" as Sound), false);
  assert.equal(it.contexts.length, 0);
});

test("a fast repeat starts the sound over and never stacks it; different sounds may ring together", () => {
  const it = open();
  playSound(it.page, "open");
  it.context().currentTime = 1;
  playSound(it.page, "open");
  const [first, second] = it.context().sources as [Source, Source];
  assert.deepEqual(it.context().gains[0]!.gain.said, ["cancel 1", "1 at 1", "to 0 by 1.004"]);
  assert.equal(first.stopAt, 1.004);
  assert.equal(second.startAt, 1.004, "the new one waits for the old one to fall silent");
  // a third before the second has even begun
  playSound(it.page, "open");
  assert.equal(second.stopAt, 1.004);
  assert.equal(it.context().sources.filter((source) => source.live).length, 1);
  playSound(it.page, "close");
  assert.equal(it.context().sources.filter((source) => source.live).length, 2);
  assert.equal(it.contexts.length, 1, "one context for the page");
});

test("idle costs nothing: when the last sound has ended the context is suspended, and the next press wakes it", () => {
  const it = open();
  playSound(it.page, "open");
  playSound(it.page, "close");
  const [open1, close1] = it.context().sources as [Source, Source];
  open1.end();
  const suspends = (): number => it.context().asked.filter((asked) => asked === "suspend").length;
  assert.equal(suspends(), 0, "one still rings");
  close1.end();
  assert.equal(suspends(), 1);
  assert.equal(soundState(it.page), "suspended");
  assert.equal(open1.connected + close1.connected, 0, "what has ended is let go");
  playSound(it.page, "tick");
  assert.deepEqual(it.context().asked.slice(-2), ["suspend", "resume"]);
  assert.equal(it.contexts.length, 1);
  // an old voice that ends after a newer one started does not suspend under it
  playSound(it.page, "tick");
  const [, , tick1, tick2] = it.context().sources as [Source, Source, Source, Source];
  tick1.end();
  assert.equal(it.context().state, "running");
  tick2.end();
  assert.equal(it.context().state, "suspended");
  // interrupted, as an iPhone leaves it after a call
  it.context().state = "interrupted";
  playSound(it.page, "open");
  assert.equal(it.context().state, "running");
});

/** As a browser does it: a suspend or a resume asked for changes the state later, in the order they were asked. */
class Later extends Context {
  #queue: Promise<void> = Promise.resolve();
  #later(state: string, asked: string): Promise<void> {
    this.asked.push(asked);
    return (this.#queue = this.#queue.then(() => void (this.state = state)));
  }
  override resume(): Promise<void> { return this.#later("running", "resume"); }
  override suspend(): Promise<void> { return this.#later("suspended", "suspend"); }
}

test("a press just after the last sound ended, before the context reads suspended, still plays: its resume comes after that suspend", async () => {
  const it = open();
  const contexts: Later[] = [];
  Object.assign(it.page.defaultView!, { AudioContext: class extends Later { constructor() { super(); contexts.push(this); } } });
  playSound(it.page, "open");
  await Promise.resolve();
  const at = contexts[0]!;
  assert.equal(at.state, "running");
  at.sources[0]!.end(); // asks for suspend; the state still reads running
  assert.equal(at.state, "running");
  assert.equal(playSound(it.page, "open"), true);
  for (let i = 0; i < 5; i++) await Promise.resolve();
  assert.equal(at.state, "running", "the new sound is not suspended under it");
  assert.deepEqual(at.asked, ["resume", "suspend", "resume"]);
});

test("no timers: playing and ending ask for none", (t) => {
  const asked = ["setTimeout", "setInterval", "requestAnimationFrame"].map((name) => {
    const had = (globalThis as Record<string, unknown>)[name];
    (globalThis as Record<string, unknown>)[name] = () => assert.fail(`${name} was asked for`);
    return () => ((globalThis as Record<string, unknown>)[name] = had);
  });
  t.after(() => asked.forEach((put) => put()));
  const it = open();
  for (const sound of SOUNDS) playSound(it.page, sound);
  for (const source of it.context().sources) source.end();
});

test("the visitor's mute is kept in this browser and holds on the next page", () => {
  const storage = new Storage(null);
  const first = open({ storage });
  assert.equal(soundChoice(first.page), "unchosen");
  chooseSound(first.page, "off");
  assert.equal(storage.value, "off");
  assert.deepEqual(first.heard, [{ choice: "off", on: false }]);
  assert.equal(playSound(first.page, "open"), false);

  const next = open({ storage });
  assert.equal(soundChoice(next.page), "off");
  assert.equal(playSound(next.page, "open"), false);
  assert.equal(next.contexts.length, 0);

  chooseSound(next.page, "on");
  assert.equal(storage.value, "on");
  assert.equal(playSound(next.page, "open"), true);
  chooseSound(next.page, "unchosen");
  assert.equal(storage.value, null);
  assert.deepEqual(next.heard, [{ choice: "on", on: true }, { choice: "unchosen", on: false }]);
  assert.equal(playSound(next.page, "open"), false, "forgotten is off");
});

test("where the browser keeps nothing, the page holds the mute", () => {
  const storage = new Storage(null);
  storage.blocked = true;
  const it = open({ storage });
  chooseSound(it.page, "off");
  assert.equal(soundChoice(it.page), "off");
  assert.equal(playSound(it.page, "open"), false);
});

test("a press on something that only plays a sound is the ask: it plays without the page's word and past a mute, inside a press only", () => {
  const it = open({ offer: null, stored: "off" });
  assert.equal(hearSound(it.page, "open"), true);
  it.activation.isActive = false;
  assert.equal(hearSound(it.page, "close"), false);
});

test("two separately loaded copies of this file share the page's one context", async () => {
  const again = new URL("../../behaviours/sound.ts?again", import.meta.url).href;
  const other = (await import(again)) as { playSound: typeof playSound };
  assert.notEqual(other.playSound, playSound);
  const it = open();
  playSound(it.page, "open");
  other.playSound(it.page, "open");
  assert.equal(it.contexts.length, 1);
  assert.equal(it.context().sources.filter((source) => source.live).length, 1, "and a repeat from the other copy still starts over");
});

test("every sound is short and quiet: its peak is its own level, never above -36 dBFS, and it starts and ends on silence", () => {
  for (const rate of [44100, 48000, 96000]) {
    for (const sound of SOUNDS) {
      const { ms, db } = VOICES[sound];
      const samples = render(sound, rate);
      assert.equal(samples.length, Math.round((rate * ms) / 1000));
      assert.ok(ms < 150, `${sound} is ${ms} ms`);
      assert.ok(Math.abs(dbOf(samples) - db) < 0.001, `${sound} at ${rate}: ${dbOf(samples)}`);
      assert.ok(dbOf(samples) <= -36 + 1e-6, // float32 rounding: -35.9999995
         `${sound}: ${dbOf(samples)} dBFS`);
      assert.ok(samples[0] === 0 && samples.at(-1) === 0, "silent at both ends"); // the last may be -0
      assert.ok(samples.every(Number.isFinite));
      assert.deepEqual([...render(sound, rate).slice(0, 64)], [...samples.slice(0, 64)], "the same every time");
    }
  }
});

test("open and close are a matched pair: close is a fourth lower, darker, softer and shorter, and set down more slowly", () => {
  const { open: o, close: c } = VOICES;
  assert.ok(Math.abs(c.hz / o.hz - 2 ** (-5 / 12)) < 1e-9);
  assert.ok(c.bright < o.bright && c.db < o.db && c.ms < o.ms && c.attack > o.attack);
  assert.equal(c.sparkle, 0);
});

test("the pictures come from the sounds: open is the tallest, close is lower and ends sooner, tick is a blip", () => {
  const [o, c, k] = (["open", "close", "tick"] as const).map((sound) => shapeOf(sound, 60, 150));
  for (const shape of [o!, c!, k!]) {
    assert.equal(shape.length, 60);
    assert.ok(shape.every((h) => h >= 0 && h <= 1));
  }
  assert.ok(Math.max(...o!) > 0.99);
  assert.ok(Math.max(...c!) < Math.max(...o!));
  const last = (shape: number[]): number => shape.findLastIndex((h) => h > 0);
  assert.ok(last(c!) < last(o!));
  assert.ok(last(k!) < 20);
});
