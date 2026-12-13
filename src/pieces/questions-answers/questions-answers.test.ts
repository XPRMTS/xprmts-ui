import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, Item } from "../dialog/fake-page.ts";
import { demo } from "./demo.ts";
import { answersMarkup, SAMPLES, samples } from "./markup.ts";
import { piece } from "./piece.ts";
import { mount, nextQuestion, OPENED, passesAt } from "./questions-answers.ts";

// the fake page keeps a node's children as `nodes`; a browser calls them childNodes
Object.defineProperty(Item.prototype, "childNodes", { get(this: Item) { return [...this.nodes]; }, configurable: true });

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const P = "xpui-questions-answers";
const styleOf = (item: Item): CSSStyleDeclaration => item.style as unknown as CSSStyleDeclaration;
const markup = (values: Record<string, unknown> = {}): string => {
  const normal = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, normal)), normal).toString();
};

/** The markup as a browser would write it out: every attribute, sorted, and what a script put in `style`. */
function written(item: Item | string): string {
  if (typeof item === "string") return item;
  const own = [...item.given.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, value]) => ` ${name}="${value}"`).join("");
  const styled = [...(item.style as unknown as { properties: Map<string, string> }).properties.entries()].map(([name, value]) => `${name}: ${value}`).join("; ");
  return `<${item.localName}${own}${styled ? ` style="${styled}"` : ""}>${item.nodes.map(written).join("")}</${item.localName}>`;
}

interface Setup {
  readonly values?: Record<string, unknown>;
  readonly wide?: boolean;
  readonly findable?: boolean;
  readonly level?: string;
  readonly reduced?: boolean;
}

function open({ values = {}, wide = false, findable = false, level, reduced = false }: Setup = {}) {
  const page = fakePage();
  page.computed.set(`--${P}-wide`, wide ? "1" : "0");
  if (reduced) page.prefersReduced(true);
  const [root] = page.read(markup(values)) as [Item];
  if (level) root.setAttribute("data-xpui-level", level);
  if (findable) Object.defineProperty(root, "onbeforematch", { value: null, configurable: true });
  page.body.append(root);
  const before = written(root);
  const copy = mount(asRoot(root));
  const heard: number[] = [];
  root.addEventListener(OPENED, ((event: CustomEvent<{ index: number }>) => heard.push(event.detail.index)) as never);
  const frame = root.querySelector(`.${P}__frame`)!;
  frame.box = { left: 0, top: 0, width: wide ? 1000 : 352, height: 330 };
  const buttons = (): Item[] => frame.querySelectorAll(`.${P}__question`).filter((one) => one.localName === "button");
  const regions = (): Item[] => frame.querySelectorAll(`.${P}__region`).filter((one) => one.parentNode === frame);
  const wall = (): Item | null => frame.querySelector(`.${P}__wall`);
  const copies = (): Item[] => wall()?.querySelectorAll(`.${P}__region`) ?? [];
  // the answers' own heights: 96px of words, as four lines at 24px
  for (const region of regions()) region.box = { left: 0, top: 0, width: wide ? 600 : 352, height: 96 };
  const fill = (i: number): number => Number(styleOf(buttons()[i]!).getPropertyValue(`--${P}-fill`) || 0);
  const height = (i: number): string => styleOf(regions()[i]!).getPropertyValue("height");
  return {
    page, root, copy, frame, heard, before, buttons, regions, wall, copies, fill, height,
    expanded: () => buttons().findIndex((button) => button.getAttribute("aria-expanded") === "true"),
    /** The answers that can be seen, or found. */
    showing: () => regions().flatMap((region, i) => (region.hasAttribute("hidden") ? [] : [i])),
    carried: () => copies().findIndex((one) => one.hasAttribute("data-xpui-shown")),
    share: () => Number(styleOf(root).getPropertyValue(`--${P}-wall`) || 0),
    turning: () => root.hasAttribute("data-xpui-turning"),
  };
}
type Open = ReturnType<typeof open>;

/** Frames until it rests, at most `most`. */
function runOut(one: Open, most = 200): number {
  let frames = 0;
  while (one.page.waiting() > 0 && frames < most) (one.page.frames(1), frames++);
  return frames;
}

