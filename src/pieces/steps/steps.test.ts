import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { demoFor } from "./demo.ts";
import { piece } from "./piece.ts";
import { CHANGE, mount } from "./steps.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** Every name is 100 px long on one line. A bar of 800 has room for all four, one of 340 only for one. */
function open(missing = false, width = 800, scale = 1) {
  const page = fakePage();
  const values = normalizeValues(piece, { missing });
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  page.body.append(root);
  const part = (name: string) => root.querySelector(`.xpui-steps__${name}`)!;
  root.box = part("bar").box = { left: 0, top: 0, width: width * scale, height: 44 * scale };
  part("size").box = { left: 0, top: 0, width: 68 * scale, height: 0 };
  if (scale !== 1) {
    // a parent that is scaled: the rectangles are the screen's, and the element knows its own pixels
    for (const name of ["size", "bar"]) Object.defineProperties(part(name), { offsetWidth: { value: name === "bar" ? width : 68 }, offsetHeight: { value: name === "bar" ? 44 : 0 } });
    Object.defineProperties(root, { offsetWidth: { value: width }, offsetHeight: { value: 44 } });
    for (const name of root.querySelectorAll(".xpui-steps__name")) name.box = { left: 0, top: 0, width: 100 * scale, height: 20 * scale };
  }
  const copy = mount(asRoot(root));
  const rows = root.querySelectorAll("ol li"), back = root.querySelectorAll(".xpui-steps__back"), looks = root.querySelectorAll(".xpui-steps__look");
  const next = part("next"), problem = part("problem");
  const css = (el: Item, key: string) => (el.style as CSSStyleDeclaration).getPropertyValue(key);
  /** Where the fill ends and the ground begins. */
  const front = () => Number(/(-?[\d.]+)px\)$/.exec(css(part("rest"), "clip-path"))![1]);
  /** Every word and number somebody can read now: from where to where it lies in the bar, and how much of that is to be seen. */
  const letters = () => {
    const inside = (el: Item) => /inset\(-1px (-?[\d.]+)px -1px (-?[\d.]+)px\)/.exec(css(el, "clip-path"))!.slice(1).map(Number) as [number, number];
    const shown: { text: string; from: number; to: number; seen: [number, number][] }[] = [], mid = (box: number, long: number) => [(box - long) / 2, (box + long) / 2] as const;
    const thin = parseFloat(css(part("bar"), "--xpui-steps-thin")), slice = parseFloat(css(part("bar"), "--xpui-steps-slice"));
    const covers: [number, number][] = [];
    const layers = root.querySelectorAll(".xpui-steps__part").flatMap((of) => [...of.querySelectorAll(".xpui-steps__under"), ...of.querySelectorAll(".xpui-steps__fill")].map((el) => ({ of, el })));
    for (const { of, el } of layers.reverse()) { // what lies on top first
      if (el.hasAttribute("data-xpui-empty")) continue;
      const colour = el.getAttribute("data-xpui-fill"), [far, near] = inside(el), from = near, to = width - far;
      const one = (name: string) => el.querySelector(`.xpui-steps__${name}`);
      const isShort = thin > 0 && (colour === null || colour === "behind" || (colour === "here" && of.hasAttribute("data-xpui-passed")));
      const word = one("word"), what = word ?? (isShort ? one("number")! : one("name")!);
      const [start, stop] = word ? mid(slice - 3, 34) : isShort ? mid(thin - 3, 9) : [16 + (colour === null ? slice : 0), 116 + (colour === null ? slice : 0)];
      const at = parseFloat(css(el.querySelector(".xpui-steps__says")!, "translate"));
      let seen: [number, number][] = [[Math.max(from, at + start), Math.min(to, at + stop)]];
      for (const [a, b] of covers) seen = seen.flatMap(([c, d]): [number, number][] => [[c, Math.min(d, a)], [Math.max(c, b), d]]);
      seen = seen.filter(([a, b]) => b - a > 0.5);
      if (seen.length && what.textContent) shown.push({ text: what.textContent, from: at + start, to: at + stop, seen });
      if (colour) covers.push([from, to]);
    }
    return shown;
  };
  const changes: number[] = [];
  root.addEventListener(CHANGE, ((event: CustomEvent) => changes.push(event.detail.step)) as never);
  return {
    page, copy, root, rows, back, looks, next, problem, front, changes, letters,
    here: () => root.querySelector("[aria-current]")?.querySelector(".xpui-steps__name")!.textContent ?? "",
    use: () => back[0]!.click(),
    /** A click on Next so many milliseconds from now, and which one of a double click it is. */
    clickAt: (later: number, detail = 1, clientX = 0) => void next.dispatchEvent(
      Object.defineProperty(Object.assign(new Event("click", { bubbles: true }), { detail, clientX, clientY: 0 }), "timeStamp", { value: performance.now() + later })),
    look: () => [
      front(), rows.map((row) => row.getAttribute("aria-current")), back.map((button) => button.hasAttribute("hidden")),
      next.hasAttribute("hidden"), next.getAttribute("aria-label"), problem.hasAttribute("data-xpui-empty"), problem.textContent,
    ],
  };
}
const said = (page: ReturnType<typeof fakePage>) => page.body.querySelector("[data-xpui-region]")!.textContent;

