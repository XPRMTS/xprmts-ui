import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, Item, type Page } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { defaults, mount } from "./feature-grid.ts";
import { piece } from "./piece.ts";

/** Timers the piece has asked for and that have not run or been cleared yet. */
const timers = new Set<unknown>();
let put: (() => void) | undefined;
beforeEach(() => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const [set, clear] = [globalThis.setTimeout, globalThis.clearTimeout];
  globalThis.setTimeout = ((run: () => void, ms?: number) => {
    const id = set(() => {
      timers.delete(id);
      run();
    }, ms);
    timers.add(id);
    return id;
  }) as typeof setTimeout;
  globalThis.clearTimeout = ((id: ReturnType<typeof setTimeout>) => {
    timers.delete(id);
    clear(id);
  }) as typeof clearTimeout;
  put = () => Object.assign(globalThis, { setTimeout: set, clearTimeout: clear });
});
afterEach(() => {
  put?.();
  timers.clear();
  mock.timers.reset();
});

const markup = (values: object = {}): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};

function open(values: object = {}, { page = fakePage(), reduced = false, html = markup(values) }: { page?: Page; reduced?: boolean; html?: string } = {}) {
  page.prefersReduced(reduced);
  const [root] = page.read(html) as [Item];
  const [before] = page.read("<button>Before</button>") as [Item];
  page.body.append(before, root);
  const cells = (): Item[] => root.querySelectorAll(".xpui-feature-grid__cell");
  for (const li of cells()) li.box = { left: 0, top: 0, width: 174, height: 174 };
  const copy = mount(asRoot(root));
  const pass = (ms: number): void => {
    for (let at = 0; at < ms; at += 20) {
      mock.timers.tick(20);
      page.frames(1, 20);
    }
  };
  const wall = (i: number): Item | null => cells()[i]!.querySelector(".xpui-feature-grid__wall");
  return {
    page, root, before, copy, cells, pass, wall,
    /** All that works by itself: frames asked for, timers waiting, observers watching. */
    running: () => ({ frames: page.waiting(), timers: timers.size, observers: page.watching.size }),
    style: (i: number, name: string) => (cells()[i]!.style as unknown as CSSStyleDeclaration).getPropertyValue(name),
    /** What the running copy shows: the typed words, and how many parts still wait. */
    shows: (i: number) => {
      const run = wall(i)?.querySelector(".xpui-feature-grid__run");
      if (!run) return null;
      return {
        typed: run.querySelectorAll(".xpui-feature-grid__typed").map((one) => one.textContent),
        waiting: run.querySelectorAll("[data-xpui-waits]").length,
        caret: run.querySelectorAll(".xpui-feature-grid__caret[data-xpui-on]").length,
      };
    },
    hover: (li: Item, from: Item | null = null) => {
      page.pointer("pointerover", li.querySelector(".xpui-feature-grid__title") ?? li, { pointerType: "mouse", relatedTarget: from });
    },
    leave: (li: Item, to: Item | null = null) => {
      page.pointer("pointerout", li.querySelector(".xpui-feature-grid__title") ?? li, { pointerType: "mouse", relatedTarget: to });
    },
    /** The observer of what can be seen tells it: the cell is out of view. */
    scrolledAway: (i: number) => {
      for (const watcher of page.watching) (watcher as { told: (entries: object[]) => void }).told([{ target: cells()[i], isIntersecting: false }]);
    },
  };
}
const NOTHING = { frames: 0, timers: 0, observers: 0 };
const css = readFileSync(new URL("./feature-grid.css", import.meta.url), "utf8");
/** The declarations of every rule whose selector list matches. */
const rulesOf = (match: RegExp): string[] => [...css.replace(/\/\*[^]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector]) => match.test(selector!)).map(([, , body]) => body!);