test("without a script it is the browser's own disclosure: one name, every answer in the page, the first open", () => {
  const html = markup();
  assert.equal((html.match(/<details /g) ?? []).length, 4);
  assert.equal((html.match(/name="xpui-questions-answers"/g) ?? []).length, 4);
  assert.equal((html.match(/<summary /g) ?? []).length, 4);
  assert.equal((html.match(/ open>/g) ?? []).length, 1);
  assert.match(html, /<details class="xpui-questions-answers__item" name="xpui-questions-answers" open><summary/);
  for (const { answer } of SAMPLES.slice(0, 4)) assert.ok(html.includes(answer as string), `the answer is in the page: ${answer}`);
  assert.doesNotMatch(html, /\shidden/, "nothing is hidden without a script");
  assert.equal((markup({ open: 0 }).match(/ open>/g) ?? []).length, 0, "all closed");
  assert.match(markup({ open: 3 }), /<details [^>]* open><summary[^>]*><span[^>]*>03</);
  assert.equal((markup({ open: 6 }).match(/ open>/g) ?? []).length, 0, "open past the end opens none");
  assert.equal((markup({ count: 6 }).match(/<details /g) ?? []).length, 6);
});

test("the samples are plain and ours: American spelling, no em-dash, no prices, and short enough for four lines in a 320px card", () => {
  for (const { question, answer } of SAMPLES) {
    const words = `${question} ${answer}`;
    assert.doesNotMatch(words, /\u2014|colour|grey|centre|\$|€|£|\d/, words);
    assert.ok((answer as string).length <= 100, `${answer.length} letters: ${answer}`);
  }
  assert.equal(samples(0).length, 1);
  assert.equal(samples(Number.NaN).length, 1);
  assert.equal(samples(99).length, SAMPLES.length);
});

test("what the page writes is escaped, a long answer may have paragraphs, and no questions draw nothing", () => {
  const html = answersMarkup([{ question: "Is <b> & safe?", answer: ["One.", "Two."] }], { name: "faq-2" }).toString();
  assert.match(html, /Is &lt;b&gt; &amp; safe\?/);
  assert.match(html, /<p>One\.<\/p><p>Two\.<\/p>/);
  assert.match(html, /name="faq-2"/);
  assert.equal(answersMarkup([]).toString(), "");
  const page = fakePage();
  const [root] = page.read(`<div class="${P}" data-xpui="questions-answers"></div>`) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  copy.open(1);
  assert.equal(copy.opened(), -1);
  copy.destroy();
});

test("with a script each question is a button in a heading that names its answer, and each answer a region named by it", () => {
  const one = open();
  const buttons = one.buttons();
  assert.equal(buttons.length, 4);
  assert.equal(one.frame.querySelectorAll("details").length + one.frame.querySelectorAll("summary").length, 0);
  for (const [i, button] of buttons.entries()) {
    const region = one.regions()[i]!;
    assert.equal(button.parentNode!.localName, "h3");
    assert.equal(button.getAttribute("type"), "button");
    assert.equal(button.getAttribute("aria-controls"), region.id);
    assert.equal(region.getAttribute("aria-labelledby"), button.id);
    assert.equal(region.getAttribute("role"), "region");
    assert.equal(button.getAttribute("aria-expanded"), String(i === 0));
  }
  assert.equal(new Set(buttons.map((button) => button.id)).size, 4);
  assert.deepEqual(one.showing(), [0]);
  assert.equal(one.regions()[1]!.getAttribute("hidden"), "", "where the browser cannot find in it, closed is plain hidden");
  assert.equal(one.wall()!.getAttribute("aria-hidden"), "true");
  assert.ok(one.wall()!.inert);
  assert.equal(one.wall()!.querySelectorAll("[id]").length + one.wall()!.querySelectorAll("[role]").length, 0, "the wall's copies have no names of their own");
  assert.equal(one.buttons()[0]!.querySelector(`.${P}__fill`)!.getAttribute("aria-hidden"), "true", "the color's copy of the words is never read");
  assert.deepEqual(one.regions().map((region) => region.querySelector(`.${P}__asked`)!.textContent), SAMPLES.slice(0, 4).map(({ question }) => question), "the stage says the question again");
  assert.equal(one.regions()[2]!.querySelector(`.${P}__count`)!.textContent, "03 of 04");
});