test("Next goes on, turns round where it is, ends with Finish, says only where it lands and stops", () => {
  const { page, copy, next, back, front, changes, here, root, clickAt } = open();
  assert.equal(page.waiting(), 0);
  const rest = front();
  page.click(next);
  page.frames(8);
  const during = front();
  assert.ok(during > rest && during < rest + 200);
  copy.go(1);
  assert.equal(front(), during);
  page.frames(120);
  mock.timers.tick(200);
  page.frames(60);
  assert.ok(front() < rest);
  assert.equal(said(page), "Contact, 1 of 4.");
  assert.equal(page.waiting(), 0);
  for (const name of ["Next: Address", "Next: Delivery", "Next: Check", "Finish"]) {
    assert.equal(next.getAttribute("aria-label"), name);
    next.focus();
    page.press("Enter");
    if (name === "Finish") clickAt(1000);
    page.press("Enter", { repeat: true });
  }
  assert.deepEqual(changes, [3, 2, 3, 4, 5]);
  assert.equal(here(), "");
  assert.ok(next.hasAttribute("hidden") && page.active === back[3]);
  page.prefersReduced(true);
  page.frames(2);
  assert.equal(page.waiting(), 0);
  copy.destroy();
  assert.equal(here(), "Address");
  assert.ok([next, ...back].every((button) => button.hasAttribute("hidden")) && !root.hasAttribute("data-xpui-ready"));
});

test("in every frame two words keep clear of each other, and Next goes along whole", () => {
  for (const width of [340, 800]) for (const way of [[2, 1], [2, 3], [3, 4], [4, 5], [1, 3], [3, 1], [4, 1], [1, 4], [5, 2], [1, 2, 3, 4, 5], [4, 3, 2, 1], [1, 2, 1], [0, 2, 1], [0, 1, 2]]) {
    const missing = way[0] === 0; // Address has something missing then
    if (missing) way.shift();
    const { page, copy, letters } = open(missing, width);
    copy.go(way[0]!);
    page.frames(200);
    for (let i = 0; i < 80; i++) {
      if (i % 6 === 0 && way[i / 6 + 1]) copy.go(way[i / 6 + 1]!); // the later ones turn it while it runs
      page.frames(1);
      const now = letters(), where = `${way.join(" to ")} in ${width}, frame ${i}: ${now.map(({ text, from, seen }) => `${text} ${Math.round(from)} ${JSON.stringify(seen)}`).join("; ")}`;
      const pieces = now.flatMap(({ text, from, seen }) => seen.map(([a, b]) => ({ text, from, a, b }))).sort((a, b) => a.a - b.a);
      pieces.forEach((one, k) => {
        const next = pieces[k + 1];
        if (next && next.text !== one.text) assert.ok(next.a - one.b >= 10, `two words on each other, ${where}`);
      });
      const at = way.at(-1)!, name = ["Contact", "Address", "Delivery", "Check", "Done"][at - 1], own = now.find(({ text, seen }) => text === name && seen.some(([a, b]) => b - a >= (text === "Done" ? 50 : 99)));
      if (i === 79) assert.ok(own && own.from === 16 + (width === 340 ? 44 : 183) * (at - 1), `the name of the step stands in its place, ${where}`);
      if (missing || Math.max(...way) > 3) continue; // the last steps change Next for Finish, and Finish for nothing
      const nexts = now.filter(({ text }) => text === "Next");
      assert.ok(nexts.length && nexts.every(({ from }) => from === nexts[0]!.from), `one Next, ${where}`);
      assert.ok(nexts.flatMap(({ seen }) => seen).reduce((all, [a, b]) => all + b - a, 0) >= 30, `all of Next, ${where}`);
    }
  }
});

