import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { looks } from "../../tokens/looks.ts";
import { demo } from "./demo.ts";
import { contrast, inkOf, lie, read, type Rgb } from "./ink.ts";
import { piece } from "./piece.ts";
import { defaults, mount } from "./viewfinder-frame.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (values: object): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};

const ROOM = 12;
const WIDTH = 300;
const HEIGHT = 68;
/** Three links of 80px in a row, 44px tall, and the words 40px wide inside each, 12px from its left. */
const LINK = { width: 80, height: 44 };
const WORDS = { left: 12, width: 40, height: 17 };
/** Where the words stand in a link, which a test may change. */
const shape = { ...WORDS };

type Style = Record<string, string>;
const BARE: Style = { borderTopWidth: "0px", borderRightWidth: "0px", borderBottomWidth: "0px", borderLeftWidth: "0px", backgroundColor: "rgba(0, 0, 0, 0)", backgroundImage: "none", borderTopLeftRadius: "12px", outlineOffset: "3px", outlineWidth: "0px" };
const FILLED: Style = { ...BARE, backgroundColor: "rgb(26, 26, 28)", borderTopWidth: "1px", borderRightWidth: "1px", borderBottomWidth: "1px", borderLeftWidth: "1px" };

/** The whole of one region on a page with a button before it: no layout here, so the test says where each link stands. */
function open(values: object = {}, { reduced = false, styles = {}, options = {}, region = {}, ground }: { reduced?: boolean; styles?: Record<number, Style>; options?: object; region?: Style; ground?: Style } = {}) {
  const page: Page = fakePage();
  if (reduced) page.prefersReduced(true);
  const [root] = page.read(markup(values)) as [Item];
  const [before] = page.read("<button>Before</button>") as [Item];
  page.body.append(before, root);
  root.box = { left: 0, top: 0, width: WIDTH, height: HEIGHT };
  for (const [name, value] of [["clientWidth", WIDTH], ["clientHeight", HEIGHT], ["clientLeft", 0], ["clientTop", 0]] as const) Object.defineProperty(root, name, { value });
  const links = root.querySelectorAll("a");
  links.forEach((link, i) => (link.box = { left: ROOM + i * (LINK.width + 2), top: ROOM, ...LINK }));
  const own = new Map<Item, Style>(links.map((link, i) => [link, styles[i] ?? BARE]));
  own.set(root, region);
  if (ground) own.set(page.body, ground);
  // a walk upwards for the ground: as far as the page
  for (const item of [root, ...links, page.body]) Object.defineProperty(item, "parentElement", { get: () => (item.parentNode === page.document ? null : item.parentNode) });
  Object.assign(shape, WORDS);
  const words = (link: Item) => ({ left: link.box.left + shape.left, top: link.box.top + (link.box.height - shape.height) / 2, width: shape.width, height: shape.height });
  Object.assign(page.document, {
    createRange: () => {
      let on: Item | undefined;
      return {
        selectNodeContents: (link: Item) => void (on = link),
        getBoundingClientRect: () => {
          const { left, top, width, height } = words(on!);
          return { left, top, width, height, right: left + width, bottom: top + height };
        },
      };
    },
  });
  Object.assign(page.window, {
    getComputedStyle: (of: Item) => ({ ...(own.get(of) ?? {}), getPropertyValue: (name: string) => (name === "--xpui-time-micro" ? "200ms" : name === "--xpui-radius-cut" ? "2px" : "") }),
  });

  let clock = 0;
  mock.method(performance, "now", () => clock);
  const copy = mount(asRoot(root), options);
  const layer = root.querySelector(".xpui-viewfinder-frame__layer")!;
  const marks = layer.querySelectorAll(".xpui-viewfinder-frame__mark");
  const style = (on: Item, name: string): string => (on.style as unknown as Record<string, string>)[name]!;

  /** Where each mark is, and how long its arm is. */
  const drawn = () => {
    const arm = parseFloat(style(marks[0]!, "width"));
    return { arm, opacity: Number(style(layer, "opacity")), at: marks.map((mark) => (style(mark, "transform").match(/-?[\d.]+/g) ?? []).map(Number) as [number, number]) };
  };
  /** The outer edge of the four marks: left, top, right, bottom. */
  const outline = () => {
    const { arm, at } = drawn();
    return { left: at[0]![0], top: at[0]![1], right: at[3]![0] + arm, bottom: at[3]![1] + arm };
  };
  const pass = (ms: number, each?: () => void): void => {
    for (let at = 0; at < ms; at += 16) {
      clock += 16;
      page.frames(1, 16);
      each?.();
    }
  };
  const settle = (): void => pass(2000);
  /** Time that passes without a frame: the timers of a finger. */
  const later = (ms: number): void => {
    clock += ms;
    mock.timers.tick(ms);
  };
  /** The browser tells what watches sizes that something has changed. */
  const resized = (): void => page.watching.forEach((watcher) => (watcher as unknown as { told(entries: object[]): void }).told([]));
  const over = (on: Item, more: object = {}): void => page.pointer("pointerover", on, { pointerType: "mouse", buttons: 0, ...more });
  return { page, root, links, copy, layer, marks, drawn, outline, pass, settle, later, resized, over, own, tab: (): Event => page.press("Tab"), leave: (): void => page.pointer("pointerleave", root, { pointerType: "mouse", buttons: 0 }) };
}

/** The element the marks are on, as the fake page's own kind. */
const subjectOf = (copy: { subject(): HTMLElement | null }): Item | null => copy.subject() as unknown as Item | null;
const css = (on: Item, name: string): string => (on.style as unknown as Record<string, string>)[name]!;
const same = (a: number, b: number, within = 0.01): boolean => Math.abs(a - b) <= within;

test("it frames the chosen link, round its words and inside its box, and nothing moves once it is there", () => {
  const { links, outline, drawn, settle, page, copy } = open();
  settle();
  assert.ok(subjectOf(copy) === links[0]);
  const [first] = links as [Item];
  // 9px to the sides of the words and 6 above and below, never past the link's own box
  const want = { left: Math.max(first.box.left, first.box.left + WORDS.left - 9), top: first.box.top + (LINK.height - WORDS.height) / 2 - 6, right: first.box.left + WORDS.left + WORDS.width + 9, bottom: first.box.top + (LINK.height + WORDS.height) / 2 + 6 };
  assert.deepEqual(outline(), want);
  assert.equal(drawn().opacity, 1);
  assert.equal(page.waiting(), 0, "no frame is asked for at rest");
});