test("where the browser can find in closed answers, they are hidden until found, and a match opens its own at once", () => {
  const one = open({ findable: true });
  assert.deepEqual(one.regions().map((region) => region.getAttribute("hidden")), [null, "until-found", "until-found", "until-found"]);
  one.regions()[2]!.dispatchEvent(new Event("beforematch", { bubbles: true }));
  assert.deepEqual([one.expanded(), one.showing(), one.heard], [2, [2], [2]]);
  assert.deepEqual([one.fill(2), one.fill(0), one.height(2), one.page.waiting()], [1, 0, "", 0], "at once: the browser scrolls to the words right away");
  assert.equal(one.regions()[0]!.getAttribute("hidden"), "until-found");
});

test("the heading's level comes from the page, and one that is no heading level stays 3", () => {
  assert.equal(open({ level: "2" }).buttons()[0]!.parentNode!.localName, "h2");
  assert.equal(open({ level: "9" }).buttons()[0]!.parentNode!.localName, "h3");
  assert.equal(open({ level: "x" }).buttons()[0]!.parentNode!.localName, "h3");
});

test("nothing moves by itself: no frame and no timer at rest", () => {
  const one = open();
  one.page.frames(300);
  mock.timers.tick(60_000);
  assert.deepEqual([one.expanded(), one.showing(), one.page.waiting(), one.heard, one.turning()], [0, [0], 0, [], false]);
  assert.equal(one.fill(0), 1);
});

test("narrow: the pressed row fills out of its tab at once, the old one shuts into its own, and the answer opens under it", () => {
  const one = open();
  one.page.click(one.buttons()[2]!);
  assert.deepEqual([one.expanded(), one.heard], [2, [2]], "said at once");
  assert.deepEqual(one.showing(), [0, 2], "the new answer is there from the first frame, at no height; the old one is still shutting");
  one.page.frames(1);
  assert.ok(one.fill(2) > 0 && one.fill(2) < 1 && one.fill(0) < 1 && one.fill(0) > 0, `${one.fill(0)} and ${one.fill(2)}`);
  const opening = parseFloat(one.height(2));
  assert.ok(opening > 0 && opening < 96, `the answer opens: ${opening}px`);
  let last = opening;
  let frames = 1;
  while (one.page.waiting() > 0 && frames++ < 200) {
    one.page.frames(1);
    const now = one.height(2) === "" ? 96 : parseFloat(one.height(2));
    assert.ok(now >= last - 0.001, "it only opens");
    last = now;
  }
  assert.ok(frames * 16 < 500, `${frames} frames`);
  assert.deepEqual([one.showing(), one.fill(0), one.fill(2), one.height(0), one.height(2), one.page.waiting()], [[2], 0, 1, "", "", 0], "at rest: the old answer is hidden, the new one has its own height");
});

test("narrow: the open question pressed again shuts, and none is open", () => {
  const one = open();
  one.page.click(one.buttons()[0]!);
  runOut(one);
  assert.deepEqual([one.expanded(), one.showing(), one.heard, one.fill(0)], [-1, [], [-1], 0]);
  one.page.click(one.buttons()[0]!);
  runOut(one);
  assert.deepEqual([one.expanded(), one.showing(), one.heard], [0, [0], [-1, 0]]);
});

test("narrow: pressed again on the way, the newest stands at the end and nothing is left half open", () => {
  const one = open();
  one.page.click(one.buttons()[1]!);
  one.page.frames(3);
  one.page.click(one.buttons()[3]!);
  one.page.frames(2);
  one.page.click(one.buttons()[2]!);
  runOut(one);
  assert.deepEqual([one.expanded(), one.showing(), [0, 1, 2, 3].map(one.fill), [0, 1, 2, 3].map(one.height)], [2, [2], [0, 0, 1, 0], ["", "", "", ""]]);
});