test("without a script every cell is its still: the whole piece, its name and its line, and nothing to press", () => {
  const page = fakePage();
  const [root] = page.read(markup()) as [Item];
  const cells = root.querySelectorAll(".xpui-feature-grid__cell");
  assert.equal(cells.length, 6);
  assert.deepEqual(cells.map((li) => li.querySelector(".xpui-feature-grid__title")!.textContent), ["Saves as you type", "Finds in one key", "Shares with a link", "Plans the week", "Keeps every version", "Reminds you on time"]);
  assert.ok(cells.every((li) => li.querySelector(".xpui-feature-grid__show")!.getAttribute("aria-hidden") === "true"));
  assert.ok(cells.every((li) => !li.hasAttribute("tabindex")), "nothing that does nothing takes the focus");
  assert.equal(cells[1]!.querySelector("[data-xpui-types]")!.textContent, "pri", "typed words are all there");
  assert.equal(root.querySelectorAll("[data-xpui-waits]").length, 0, "every part is there");
  assert.equal(page.read(markup({ count: 4 }))[0]!.querySelectorAll(".xpui-feature-grid__cell").length, 4);
});

test("mounted with nothing chosen, nothing runs: no frame, no timer, no observer", () => {
  const { pass, running, cells } = open();
  pass(3000);
  assert.deepEqual(running(), NOTHING);
  for (const li of cells()) {
    assert.equal(li.getAttribute("tabindex"), "0");
    assert.equal(li.getAttribute("aria-labelledby"), li.querySelector(".xpui-feature-grid__title")!.id);
  }
});

test("a pointer passing over starts nothing; resting on a cell for 160ms chooses it, and only that one is watched", () => {
  const { cells, hover, leave, pass, running, copy, wall } = open();
  hover(cells()[0]!);
  pass(100);
  leave(cells()[0]!, cells()[1]!);
  hover(cells()[1]!, cells()[0]!);
  leave(cells()[1]!, null);
  pass(400);
  assert.deepEqual([copy.chosen, running()], [-1, NOTHING], "only passed over");
  hover(cells()[2]!);
  pass(180);
  assert.equal(copy.chosen, 2);
  assert.ok(wall(2), "the block's copy stands in the cell");
  assert.deepEqual([wall(0), wall(1)], [null, null]);
  assert.deepEqual(running().observers, 1);
});

test("the run types, brings its parts in, ends on the still, and then nothing runs but the watch on the cell", () => {
  const { cells, hover, pass, running, shows, copy } = open();
  hover(cells()[1]!);
  pass(180);
  assert.deepEqual(shows(1), { typed: [""], waiting: 2, caret: 0 });
  pass(defaults.runMs * 0.5);
  const half = shows(1)!;
  assert.deepEqual([half.typed, half.waiting, half.caret], [["pri"], 1, 1]);
  pass(defaults.runMs);
  assert.deepEqual(shows(1), { typed: ["pri"], waiting: 0, caret: 0 });
  assert.deepEqual(running(), { frames: 0, timers: 0, observers: 1 });
  pass(600);
  assert.deepEqual([shows(1), copy.chosen], [{ typed: ["pri"], waiting: 0, caret: 0 }, 1], "600ms after the end nothing changes");
});

test("the wall moves on whole pixels, and the cut at the end opens only as the wall reaches it", () => {
  const { cells, hover, pass, style } = open();
  hover(cells()[0]!);
  pass(160);
  const seen: string[][] = [];
  for (let i = 0; i < 30; i++) {
    pass(20);
    seen.push([style(0, "--xpui-feature-grid-wall"), style(0, "--xpui-cut-slice"), style(0, "--xpui-cut-gap")]);
  }
  assert.ok(seen.every(([wall]) => /^\d+px$/.test(wall!)), "whole pixels");
  for (const [wall, slice] of seen) if (parseInt(wall!) > 11) assert.equal(slice, "0.00px", "no cut while the wall is far from the end");
  assert.deepEqual(seen.at(-1), ["0px", "7.00px", "4.00px"]);
});