test("a quick series stops at the last step, and Finish takes a press of its own", () => {
  const toDelivery = () => {
    const copy = open();
    copy.page.prefersReduced(true);
    copy.copy.go(3);
    return copy;
  };
  const { changes, here, clickAt } = toDelivery();
  clickAt(0);
  clickAt(150); // two taps of a finger
  clickAt(700, 2); // and a slow double click, where the visitor has set it so
  assert.deepEqual([here(), changes], ["Check", [4]]);
  clickAt(1150);
  assert.deepEqual([here(), changes], ["", [4, 5]]);

  const keys = toDelivery();
  keys.next.focus();
  keys.page.press("Enter");
  for (let i = 0; i < 20; i++) keys.page.press("Enter", { repeat: true });
  assert.deepEqual([keys.here(), keys.changes], ["Check", [4]]);
  keys.clickAt(500, 0);
  assert.deepEqual(keys.changes, [4, 5]);

  // somebody who has gone away and come back means it
  const mouse = toDelivery();
  mouse.clickAt(0);
  mouse.page.pointer("pointerleave", mouse.next);
  mouse.clickAt(300);
  assert.deepEqual(mouse.changes, [4, 5]);
});

test("something missing holds Next and stays with its step, and going back takes the focus along", () => {
  const { page, copy, rows, back, next, problem, changes, here } = open(true);
  page.prefersReduced(true);
  assert.ok(rows[1]!.getAttribute("aria-describedby") === problem.id && problem.querySelector(".xpui-sign"));
  assert.match(problem.textContent, /ZIP code/);
  assert.ok(next.hasAttribute("hidden"));
  assert.deepEqual(back.map((button) => button.hasAttribute("hidden")), [false, true, true, true]);
  back[0]!.focus();
  page.press(" ");
  assert.ok(page.active === rows[0] && here() === "Contact" && problem.hasAttribute("data-xpui-empty"));
  next.focus();
  page.press("Enter");
  assert.ok(page.active === rows[1] && !problem.hasAttribute("data-xpui-empty"));
  assert.deepEqual(changes, [1, 2]);
  copy.go(2, "");
  assert.ok(!next.hasAttribute("hidden") && problem.hasAttribute("data-xpui-empty"));
});

test("in a narrow place a press on a step still to come shows its name and changes nothing, and Next still works", () => {
  const { page, looks, next, changes, here, root } = open(false, 340);
  page.prefersReduced(true);
  assert.ok(root.querySelector("[data-xpui-narrow]"));
  assert.deepEqual(looks.map((spot) => spot.hasAttribute("hidden")), [true, true, true, false]);
  page.click(looks[3]!, "touch");
  assert.deepEqual([here(), changes], ["Address", []]);
  mock.timers.tick(2500);
  page.click(next, "touch");
  assert.deepEqual([here(), changes], ["Delivery", [3]]);
});