test("narrow: what was pressed stays under the hand while an answer above it shuts", () => {
  const one = open();
  const scrolled: number[] = [];
  Object.defineProperty(one.page.window, "scrollBy", { value: ({ top }: { top: number }) => void scrolled.push(top), configurable: true });
  const pressed = one.buttons()[2]!;
  // the row stands 200px down, under the first answer as high as it is drawn, and moves with the page
  const shut = (): number => (one.height(0) === "" ? (one.regions()[0]!.hasAttribute("hidden") ? 0 : 96) : parseFloat(one.height(0)));
  pressed.getBoundingClientRect = () => {
    const top = 200 + shut() - scrolled.reduce((sum, by) => sum + by, 0);
    return { left: 0, top, width: 352, height: 52, right: 352, bottom: top + 52 };
  };
  one.page.click(pressed);
  const tops: number[] = [];
  while (one.page.waiting() > 0 && tops.length < 200) (one.page.frames(1), tops.push((pressed.getBoundingClientRect() as DOMRect).top));
  assert.ok(tops.every((top) => Math.abs(top - 296) < 0.51), `it stayed at 296: ${tops.map(Math.round).join(" ")}`);
  assert.ok(Math.abs(scrolled.reduce((sum, by) => sum + by, 0) + 96) < 0.51, "the page went up by the answer that shut");
  scrolled.length = 0;
  one.page.click(one.buttons()[3]!); // below it: nothing above moves
  runOut(one);
  assert.ok(scrolled.every((by) => Math.abs(by) < 0.5));
});

test("narrow: a wheel or a finger on the page while it moves is the reader's: it stops keeping the row in place", () => {
  const one = open();
  const scrolled: number[] = [];
  Object.defineProperty(one.page.window, "scrollBy", { value: ({ top }: { top: number }) => void scrolled.push(top), configurable: true });
  let top = 296;
  one.buttons()[2]!.getBoundingClientRect = () => ({ left: 0, top: (top -= 10), width: 352, height: 52, right: 352, bottom: top + 52 });
  one.page.click(one.buttons()[2]!);
  one.page.frames(1);
  const before = scrolled.length;
  one.page.window.dispatchEvent(new Event("wheel"));
  runOut(one);
  assert.ok(before > 0);
  assert.equal(scrolled.length, before);
});

/** Frames until it rests; in each, the stage changes its answer only under the whole wall, and the wall its own only at home. */
function runWall(one: Open, most = 200): number {
  let [showing, carried, frames, covered] = [one.showing().join(), one.carried(), 0, 0];
  while (one.page.waiting() > 0 && frames < most) {
    one.page.frames(1);
    frames++;
    covered = Math.max(covered, one.share());
    if (one.showing().join() !== showing) assert.ok(one.share() >= 0.6, `the stage changed its answer with the wall at ${one.share()}`);
    if (one.carried() !== carried) assert.equal(one.share(), 0, `the wall changed its answer while out, at ${one.share()}`);
    [showing, carried] = [one.showing().join(), one.carried()];
  }
  return frames;
}

/** The farthest words of each answer end 560px from the stage's start, which is 1000px wide. */
function lay(one: Open): void {
  for (const region of [...one.regions(), ...one.copies()]) {
    region.box = { left: 0, top: 0, width: 1000, height: 300 };
    for (const part of region.children as unknown as Item[]) part.box = { left: 32, top: 0, width: 528, height: 40 };
  }
  one.wall()!.box = { left: 0, top: 0, width: 1000, height: 300 };
}

test("wide: the color runs across the stage carrying the new answer, the stage changes under it, and the color goes home", () => {
  const one = open({ wide: true });
  lay(one);
  assert.equal(one.carried(), 0);
  one.page.click(one.buttons()[2]!);
  assert.deepEqual([one.expanded(), one.heard, one.showing(), one.carried()], [2, [2], [0], 2], "the row is lit at once, the wall carries 03, the stage still has 01");
  one.page.frames(1);
  assert.ok(one.turning() && one.share() > 0 && one.share() < 1);
  const frames = runWall(one);
  assert.ok(frames * 16 < 700, `${frames} frames`);
  assert.deepEqual([one.showing(), one.turning(), one.share(), one.page.waiting(), one.fill(2), one.fill(0)], [[2], false, 0, 0, 1, 0]);
  assert.deepEqual([0, 1, 2, 3].map(one.height), ["", "", "", ""], "the stage never changes its height: nothing is drawn by height");
});