test("words that nearly fill their link leave the marks inside its box, where the ring stands 3px outside", () => {
  const { links, outline, settle, over } = open();
  settle();
  Object.assign(shape, { left: 2, width: 76 }); // 2px from the left of the box and 2px from its right
  const [, two] = links as [Item, Item];
  over(two);
  settle();
  assert.deepEqual([outline().left, outline().right], [two.box.left, two.box.left + LINK.width]);
});

test("at rest nothing runs: no frame is asked for, and the marks and the opacity stay as they are", () => {
  const { page, settle, pass, drawn, over, links, leave } = open();
  settle();
  const at = JSON.stringify(drawn());
  assert.equal(page.waiting(), 0);
  pass(3000);
  assert.equal(JSON.stringify(drawn()), at);
  // the pointer on what already has the marks, moving about in it, and out of it again, asks for no frame either
  over(links[0]!);
  leave();
  assert.equal(page.waiting(), 0);
  assert.equal(JSON.stringify(drawn()), at);
});

test("a pointer entering another link takes the marks there, and they stand off while they travel and lie on it when they land", () => {
  const { links, outline, settle, pass, over, page } = open();
  settle();
  const start = outline();
  over(links[2]!);
  const wide: number[] = [];
  const mid: number[] = [];
  pass(1200, () => {
    const now = outline();
    mid.push(now.left);
    wide.push(now.right - now.left);
  });
  const end = outline();
  const [, , third] = links as [Item, Item, Item];
  assert.ok(same(end.left, third.box.left + WORDS.left - 9) && same(end.right, third.box.left + WORDS.left + WORDS.width + 9), "they land on the third link");
  assert.ok(Math.max(...wide) > end.right - end.left + 4, "wider than the link while they travel");
  assert.ok(Math.max(...wide) <= end.right - end.left + 2 * 8 + 0.01, "by at most 8px on a side");
  assert.ok(mid.some((left) => left > start.left + 20 && left < end.left), "they were seen in between");
  assert.equal(page.waiting(), 0);
  const at = JSON.stringify(outline());
  pass(2000);
  assert.equal(JSON.stringify(outline()), at, "and then they lie still");
});

test("the stand-off is zero where they start and where they land, so nothing jumps at either end", () => {
  const { links, outline, settle, pass, over } = open();
  settle();
  const start = outline();
  const size = start.right - start.left;
  over(links[1]!);
  pass(16);
  const first = outline();
  assert.ok(Math.abs(first.right - first.left - size) < 1.5, "the first frame is the size it was");
  pass(1600);
  const end = outline();
  assert.ok(same(end.right - end.left, size, 0.01), "the same links: the same size again at the end");
});

test("the keyboard and the pointer: the newest wins, and a pointer that only moves about in its link takes nothing", () => {
  const { links, page, copy, over, tab, settle, pass, leave } = open();
  settle();
  const [one, two, three] = links as [Item, Item, Item];
  const child = page.read("<span>Notes</span>")[0] as Item;
  three.append(child);
  over(three);
  pass(40);
  assert.ok(subjectOf(copy) === three);
  tab(); // the button before the region
  tab(); // the first link, by the keyboard
  assert.ok(page.active === one);
  assert.ok(subjectOf(copy) === one, "a key takes the marks from a resting mouse");
  over(child); // still inside the link the mouse is in
  assert.ok(subjectOf(copy) === one, "a mouse that only moves about takes nothing");
  over(two);
  assert.ok(subjectOf(copy) === two, "and the next link it enters takes them back");
  tab(); // the focus goes on, from the first link to the second
  assert.ok(page.active === two);
  assert.ok(subjectOf(copy) === two);
  tab();
  assert.ok(subjectOf(copy) === three, "the keyboard again");
  leave();
  assert.ok(subjectOf(copy) === three, "the keyboard holds them when the pointer leaves");
  page.active?.blur();
  pass(20);
  assert.ok(subjectOf(copy) === one, "with nothing on the keyboard, the chosen one");
});

test("the focus by the mouse is no attention: the ring does not show for it, and neither do the marks", () => {
  const { links, page, copy, settle, over, leave } = open();
  settle();
  const [, two] = links as [Item, Item, Item];
  over(two);
  page.click(two);
  assert.ok(page.active === two);
  assert.ok(subjectOf(copy) === two, "the mouse is on it, so it has them");
  leave();
  assert.ok(subjectOf(copy) === links[0], "once it has left, the chosen one: the focus by the mouse holds nothing");
});

test("the page moves its choice, and the marks follow; with no choice they go", () => {
  const { links, copy, pass, drawn, page, settle } = open();
  settle();
  const [one, two] = links as [Item, Item];
  one.removeAttribute("aria-current");
  two.setAttribute("aria-current", "page");
  assert.ok(subjectOf(copy) === two);
  pass(1500);
  assert.equal(drawn().opacity, 1);
  two.setAttribute("aria-current", "false"); // this says no
  assert.ok(subjectOf(copy) === null);
  pass(2000);
  assert.equal(drawn().opacity, 0, "gone");
  assert.equal(page.waiting(), 0);
  one.setAttribute("aria-pressed", "true");
  assert.ok(subjectOf(copy) === one, "aria-pressed counts too");
});

test("the chosen one: aria-selected, aria-checked and the attribute of the piece count as well, and a chosen one that cannot be seen does not", () => {
  const { links, copy, resized } = open();
  const [one, two, three] = links as [Item, Item, Item];
  one.removeAttribute("aria-current");
  assert.ok(subjectOf(copy) === null);
  three.setAttribute("aria-checked", "true");
  assert.ok(subjectOf(copy) === three);
  three.removeAttribute("aria-checked");
  two.setAttribute("data-xpui-viewfinder-home", "");
  assert.ok(subjectOf(copy) === two);
  two.setAttribute("hidden", "");
  resized(); // a browser tells that it has no size now
  assert.ok(subjectOf(copy) === null, "a hidden one has no place to be");
  one.setAttribute("aria-selected", "true");
  assert.ok(subjectOf(copy) === one);
});