test("in a scaled or zoomed parent the bar, the words and the place of a press come out as they do unscaled", () => {
  for (const [width, scale, clientX] of [[800, 0.5, 100], [800, 2, 400], [340, 0.5, 40], [340, 1.25, 50]] as const) {
    const flat = open(false, width), scaled = open(false, width, scale);
    const css = (copy: typeof flat, el: string, key: string) => (copy.root.querySelector(`.xpui-steps__${el}`)!.style as CSSStyleDeclaration).getPropertyValue(key);
    const where = `${width} wide at ${scale}`, slack = 1 + 1 / scale; // a screen pixel is that many of its own
    assert.equal(css(scaled, "bar", "width"), `${width}px`, `the bar is as wide as the element itself, ${where}`);
    assert.equal(css(scaled, "bar", "--xpui-steps-wide"), `${width}px`, where);
    assert.equal(css(scaled, "bar", "--xpui-steps-slice"), css(flat, "bar", "--xpui-steps-slice"), where);
    for (const [from, to] of [[1, 2], [2, 3], [3, 2], [2, 1]] as const) {
      flat.copy.go(from); scaled.copy.go(from); flat.page.frames(200); scaled.page.frames(200);
      flat.clickAt(0, 1, clientX / scale); scaled.clickAt(0, 1, clientX); // the same place of the bar
      flat.copy.go(to); scaled.copy.go(to);
      for (const frame of [3, 9, 200]) {
        flat.page.frames(frame === 3 ? 3 : frame === 9 ? 6 : 191); scaled.page.frames(frame === 3 ? 3 : frame === 9 ? 6 : 191);
        const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) <= slack, `${what}: ${a} against ${b}, ${where}, ${from} to ${to}, frame ${frame}`);
        near(scaled.front(), flat.front(), "the ground ends in the same place");
        for (const key of ["--xpui-steps-from", "--xpui-steps-hit"]) near(parseFloat(css(scaled, "next", key)), parseFloat(css(flat, "next", key)), `${key} of Next`);
        if (frame !== 200) continue; // on the way, a snap of an edge uncovers or covers a sliver of a word in one and not in the other
        const [mine, yours] = [scaled.letters(), flat.letters()];
        assert.deepEqual(mine.map(({ text }) => text), yours.map(({ text }) => text), `the same words, ${where}, ${from} to ${to}: ${JSON.stringify(yours)} against ${JSON.stringify(mine)}`);
        mine.forEach((word, i) => [word.from - yours[i]!.from, word.to - yours[i]!.to, ...word.seen.flatMap(([a, b], k) => [a - yours[i]!.seen[k]![0], b - yours[i]!.seen[k]![1]])].forEach((off) => near(off, 0, `${word.text} lies in the same place`)));
      }
    }
  }
});

test("a second message on the step you are on is read out as soon as it is shown", () => {
  const { page, copy, problem } = open();
  const settle = () => { page.frames(120); mock.timers.tick(200); page.frames(120); mock.timers.tick(200); };
  copy.go(2, "Add the missing ZIP code.");
  settle();
  assert.match(said(page), /Add the missing ZIP code\./);
  copy.go(2, "That ZIP code is not in your state.");
  settle();
  assert.match(said(page), /That ZIP code is not in your state\./);
  assert.equal(problem.textContent.trim(), "That ZIP code is not in your state.");
  const heard = said(page).split("That ZIP code is not in your state.").length - 1;
  assert.equal(heard, 1, "once");
  page.prefersReduced(true);
  copy.go(2, "A third.");
  mock.timers.tick(200);
  assert.match(said(page), /A third\./);
  assert.equal(page.waiting(), 0);
});

