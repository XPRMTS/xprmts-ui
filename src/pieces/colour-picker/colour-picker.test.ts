import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { CHANGE, mount } from "./colour-picker.ts";
import { demo } from "./demo.ts";
import { createFan } from "./fan.ts";
import { boundary, channels, hex, parse, valueOf } from "./colour.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(still = false, early = false) {
  const page = fakePage();
  const values = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  if (!early) page.body.append(root);
  const find = (selector: string): Item => root.querySelector(selector)!;
  const input = find(".xpui-form-field__control");
  const paper = find(".xpui-colour-picker__paper");
  find(".xpui-colour-picker__fan").box = { left: 0, top: 0, width: 340, height: 170 };
  let dark = false;
  let drawn = 0, ring = [0, 0];
  const nothing = () => {};
  const pen = Object.fromEntries(["setTransform", "clearRect", "beginPath", "closePath", "moveTo", "lineTo", "stroke", "fill"].map((name) => [name, nothing]));
  Object.assign(paper, { clientWidth: 372, getContext: () => ({ ...pen, clearRect: () => { drawn++; }, arc(x: number, y: number, r: number) { if (!(r >= 0)) throw new Error(`radius ${r}`); ring = [x, y]; } }) });
  const read = (page.window as unknown as Window).getComputedStyle;
  Object.assign(page.window, {
    getComputedStyle: (part: Item) => ({
      ...read(asRoot(part)),
      backgroundColor: root.hasAttribute("data-xpui-ground") || part.closest('[data-xpui-theme="dark"]') || dark ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)",
    }),
  });
  let error = "";
  Object.assign(input, { inputMode: "", setCustomValidity: (message: string) => { error = message; } });
  Object.defineProperty(input, "validity", { get: () => ({ valid: !error && !!input.value, valueMissing: !input.value }) });
  const copy = mount(asRoot(root), { motion: still ? "reduced" : "auto" });
  const heard: string[] = [];
  root.addEventListener(CHANGE, ((e: CustomEvent) => heard.push(e.detail.value)) as never);
  const type = (value: string) => {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.dispatchEvent(new Event("blur"));
  };
  const range = (name: string, value: number) => {
    const slider = find(`[aria-label="${name}"]`);
    slider.value = String(value);
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const words = () => `${find(".xpui-colour-picker__number").textContent}, ${root.hasAttribute("data-xpui-fails") ? find(".xpui-colour-picker__fails").textContent : "readable"}`;
  const look = () => [copy.value(), input.value, words(), ...root.querySelectorAll('[type="range"]').map((slider) => slider.value)];
  return { page, root, input, copy, find, heard, type, range, look, words, drawn: () => drawn, ring: () => ring, darken: () => { dark = true; }, use: () => range("Strength", 30) };
}

test("every code comes back as itself, and the line is where the bytes pass", () => {
  for (const code of ["#2b45e8", "#f76495", "#010203", "#fefefd", "#808080", "#00ff00", "#8a6f12"]) {
    assert.equal(valueOf(parse(code, { h: 10, s: 10, l: 10 })!), code);
  }
  assert.deepEqual(parse("#888", { h: 200, s: 70, l: 10 })!.h, 200);
  assert.deepEqual(parse("#000", { h: 200, s: 70, l: 10 }), { h: 200, s: 70, l: 0 });
  assert.equal(hex(channels({ h: 0, s: 0, l: boundary(0, 0, [255, 255, 255], true) })), "#767676");
});

type Spot = { clientX: number; clientY: number };
const at = (r: number, a: number): Spot => ({ clientX: 170 - r * Math.cos((a * Math.PI) / 180), clientY: 170 - r * Math.sin((a * Math.PI) / 180) });
const strength = (code: string): number => parse(code, { h: 0, s: 0, l: 0 })!.s;