test("nothing is outside the region in any frame: the appearing, the travel and the going, also at its corners", () => {
  const { links, settle, pass, over, outline, leave, own, copy } = open({ room: 10 });
  settle();
  let frames = 0;
  const inside = (): void => {
    frames++;
    const { left, top, right, bottom } = outline();
    assert.ok(left >= -0.01 && top >= -0.01 && right <= WIDTH + 0.01 && bottom <= HEIGHT + 0.01, `${left} ${top} ${right} ${bottom} is outside`);
  };
  // subjects right at two corners of the region: where there is less room than the stand-off, they stand off less
  const [one, , three] = links as [Item, Item, Item];
  one.box = { left: 0, top: 0, ...LINK };
  three.box = { left: WIDTH - LINK.width, top: HEIGHT - LINK.height, ...LINK };
  own.set(one, FILLED);
  own.set(three, FILLED);
  for (const to of [three, one, three, one]) {
    over(to);
    pass(1500, inside);
  }
  // going, and appearing again from nothing
  leave();
  one.removeAttribute("aria-current");
  over(one);
  leave();
  over(three);
  pass(1500, inside);
  assert.ok(frames > 150, `${frames} frames were looked at`);
  assert.ok(subjectOf(copy) === three);
});

test("against an edge they stand off the same on both sides of an axis, never lopsided", () => {
  const { links, settle, pass, over, outline, leave } = open({}, { styles: { 0: FILLED } });
  const [one] = links as [Item];
  settle();
  one.box = { left: 15, top: ROOM, ...LINK }; // 5px of room outside its marks, on the left
  one.removeAttribute("aria-current");
  settle();
  over(one);
  leave();
  one.setAttribute("aria-current", "page"); // appears from nothing, 12px wide, where only 5px of room is left on the left
  const gaps: [number, number][] = [];
  const looks: ReturnType<typeof outline>[] = [];
  pass(400, () => looks.push(outline()));
  settle();
  const rest = outline();
  for (const { left, right } of looks) gaps.push([rest.left - left, right - rest.right]);
  assert.ok(gaps.some(([left]) => left > 1), "they did stand off");
  for (const [left, right] of gaps) assert.ok(same(left, right, 0.02), `${left} on the left, ${right} on the right`);
  assert.ok(rest.left === 5 && rest.right === 15 + LINK.width + 10);
});

test("less movement: the marks are on the new link in the first frame and gone in the first frame", () => {
  const { links, copy, outline, drawn, over, leave, page } = open({}, { reduced: true });
  const [, , three] = links as [Item, Item, Item];
  assert.equal(drawn().opacity, 1, "there at once");
  over(three);
  assert.ok(subjectOf(copy) === three);
  const end = outline();
  assert.ok(same(end.left, three.box.left + WORDS.left - 9));
  assert.equal(page.waiting(), 0, "no frame was needed");
  leave();
  links[0]!.removeAttribute("aria-current");
  over(three);
  leave();
  assert.equal(drawn().opacity, 0, "gone at once");
  assert.equal(page.waiting(), 0);
});

test("less movement asked for in the middle of a travel lands the marks at once", () => {
  const { links, over, pass, outline, page, settle } = open();
  settle();
  over(links[2]!);
  pass(64);
  page.prefersReduced(true);
  pass(16);
  const end = outline();
  assert.ok(same(end.left, links[2]!.box.left + WORDS.left - 9), "on the third link");
  assert.equal(page.waiting(), 0);
});

test("a finger: a press that stays goes there after a moment and stays for as long as a tap is seen to land; one that scrolls goes nowhere", () => {
  const { links, copy, page, settle, later } = open();
  settle();
  const [, , three] = links as [Item, Item, Item];
  const finger = (type: string): void => page.pointer(type, three, { pointerType: "touch", pointerId: 7, isPrimary: true });
  finger("pointerdown");
  later(69);
  assert.ok(subjectOf(copy) !== three, "it may still be a scroll");
  finger("pointercancel");
  later(500);
  assert.ok(subjectOf(copy) !== three, "a scroll takes no marks");

  finger("pointerdown");
  later(30);
  finger("pointerup"); // lifted at 30 ms: a press, at once
  assert.ok(subjectOf(copy) === three);
  later(100);
  assert.ok(subjectOf(copy) === three, "still there at 130 ms");
  later(30);
  assert.ok(subjectOf(copy) === links[0], "and the chosen one has them back after 150 ms from the touch");
});

test("a link that has a fill or an edge is framed 10px outside its box, and its corner is its own plus that", () => {
  const { links, outline, settle, copy } = open({}, { styles: { 0: FILLED } });
  settle();
  const [one] = links as [Item];
  assert.ok(subjectOf(copy) === one);
  assert.deepEqual(outline(), { left: one.box.left - 10, top: one.box.top - 10, right: one.box.left + LINK.width + 10, bottom: one.box.top + LINK.height + 10 });
});

test("where the ring stands further out, the marks stand 5px outside it; they move out when the ring comes", () => {
  const ring: Style = { ...FILLED, outlineOffset: "6px", outlineWidth: "2px" };
  const { links, outline, settle, tab, page, own, pass, resized } = open({}, { styles: { 0: FILLED } });
  const [one] = links as [Item];
  one.box = { left: 40, top: ROOM, ...LINK };
  resized(); // the page moved it by itself
  settle();
  const flat = outline();
  tab();
  own.set(one, ring);
  tab();
  assert.ok(page.active === one);
  pass(1500);
  assert.equal(outline().left, one.box.left - 13);
  assert.ok(outline().left < flat.left);
});

test("forced colors report an empty fill as white with no alpha: that is still a link of bare words", () => {
  const forced: Style = { ...BARE, backgroundColor: "rgba(255, 255, 255, 0)" };
  const { links, outline, settle } = open({}, { styles: { 0: forced } });
  settle();
  const [one] = links as [Item];
  assert.ok(outline().left > one.box.left - 10 + 1 && outline().left >= one.box.left, "round the words, not outside the box");
});

test("a fit that is asked for wins over what the link looks like", () => {
  const { links, outline, settle } = open({}, { options: { fit: "edge" } });
  settle();
  assert.equal(outline().left, (links[0] as Item).box.left - 10);
  const words = open({}, { options: { fit: "words" }, styles: { 0: FILLED } });
  words.settle();
  assert.ok(words.outline().left >= (words.links[0] as Item).box.left);
});

