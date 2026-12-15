import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { attributes, html, type Html } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, type Item } from "../dialog/fake-page.ts";
import { demo } from "./demo.ts";
import { short } from "./example.ts";
import { navigationInside, panelOf, type NavEntry } from "./markup.ts";
import { events, mount } from "./navigation-menu.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const count = (text: string, what: RegExp): number => [...text.matchAll(what)].length;
const PRINTS = 1;
const STUDIO = 2;

/** The navigation of the example between two buttons. Its words stand beside each other, and the panels are 460px wide. */
function open(values: object = {}) {
  const page = fakePage();
  Object.assign(page.window, { location: { origin: "here", href: "here/start" } });
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  const [before, after] = page.read("<button>Before</button><button>After</button>") as [Item, Item];
  page.body.append(before, root, after);
  root.box = { left: 300, top: 20, width: 300, height: 44 };
  const items = root.querySelectorAll(".xpui-navigation-menu__item");
  const panels = root.querySelectorAll(".xpui-navigation-menu__panel");
  for (const [i, item] of items.entries()) item.box = { left: 300 + i * 100, top: 20, width: 96, height: 44 };
  for (const [i, word] of root.querySelectorAll(".xpui-navigation-menu__word").entries()) word.box = { left: 314 + i * 100, top: 32, width: 60, height: 20 };
  root.querySelector(".xpui-navigation-menu__list")!.box = { ...root.box };
  for (const [i, panel] of panels.entries()) panel.box = { left: 0, top: 0, width: 460, height: 300 + i * 50 };
  for (const part of root.querySelectorAll(".xpui-navigation-menu__part")) part.box = { left: 6, top: 10, width: 448, height: 60 };
  for (const link of root.querySelectorAll("a")) Object.assign(link, { origin: "here", target: "" });
  const copy = mount(asRoot(root));
  const went: string[] = [];
  root.addEventListener(events.here, (({ detail }: CustomEvent) => went.push(detail.href)) as never);
  const styleOf = (name: string) => (root.querySelector(`.xpui-navigation-menu__${name}`)!.style as unknown as { properties: Map<string, string> }).properties;
  const move = (on: Item, x: number, y: number, more = {}): void => page.pointer("pointermove", on, { clientX: x, clientY: y, ...more });
  return {
    page, root, items, panels, before, after, copy, went, styleOf, move,
    wait: (ms: number) => mock.timers.tick(ms),
    settle: () => page.frames(120),
    /** Which words say that their panel is open, by number. */
    opened: () => items.flatMap((item, i) => (item.getAttribute("aria-expanded") === "true" ? [i] : [])),
    shown: () => panels.map((panel) => panel.checkVisibility()),
    look: () => [items.map((item) => item.getAttribute("aria-expanded")), panels.map((panel) => panel.checkVisibility()), Object.fromEntries(styleOf("sheet"))],
  };
}

test("a pointer that rests on a word opens its panel, and one that only passes does not", () => {
  const { items, move, wait, opened } = open();
  move(items[PRINTS]!, 420, 40);
  wait(40);
  move(items[0]!, 340, 40);
  wait(400);
  assert.deepEqual(opened(), []);
  move(items[PRINTS]!, 420, 40);
  wait(60);
  assert.deepEqual(opened(), [PRINTS]);
});

test("a finger does not point: only its press opens", () => {
  const { page, items, move, wait, opened } = open();
  move(items[PRINTS]!, 420, 40, { pointerType: "touch" });
  wait(400);
  assert.deepEqual(opened(), []);
  page.click(items[PRINTS]!, "touch");
  assert.deepEqual(opened(), [PRINTS]);
  page.click(items[PRINTS]!, "touch");
  assert.deepEqual(opened(), []);
});

test("from word to word it is one ground that moves, and only the words change", () => {
  const { items, move, wait, settle, shown, styleOf } = open();
  move(items[PRINTS]!, 420, 40);
  wait(60);
  settle();
  assert.equal(styleOf("sheet").get("height"), "300px");
  const from = parseFloat(styleOf("sheet").get("left")!);
  move(items[STUDIO]!, 520, 40);
  wait(60);
  assert.equal(parseFloat(styleOf("sheet").get("left")!), from); // it has not jumped
  assert.deepEqual(shown(), [false, true], "the old panel leaves before the sheet finishes moving");
  settle();
  assert.deepEqual(shown(), [false, true]);
  assert.equal(styleOf("sheet").get("height"), "350px");
  assert.equal(parseFloat(styleOf("sheet").get("left")!), from + 100);
  assert.equal(styleOf("sheet").get("opacity"), "1");
});