test("a press on a strip gives the field under the hand in full colour, and every colour inside the fold is there", () => {
  const { page, find, input, heard, root, range, words, copy, drawn } = open(true);
  const fan = find(".xpui-colour-picker__fan");
  const tap = (spot: Spot, more = {}) => { page.pointer("pointerdown", fan, { ...spot, ...more }); page.pointer("pointerup", fan, { ...spot, ...more }); return copy.value(); };
  for (const grey of ["#888888", "#000000", "#ffffff"]) {
    copy.reset();
    range("Hue", 300);
    input.value = grey;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    assert.deepEqual([copy.value(), Math.round(copy.hue())], [grey, 300]);
    tap(at(120, 31)); // a quarter of the closed 124 degrees
    assert.equal(Math.round(copy.hue()), 90);
    assert.ok(strength(copy.value()) > 98, copy.value());
  }
  const once = copy.value(), count = heard.length;
  assert.equal(tap(at(120, 31.5)), once); // a double click stays the same colour
  assert.equal(heard.length, count);
  // the fold now lies between 31 and 87 degrees, its crease at 51
  assert.equal(strength(tap(at(120, 51))), 0);
  const seen = new Set<string>();
  page.pointer("pointerdown", fan, at(140, 65));
  for (let r = 140; r > 120; r -= 0.5) { page.pointer("pointermove", fan, at(r, 65)); seen.add(input.value); }
  page.pointer("pointercancel", fan, at(120, 65));
  assert.ok(seen.size > 30, `${seen.size} colours on 20 pixels`);
  assert.equal(strength(input.value), 0);
  // a tap takes the colour under the finger; once it drags, the one 36 pixels further out, where the sample stands
  const by = { pointerType: "touch" }, tapped = tap(at(140, 65), by);
  page.pointer("pointerdown", fan, { ...at(140, 65), ...by });
  page.pointer("pointermove", fan, { ...at(90, 65), ...by });
  page.pointer("pointermove", fan, { ...at(104, 65), ...by });
  assert.equal(copy.value(), tapped);
  page.pointer("pointerup", fan, { ...at(104, 65), ...by });
  range("Lightness", 95);
  assert.match(words(), /^1\.\d to 1, too pale$/);
  range("Lightness", 15);
  assert.match(words(), /^1\d\.\d to 1, readable$/);
  root.setAttribute("data-xpui-ground", "dark");
  assert.match(words(), /to 1, too dark$/);
  const before = drawn();
  page.frames(5);
  assert.deepEqual([page.waiting(), drawn()], [0, before]);
});

test("one drag from the sample goes through the whole fan and back, and never stops at grey", () => {
  for (const pointerType of ["mouse", "touch"]) for (const step of [1, 9]) {
    const { page, find, copy } = open(true), by = { pointerType }, r = pointerType === "touch" ? 90 : 126;
    const fan = find(".xpui-colour-picker__fan"), start = (copy.hue() / 360) * 124 + 50; // on the sample, right of the crease
    const hues: number[] = [], strengths: number[] = [];
    const go = (a: number) => { page.pointer("pointermove", fan, { ...at(r, a), ...by }); hues.push(copy.hue()); strengths.push(strength(copy.value())); };
    page.pointer("pointerdown", fan, { ...at(126, start), ...by });
    go(start);
    for (let a = start; a > 0; a -= step) go(a);
    go(0);
    assert.equal(copy.hue(), 0);
    assert.ok(strengths.at(-1)! > 98, "full strength at the end");
    const left = hues.length;
    for (let a = step; a < 124; a += step) go(a);
    const back = hues.slice(left);
    back.forEach((h, i) => assert.ok(i === 0 || h > back[i - 1]!, "the hue follows all the way back"));
    assert.ok(strengths.slice(left).every((s) => s > 98), "and no grey on that way");
    for (let a = 124; a < 180; a += step) go(a);
    go(180);
    assert.equal(copy.hue(), 360);
    assert.ok(strengths.at(-1)! > 98);
    hues.forEach((h, i) => assert.ok(i === 0 || Math.abs(h - hues[i - 1]!) < 360 * (step * 2 + 3) / 124, `no jump: ${hues[i - 1]} to ${h}`));
  }
});