test("the fit and the selector have defaults, and a selector that does not parse falls back to them", () => {
  assert.equal(defaults.fit, "auto");
  const odd = open({}, { options: { fit: "sideways", targets: "a[" } });
  const [one, two] = odd.links as [Item, Item];
  odd.page.document.querySelectorAll = () => [];
  odd.over(two);
  assert.ok(subjectOf(odd.copy) === two, "the default selector found the link");
  assert.ok(one !== two);
});

test("show() puts the marks on an element for a script, below the pointer and the keyboard; reset() gives them back", () => {
  const { links, copy, over, settle } = open();
  settle();
  const [one, two, three] = links as [Item, Item, Item];
  copy.show(asRoot(three));
  assert.ok(subjectOf(copy) === three);
  over(two);
  assert.ok(subjectOf(copy) === two, "the pointer is more than a script");
  copy.reset();
  assert.ok(subjectOf(copy) === two);
  assert.throws(() => copy.show(asRoot(one.parentNode!.parentNode!)), /inside the region/);
});

test("destroy takes the layer away, hears nothing more, and leaves no frame, observer or timer behind, also in the middle of a travel", () => {
  const { links, copy, root, page, over, pass, layer, settle } = open();
  settle();
  over(links[2]!);
  pass(48);
  assert.ok(page.waiting() > 0);
  copy.destroy();
  assert.equal(root.querySelector(".xpui-viewfinder-frame__layer"), null);
  assert.ok(!layer.isConnected);
  page.frames(2, 16);
  assert.equal(page.waiting(), 0, "no frame");
  assert.equal(page.watching.size, 0, "no size is watched");
  over(links[1]!);
  assert.equal(page.waiting(), 0, "and the pointer is no longer heard");
  assert.equal(root.listeners.length, 0, "no listener of the region is left");
  const again = mount(asRoot(root));
  assert.ok(again !== copy, "it can be mounted again");
  again.destroy();
});

test("a finger that is down when the piece is destroyed leaves no timer to land later", () => {
  const { links, copy, page, later, settle } = open();
  settle();
  const [, , three] = links as [Item, Item, Item];
  page.pointer("pointerdown", three, { pointerType: "touch", pointerId: 3, isPrimary: true });
  copy.destroy();
  later(1000);
  assert.equal(page.waiting(), 0);
});

test("the stylesheet: the subject's ink, a weight that is the focus ring's, a layer cut off at the region, forced colors, nothing that moves by itself and nothing of the page's", () => {
  const css = readFileSync(new URL("viewfinder-frame.css", import.meta.url), "utf8");
  assert.match(css, /\.xpui-viewfinder-frame__mark \{[^}]*border: 0 solid var\(--xpui-viewfinder-frame-ink, currentColor\)/, "the ink the script wrote, else the page's own");
  for (const [at, side] of [["^=\"t\"", "top"], ["^=\"b\"", "bottom"], ["$=\"l\"", "left"], ["$=\"r\"", "right"]] as const) {
    assert.ok(css.includes(`[data-xpui-at${at}] { border-${side}-width: max(var(--xpui-focus-width), 2px); }`), `the ${side} side weighs what the ring does, and never under 2px`);
  }
  const region = css.match(/\.xpui-viewfinder-frame \{[^}]*\}/s)![0];
  assert.doesNotMatch(region, /\bcolor:/, "the region restyles none of the page's text");
  assert.match(css, /__layer \{[^}]*overflow: clip/s);
  assert.match(css, /forced-colors: active\) \{\s*\.xpui-viewfinder-frame__mark \{[^}]*CanvasText/s);
  const code = css.replace(/\/\*[^]*?\*\//g, "");
  assert.doesNotMatch(code, /@keyframes|animation|gradient|shadow|accent|will-change/, "no pulse, no glow, no accent, no layer kept at rest");
  const script = readFileSync(new URL("viewfinder-frame.ts", import.meta.url), "utf8");
  assert.doesNotMatch(script, /borderWidth|border-width|willChange|will-change/, "the weight is the stylesheet's, and nothing is promoted by the script");
});

test("turned back in the middle of a travel, the marks never pass the link they are going to: no overshoot, so never past a ring that shows there", () => {
  const { links, outline, settle, pass, tab, page } = open();
  settle();
  tab(); // the button before the region
  tab(); // the first link, by the keyboard
  settle();
  const [one] = links as [Item];
  const final = (): number => (outline().left + outline().right) / 2;
  const rest = final();
  assert.ok(page.active === one);
  // forward twice, quickly, and back to the first: the marks arrive with the speed of the way out
  const seen: number[] = [];
  for (const [key, ms] of [["Tab", 64], ["Tab", 64], ["Shift+Tab", 64], ["Shift+Tab", 1200]] as const) {
    if (key === "Tab") tab(); else page.press("Tab", { shiftKey: true });
    pass(ms, () => seen.push(final()));
  }
  assert.ok(page.active === one);
  assert.ok(same(final(), rest, 0.01), "back where it began");
  assert.ok(Math.min(...seen) >= rest - 0.01, `${Math.min(...seen) - rest}px past the first link`);
});

test("a link added before the chosen one, in a region that keeps its size, moves the marks to the chosen link", () => {
  const { links, root, page, settle, pass, outline, copy, own } = open();
  settle();
  const [one] = links as [Item];
  const before = outline();
  const added = page.read('<a href="#account">Account</a>')[0] as Item;
  added.box = { left: ROOM, top: ROOM, ...LINK };
  own.set(added, BARE);
  root.prepend(added);
  for (const link of links) link.box = { ...link.box, left: link.box.left + LINK.width + 2 }; // the others made room: the region is as large as it was
  root.changed("aria-current"); // the browser tells that the region changed
  pass(1500);
  assert.ok(subjectOf(copy) === one);
  assert.ok(same(outline().left, before.left + LINK.width + 2) && same(outline().right, before.right + LINK.width + 2), "on the chosen link where it is now, and not on the one that took its place");
});