test("the running cell scrolled out of view stops at once, and then nothing runs at all", () => {
  const { page, cells, hover, pass, running, scrolledAway, wall, copy, style } = open();
  hover(cells()[3]!);
  pass(600); // in the middle of its run
  assert.ok(running().frames > 0);
  const asked = running().frames;
  scrolledAway(3);
  assert.deepEqual([copy.chosen, wall(3), style(3, "--xpui-feature-grid-wall"), style(3, "--xpui-cut-slice")], [-1, null, "", ""]);
  // the frames asked for before it went out of view are already in the browser's hands: they come once, do nothing, ask for none
  assert.deepEqual(running(), { frames: asked, timers: 0, observers: 0 });
  page.frames(1);
  assert.deepEqual([running(), wall(3), style(3, "--xpui-feature-grid-wall")], [NOTHING, null, ""]);
  pass(3000);
  assert.deepEqual(running(), NOTHING);
});

test("the page hidden lets go at once", () => {
  const { cells, hover, pass, running, page, wall } = open();
  hover(cells()[0]!);
  pass(400);
  Object.assign(page.document, { visibilityState: "hidden" });
  page.document.dispatchEvent(new Event("visibilitychange"));
  assert.deepEqual([wall(0), running().timers, running().observers], [null, 0, 0]);
  page.frames(1);
  assert.deepEqual([wall(0), running()], [null, NOTHING]);
});

test("the pointer leaves: the wall goes back over the still, and then nothing runs", () => {
  const { cells, hover, leave, pass, running, wall, style } = open();
  hover(cells()[0]!);
  pass(700);
  leave(cells()[0]!);
  pass(40);
  assert.ok(wall(0), "it goes back, it does not vanish");
  assert.ok(parseInt(style(0, "--xpui-feature-grid-wall")) > 0);
  pass(1000);
  assert.deepEqual([wall(0), running()], [null, NOTHING]);
});

test("another cell chosen: the first goes back and stops where it was, only the new one runs and is watched", () => {
  const { cells, hover, leave, pass, running, shows, wall, copy } = open();
  hover(cells()[1]!);
  pass(400);
  const stopped = shows(1);
  leave(cells()[1]!, cells()[0]!);
  hover(cells()[0]!, cells()[1]!);
  pass(180);
  assert.equal(copy.chosen, 0);
  assert.deepEqual(shows(1) === null || shows(1)!.typed, shows(1) === null ? true : stopped!.typed, "the old one does not run on");
  pass(800);
  assert.deepEqual([wall(1), running().observers], [null, 1]);
});

test("the keyboard: Tab chooses a cell, the next Tab the next one, and leaving the grid lets go", () => {
  const { page, before, cells, copy, pass, wall, running } = open();
  before.focus();
  page.press("Tab");
  assert.ok(page.active === cells()[0]);
  assert.equal(copy.chosen, 0);
  page.press("Tab");
  assert.equal(copy.chosen, 1);
  pass(1000);
  assert.equal(wall(0), null);
  page.press("Tab", { shiftKey: true });
  page.press("Tab", { shiftKey: true });
  assert.ok(page.active === before);
  pass(1000);
  assert.deepEqual([copy.chosen, running()], [-1, NOTHING]);
});

test("a finger: a tap chooses at once, a tap on the same cell changes nothing, a tap on another moves it", () => {
  const { page, cells, copy, pass, shows } = open();
  page.click(cells()[0]!.querySelector(".xpui-feature-grid__text")!, "touch");
  assert.equal(copy.chosen, 0);
  pass(defaults.runMs + 400);
  const ended = shows(0);
  page.click(cells()[0]!.querySelector(".xpui-feature-grid__text")!, "touch");
  pass(100);
  assert.deepEqual([copy.chosen, shows(0)], [0, ended]);
  page.click(cells()[2]!, "touch");
  assert.equal(copy.chosen, 2);
});

test("less movement: the chosen cell is the block at once, with its piece as the still, and no frame runs", () => {
  const { cells, hover, pass, running, shows, style } = open({}, { reduced: true });
  hover(cells()[1]!);
  pass(160);
  assert.deepEqual([style(1, "--xpui-feature-grid-wall"), shows(1)], ["0px", { typed: [], waiting: 0, caret: 0 }]);
  assert.equal(running().frames, 0);
});