test("wide: the wall turns home once it has passed the farthest letter, never before", () => {
  assert.equal(passesAt(1000, 560), 561 / 1000);
  assert.equal(passesAt(1000, 2000), 1);
  assert.equal(passesAt(0, 20), 1);
  assert.equal(passesAt(1000, Number.NaN), 1);
  const one = open({ wide: true });
  lay(one);
  one.page.click(one.buttons()[1]!);
  let at = Number.NaN;
  while (one.page.waiting() > 0) {
    one.page.frames(1);
    if (Number.isNaN(at) && one.showing().join() === "1") at = one.share();
  }
  assert.ok(at >= 0.561 && at < 1, `it changed the answer at ${at}`);
});

test("wide: the lit question pressed again keeps its answer on the stage", () => {
  const one = open({ wide: true });
  one.page.click(one.buttons()[0]!);
  assert.deepEqual([one.expanded(), one.turning(), one.page.waiting(), one.heard], [0, false, 0, []]);
});

test("wide: chosen again on the way, the newest stands at the end", () => {
  const one = open({ wide: true });
  lay(one);
  one.page.click(one.buttons()[1]!);
  one.page.frames(3);
  one.page.click(one.buttons()[3]!);
  runWall(one);
  assert.deepEqual([one.expanded(), one.showing(), one.carried(), one.page.waiting()], [3, [3], 3, 0]);
  one.page.click(one.buttons()[1]!);
  while (one.showing().join() !== "1") one.page.frames(1);
  one.page.frames(1);
  one.page.click(one.buttons()[2]!);
  runWall(one);
  assert.deepEqual([one.expanded(), one.showing(), one.carried(), one.page.waiting()], [2, [2], 2, 0]);
});

test("wide with none open: the wall makes a whole pass, and closing from the page leaves the stage empty along the edge", () => {
  const one = open({ wide: true, values: { open: 0 } });
  lay(one);
  assert.deepEqual([one.expanded(), one.showing()], [-1, []]);
  one.page.click(one.buttons()[1]!);
  let peak = 0;
  while (one.page.waiting() > 0) (one.page.frames(1), (peak = Math.max(peak, one.share())));
  assert.deepEqual([one.showing(), peak], [[1], 1]);
  one.copy.close();
  runWall(one);
  assert.deepEqual([one.expanded(), one.showing(), one.heard], [-1, [], [1, -1]]);
});

test("a change of width from narrow to wide on the way puts everything where it ends, at once", () => {
  const one = open();
  one.page.click(one.buttons()[2]!);
  one.page.frames(2);
  one.page.computed.set(`--${P}-wide`, "1");
  one.frame.box = { ...one.frame.box, width: 1000 };
  for (const watcher of one.page.watching) watcher.told([{}]);
  one.page.frames(1);
  assert.deepEqual([one.showing(), one.fill(0), one.fill(2), one.height(2), one.page.waiting(), one.turning()], [[2], 0, 1, "", 0, false]);
  one.page.click(one.buttons()[1]!);
  one.page.frames(2);
  one.page.computed.set(`--${P}-wide`, "0");
  one.frame.box = { ...one.frame.box, width: 352 };
  for (const watcher of one.page.watching) watcher.told([{}]);
  one.page.frames(1);
  assert.deepEqual([one.showing(), one.fill(1), one.fill(2), one.page.waiting(), one.turning(), one.carried()], [[1], 1, 0, 0, false, 1]);
});

test("arrows move the focus along the questions only; Enter and Space open; a held Enter does nothing more", () => {
  assert.deepEqual(["ArrowDown", "ArrowUp", "Home", "End"].map((key) => nextQuestion(key, 2, 6)), [3, 1, 0, 5]);
  assert.deepEqual([nextQuestion("ArrowDown", 3, 4), nextQuestion("ArrowUp", 0, 4), nextQuestion("ArrowLeft", 1, 4), nextQuestion("Enter", 1, 4)], [3, 0, undefined, undefined]);
  const one = open();
  one.buttons()[0]!.focus();
  one.page.press("ArrowDown");
  one.page.press("ArrowDown");
  assert.ok(one.page.active === one.buttons()[2]);
  assert.deepEqual([one.expanded(), one.page.waiting(), one.heard], [0, 0, []]);
  one.page.press("Enter");
  runOut(one);
  assert.deepEqual([one.expanded(), one.heard], [2, [2]]);
  one.page.press("Enter", { repeat: true });
  assert.deepEqual([one.expanded(), one.heard], [2, [2]], "a key held down does not shut it again");
  one.page.press("End");
  one.page.press(" ");
  runOut(one);
  assert.deepEqual([one.expanded(), one.heard], [3, [2, 3]]);
});