test("a region that scrolls itself carries its layer: the layer is the scroll area, and the marks are on the subject however far it is scrolled", () => {
  const scrolled = (extra: Style, scrollLeft: number, left: number) => {
    const { links, root, layer, over, settle, outline } = open({}, { region: { overflowX: "auto", ...extra } });
    Object.defineProperty(root, "scrollWidth", { value: 600 });
    Object.defineProperty(root, "scrollLeft", { value: scrollLeft, writable: true });
    const [, two] = links as [Item, Item];
    two.box = { ...two.box, left };
    over(two);
    settle();
    return { layer, outline, two };
  };
  const rest = scrolled({}, 0, ROOM + LINK.width + 2);
  assert.equal(css(rest.layer, "width"), "600px", "all of what scrolls, not only what is seen");
  // scrolled 100px, the link is 100px further left on the screen, and in the layer it stands where it did
  const moved = scrolled({}, 100, ROOM + LINK.width + 2 - 100);
  assert.deepEqual(moved.outline(), rest.outline());
  assert.equal(css(moved.layer, "width"), "600px");
  assert.equal(css(moved.layer, "left"), "", "left to right, it begins where the padding box does");
  // right to left it reaches to the left of the padding box, and the scroll offset is negative
  const flipped = scrolled({ direction: "rtl" }, -100, ROOM + LINK.width + 2 + 100);
  assert.equal(css(flipped.layer, "left"), "-300px");
  assert.deepEqual(flipped.outline(), { ...rest.outline(), left: rest.outline().left + 300, right: rest.outline().right + 300 });
  // a region that does not scroll is cut off at its padding box, whatever its content reaches
  const fixed = open();
  Object.defineProperty(fixed.root, "scrollWidth", { value: 600 });
  fixed.over(fixed.links[1]!);
  fixed.settle();
  assert.equal(css(fixed.layer, "width"), `${WIDTH}px`);
});

test("on a small subject the marks of the top and the bottom never touch, and nor do those of the left and the right", () => {
  const { links, outline, drawn, settle, resized } = open();
  settle();
  Object.assign(shape, { height: 14 }); // the words of a link in a line of text
  links[0]!.box = { ...links[0]!.box, height: 14 };
  resized();
  settle();
  const { top, bottom, left, right } = outline();
  assert.ok(same(bottom - top, 14), `${bottom - top}px tall`);
  const { arm } = drawn();
  assert.ok(2 * arm < bottom - top && 2 * arm < right - left, `${arm}px arms on ${bottom - top}px`);
});

test("the choice of ink: the subject's own text color when it shows 3:1 against the ground, else the page's text, in dark and light, with Looks in bone-2 as the row", () => {
  const tokens = looks.library.tokens;
  const halves = (value: string): [string, string] => value.match(/^light-dark\((.+), (.+)\)$/)!.slice(1, 3) as [string, string];
  const rgb = (hex: string): string => `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(", ")})`;
  const solid = (hex: string): Rgb => read(rgb(hex))!.rgb;
  const [groundLight, groundDark] = halves(tokens.ground);
  const [bone2Light, bone2Dark] = halves(tokens["bone-2"]);
  const [boneLight, boneDark] = halves(tokens.bone);
  const [bladeLight, bladeDark] = halves(tokens.blade);
  // the words of Looks, in bone-2, on each ground: they have the marks
  assert.equal(inkOf(rgb(bone2Dark), solid(groundDark)), rgb(bone2Dark), "dark: bone-2, dimmer than bone, which is the page's own ink");
  assert.equal(inkOf(rgb(bone2Light), solid(groundLight)), rgb(bone2Light), "light");
  assert.ok(contrast(solid(bone2Dark), solid(groundDark)) >= 3 && contrast(solid(bone2Light), solid(groundLight)) >= 3);
  assert.ok(contrast(solid(bone2Dark), solid(groundDark)) < contrast(solid(boneDark), solid(groundDark)), "and never brighter than the page's text");
  assert.ok(contrast(solid(bone2Light), solid(groundLight)) < contrast(solid(boneLight), solid(groundLight)));
  // a colour that is too faint for an edge: the page's text instead (nothing is written)
  assert.equal(inkOf(rgb(bladeDark), solid(groundDark)), undefined, `${bladeDark} on ${groundDark} is under 3:1`);
  assert.equal(inkOf(rgb(bladeLight), solid(groundLight)), undefined);
  // see-through ink is judged as it lies on the ground, in the forms a browser writes it
  assert.equal(inkOf("rgba(246, 243, 238, 0.72)", solid(groundDark)), "rgba(246, 243, 238, 0.72)");
  assert.equal(inkOf("rgb(246 243 238 / 72%)", solid(groundDark)), "rgb(246 243 238 / 72%)");
  assert.equal(inkOf("rgba(246, 243, 238, 0.1)", solid(groundDark)), undefined, "a tenth of it is no edge");
  assert.equal(inkOf("oklch(70% 0.1 200)", solid(groundDark)), undefined, "a colour it cannot read is not trusted");
  assert.equal(inkOf("", solid(groundDark)), undefined);
  assert.ok(lie(read("rgba(255, 255, 255, 0.5)")!, [0, 0, 0]).every((channel) => Math.abs(channel - 127.5) < 0.01));
});

test("the marks are written the ink of the subject: bone-2 on Looks, in dark and light; the page's text for the chosen one and for a faint one", () => {
  for (const [scheme, ink, ground, own, faint] of [
    ["dark", "rgb(244, 244, 245)", "rgb(13, 13, 14)", "rgb(163, 163, 171)", "rgb(82, 82, 90)"],
    ["light", "rgb(17, 17, 19)", "rgb(248, 248, 248)", "rgb(91, 91, 99)", "rgb(180, 180, 188)"],
  ] as const) {
    const looking: Style = { ...BARE, color: own };
    const { links, layer, over, settle, leave } = open({}, { region: { color: ink }, ground: { ...BARE, backgroundColor: ground }, styles: { 0: { ...BARE, color: ink }, 1: looking, 2: { ...BARE, color: faint } } });
    settle();
    const written = (): string => (layer.style as unknown as { getPropertyValue(name: string): string }).getPropertyValue("--xpui-viewfinder-frame-ink");
    assert.equal(written(), "", `${scheme}: the chosen one is in the page's own ink: nothing is written`);
    over(links[1]!);
    assert.equal(written(), own, `${scheme}: Looks in bone-2 gives the marks bone-2`);
    over(links[2]!);
    assert.equal(written(), "", `${scheme}: words too faint to be an edge give the page's text`);
    over(links[1]!);
    assert.equal(written(), own);
    leave();
    settle();
    assert.equal(written(), "", `${scheme}: back on the chosen one`);
  }
});