test("the sample stays with the hand, slow and fast, with movement on", () => {
  for (const step of [1, 9]) {
    const { page, find, copy, ring } = open();
    const fan = find(".xpui-colour-picker__fan"), start = (copy.hue() / 360) * 124 + 50;
    page.pointer("pointerdown", fan, at(126, start));
    page.frames(90);
    const way = [...Array(181).keys()].filter((a) => a % step === 0);
    for (const a of [...way.filter((a) => a < start).reverse(), ...way, ...way.reverse()]) {
      const spot = at(126, a);
      page.pointer("pointermove", fan, spot);
      const off = Math.hypot(ring()[0]! - spot.clientX, ring()[1]! - spot.clientY);
      assert.ok(off < 11, `${off} pixels from the hand at ${a} degrees`);
    }
  }
});

test("the closed strips are drawn in full colour whatever is chosen, and keep the hue when it is grey", () => {
  const drawnWith = (p: number, l: number): string[] => {
    const seen: string[] = [], nothing = () => {};
    const pen = { setTransform: nothing, clearRect: nothing, beginPath: nothing, closePath: nothing, moveTo: nothing, lineTo: nothing, stroke: nothing, arc: nothing, fillStyle: "", fill() { seen.push(pen.fillStyle); } };
    const fan = createFan({ clientWidth: 372, getContext: () => pen } as never);
    fan.measure(1);
    fan.draw({ h: 232, p, l, held: 0, near: -1, peek: 0 }, { ground: [255, 255, 255], ring: "", focus: "none" });
    return seen.slice(0, 25 * 9); // 24 strips, and the one that the fold parts is there twice
  };
  const full = drawnWith(1, 50);
  for (const [p, l] of [[0, 75], [0, 0], [0, 100], [-1, 50], [0.1, 3]] as const) assert.deepEqual(drawnWith(p, l), full);
});

test("the arrow keys go through all hues in full colour, and grey keeps its hue", () => {
  const { range, copy } = open(true);
  range("Strength", 100);
  for (let h = 0; h <= 360; h += 5) { range("Hue", h); assert.equal(copy.hue(), h); assert.ok(strength(copy.value()) > 98); }
  range("Hue", 200);
  range("Strength", 0);
  assert.equal(copy.hue(), 200);
  range("Strength", 100);
  assert.equal(Math.round(parse(copy.value(), { h: 0, s: 0, l: 0 })!.h), 200);
});

test("mounted before it is in the page, it still follows every change of the ground", async () => {
  const { page, root, find, range, words, copy, darken, drawn } = open(true, true);
  const ground = find(".xpui-colour-picker__ground"), html = (page.document as unknown as Document).documentElement;
  page.body.append(root);
  ground.dispatchEvent(new Event("animationstart")); // the browser says that it is in the page now
  range("Lightness", 75);
  const chosen = copy.value();
  assert.match(words(), /too pale$/);
  html.setAttribute("data-xpui-theme", "dark");
  await Promise.resolve();
  assert.match(words(), /readable$/);
  html.setAttribute("data-xpui-theme", "light");
  await Promise.resolve();
  assert.match(words(), /too pale$/);
  darken(); // by a style sheet, say: no attribute has changed
  ground.dispatchEvent(new Event("transitionrun"));
  assert.match(words(), /readable$/);
  assert.equal(copy.value(), chosen);
  const before = drawn();
  ground.dispatchEvent(new Event("transitionrun"));
  assert.equal(drawn(), before, "the same ground costs no drawing");
});

test("typing keeps the last good colour and the hue, even at black, and copy takes the exact value", async () => {
  const { page, input, copy, type, find, range, heard } = open(true);
  type("1a2B3c");
  assert.equal(copy.value(), "#1a2b3c");
  type("#abc");
  assert.equal(input.value, "#aabbcc");
  type("#12xx");
  assert.deepEqual([input.value, input.getAttribute("aria-invalid"), copy.value(), heard.length], ["#12xx", "true", "#aabbcc", 2]);
  type("");
  assert.deepEqual([input.value, input.hasAttribute("aria-invalid")], ["#aabbcc", false]);
  type("#00ff00");
  type("#000");
  range("Lightness", 50);
  assert.equal(input.value, "#00ff00");
  find(".xpui-copies").click();
  await new Promise(setImmediate);
  assert.equal(page.clipboard.text, input.value);
  assert.ok(find(".xpui-colour-picker__drop").hasAttribute("hidden"));
  copy.destroy();
});

test("turning the hue stops cleanly, and the copied lines hear a real change", async () => {
  await checkDemo(demo, () => open());
});
