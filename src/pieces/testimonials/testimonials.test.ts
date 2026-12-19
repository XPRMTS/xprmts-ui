import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, type Item } from "../dialog/fake-page.ts";
import { demo } from "./demo.ts";
import { blanks, voicesMarkup } from "./markup.ts";
import { piece } from "./piece.ts";
import { inView, mount, nextSlice, SHOWN, turnsAt } from "./testimonials.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (places = 4): string => {
  const values = normalizeValues(piece, { places } as never);
  return piece.markup(attributes(rootAttributes(piece, values)), values).toString();
};

function open(places = 4) {
  const page = fakePage();
  const [root] = page.read(markup(places)) as [Item];
  page.body.append(root);
  root.querySelector(".xpui-testimonials__stage")!.box = { left: 0, top: 0, width: 305, height: 236 };
  const slices = root.querySelectorAll(".xpui-testimonials__slice");
  slices.forEach((slice, i) => (slice.box = { left: 308, top: i * 47, width: 44, height: 44 }));
  const copy = mount(asRoot(root));
  const heard: number[] = [];
  root.addEventListener(SHOWN, ((event: CustomEvent<{ index: number }>) => heard.push(event.detail.index)) as never);
  const at = (list: Item[]): number => list.findIndex((voice) => voice.hasAttribute("data-xpui-shown"));
  const voices = (): Item[] => root.querySelector(".xpui-testimonials__voices")!.querySelectorAll(".xpui-testimonials__voice");
  const wall = (): Item | null => root.querySelector(".xpui-testimonials__wall");
  const copies = (): Item[] => wall()?.querySelectorAll(".xpui-testimonials__voice") ?? [];
  return {
    page, root, copy, slices, heard,
    selected: () => slices.findIndex((slice) => slice.getAttribute("aria-selected") === "true"),
    /** The voice on the stage, and the one on the wall. */
    shown: () => at(voices()),
    carried: () => at(copies()),
    share: () => Number((root.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-testimonials-wall") || 0),
    moving: () => root.hasAttribute("data-xpui-turning"),
    wall,
  };
}

/** Frames until it rests, each one checked: the stage changes its voice only under the whole colour, the wall only while it is in. */
function runOut(one: ReturnType<typeof open>, most = 200): number {
  let [shown, carried, frames] = [one.shown(), one.carried(), 0];
  while (one.page.waiting() > 0 && frames < most) {
    one.page.frames(1);
    frames++;
    if (one.shown() !== shown) assert.equal(one.share(), 1, `the stage changed its voice with the wall at ${one.share()}`);
    if (one.carried() !== carried) assert.equal(one.share(), 0, `the wall changed its voice while out, at ${one.share()}`);
    [shown, carried] = [one.shown(), one.carried()];
  }
  return frames;
}

test("the places are a form: no words, names or faces of anyone, and every length its own", () => {
  const html = markup();
  const text = html.replace(/<[^>]*>/g, "|").split("|").map((part) => part.trim()).filter(Boolean);
  assert.deepEqual([...new Set(text.filter((part) => !/^(\d\d of \d\d|\d\d|of \d\d)$/.test(part)))].sort(), ["Name", "Role", "Their words"]);
  assert.equal((html.match(/<img/g) ?? []).length, 0);
  assert.deepEqual(blanks(6).map(({ lines }) => lines), [4, 2, 5, 3, 4, 2]);
  assert.equal(blanks(0).length, 1);
  assert.equal(blanks(Number.NaN).length, 1);
  assert.equal((markup(12).match(/role="tab"/g) ?? []).length, 12);
  assert.match(markup(1), /01 of 01/);
});

test("filled in, a voice says its words and its name, and a picture has no words of its own", () => {
  const html = voicesMarkup([{ words: "It <works> & stays", name: "A. Person", role: "Reader", picture: "face.jpg" }]).toString();
  assert.match(html, /It &lt;works&gt; &amp; stays/);
  assert.match(html, /alt="" draggable="false"/);
  assert.doesNotMatch(html, /data-xpui-blank/);
});

test("arrows move the focus along the slices and stop at the ends; other keys are not ours", () => {
  assert.deepEqual(["ArrowDown", "ArrowUp", "Home", "End", "PageDown", "PageUp"].map((key) => nextSlice(key, 2, 12)), [3, 1, 0, 11, 9, 0]);
  assert.deepEqual([nextSlice("ArrowDown", 3, 4), nextSlice("ArrowUp", 0, 4)], [3, 0]);
  assert.equal(nextSlice("ArrowRight", 1, 4), undefined);
  assert.equal(nextSlice("Enter", 1, 4), undefined);
});

test("the column scrolls as little as it can to show the whole slice", () => {
  assert.equal(inView(0, 236, 47, 44), 0);
  assert.equal(inView(0, 236, 470, 44), 278);
  assert.equal(inView(300, 236, 94, 44), 94);
});

test("the wall turns back once it has passed the last letter, never before", () => {
  assert.equal(turnsAt(305, 20), 1 - 19 / 305);
  assert.equal(turnsAt(305, 0), 1);
  assert.equal(turnsAt(0, 20), 1);
});

test("nothing changes by itself: no timer, no frame, the first voice stays", () => {
  const one = open();
  one.page.frames(500);
  mock.timers.tick(60_000);
  assert.deepEqual([one.selected(), one.shown(), one.moving(), one.page.waiting(), one.heard], [0, 0, false, 0, []]);
});

test("a press marks its slice at once; the wall brings the voice in, then goes home, and every word changes along its edge", () => {
  const one = open();
  one.page.click(one.slices[2]!);
  assert.deepEqual([one.selected(), one.heard, one.shown(), one.carried()], [2, [2], 0, 2], "the slice is chosen at once, the wall carries 03, the stage still has 01");
  one.page.frames(1);
  assert.ok(one.moving() && one.share() > 0 && one.share() < 1, `out from the next frame: ${one.share()}`);
  assert.deepEqual(one.slices.map((slice) => slice.getAttribute("tabindex")), ["-1", "-1", "0", "-1"]);
  const frames = runOut(one);
  assert.ok(frames * 16 < 700, `${frames} frames`);
  assert.deepEqual([one.shown(), one.moving(), one.share(), one.page.waiting()], [2, false, 0, 0]);
  one.page.click(one.slices[2]!);
  assert.deepEqual([one.moving(), one.heard], [false, [2]], "the one that is chosen does nothing");
});

test("chosen again on the way out, the newest stands at the end, and the wall never swaps its words while it is out", () => {
  const one = open();
  one.page.click(one.slices[1]!);
  one.page.frames(3);
  one.page.click(one.slices[3]!);
  runOut(one);
  assert.deepEqual([one.selected(), one.shown(), one.page.waiting()], [3, 3, 0]);
});

test("chosen again on the way home, the wall goes home first and then out with the new one", () => {
  const one = open();
  one.page.click(one.slices[1]!);
  while (one.shown() !== 1) one.page.frames(1);
  one.page.frames(2);
  one.page.click(one.slices[2]!);
  runOut(one);
  assert.deepEqual([one.selected(), one.shown(), one.carried(), one.page.waiting()], [2, 2, 2, 0]);
});

/**
 * What the page says of the stage and its voices: the stage's border and the voices' padding at both ends, in layout pixels. `scale`
 * is a scaled parent's: it changes what getBoundingClientRect says and nothing else.
 */
function lay(one: ReturnType<typeof open>, { width = 305, start = 20 as number | readonly number[], end = 20, border = 1, scale = 1 } = {}): void {
  const stage = one.root.querySelector(".xpui-testimonials__stage")!;
  stage.box = { left: 0, top: 0, width, height: 236 };
  const own = stage.getBoundingClientRect.bind(stage);
  stage.getBoundingClientRect = () => ({ ...own(), width: width * scale, height: 236 * scale });
  const voices = one.root.querySelector(".xpui-testimonials__voices")!.querySelectorAll(".xpui-testimonials__voice");
  const startOf = (of: Item): number => (typeof start === "number" ? start : (start[voices.indexOf(of)] ?? 20));
  Object.defineProperty(one.page.window, "getComputedStyle", {
    value: (of: Item) => ({ paddingInlineStart: of === stage ? "0px" : `${startOf(of)}px`, paddingInlineEnd: `${end}px`, borderInlineStartWidth: of === stage ? `${border}px` : "0px", getPropertyValue: () => "" }),
    configurable: true,
  });
}

/** How much of the stage is still uncovered, in layout pixels, in the frame where the stage changes its voice. */
function uncoveredAtSwap(settings: Parameters<typeof lay>[1]): number {
  const one = open();
  lay(one, settings);
  one.page.click(one.slices[2]!);
  let [frames, at] = [0, Number.NaN];
  while (one.page.waiting() > 0 && frames++ < 200) {
    one.page.frames(1);
    if (Number.isNaN(at) && one.shown() === 2) at = (1 - one.share()) * (settings?.width ?? 305);
  }
  return at;
}

test("the wall turns back once it has passed the first letter, from the layout width and the room at the inline start, under any scale", () => {
  for (const scale of [0.5, 1, 2]) {
    for (const start of [20, 12, 6]) {
      const at = uncoveredAtSwap({ start, end: 20, scale });
      assert.ok(at <= start, `scale ${scale}, padding ${start}: ${at} px of the stage uncovered, more than the room the letters leave at the start (border 1 + padding ${start}, one pixel of it left to the edge)`);
      assert.ok(at > 0, `scale ${scale}, padding ${start}: the wall turned at ${at}`);
    }
  }
  assert.ok(uncoveredAtSwap({ start: 20, end: 4, scale: 0.5 }) <= 20, "the padding at the end does not count");
});

test("one voice with less room at the start decides: the wall waits for its first letters too, at any scale", () => {
  for (const scale of [0.5, 1]) {
    for (const small of [[20, 20, 6, 20], [6, 20, 20, 20], [20, 6, 20, 20]]) {
      const at = uncoveredAtSwap({ start: small, scale });
      assert.ok(at <= 6, `scale ${scale}, paddings ${small}: ${at} px of the stage uncovered at the swap to the third voice, more than the 6 px its letters leave`);
      assert.ok(at > 0, `the wall turned at ${at}`);
    }
  }
});

/** The longest a word of the voice is under the wall, in ms: the one nearest the column goes under first and out last. The words are at most 50ch (477 px at 15 px) long. */
function longestCovered(room: number, width = 305, line = 50 * 9.54): number {
  const one = open();
  lay(one, { width, start: room - 1, end: room - 1, border: 1 });
  one.page.click(one.slices[2]!);
  const shares: number[] = [0];
  while (one.page.waiting() > 0 && shares.length < 200) (one.page.frames(1), shares.push(one.share()));
  // the words are at most `line` long, from the inline start, and never nearer the column than its room: the nearest letter is covered from this share
  const first = 1 - Math.min(width - room, room + line) / width;
  /** The moment, in ms, the wall crosses `first` between frame i - 1 and frame i. */
  const crossing = (i: number): number => (i - 1 + (first - shares[i - 1]!) / (shares[i]! - shares[i - 1]!)) * 16;
  return crossing(shares.findLastIndex((now) => now > first) + 1) - crossing(shares.findIndex((now) => now > first));
}

const css = readFileSync(new URL("./testimonials.css", import.meta.url), "utf8");
const rule = (selector: string): string => css.match(new RegExp(`^${selector.replaceAll(".", "\\.")}\\s*\\{([^}]*)\\}`, "m"))?.[1] ?? "";

test("no word is under the wall for longer than 380 ms at speed 1.0, on a stage from 256 to 2553 px wide, with 20 px of room at its end, from the left and from the right", () => {
  // the lines are capped at 50ch; and the count is not pushed to the column's side in either direction, so the nearest word is always a word of the voice
  assert.match(rule(".xpui-testimonials__words"), /max-inline-size: 50ch/);
  assert.match(rule(".xpui-testimonials__who"), /max-inline-size: 50ch/);
  assert.doesNotMatch(rule(".xpui-testimonials__count"), /unicode-bidi: plaintext|text-align: (left|right|end)/);
  // the way across is the same from the right: the wall runs from the column toward the inline start, the words stand from it, the same lengths
  for (const dir of ["ltr", "rtl"]) {
    for (const width of [256, 305, 600, 853, 900, 1200, 1440, 1453, 2000, 2033, 2516, 2553]) { const ms = longestCovered(20, width); assert.ok(ms <= 380, `${dir}, ${width}px wide: ${ms} ms`); }
  }
});

test("arrows only move the focus; Enter and Space show the voice", () => {
  const one = open();
  one.slices[0]!.focus();
  one.page.press("ArrowDown");
  one.page.press("ArrowDown");
  assert.ok(one.page.active === one.slices[2]);
  assert.deepEqual([one.selected(), one.moving(), one.heard], [0, false, []]);
  one.page.press("Enter");
  assert.deepEqual([one.selected(), one.heard], [2, [2]]);
  runOut(one);
  one.page.press("End");
  one.page.press(" ");
  assert.deepEqual([one.selected(), one.heard], [3, [2, 3]]);
});

test("the slices and voices are tabs and their panels, named by each other", () => {
  const { root, slices } = open();
  const voices = root.querySelector(".xpui-testimonials__voices")!.querySelectorAll(".xpui-testimonials__voice");
  assert.equal(root.querySelector(".xpui-testimonials__column")!.getAttribute("role"), "tablist");
  for (const [i, slice] of slices.entries()) {
    assert.equal(slice.getAttribute("aria-controls"), voices[i]!.id);
    assert.equal(voices[i]!.getAttribute("aria-labelledby"), slice.id);
    assert.notEqual(voices[i]!.localName, "figure", "A figure cannot take the tabpanel role");
    assert.equal(voices[i]!.getAttribute("role"), "tabpanel");
  }
  assert.equal(new Set(slices.map((slice) => slice.id)).size, 4);
  assert.equal(root.querySelector(".xpui-testimonials__wall")!.getAttribute("aria-hidden"), "true");
  assert.equal(root.querySelector(".xpui-testimonials__wall")!.querySelectorAll("[role]").length, 0);
});

test("with less movement the voice is there at once, also when asked halfway", () => {
  const one = open();
  one.page.prefersReduced(true);
  one.page.click(one.slices[3]!);
  assert.deepEqual([one.shown(), one.moving(), one.page.waiting()], [3, false, 0]);
  one.page.prefersReduced(false);
  one.page.click(one.slices[1]!);
  one.page.frames(3);
  one.page.prefersReduced(true);
  one.page.frames(2);
  assert.deepEqual([one.shown(), one.carried(), one.moving()], [1, 1, false]);
});

test("ended on its way, nothing is left of it, and it can be mounted again", () => {
  const one = open();
  one.page.click(one.slices[2]!);
  one.page.frames(3);
  one.copy.destroy();
  one.page.frames(5);
  assert.deepEqual([one.wall(), one.root.hasAttribute("data-xpui-on"), one.moving(), one.page.waiting()], [null, false, false, 0]);
  assert.equal(one.slices[0]!.getAttribute("aria-controls"), null);
  const again = mount(asRoot(one.root));
  assert.equal(again.lit(), 2, "it begins where the reader left it");
  assert.equal(one.root.querySelectorAll(".xpui-testimonials__wall").length, 1);
});

test("destroy() puts the voices' tabindex back, and every other name the markup had", () => {
  const page = fakePage();
  const [root] = page.read(markup()) as [Item];
  page.body.append(root);
  const things = (): string[] => [...root.querySelectorAll(".xpui-testimonials__voice"), ...root.querySelectorAll(".xpui-testimonials__slice")].map((one) => ["id", "role", "tabindex", "aria-labelledby", "aria-controls", "aria-selected"].map((name) => `${name}=${one.getAttribute(name)}`).join(" "));
  const before = things();
  const copy = mount(asRoot(root));
  assert.notDeepEqual(things(), before);
  copy.destroy();
  assert.deepEqual(things(), before);
  assert.equal(root.querySelector(".xpui-testimonials__voice")!.hasAttribute("tabindex"), false);
});

test("shown after it was hidden, the chosen slice is brought into view as soon as the column has a size", () => {
  const page = fakePage();
  const [root] = page.read(markup(12)) as [Item];
  page.body.append(root);
  const column = root.querySelector(".xpui-testimonials__column")!;
  column.box = { left: 0, top: 0, width: 44, height: 0 }; // hidden: no size
  root.querySelectorAll(".xpui-testimonials__slice").forEach((slice, i) => (slice.box = { left: 0, top: i * 47, width: 44, height: 44 }));
  const copy = mount(asRoot(root));
  copy.show(11);
  column.scrollTop = 0; // a browser clamps the scroll of a column with no height
  column.box = { left: 0, top: 0, width: 44, height: 236 };
  for (const watcher of page.watching) watcher.told([{}]);
  assert.equal(column.scrollTop, 11 * 47 + 44 - 236, "the last slice is in view");
});

test("the column does not jump back to the chosen slice when it only changes its width", () => {
  const page = fakePage();
  const [root] = page.read(markup(12)) as [Item];
  page.body.append(root);
  const column = root.querySelector(".xpui-testimonials__column")!;
  column.box = { left: 0, top: 0, width: 44, height: 236 };
  root.querySelectorAll(".xpui-testimonials__slice").forEach((slice, i) => (slice.box = { left: 0, top: i * 47, width: 44, height: 44 }));
  const copy = mount(asRoot(root));
  copy.show(11);
  assert.equal(column.scrollTop, 11 * 47 + 44 - 236, "the chosen slice is in view");
  root.querySelectorAll(".xpui-testimonials__slice")[11]!.focus();
  page.press("Home");
  assert.equal(column.scrollTop, 0, "the focus went to the first slice, and the column with it");
  column.box = { left: 0, top: 0, width: 60, height: 236 };
  for (const watcher of page.watching) watcher.told([{}]);
  assert.equal(column.scrollTop, 0, "a new width leaves the column where the reader put it");
  column.scrollTop = 100;
  column.box = { left: 0, top: 0, width: 44, height: 200 };
  for (const watcher of page.watching) watcher.told([{}]);
  assert.equal(column.scrollTop, 100, "so does a new height");
});

test("the count's block is not aligned by its own text: only the text is isolated, so on the right it stands at the inline start", () => {
  assert.match(voicesMarkup([{ words: "a", name: "b" }]).toString(), /<p class="xpui-testimonials__count" aria-hidden="true"><bdi>01 of 01<\/bdi><\/p>/);
});

test("no voices draw nothing", () => {
  assert.equal(voicesMarkup([]).toString(), "");
});

test("show() from the page does what a press does, and goes no further than the ends", () => {
  const one = open();
  one.copy.show(99);
  assert.equal(one.selected(), 3);
  runOut(one);
  one.copy.show(Number.NaN);
  assert.deepEqual([one.selected(), one.page.waiting()], [3, 0]);
});

test("the lines people copy hear which voice was read", async () => {
  await checkDemo(demo, () => {
    const one = open();
    return { page: one.page, copy: one.copy, look: () => [one.selected(), one.shown(), one.moving()], use: () => one.copy.show(2) };
  });
});