test("a color that is on its way when the marks arrive is read again where they land, and when its transition ends", () => {
  const { links, layer, over, settle, own, root } = open({}, { region: { color: "rgb(244, 244, 245)" }, ground: { ...BARE, backgroundColor: "rgb(13, 13, 14)" }, styles: { 1: { ...BARE, color: "rgb(163, 163, 171)" } } });
  settle();
  const written = (): string => (layer.style as unknown as { getPropertyValue(name: string): string }).getPropertyValue("--xpui-viewfinder-frame-ink");
  over(links[1]!);
  assert.equal(written(), "rgb(163, 163, 171)");
  own.set(links[1]!, { ...BARE, color: "rgb(200, 200, 205)" }); // it came on its way to a lighter one
  settle();
  assert.equal(written(), "rgb(200, 200, 205)", "read again where they landed");
  own.set(links[1]!, { ...BARE, color: "rgb(244, 244, 245)" });
  links[2]!.dispatchEvent(Object.assign(new Event("transitionend", { bubbles: true }), { propertyName: "color" }));
  assert.equal(written(), "rgb(200, 200, 205)", "an event of something that is not the subject says nothing");
  links[1]!.dispatchEvent(Object.assign(new Event("transitionend", { bubbles: true }), { propertyName: "border-top-color" }));
  assert.equal(written(), "rgb(200, 200, 205)", "nor does one of another property");
  root.dispatchEvent(Object.assign(new Event("transitionend", { bubbles: true }), { propertyName: "color" }));
  assert.equal(written(), "", "one of a parent the subject takes its color from is read again: the same as the page's own ink here");
  own.set(links[1]!, { ...BARE, color: "rgb(200, 200, 205)" });
  links[1]!.dispatchEvent(Object.assign(new Event("transitionend", { bubbles: true }), { propertyName: "background-color" }));
  assert.equal(written(), "rgb(200, 200, 205)", "so is one of the fill it lies on");
  own.set(links[1]!, { ...BARE, color: "rgb(244, 244, 245)" });
  links[1]!.dispatchEvent(Object.assign(new Event("transitionend", { bubbles: true }), { propertyName: "color" }));
  assert.equal(written(), "", "the same as the page's own ink, so nothing is written");
});

/** The browser says what the ring's colors are, as it does for a layer that is given `outline-color: var(--xpui-accent)`. */
function ringed(page: Page, layer: Item, colors: Record<string, string>): void {
  const window = page.window as unknown as { getComputedStyle(of: Item): object };
  const base = window.getComputedStyle;
  Object.assign(window, { getComputedStyle: (of: Item) => (of === layer ? { outlineColor: colors[css(layer, "outlineColor")] ?? css(layer, "outlineColor") } : base(of)) });
}

test("a subject drawn in the accent, or the focus color, gets the page's text for marks, never the ring's color; the layer is left as it was", () => {
  for (const [scheme, ink, ground, accent, focus, other] of [
    ["dark", "rgb(244, 244, 245)", "rgb(13, 13, 14)", "rgb(230, 57, 70)", "rgb(255, 120, 90)", "rgb(163, 163, 171)"],
    ["light", "rgb(17, 17, 19)", "rgb(248, 248, 248)", "rgb(190, 30, 45)", "rgb(200, 70, 20)", "rgb(91, 91, 99)"],
  ] as const) {
    const colors = { "var(--xpui-accent)": accent, "var(--xpui-focus)": focus };
    const { links, layer, over, settle, own, page } = open({}, { region: { color: ink }, ground: { ...BARE, backgroundColor: ground }, styles: { 0: { ...BARE, color: ink }, 1: { ...BARE, color: accent }, 2: { ...BARE, color: other } } });
    ringed(page, layer as unknown as Item, colors);
    settle();
    const written = (): string => (layer.style as unknown as { getPropertyValue(name: string): string }).getPropertyValue("--xpui-viewfinder-frame-ink");
    over(links[1]!);
    assert.equal(written(), "", `${scheme}: in the accent: the page's text, nothing written`);
    own.set(links[1]!, { ...BARE, color: focus });
    over(links[2]!);
    over(links[1]!);
    assert.equal(written(), "", `${scheme}: in the focus color: the same`);
    over(links[2]!);
    assert.equal(written(), other, `${scheme}: any other color that shows still gives its own marks`);
    assert.equal(css(layer as unknown as Item, "outlineColor"), "", "what the layer was asked is not left behind");
  }
});

/** Every property written to the layer's style, by name: a write is what a browser works out, and may start a transition on the marks. */
function spyOn(layer: Item): string[] {
  const writes: string[] = [];
  const real = layer.style;
  Object.defineProperty(layer, "style", {
    value: new Proxy(real as object, {
      set: (target, name, value) => (writes.push(String(name)), Reflect.set(target, name, value)),
      get: (target, name) => {
        const got = Reflect.get(target, name);
        if (name === "setProperty" || name === "removeProperty") return (property: string, value: string) => (writes.push(property), (got as (a: string, b: string) => void)(property, value));
        return got;
      },
    }),
  });
  return writes;
}

test("the layer's own color is never written, for any subject: the marks stand in it when nothing is written, and it would take them to the ring's color and back", () => {
  const { links, layer, over, settle, page } = open({}, { region: { color: "rgb(244, 244, 245)" }, ground: { ...BARE, backgroundColor: "rgb(13, 13, 14)" }, styles: { 1: { ...BARE, color: "rgb(230, 57, 70)" }, 2: { ...BARE, color: "rgb(163, 163, 171)" } } });
  ringed(page, layer as unknown as Item, { "var(--xpui-accent)": "rgb(230, 57, 70)", "var(--xpui-focus)": "rgb(255, 120, 90)" });
  const writes = spyOn(layer as unknown as Item);
  settle();
  for (const link of [links[1]!, links[2]!, links[0]!, links[1]!]) over(link);
  settle();
  assert.ok(writes.includes("outlineColor"), "the ring's colors were asked through the outline color");
  assert.deepEqual(writes.filter((name) => name === "color" || name === "border-color" || name === "borderColor"), [], "the layer's color was written never");
});