test("a cell with a link of its own is reached through the link, which chooses it", () => {
  const html = markup({ count: 2 }).replace("Every word is kept.", "Every word is kept. <a href=\"#saving\">About saving</a>");
  const { page, before, cells, copy } = open({}, { html });
  assert.deepEqual(cells().map((li) => li.hasAttribute("tabindex")), [false, true]);
  before.focus();
  page.press("Tab");
  assert.ok(page.active === cells()[0]!.querySelector("a"));
  assert.equal(copy.chosen, 0);
});

test("destroy in the middle of a run leaves the markup as it was and nothing running", () => {
  const { root, cells, hover, pass, copy, running } = open();
  const fresh = fakePage().read(markup())[0]!;
  hover(cells()[0]!);
  pass(500);
  copy.destroy();
  assert.equal(root.outer, fresh.outer);
  assert.ok(cells().every((li) => !li.hasAttribute("tabindex") && !li.hasAttribute("aria-labelledby") && !li.hasAttribute("data-xpui-chosen")));
  assert.ok(root.querySelectorAll(".xpui-feature-grid__title").every((title) => !title.hasAttribute("id")));
  assert.deepEqual(running(), NOTHING);
  const again = mount(asRoot(root));
  again.choose(1);
  assert.equal(again.chosen, 1);
});

test("an empty grid mounts and does nothing", () => {
  const html = '<div class="xpui-feature-grid" data-xpui="feature-grid"><ul class="xpui-feature-grid__cells" role="list"></ul></div>';
  const { copy, pass, running } = open({}, { html });
  copy.choose(0);
  pass(500);
  assert.deepEqual([copy.chosen, running()], [-1, NOTHING]);
});

test("its demo", async () => {
  await checkDemo(demo, () => {
    const { page, copy, cells, wall, style } = open();
    return { page, copy, look: () => [copy.chosen, ...cells().map((_, i) => [wall(i) !== null, style(i, "--xpui-feature-grid-wall")])] };
  });
});

test("the wall's width is the cell's own width, so a scaled page does not change how far it runs", () => {
  for (const [seen, name] of [[87, "scale(.5)"], [348, "scale(2)"]] as const) {
    const { cells, hover, pass, style } = open();
    // the rectangle on the screen is scaled with the page, the cell's own width is not
    (cells()[0] as unknown as { getBoundingClientRect: () => object }).getBoundingClientRect = () => ({ left: 0, top: 0, width: seen, height: seen, right: seen, bottom: seen });
    hover(cells()[0]!);
    pass(160);
    const walls: number[] = [];
    for (let i = 0; i < 12; i++) {
      pass(20);
      walls.push(parseInt(style(0, "--xpui-feature-grid-wall")));
    }
    assert.ok(walls[0]! > 100 && walls[0]! <= 174, `${name}: it starts from the cell's own end (${walls.join(" ")})`);
    assert.ok(walls.every((wall, i) => i === 0 || wall <= walls[i - 1]!), `${name}: it only comes in`);
    pass(1000);
    assert.equal(parseInt(style(0, "--xpui-feature-grid-wall")), 0);
  }
});

test("the caret is no atomic inline: no break may open between two letters, and it is not in the typed words", () => {
  const { cells, hover, pass, wall } = open();
  hover(cells()[0]!);
  pass(600);
  const typed = wall(0)!.querySelector("[data-xpui-types]") as Item;
  assert.deepEqual(typed.nodes.map((one) => (typeof one === "string" ? one : one.className)), ["xpui-feature-grid__typed", "xpui-feature-grid__caret", "xpui-feature-grid__untyped"]);
  assert.equal(typed.querySelector(".xpui-feature-grid__caret")!.textContent, "");
  const own = rulesOf(/^\s*\.xpui-feature-grid__caret\s*$/).join(";");
  assert.doesNotMatch(own, /display:|border|margin|padding|width|background/, "the caret itself is an empty plain inline: no box, no room");
  assert.match(rulesOf(/^\s*\.xpui-feature-grid__caret::before\s*$/).join(";"), /position:\s*absolute/, "its bar is out of the flow");
});