test("in a narrow place the keyboard shows the name of a step still to come, and Enter keeps it", () => {
  const { page, looks, rows, copy, root } = open(false, 340);
  page.prefersReduced(true);
  const names = root.querySelectorAll(".xpui-steps__under .xpui-steps__name");
  const shown = (i: number) => /inset\(-1px (-?[\d.]+)px/.exec((names[i]!.style as CSSStyleDeclaration).getPropertyValue("clip-path"))![1] === "-1";
  assert.ok(looks[3]!.localName === "button" && page.stops().includes(looks[3]!), "a step still to come can be reached with Tab");
  assert.ok(looks.slice(0, 3).every((spot) => !page.stops().includes(spot)), "and no other");
  assert.ok(!shown(3));
  page.byKey = true;
  looks[3]!.focus();
  assert.ok(shown(3), "its name is there when the focus is");
  page.press("Enter");
  assert.ok(shown(3), "and stays when Enter is pressed");
  rows[0]!.focus();
  assert.ok(!shown(3), "and goes when the focus goes");
  // a press of the mouse still opens it and shuts it, without the focus doing it twice
  page.byKey = false;
  page.click(looks[3]!);
  assert.ok(shown(3));
  page.click(looks[3]!);
  assert.ok(!shown(3));
  // the focus is not left on a place that is gone
  page.byKey = true;
  looks[3]!.focus();
  copy.go(4);
  assert.ok(page.active === rows[3], "it goes to the step you are on");
});

test("in a narrow place Tab goes in the order you see: Back, Next, then the steps still to come", () => {
  const { page, back, next, looks, root } = open(false, 340);
  const stops = page.stops();
  assert.ok(stops.includes(next) && stops.includes(looks[3]!));
  assert.ok(stops.indexOf(back[0]!) < stops.indexOf(next) && stops.indexOf(next) < stops.indexOf(looks[3]!), "Next comes before the names");
  assert.ok(root.querySelector(".xpui-steps__list")!.querySelectorAll(".xpui-steps__look").length === 0, "none stands inside a step");
});

test("a look says what it does, and nothing else about itself", () => {
  const { page, looks } = open(false, 340);
  page.prefersReduced(true);
  const spot = looks[3]!;
  assert.match(spot.getAttribute("aria-label")!, /^Show the name: Check$/);
  // the focus shows the name by itself and Enter has nothing to change, so there is no state to announce
  page.byKey = true;
  spot.focus();
  page.press("Enter");
  page.click(spot);
  assert.ok(looks.every((one) => !one.hasAttribute("aria-expanded")));
});

test("the bar is a stacking context of its own, so Next's z-index never rises over the page's layers", () => {
  const css = readFileSync(new URL("./steps.css", import.meta.url), "utf8");
  assert.match(css, /\.xpui-steps__bar \{[^}]*isolation: isolate/);
  assert.match(css, /\.xpui-steps__next \{ z-index: 1; \}/);
});

test("when the place gets wide while a name has the focus, the focus goes to the step you are on", () => {
  const { page, looks, rows, root } = open(false, 340);
  page.prefersReduced(true);
  page.byKey = true;
  looks[3]!.focus();
  assert.ok(page.active === looks[3]);
  root.box = root.querySelector(".xpui-steps__bar")!.box = { left: 0, top: 0, width: 800, height: 44 };
  for (const watcher of [...page.watching] as unknown as { told(entries: object[]): void }[]) watcher.told([]);
  assert.ok(page.active === looks[3], "keep the current layout during resize delivery");
  page.frames(1);
  assert.ok(looks[3]!.hasAttribute("hidden"));
  assert.ok(page.active === rows[1], "the focus is on Address, not on nothing");
});

test("the last step's name has the corner of the bar's end, so its ring does not stick out", () => {
  const { looks } = open(false, 340);
  assert.deepEqual(looks.map((spot) => spot.hasAttribute("data-xpui-end")), [false, false, false, true]);
  assert.match(readFileSync(new URL("./steps.css", import.meta.url), "utf8"), /\.xpui-steps__look\[data-xpui-end\][^{]*\{[^}]*border-start-end-radius: var\(--xpui-radius\)/);
});

test("showing another step as a picture leaves the labels and the buttons of the real one alone", () => {
  const { copy, next, back, here, root } = open();
  copy.go(2);
  const before = [next.getAttribute("aria-label"), next.hasAttribute("hidden"), ...back.map((button) => button.hasAttribute("hidden"))];
  copy.preview(3);
  assert.equal(root.querySelector("[aria-current]")?.querySelector(".xpui-steps__name")!.textContent, "Address");
  assert.deepEqual([next.getAttribute("aria-label"), next.hasAttribute("hidden"), ...back.map((button) => button.hasAttribute("hidden"))], before);
  assert.equal(copy.step, 2);
  assert.equal(here(), "Address", "what is marked as the step you are on stays too");
  copy.preview();
  assert.deepEqual([next.getAttribute("aria-label"), next.hasAttribute("hidden"), ...back.map((button) => button.hasAttribute("hidden"))], before);
  assert.equal(here(), "Address");
});

test("stopping the example leaves the visitor's step alone", async () => {
  for (const missing of [false, true]) await checkDemo(demoFor(normalizeValues(piece, { missing })), () => open(missing));
});