test("on a slant to a row, the word in between does not take over", () => {
  const { panels, items, move, wait, opened, settle } = open();
  move(items[PRINTS]!, 440, 40, { at: 1000 });
  wait(60);
  settle();
  move(items[PRINTS]!, 480, 42, { at: 1040 });
  move(items[STUDIO]!, 510, 52, { at: 1080 });
  wait(80);
  move(items[STUDIO]!, 530, 60, { at: 1150 });
  wait(80);
  move(panels[0]!, 560, 90, { at: 1200 });
  wait(1000);
  assert.deepEqual(opened(), [PRINTS]);
});

test("it closes a moment after the pointer has gone, and not when a press has opened it", () => {
  const { page, items, after, move, wait, opened } = open();
  move(items[PRINTS]!, 420, 40);
  wait(60);
  move(after, 900, 40);
  wait(100);
  assert.deepEqual(opened(), [PRINTS]);
  wait(100);
  assert.deepEqual(opened(), []);
  page.click(items[PRINTS]!);
  move(after, 900, 40);
  wait(1000);
  assert.deepEqual(opened(), [PRINTS]);
});

test("closed by a press, it stays closed until the pointer has left the word", () => {
  const { page, items, move, wait, opened } = open();
  page.click(items[PRINTS]!);
  page.click(items[PRINTS]!);
  move(items[PRINTS]!, 421, 40);
  wait(400);
  assert.deepEqual(opened(), []);
  move(items[0]!, 340, 40);
  move(items[PRINTS]!, 420, 40);
  wait(60);
  assert.deepEqual(opened(), [PRINTS]);
});

test("closed by a press, it opens again for a pointer that went straight off the menu and came back", () => {
  const { page, items, after, move, wait, opened } = open();
  page.click(items[PRINTS]!);
  page.click(items[PRINTS]!);
  move(items[PRINTS]!, 420, 40);
  wait(100);
  assert.deepEqual(opened(), []);
  move(after, 900, 700);
  move(items[PRINTS]!, 420, 40);
  wait(60);
  assert.deepEqual(opened(), [PRINTS]);
});

test("a pointer that leaves takes no focus with it", () => {
  const { page, items, after, move, wait, settle } = open();
  move(items[PRINTS]!, 420, 40);
  wait(60);
  move(after, 900, 40);
  wait(200);
  settle();
  assert.equal(page.active, undefined);
});

test("Escape leaves the focus where someone is typing, and gives it to the word only from the menu or from nowhere", () => {
  const { page, items, after, move, wait, opened } = open();
  const [field] = page.read("<input>") as [Item];
  after.after(field);
  const rest = (): void => {
    move(after, 900, 700);
    move(items[PRINTS]!, 420, 40);
    wait(60);
    assert.deepEqual(opened(), [PRINTS]);
  };
  field.focus();
  rest();
  page.press("Escape");
  assert.deepEqual(opened(), []);
  assert.equal(page.active, field);

  field.blur();
  rest();
  page.press("Escape");
  assert.equal(page.active, items[PRINTS]);

  items[0]!.focus();
  rest();
  page.press("Escape");
  assert.equal(page.active, items[PRINTS]);
});

/** Off the page and on it again, as a page does that draws its header anew. The browser closes what stands above the page, and tells nobody. */
function offAndOn({ page, root, after }: ReturnType<typeof open>): void {
  root.remove();
  for (const at of root.querySelectorAll("[popover]")) at.hidePopover();
  after.after(root);
  assert.ok(page.document.contains(root));
}

for (const [when, settled] of [["open", true], ["on its way", false]] as const) {
  test(`taken off the page while it is ${when} and put back, it stands as at the start, and opens whole`, async () => {
    const it = open();
    const ground = it.root.querySelector(".xpui-navigation-menu__ground")!;
    it.page.click(it.items[PRINTS]!);
    if (settled) it.settle();
    offAndOn(it);
    await Promise.resolve();
    assert.deepEqual(it.opened(), []);
    assert.equal(it.copy.isOpen, false);
    assert.equal(it.root.hasAttribute("data-xpui-away"), false, "the line is under its word again");
    it.page.click(it.items[STUDIO]!);
    it.settle();
    assert.deepEqual(it.opened(), [STUDIO]);
    assert.equal(ground.matches(":popover-open"), true, "the words have their ground");
    assert.equal(it.styleOf("sheet").get("opacity"), "1");
    assert.deepEqual(it.shown(), [false, true]);
  });
}

test("opened by the page in the moment it is put back, it has its ground too", () => {
  const it = open();
  it.copy.open(PRINTS);
  it.settle();
  offAndOn(it);
  it.copy.open(PRINTS);
  it.settle();
  assert.equal(it.root.querySelector(".xpui-navigation-menu__ground")!.matches(":popover-open"), true);
  assert.deepEqual(it.shown(), [true, false]);
});