test("a page's own h3 and p colors do not reach the cell: at rest they inherit, on the block they are the block's ink", () => {
  const own = (name: string): string => rulesOf(new RegExp(`^\\s*\\.xpui-feature-grid__${name}\\s*$`)).join(";");
  for (const name of ["title", "line", "time", "field", "link"]) assert.match(own(name), /color:\s*inherit/, `${name} at rest`);
  const block = rulesOf(/\.xpui-feature-grid__run\s+:is\([^)]*__title[^)]*__field[^)]*__link/);
  assert.equal(block.length, 1, "one rule for title, field and link on the block");
  assert.match(block[0]!, /color:\s*var\(--xpui-on-block\)/);
});

test("the grid answers to its container: one column under 400px, two from there, three from 560px; Two asks for two from 300px", () => {
  assert.doesNotMatch(css, /@media[^{]*(width|height)/, "no viewport query");
  const queries = [...css.matchAll(/@container \(min-width: (\d+)px\)/g)].map((one) => Number(one[1]));
  assert.deepEqual([...new Set(queries)].sort((a, b) => a - b), [300, 400, 560]);
  assert.match(css, /@container \(min-width: 300px\) \{\s*\.xpui-feature-grid\[data-xpui-columns="2"\] \.xpui-feature-grid__cells \{ --xpui-feature-grid-columns: 2;/);
  assert.match(css, /@container \(min-width: 400px\) \{\s*\.xpui-feature-grid__cells \{ --xpui-feature-grid-columns: 2;/);
  assert.match(css, /@container \(min-width: 560px\) \{\s*\.xpui-feature-grid:not\(\[data-xpui-columns="2"\]\) \.xpui-feature-grid__cells \{ --xpui-feature-grid-columns: 3;/);
});

test("in forced colors the chosen cell's edge is drawn, with a line style", () => {
  const body = rulesOf(/^\s*\.xpui-feature-grid__run\s*$/).at(-1)!;
  assert.match(body, /outline:\s*1px solid Highlight/);
});

test("a screen reader on a focused cell hears its line after its name, and destroy takes both away", () => {
  const { cells, copy } = open();
  for (const li of cells()) {
    const text = li.querySelector(".xpui-feature-grid__text")!;
    assert.ok(text.id && text.id !== li.querySelector(".xpui-feature-grid__title")!.id);
    assert.equal(li.getAttribute("aria-describedby"), text.id);
  }
  copy.destroy();
  assert.ok(cells().every((li) => !li.hasAttribute("aria-describedby") && !li.querySelector(".xpui-feature-grid__text")!.hasAttribute("id")));
});

test("the keyboard's cell keeps the light when the pointer that took it away leaves", () => {
  const { page, before, cells, copy, hover, leave, pass } = open();
  before.focus();
  page.press("Tab");
  assert.equal(copy.chosen, 0);
  hover(cells()[2]!);
  pass(200);
  assert.equal(copy.chosen, 2);
  leave(cells()[2]!, null);
  pass(1200);
  assert.equal(copy.chosen, 0, "the focus is on the first cell, so it is the one that is lit");
  assert.ok(page.active === cells()[0]);
});

test("the pointer only crossing from one cell to the next never lights the keyboard's cell in between", () => {
  const { page, before, cells, copy, hover, leave, pass, wall } = open();
  before.focus();
  page.press("Tab");
  assert.equal(copy.chosen, 0);
  hover(cells()[2]!);
  pass(1000);
  assert.deepEqual([copy.chosen, wall(0)], [2, null]);
  // out of 2 and into 5 in one move: the focused cell 0 is not asked for in between, not even for a frame
  leave(cells()[2]!, cells()[5]!);
  hover(cells()[5]!, cells()[2]!);
  const seen: [number, boolean][] = [];
  for (let i = 0; i < 60; i++) {
    pass(20);
    seen.push([copy.chosen, wall(0) !== null]);
  }
  assert.ok(seen.every(([chosen, there]) => chosen !== 0 && there === false), "cell 0 never had the wall");
  assert.equal(copy.chosen, 5);
  // and a pointer that goes away for good lights it again, after it has rested outside
  leave(cells()[5]!, null);
  pass(60);
  assert.equal(wall(0), null, "not at once");
  pass(1200);
  assert.equal(copy.chosen, 0);
});

test("a page's own span color does not reach the small pieces: the rule for spans comes first, so each piece's own rule can still win", () => {
  const plain = css.replace(/\/\*[^]*?\*\//g, "");
  const all = rulesOf(/^\s*\.xpui-feature-grid__show span\s*$/);
  assert.equal(all.length, 1);
  assert.match(all[0]!, /color:\s*inherit/);
  const own = plain.indexOf(".xpui-feature-grid__show span");
  for (const later of [".xpui-feature-grid__versions span + span", ".xpui-feature-grid__run :is(", ".xpui-feature-grid__readers {", ".xpui-feature-grid__days {"]) {
    assert.ok(plain.indexOf(later) > own, `${later} comes after it`);
  }
});

test("destroy leaves no empty style attribute on a cell that was chosen", () => {
  const { cells, hover, pass, copy } = open();
  // a browser keeps style="" when the last property is taken away; the fake page has no attribute for it, so the test makes one
  for (const li of cells()) {
    const own = li.style as unknown as { setProperty: (name: string, value: string) => void; removeProperty: (name: string) => void; getPropertyValue: (name: string) => string; properties: Map<string, string> };
    Object.defineProperty(li, "style", {
      value: {
        setProperty: (name: string, value: string) => (own.setProperty(name, value), li.setAttribute("style", "x")),
        removeProperty: (name: string) => (own.removeProperty(name), own.properties.size === 0 && li.setAttribute("style", "")),
        getPropertyValue: (name: string) => own.getPropertyValue(name),
      },
    });
  }
  hover(cells()[0]!);
  pass(700);
  assert.equal(cells()[0]!.getAttribute("style"), "x");
  copy.destroy();
  assert.ok(cells().every((li) => !li.hasAttribute("style")), "the markup is as it was");
});

test("the marker on a typed field is made with the run: placed over the field, hidden from readers, and gone with the copy", () => {
  const proto = Item.prototype as unknown as { attachShadow?: unknown };
  proto.attachShadow = () => ({ append() {} }); // the fake page has no shadow tree; what is in it belongs to no page
  try {
    const { cells, hover, pass, running, wall, copy } = open();
    hover(cells()[1]!);
    pass(180 + defaults.runMs * 0.4);
    const field = wall(1)!.querySelector(".xpui-feature-grid__field")!;
    const hosts = field.querySelectorAll(".xpui-caret");
    assert.equal(hosts.length, 1, "one marker in the field");
    const host = hosts[0]!;
    assert.equal(host.getAttribute("aria-hidden"), "true");
    assert.deepEqual(["left", "top", "width", "height"].map((name) => (host.style as unknown as CSSStyleDeclaration).getPropertyValue(name)), ["0px", "0px", "100px", "40px"], "laid over the field's border box");
    assert.deepEqual([...wall(1)!.querySelectorAll(".xpui-caret")].length, 1, "and none outside a field");
    copy.choose(null);
    pass(1500);
    assert.deepEqual([wall(1), running()], [null, NOTHING], "the copy is gone with its marker, and no spring of it runs on");
    assert.equal(field.querySelector(".xpui-caret")?.parentNode, field, "(taken out of the page with the copy)");
    assert.equal(field.isConnected, false);
    // a page without a shadow tree draws no marker and still types
    delete proto.attachShadow;
    const bare = open();
    bare.hover(bare.cells()[1]!);
    bare.pass(180 + defaults.runMs * 0.4);
    assert.equal(bare.wall(1)!.querySelectorAll(".xpui-caret").length, 0);
  } finally {
    delete proto.attachShadow;
  }
});