test("with less movement it lands at once, in both forms, also when asked halfway", () => {
  const narrow = open({ reduced: true });
  narrow.page.click(narrow.buttons()[3]!);
  assert.deepEqual([narrow.showing(), narrow.fill(3), narrow.fill(0), narrow.height(3), narrow.page.waiting()], [[3], 1, 0, "", 0]);
  const wide = open({ wide: true, reduced: true });
  wide.page.click(wide.buttons()[3]!);
  assert.deepEqual([wide.showing(), wide.turning(), wide.page.waiting()], [[3], false, 0]);
  const half = open();
  half.page.click(half.buttons()[2]!);
  half.page.frames(2);
  half.page.prefersReduced(true);
  half.page.frames(1);
  assert.deepEqual([half.showing(), half.fill(2), half.height(2), half.page.waiting()], [[2], 1, "", 0]);
});

test("destroy() puts the browser's own markup back as it was, and it can be mounted again", () => {
  const one = open();
  one.copy.destroy();
  assert.equal(written(one.root), one.before);
  const again = mount(asRoot(one.root));
  again.destroy();
  assert.equal(written(one.root), one.before);
});

test("destroyed on the way, nothing runs on, the details are back with the reader's choice open, and a new mount begins there", () => {
  const one = open({ wide: false });
  one.page.click(one.buttons()[2]!);
  one.page.frames(2);
  one.copy.destroy();
  one.page.frames(5);
  assert.deepEqual([one.page.waiting(), one.root.hasAttribute("data-xpui-turning"), one.frame.querySelectorAll("button").length, one.frame.querySelectorAll(`.${P}__wall`).length], [0, false, 0, 0]);
  const details = one.frame.querySelectorAll("details");
  assert.deepEqual(details.map((item) => item.hasAttribute("open")), [false, false, true, false]);
  const page = fakePage();
  const [chosen] = page.read(markup({ open: 3 })) as [Item];
  assert.equal(written(one.frame), written(chosen.querySelector(`.${P}__frame`)!), "as the page would have written it with the third open");
  assert.equal(styleOf(one.frame).getPropertyValue(`--${P}-count`), "");
  const again = mount(asRoot(one.root));
  assert.equal(again.opened(), 2);
});

test("open() and close() from the page do what a press does, and go no further than the ends", () => {
  const one = open();
  one.copy.open(99);
  runOut(one);
  assert.deepEqual([one.copy.opened(), one.expanded()], [0, 0], "out of range is no question");
  one.copy.open(3);
  runOut(one);
  assert.deepEqual([one.copy.opened(), one.showing()], [3, [3]]);
  one.copy.open(3);
  assert.equal(one.page.waiting(), 0, "open is open: it does not shut it");
  one.copy.open(Number.NaN);
  one.copy.close();
  runOut(one);
  assert.deepEqual([one.copy.opened(), one.showing(), one.heard], [-1, [], [3, -1]]);
});

const css = readFileSync(new URL("./questions-answers.css", import.meta.url), "utf8");

test("its size follows its own width, never the window's; the answer on a wide stage is at most 50ch; right to left is mirrored", () => {
  assert.doesNotMatch(css, /@media[^{]*width/);
  assert.match(css, /container: xpui-questions-answers \/ inline-size/);
  assert.match(css, /@container xpui-questions-answers \(min-width: 640px\)/);
  assert.match(css, /max-inline-size: 50ch/);
  assert.match(css, /__fill:dir\(rtl\)/);
  assert.match(css, /__wall:dir\(rtl\)/);
});

test("the lines people copy hear which question was opened", async () => {
  await checkDemo(demo, () => {
    const one = open();
    return { page: one.page, copy: one.copy, look: () => [one.expanded(), one.showing(), one.turning()], use: () => one.copy.open(2) };
  });
});
