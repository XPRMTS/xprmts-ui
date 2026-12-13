import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { attributes, html } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { events, mount } from "./card.ts";
import { demo, demoFor } from "./demo.ts";
import { mountCards } from "./inside.ts";
import { drawLine, readLine } from "./line.ts";
import { cardMarkup } from "./markup.ts";
import { piece } from "./piece.ts";
import { recipe, ride, room } from "./samples.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** The browser's own, as far as a card needs it: it takes over what was held down. */
Object.assign(globalThis, {
  MouseEvent: class extends Event {
    constructor(type: string, { ctrlKey = false, detail = 0 }: { ctrlKey?: boolean; detail?: number }) {
      super(type, { bubbles: true, cancelable: true });
      Object.assign(this, { ctrlKey, detail, button: 0 });
    }
  },
});

const markup = (values: object): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};
const STRAIGHT = drawLine(readLine(ride.picture && "points" in ride.picture ? ride.picture.points : ""), 1).way;

function open(values: object = {}, page: Page = fakePage()) {
  const [root] = page.read(markup(values)) as [Item];
  const [before] = page.read("<button>Before</button>") as [Item];
  page.body.append(before, root);
  const part = (name: string): Item => root.querySelector(`.xpui-card__${name}`)!;
  part("panel").box = { left: 0, top: 0, width: 320, height: 400 };
  root.box = { left: 0, top: 0, width: 320, height: 400 };
  if (root.querySelector(".xpui-card__act")) part("act").box = { left: 12, top: 344, width: 180, height: 44 };
  const copy = mount(asRoot(root));
  const told: string[] = [];
  for (const type of Object.values(events)) root.addEventListener(type, (() => told.push(type)) as never);
  const then = root.querySelector(".xpui-card__then");
  const clip = (name: string): string => (then?.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-card-${name}`);
  return {
    page, root, before, copy, told, part, then, clip,
    state: () => root.getAttribute("data-xpui-state"),
    way: () => part("way").getAttribute("d"),
    pass(ms: number) {
      for (let at = 0; at < ms; at += 20) {
        mock.timers.tick(20);
        page.frames(1, 20);
      }
    },
    region: (): string[] => [...page.document.inside()].find((at) => at.hasAttribute("data-xpui-region"))?.nodes.map((line) => (line as Item).textContent) ?? [],
    look: () => [
      ...["state", "readable", "near", "held"].map((name) => root.getAttribute(`data-xpui-${name}`)),
      part("way").getAttribute("d"), part("now").hasAttribute("inert"), then?.hasAttribute("inert"),
      ...["text", "why", "is"].map((name) => root.querySelector(`.xpui-card__${name}`)?.textContent),
      root.querySelector(".xpui-card__act")?.getAttribute("data-xpui-state"),
    ],
  };
}

const stopsOf = (stops: string): (readonly [number, number])[] => [...stops.matchAll(/M([\d.]+) ([\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)] as const);

test("the line is the picture at one end, straight at the other, and that from wherever it was pulled", () => {
  const line = readLine("0,74* 10,50 20,90* 60,10 100,30*");
  const [drawn, straight] = [drawLine(line, 0), drawLine(line, 1)];
  for (const from of [0.3, 1]) assert.deepEqual([drawLine(line, 0, from), drawLine(line, 1, from)], [drawn, straight]);
  assert.equal(straight.stops, "M0 16.67h.01M0 50h.01M0 83.33h.01", "one row for each stop, on the left");
  assert.equal(drawn.stops, "M0 74h.01M20 90h.01M100 30h.01");
  const rows = (from: number): number[] => stopsOf(drawLine(line, 0.3, from).stops).map(([, y]) => y);
  const [left, right] = [rows(0), rows(1)];
  assert.ok(Math.abs(left[0]! - 16.67) < Math.abs(right[0]! - 16.67), "what lies where it is pulled goes first");
  assert.ok(Math.abs(right[2]! - 83.33) < Math.abs(left[2]! - 83.33));
});

test("on its way no stop of a sample runs into another, wherever the line is pulled", () => {
  for (const { picture } of [ride, room, recipe]) {
    assert.ok(picture && "points" in picture);
    const line = readLine(picture.points, picture.hasCorners);
    for (let from = 0; from <= 1; from += 0.25) {
      for (let share = 0; share <= 1; share += 0.02) {
        const stops = stopsOf(drawLine(line, share, from).stops).map(([x, y]) => [x * 2.2, y * 1.36] as const); // as in a card of 260px
        const gaps = stops.flatMap(([x, y], i) => stops.slice(0, i).map(([x2, y2]) => Math.hypot(x - x2, y - y2)));
        assert.ok(Math.min(...gaps) > 20, `${picture.says} at ${share.toFixed(2)}, pulled at ${from}: ${Math.min(...gaps)}px`);
      }
    }
  }
});

test("a press tells the page, and by itself changes nothing", () => {
  const { page, part, told, look, pass } = open();
  const rest = look();
  page.click(part("act"));
  pass(400);
  assert.deepEqual([told, look()], [["xpui-card-act"], rest]);
});

test("at work no second press counts. Done, the colour takes the card, the line is straight, and it is read once", () => {
  const { page, part, copy, told, state, pass, root, way, then, clip, region, before } = open();
  before.focus();
  const run = copy.start();
  pass(300);
  run.step(0.5);
  page.click(part("act"));
  assert.deepEqual([told, state()], [[], "working"]);
  run.done();
  pass(220);
  assert.equal(state(), "covers");
  assert.deepEqual(["top", "right", "bottom", "left"].map(clip), ["344", "128", "12", "12"], "from the button's own place");
  assert.equal(then!.hasAttribute("inert"), true, "nothing on it can be pressed while it comes");
  pass(1500);
  assert.deepEqual([state(), clip("top"), way(), root.hasAttribute("data-xpui-readable")], ["kept", "-40", STRAIGHT, true]);
  assert.deepEqual([part("now").hasAttribute("inert"), then!.hasAttribute("inert")], [true, false]);
  assert.deepEqual(region(), ["You're in. Saturday at the harbor. Bring a lock for the ferry."]);
  pass(60_000);
  assert.equal(state(), "kept", "what is kept stays so");
});

test("the focus goes along: from the button to Undo, and back to the button", () => {
  const { page, part, copy, told, state, pass, look } = open();
  const rest = look();
  part("act").focus();
  const run = copy.start();
  run.done();
  pass(1500);
  assert.ok(page.active === part("undo"));
  for (const key of ["Enter", " "]) page.press(key, { repeat: true });
  pass(100);
  assert.deepEqual([told, state()], [[], "kept"], "a key that is still held down presses nothing");
  page.press("Enter");
  assert.deepEqual(told, ["xpui-card-undo"]);
  assert.ok(page.active === part("act"));
  pass(1500);
  assert.deepEqual(look(), rest);
});

test("someone who is elsewhere keeps their focus", () => {
  const { page, copy, pass, before } = open();
  before.focus();
  copy.start().done();
  pass(1500);
  assert.ok(page.active === before);
  copy.undo();
  pass(1500);
  assert.ok(page.active === before);
});

test("failed, the reason is there and read once, the button can be pressed again, and the next run takes it away", () => {
  const { page, part, copy, told, state, pass, region } = open();
  copy.start().fail("The ride is full.");
  pass(400);
  assert.deepEqual([state(), part("why").textContent, part("act").getAttribute("data-xpui-state"), region()], ["failed", "The ride is full.", "failed", ["The ride is full."]]);
  page.click(part("act"));
  assert.deepEqual(told, ["xpui-card-act"]);
  copy.start();
  assert.equal(state(), "working");
});

test("a run has no say once something else has begun", () => {
  const { copy, state, pass, look } = open();
  const rest = look();
  const first = copy.start();
  const second = copy.start();
  first.done();
  first.fail();
  pass(400);
  assert.deepEqual([first.signal.aborted, second.signal.aborted, state()], [true, false, "working"]);
  copy.reset();
  second.done();
  pass(1500);
  assert.deepEqual([second.signal.aborted, look()], [true, rest]);
});

test("turned round half way, either way, it arrives where it was sent last", () => {
  const { copy, state, pass, look, clip } = open();
  const rest = look();
  copy.keep();
  pass(240);
  assert.ok(Number(clip("top")) > -40 && Number(clip("top")) < 344);
  copy.undo();
  pass(1500);
  assert.deepEqual(look(), rest);
  copy.keep();
  pass(1500);
  copy.undo();
  pass(260);
  copy.keep();
  pass(1500);
  assert.deepEqual([state(), clip("top")], ["kept", "-40"]);
});

test("a server can send one that is kept, and it can be taken back", () => {
  const { page, part, state, pass, look, way, told } = open({ state: "kept" });
  const kept = look();
  assert.deepEqual([state(), way(), part("now").hasAttribute("inert")], ["kept", drawLine(readLine(part("line").getAttribute("data-xpui-points")!), 0).way, true], "as it was written");
  page.click(part("undo"));
  pass(1500);
  assert.deepEqual([state(), told, part("now").hasAttribute("inert")], [null, ["xpui-card-undo"], false]);
  const { copy } = open({ state: "kept" });
  copy.undo();
  copy.reset();
  assert.equal(copy.root.getAttribute("data-xpui-state"), kept[0]);
});

test("a link card pulls its line straight for a mouse and for the keyboard, and lets it go again", () => {
  const { page, root, part, pass, way, before } = open({ kind: "link" });
  const drawn = way();
  page.pointer("pointerenter", root, { clientX: 300, buttons: 0 });
  pass(900);
  assert.notEqual(way(), drawn);
  assert.equal(root.hasAttribute("data-xpui-readable"), true);
  page.pointer("pointerleave", root);
  assert.equal(root.hasAttribute("data-xpui-readable"), false, "first the words go");
  pass(1200);
  assert.equal(way(), drawn);
  page.byKey = true;
  part("link").focus();
  return Promise.resolve().then(async () => {
    pass(900);
    assert.equal(root.hasAttribute("data-xpui-readable"), true);
    before.focus();
    await Promise.resolve();
    pass(1200);
    assert.deepEqual([way(), root.hasAttribute("data-xpui-near")], [drawn, false]);
  });
});

test("a press on the text of a link card follows the link, with the key that is held, and marking text does not", () => {
  const { page, part } = open({ kind: "link" });
  const followed: boolean[] = [];
  part("link").addEventListener("click", ((press: MouseEvent) => followed.push(press.ctrlKey)) as never);
  page.click(part("text"));
  part("text").dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), { ctrlKey: true, detail: 1 }));
  assert.deepEqual(followed, [false, true], "each once");
  Object.assign(page.window, { getSelection: () => ({ isCollapsed: true, containsNode: () => true }) });
  page.click(part("text"));
  assert.equal(followed.length, 3, "a press that marks nothing follows it");
  Object.assign(page.window, { getSelection: () => ({ isCollapsed: false, containsNode: () => true }) });
  const moved = { detail: 1, clientX: 90, clientY: 0 };
  part("text").dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), moved));
  assert.equal(followed.length, 3);
  const onLink = Object.assign(new Event("click", { bubbles: true, cancelable: true }), moved);
  assert.equal(part("link").dispatchEvent(onLink), false, "nor where the marking ends on the title");
  part("link").dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), { detail: 0 }));
  assert.equal(followed.length, 5, "Enter follows it all the same");
});

test("a drag that marks text and ends near where the pointer came in does not follow the link", () => {
  const { page, root, part } = open({ kind: "link" });
  const followed: number[] = [];
  part("link").addEventListener("click", (() => followed.push(1)) as never);
  Object.assign(page.window, { getSelection: () => ({ isCollapsed: false, containsNode: () => true }) });
  const text = part("text");
  page.pointer("pointerdown", text, { clientX: 100, clientY: 100 });
  page.pointer("pointerenter", text, { clientX: 200, clientY: 100 }); // crossing a child on the way: not the press point
  page.pointer("pointerup", text, { clientX: 202, clientY: 100, buttons: 0 });
  const end = Object.assign(new Event("click", { bubbles: true, cancelable: true }), { detail: 1, clientX: 202, clientY: 100 });
  text.dispatchEvent(end);
  assert.deepEqual([followed.length, end.defaultPrevented], [0, true]);
  root.dispatchEvent(Object.assign(new Event("pointerdown", { bubbles: true }), { clientX: 100, clientY: 100 }));
  text.dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), { detail: 1, clientX: 102, clientY: 100 }));
  assert.equal(followed.length, 1, "a press that stays where it went down follows the link, though text is marked elsewhere");
});

test("a double or triple click on a word marks it and does not follow the link", () => {
  const { page, part } = open({ kind: "link" });
  const followed: number[] = [];
  part("link").addEventListener("click", (() => followed.push(1)) as never);
  for (const detail of [2, 3]) {
    const click = Object.assign(new Event("click", { bubbles: true, cancelable: true }), { detail });
    part("text").dispatchEvent(click);
    assert.deepEqual([followed.length, click.defaultPrevented], [0, true], `detail ${detail}`);
  }
  page.click(part("text"));
  assert.equal(followed.length, 1, "a single click still follows it");
});

test("less movement: it is there at once, and gone at once", () => {
  const page = fakePage();
  page.prefersReduced(true);
  const { copy, state, way, look, pass } = open({}, page);
  const rest = look();
  copy.start().done();
  pass(40);
  assert.deepEqual([state(), way()], ["kept", STRAIGHT]);
  copy.undo();
  pass(40);
  assert.deepEqual(look(), rest);
});

test("a link card has one link and no button, and a card to read has neither", () => {
  for (const [kind, links] of [["link", 1], ["read", 0]] as const) {
    for (const second of [true, false]) {
      const { root, page, told, pass, way } = open({ kind, second, state: "kept" });
      assert.deepEqual([root.querySelectorAll("button").length, root.querySelectorAll("a").length], [0, links]);
      const before = way();
      if (kind === "read") page.pointer("pointerenter", root, { buttons: 0 });
      pass(600);
      assert.deepEqual([told, way()], [[], before]);
    }
  }
});

test("everything that can be pressed or read is in the markup, also where no script runs", () => {
  const page = fakePage();
  const one = (card: Parameters<typeof cardMarkup>[0]): Item => page.read(cardMarkup(card).toString())[0]!;
  const kept = one({ ...ride, isKept: true, className: "xpui-x" });
  assert.deepEqual([kept.localName, kept.className, kept.hasAttribute("data-xpui")], ["article", "xpui-card xpui-x", false]);
  assert.deepEqual(kept.querySelectorAll(".xpui-card__side").map((side) => side.hasAttribute("inert")), [true, false]);
  assert.deepEqual(kept.querySelectorAll("li").map((stop) => stop.textContent).slice(0, 2), ["Harbor9:30", "Old mill10:15"]);
  assert.equal(kept.querySelector(".xpui-card__undo")!.getAttribute("aria-label"), `Undo: ${ride.title}`);
  const link = one({ ...recipe, level: 2 });
  assert.deepEqual([link.querySelector("h2 a")!.getAttribute("href"), link.querySelectorAll("li").length], ["#recipe", 4]);
  const own = one({ title: "A drawing", picture: html`<svg role="img" aria-label="A field"></svg>` });
  assert.deepEqual([own.querySelectorAll(".xpui-card__line").length, own.querySelectorAll("svg").length], [0, 1]);
});

test("a card without a picture is kept and taken back all the same", () => {
  const { copy, state, pass } = open({ picture: false });
  copy.keep({ kept: "Noted", text: "See you there." });
  pass(1500);
  assert.equal(state(), "kept");
  copy.undo();
  pass(1500);
  assert.equal(state(), null);
});

test("destroyed half way, the markup is as it was, and nothing runs on", () => {
  const { copy, look, pass, page, root } = open();
  const [rest, written] = [look(), page.read(markup({}))[0]!.outer];
  const run = copy.start();
  run.done({ kept: "Yes", text: "Now." });
  pass(400);
  copy.destroy();
  assert.equal(run.signal.aborted, true);
  pass(2000);
  assert.deepEqual([look(), page.waiting()], [rest, 0]);
  assert.ok(root.outer === written);
  copy.keep();
  copy.undo();
  copy.reset();
  pass(500);
  assert.deepEqual(look(), rest);
});

test("the cards inside another piece live as long as it does", () => {
  const page = fakePage();
  const [list] = page.read(`<div>${cardMarkup(ride)}${cardMarkup(recipe)}</div>`) as [Item];
  page.body.append(list);
  const life = new AbortController();
  const [first] = mountCards(asRoot(list) as unknown as ParentNode, life.signal);
  const run = first!.start();
  life.abort();
  assert.deepEqual([run.signal.aborted, list.querySelector(".xpui-card")!.hasAttribute("data-xpui-state")], [true, false]);
});

/** How its button breathes while it works. */
const breath = (root: Item): number => {
  const style = root.querySelector(".xpui-card__act")?.style as unknown as CSSStyleDeclaration | undefined;
  if (root.getAttribute("data-xpui-state") === "kept") return 0; // nobody sees it
  return Math.round(Number(style?.getPropertyValue("--xpui-button-breath") ?? 0) * 10);
};
for (const [name, its, values] of [["with actions", demo, {}], ["a link", demoFor({ kind: "link" }), { kind: "link" }], ["to read", demoFor({ kind: "read" }), { kind: "read" }], ["kept before", demoFor({ state: "kept" }), { state: "kept" }]] as const) {
  test(`the demo: ${name}`, async () => {
    await checkDemo(its, () => {
      const one = open(values);
      return { page: one.page, copy: one.copy, ...(one.then && { use: () => one.page.click(one.part(one.state() === "kept" ? "undo" : "act")) }), look: () => [...one.look(), breath(one.root)], speaks: () => one.region().join(" ") };
    });
  });
}

/** Checked by the compiler, not at run time: a link card never has a button in it. */
export function types(): void {
  const link = { href: "#a", label: "A" };
  void cardMarkup({ title: "A", text: "B", link });
  // @ts-expect-error a link and an action cannot be on one card
  void cardMarkup({ ...ride, link });
}