test("woken up by Back, it marks the page it is on, and not the one that someone had gone to", () => {
  const { page, root, items, went, settle } = open();
  const marked = (): (string | null)[] => root.querySelectorAll('[aria-current="page"]').map((link) => link.getAttribute("href"));
  const wake = (persisted: boolean): void => void page.window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));
  const link = (href: string): Item => root.querySelector(`a[href="${href}"]`)!;
  const at = (page.window as unknown as { location: { href: string } }).location;
  const [start] = marked();
  page.click(items[PRINTS]!);
  settle();
  page.click(link("https://xprmts.com/products/open-mercy-stallion"));
  assert.deepEqual(marked(), ["https://xprmts.com/products/open-mercy-stallion"]);
  wake(false);
  assert.deepEqual(marked(), ["https://xprmts.com/products/open-mercy-stallion"]);
  wake(true);
  assert.deepEqual(marked(), [start]);
  assert.equal(went.at(-1), start, "the page is told");
  assert.equal(root.querySelectorAll("[data-xpui-here]").length, 1);
  settle();
  assert.equal(root.hasAttribute("data-xpui-away"), false);

  // a site that changes pages by itself has another address by then
  page.click(link("https://xprmts.com/products/open-mercy-stallion"));
  at.href = "here/tickets";
  wake(true);
  assert.deepEqual(marked(), ["https://xprmts.com/products/open-mercy-stallion"]);
});

test("the keys: down goes in and through the rows, up comes out, Escape closes, and the focus is on the word", () => {
  const { page, items, panels, opened, settle } = open();
  const links = panels[0]!.querySelectorAll("a");
  page.byKey = true;
  items[PRINTS]!.focus();
  page.press("ArrowDown");
  assert.deepEqual([opened(), links.indexOf(page.active!)], [[PRINTS], 0]);
  page.press("ArrowDown");
  page.press("ArrowDown");
  page.press("ArrowUp");
  assert.equal(links.indexOf(page.active!), 1);
  page.press("Escape");
  settle();
  assert.deepEqual(opened(), []);
  assert.ok(page.active === items[PRINTS]);
});

test("Enter that is held down opens once", () => {
  const { page, items, opened } = open();
  items[PRINTS]!.focus();
  page.press("Enter");
  for (let i = 0; i < 5; i++) page.press("Enter", { repeat: true });
  assert.deepEqual(opened(), [PRINTS]);
});

test("Tab goes from the last row to the next word, and its panel comes along. Past the end it closes", () => {
  const { page, items, opened, after } = open();
  page.byKey = true;
  items[PRINTS]!.focus();
  page.press("Enter");
  for (let i = 0; i < 6; i++) page.press("Tab"); // four rows, the foot, and the next word
  assert.ok(page.active === items[STUDIO]);
  assert.deepEqual(opened(), [STUDIO]);
  for (let i = 0; i < 4; i++) page.press("Tab");
  assert.ok(page.active === after);
  assert.deepEqual(opened(), []);
});

test("in a window that is too low the rows scroll, and the action at the foot is told to stay in reach", () => {
  const { page, items, panels, settle } = open();
  const seen = (page.window as unknown as { visualViewport: { height: number } }).visualViewport;
  const isLow = () => panels[0]!.hasAttribute("data-xpui-low");
  seen.height = 260;
  page.click(items[PRINTS]!);
  settle();
  assert.equal(isLow(), true);
  page.click(items[PRINTS]!);
  settle();
  seen.height = 800;
  page.click(items[PRINTS]!);
  settle();
  assert.equal(isLow(), false);
});

test("a press beside it closes it", () => {
  const { page, items, after, opened } = open();
  page.click(items[PRINTS]!);
  page.click(after);
  assert.deepEqual(opened(), []);
});

test("a chosen page is marked in one place, the page is told, and the panel closes", () => {
  const { page, root, items, panels, went, opened, settle } = open();
  page.click(items[STUDIO]!);
  settle();
  page.click(panels[1]!.querySelectorAll("a")[1]!);
  settle();
  assert.deepEqual([went, opened()], [["https://xprmts.com/pages/provenance"], []]);
  assert.deepEqual(root.querySelectorAll("[aria-current]").map((at) => at.getAttribute("href")), ["https://xprmts.com/pages/provenance"]);
  assert.deepEqual(root.querySelectorAll("[data-xpui-here]").map((at) => root.querySelectorAll("li").filter((li) => li.className.includes("entry")).indexOf(at)), [STUDIO]);
});

test("the line runs from the word to the panel's edge and back, and then it is the stylesheet's again", () => {
  const { page, root, items, after, styleOf, settle } = open();
  assert.equal(root.hasAttribute("data-xpui-away"), false);
  page.click(items[STUDIO]!);
  assert.equal(root.hasAttribute("data-xpui-away"), true);
  assert.equal(styleOf("line").get("left"), "414px"); // under "Prints", where the page is
  settle();
  assert.deepEqual([styleOf("line").get("left"), styleOf("line").get("width")], [styleOf("sheet").get("left"), styleOf("sheet").get("width")]);
  page.click(after);
  settle();
  assert.deepEqual([styleOf("line").get("left"), styleOf("line").get("width")], ["414px", "60px"]);
  assert.equal(root.hasAttribute("data-xpui-away"), false);
});