test("a link that is entered is read where its color is going, not where it starts: no mark takes bone-2 on its way to bone, and back", () => {
  const bone = "rgb(244, 244, 245)";
  const bone2 = "rgb(163, 163, 171)";
  const { links, layer, over, settle, leave } = open({}, { region: { color: bone }, ground: { ...BARE, backgroundColor: "rgb(13, 13, 14)" }, styles: { 1: { ...BARE, color: bone2 } } });
  const writes: string[] = [];
  const style = layer.style as unknown as { setProperty(name: string, value: string): void; removeProperty(name: string): void };
  const [set, remove] = [style.setProperty, style.removeProperty];
  style.setProperty = (name, value) => (writes.push(`${name}=${value}`), set(name, value));
  style.removeProperty = (name) => (writes.push(`-${name}`), remove(name));
  const written = (): string => (layer.style as unknown as { getPropertyValue(name: string): string }).getPropertyValue("--xpui-viewfinder-frame-ink");
  settle();
  // the hover color starts a transition on the link: the computed color is where it starts, the keyframes say where it ends
  const goes = (to: string) => ({ getAnimations: () => [{ transitionProperty: "color", effect: { getKeyframes: () => [{ color: bone2 }, { color: to }] } }, { transitionProperty: "background-color", effect: { getKeyframes: () => [{ color: undefined }, { color: undefined }] } }] });
  Object.assign(links[1]!, goes(bone));
  over(links[1]!);
  settle();
  assert.equal(written(), "", "on its way to the page's text: the marks stay in it");
  assert.deepEqual(writes.filter((write) => write.includes("viewfinder-frame-ink") && !write.startsWith("-")), [], "bone-2 was written never, not for a frame");
  leave();
  settle();
  // a link on its way to something fainter has the fainter one at once
  Object.assign(links[1]!, goes(bone2));
  over(links[1]!);
  assert.equal(written(), bone2, "the end of the transition, which is not the page's text, is what they take");
  // with nothing running, the color it has is the one that counts
  Object.assign(links[1]!, { getAnimations: () => [] });
  leave();
  settle();
  over(links[1]!);
  assert.equal(written(), bone2);
});

/** A running transition of one property on an element, as getAnimations() tells it: from, and where it ends. */
const transition = (property: string, from: string, to: string) => ({
  getAnimations: () => [{ transitionProperty: property, effect: { getKeyframes: () => [{ color: from, backgroundColor: from }, { color: to, backgroundColor: to }] } }],
});

test("a ground that is on its way to another is judged at its end, and words that take a color from a parent on its way have that parent's end", () => {
  const dark = "rgb(13, 13, 14)";
  const light = "rgb(248, 248, 248)";
  const bone2 = "rgb(163, 163, 171)";
  const written = (layer: Item): string => (layer.style as unknown as { getPropertyValue(name: string): string }).getPropertyValue("--xpui-viewfinder-frame-ink");
  // the page turns from dark to light: bone-2 shows on the one it starts on, and under 3:1 on the one it ends on
  const a = open({}, { region: { color: "rgb(244, 244, 245)" }, ground: { ...BARE, backgroundColor: dark }, styles: { 1: { ...BARE, color: bone2 } } });
  a.settle();
  a.over(a.links[1]!);
  assert.equal(written(a.layer), bone2, "no transition: the ground it has");
  a.leave();
  a.settle();
  Object.assign(a.page.body, transition("background-color", dark, light));
  a.over(a.links[1]!);
  assert.equal(written(a.layer), "", "the ground is going light: the page's text");
  Object.assign(a.page.body, transition("opacity", dark, light));
  a.leave();
  a.settle();
  a.over(a.links[1]!);
  assert.equal(written(a.layer), bone2, "a transition of something else is no ground's");
  // a parent that is moving to a lighter text: the link has its middle and takes its end
  const b = open({}, { region: { color: bone2 }, ground: { ...BARE, backgroundColor: dark }, styles: { 1: { ...BARE, color: bone2 } } });
  b.settle();
  Object.assign(b.root, transition("color", bone2, "rgb(244, 244, 245)"));
  b.over(b.links[1]!);
  assert.equal(written(b.layer), "rgb(244, 244, 245)", "the end of the parent's transition");
  const c = open({}, { region: { color: bone2 }, ground: { ...BARE, backgroundColor: dark }, styles: { 1: { ...BARE, color: "rgb(200, 200, 205)" } } });
  c.settle();
  Object.assign(c.root, transition("color", bone2, "rgb(244, 244, 245)"));
  c.over(c.links[1]!);
  assert.equal(written(c.layer), "rgb(200, 200, 205)", "a link with a color of its own does not take its parent's");
});

test("the layer never transitions, whatever the page says: the browser is asked what a color is by writing it there and reading it back", () => {
  const css = readFileSync(new URL("viewfinder-frame.css", import.meta.url), "utf8");
  const layer = css.match(/\.xpui-viewfinder-frame__layer \{[^}]*\}/s)![0];
  assert.match(layer, /transition: none !important;/, "a page's `* { transition: all 200ms }` is not specific enough to move it: a read would give the old value");
  const marks = css.match(/\.xpui-viewfinder-frame__mark \{[^}]*\}/s)![0];
  assert.match(marks, /transition: border-color/, "the marks keep theirs");
});

test("a ground that is written in a form that is not read is not taken for clear; one that is read in srgb is read", () => {
  assert.deepEqual(read("color(srgb 0.5 0.25 1 / 0.5)"), { rgb: [127.5, 63.75, 255], alpha: 0.5 });
  assert.deepEqual(read("color(srgb 1 1 1)"), { rgb: [255, 255, 255], alpha: 1 });
  assert.equal(read("color(display-p3 1 1 1)"), undefined);
  const run = (backgroundColor: string) => {
    const { links, layer, over, settle } = open({}, { region: { color: "rgb(244, 244, 245)" }, ground: { ...BARE, backgroundColor }, styles: { 1: { ...BARE, color: "rgb(163, 163, 171)" } } });
    settle();
    over(links[1]!);
    return (layer.style as unknown as { getPropertyValue(name: string): string }).getPropertyValue("--xpui-viewfinder-frame-ink");
  };
  assert.equal(run("color(srgb 0.05 0.05 0.055)"), "rgb(163, 163, 171)", "read: dark ground, so the words show");
  assert.equal(run("color(srgb 1 1 1)"), "", "read: a white ground under bone-2 words shows less than 3:1, so the page's text");
  assert.equal(run("oklch(30% 0.1 200)"), "", "not read: the ground is not known, so the page's text and no guess");
  assert.equal(run("rgba(0, 0, 0, 0)"), "rgb(163, 163, 171)", "clear: the canvas is guessed from the page's text, as before");
});

test("a new look or a new scheme reads the subject's color again, where it has no transition to say so", () => {
  const { links, layer, over, settle, own, page } = open({}, { region: { color: "rgb(244, 244, 245)" }, ground: { ...BARE, backgroundColor: "rgb(13, 13, 14)" }, styles: { 1: { ...BARE, color: "rgb(163, 163, 171)" } } });
  settle();
  const written = (): string => (layer.style as unknown as { getPropertyValue(name: string): string }).getPropertyValue("--xpui-viewfinder-frame-ink");
  over(links[1]!);
  assert.equal(written(), "rgb(163, 163, 171)");
  own.set(links[1]!, { ...BARE, color: "rgb(200, 200, 205)" }); // the look changed under it
  assert.equal(written(), "rgb(163, 163, 171)", "nothing says so yet");
  (page.document as unknown as { documentElement: Item }).documentElement.setAttribute("data-xpui-look", "paper");
  assert.equal(written(), "rgb(200, 200, 205)", "the look attribute says so");
  own.set(links[1]!, { ...BARE, color: "rgb(150, 150, 160)" });
  page.hasMouse(false); // the fake page has one query for each of "reduced" and all the others: the scheme's is the second
  assert.equal(written(), "rgb(150, 150, 160)", "so does the system's scheme");
});

test("a move by key makes no travel: no frame has the marks between the two links, and they appear standing wide on the new one, inside its box", () => {
  const { links, outline, settle, pass, tab, page, drawn } = open();
  settle();
  tab(); // the button before the region
  tab(); // the first link, by the keyboard
  settle();
  const [, two] = links as [Item, Item];
  const middle = (): number => (outline().left + outline().right) / 2;
  const goal = two.box.left + WORDS.left + WORDS.width / 2;
  const old = middle();
  assert.ok(Math.abs(goal - old) > 40, "the two links are apart");
  tab();
  assert.ok(page.active === two);
  const frames: { middle: number; box: ReturnType<typeof outline>; opacity: number }[] = [];
  const see = (): void => void frames.push({ middle: middle(), box: outline(), opacity: drawn().opacity });
  see();
  pass(1200, see);
  assert.ok(frames.every((frame) => same(frame.middle, goal, 0.01)), "every frame is on the new link, none in between or on the old one");
  assert.ok(frames.every(({ box }) => box.left >= two.box.left - 0.01 && box.right <= two.box.left + two.box.width + 0.01 && box.top >= two.box.top - 0.01 && box.bottom <= two.box.top + two.box.height + 0.01), "and never past its box, where its ring begins 3px outside");
  assert.ok(frames[0]!.opacity < 0.05, "they leave the old one at once and are not seen there");
  assert.ok(frames[0]!.box.right - frames[0]!.box.left > frames.at(-1)!.box.right - frames.at(-1)!.box.left + 4, "they stand wide when they appear, as wide as the box lets them");
  assert.ok(frames.at(-1)!.opacity > 0.99 && same(frames.at(-1)!.box.left, goal - WORDS.width / 2 - 9, 0.01), "and land as they did");
});

test("a move by key to a link with an edge: they appear wide outside the ring and never inside it", () => {
  const ring: Style = { ...FILLED, outlineOffset: "3px", outlineWidth: "2px" };
  const { links, outline, settle, pass, tab, page } = open({}, { styles: { 0: ring, 1: ring, 2: ring } });
  settle();
  tab();
  tab();
  settle();
  const [, two] = links as [Item, Item];
  tab();
  assert.ok(page.active === two);
  const seen: ReturnType<typeof outline>[] = [outline()];
  pass(1200, () => seen.push(outline()));
  // the ring is 3px out and 2px wide: 5px. The marks never stand nearer than 10px
  assert.ok(seen.every((box) => box.left <= two.box.left - 10 + 0.01 && box.right >= two.box.left + two.box.width + 10 - 0.01 && box.top <= two.box.top - 10 + 0.01 && box.bottom >= two.box.top + two.box.height + 10 - 0.01), "never nearer than 10px outside the box");
  assert.ok(seen[0]!.right - seen[0]!.left > seen.at(-1)!.right - seen.at(-1)!.left + 4, "they start wider than they land");
  assert.ok(same(seen.at(-1)!.left, two.box.left - 10, 0.01), "and land 10px out as before");
});

test("a pointer move still travels when the link it enters has no ring", () => {
  const { links, outline, settle, pass, tab, over } = open();
  settle();
  tab();
  tab(); // the first link, by key
  settle();
  const [, , three] = links as [Item, Item, Item];
  over(three); // the pointer is newer: no ring on the third, so they travel
  const mids: number[] = [];
  pass(400, () => mids.push((outline().left + outline().right) / 2));
  const goal = three.box.left + WORDS.left + WORDS.width / 2;
  assert.ok(mids.some((middle) => middle > 40 && middle < goal - 20), "by the pointer they were seen in between");
});

test("the piece: three links, the first chosen, a room to set, and a fit", () => {
  const text = markup({});
  assert.match(text, /^<nav class="xpui-viewfinder-frame" data-xpui="viewfinder-frame" aria-label="Library">/);
  assert.equal(text.match(/<a /g)?.length, 3);
  assert.equal(text.match(/aria-current="page"/g)?.length, 1);
  assert.match(markup({ room: 20 }), /--xpui-viewfinder-frame-room: 20px/);
  assert.match(markup({ fit: "edge" }), /data-xpui-fit="edge"/);
});

test("the demo: the marks travel to Notes and back, and the piece is as it was", async () => {
  await checkDemo(demo, () => {
    const one = open();
    return { page: one.page, copy: one.copy, look: () => [one.drawn(), subjectOf(one.copy)?.textContent ?? ""] };
  });
});