test("nothing runs once it is at rest, open or closed", () => {
  const { page, items, settle } = open();
  page.click(items[PRINTS]!);
  settle();
  assert.equal(page.waiting(), 0);
  page.click(items[PRINTS]!);
  settle();
  assert.equal(page.waiting(), 0);
});

test("with less movement everything is there at once, and gone at once", () => {
  const { page, root, items, shown } = open();
  page.prefersReduced(true);
  page.click(items[PRINTS]!);
  assert.deepEqual([shown(), page.waiting()], [[true, false], 0]);
  page.click(items[PRINTS]!);
  assert.deepEqual([shown(), page.waiting(), root.hasAttribute("data-xpui-away")], [[false, false], 0, false]);
});

test("after destroy the browser opens the panels again, as written", () => {
  const { page, root, items, panels, copy } = open();
  const written = ["popovertarget", "popover", "id"];
  page.click(items[PRINTS]!);
  copy.destroy();
  assert.equal(root.hasAttribute("data-xpui-live"), false);
  assert.deepEqual([items[PRINTS]!.getAttribute("popovertarget"), ...written.slice(1).map((name) => panels[0]!.getAttribute(name))], ["xpui-navigation-1", "", "xpui-navigation-1"]);
  assert.equal(items[PRINTS]!.hasAttribute("aria-expanded"), false);
});

test("standing on the page, one panel is always open, also after Escape", () => {
  const { page, items, opened, settle } = open({ stands: true });
  assert.deepEqual(opened(), [PRINTS]);
  page.click(items[STUDIO]!);
  settle();
  page.press("Escape");
  assert.deepEqual(opened(), [STUDIO]);
});

test("the demo of one that stands open, and the lines people copy", async () => {
  await checkDemo(demo, () => {
    const { page, copy, look, panels } = open({ stands: true });
    return { page, copy, look, use: () => page.click(panels[0]!.querySelectorAll("a")[1]!) };
  });
});

// --- the markup ---

test("a short list of links is the same thing as a panel with rows", () => {
  const entry: NavEntry = { words: "Help", links: [{ words: "Write to us", href: "#write", here: true }] };
  assert.deepEqual(panelOf(entry), { rows: [{ label: "Write to us", href: "#write", here: true }] });
  const markup = String(navigationInside([entry]));
  assert.equal(count(markup, /data-xpui-plain/g), 1);
  assert.equal(count(markup, /aria-current="page"/g), 1);
  assert.equal(count(markup, /<li class="xpui-navigation-menu__entry" data-xpui-here/g), 1);
});

test("without the script each word opens its own panel, by the browser", () => {
  const markup = String(navigationInside(short, { id: "top" }));
  for (const id of ["top-1", "top-2"]) {
    assert.equal(count(markup, new RegExp(`popovertarget="${id}"`, "g")), 1);
    assert.equal(count(markup, new RegExp(` id="${id}"`, "g")), 1);
  }
});

test("standing on the page, the panel with the page someone is on is open in the markup", () => {
  const markup = String(navigationInside(short, { id: "top", stands: true }));
  assert.equal(count(markup, /popover/g), 0);
  assert.equal(count(markup, /aria-expanded="true"/g), 1);
  assert.match(markup, /id="top-2"[^>]* hidden/);
  assert.doesNotMatch(markup, /id="top-1"[^>]* hidden/);
});

test("the print shop links to four editions and three studio pages", () => {
  const prints = panelOf(short[1]!)!;
  const studio = panelOf(short[2]!)!;
  assert.equal(prints.fact, "Open editions");
  assert.equal(prints.rows.length, 4);
  assert.equal(studio.rows.length, 3);
  for (const row of prints.rows) assert.match(row.href, /^https:\/\/xprmts\.com\/products\/open-/);
  for (const row of studio.rows) assert.match(row.href, /^https:\/\/xprmts\.com\/pages\//);
  assert.equal(prints.foot?.href, "https://xprmts.com/pages/shop");
});

test("the fact can be a small thing of its own, such as a light, and words in it are still only words", () => {
  const entry = (fact: string | Html): NavEntry => ({ words: "Visit", panel: { fact, rows: [{ label: "Tickets", href: "#tickets" }] } });
  assert.ok(String(navigationInside([entry(html`<span class="xpui-status-light">Open now</span>`)])).includes(`<span>Visit</span><span><span class="xpui-status-light">Open now</span></span>`));
  assert.ok(String(navigationInside([entry("<b>Open</b>")])).includes("&lt;b&gt;Open&lt;/b&gt;"));
});
