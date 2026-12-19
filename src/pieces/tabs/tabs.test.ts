import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { isInside, readCss } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { attributes, html } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, type Item, type Page } from "../dialog/fake-page.ts";
import { demo } from "./demo.ts";
import { mountTabs } from "./inside.ts";
import { tabsMarkup } from "./markup.ts";
import { piece } from "./piece.ts";
import { CHANGE, mount } from "./tabs.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (values: object): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};
const value = (of: Item, name: string): string => (of.style as unknown as CSSStyleDeclaration).getPropertyValue(name);

interface Given {
  readonly page?: Page;
  readonly rtl?: boolean;
  /** How wide the row is. Each tab is 100 wide, 3 apart. */
  readonly width?: number;
}

/** A button, the tabs with their own markup, and another button after them. */
function open(values: object = {}, { page = fakePage(), rtl = false, width = 420 }: Given = {}) {
  const [around] = page.read(`<div dir="${rtl ? "rtl" : "ltr"}"><button>Before</button>${markup(values)}<button>After</button></div>`) as [Item];
  page.body.append(around);
  const [before, root, after] = (around as unknown as { children: Item[] }).children as [Item, Item, Item];
  const row = root.querySelector(".xpui-tabs__row")!;
  const box = root.querySelector(".xpui-tabs__box")!;
  const tabs = root.querySelectorAll(".xpui-tabs__tab");
  const panels = root.querySelectorAll(".xpui-tabs__panel");
  row.box = { left: 0, top: 0, width, height: 48 };
  for (const [i, tab] of tabs.entries()) tab.box = { left: 103 * (rtl ? tabs.length - 1 - i : i), top: 0, width: 100, height: 44 };
  const copy = mount(asRoot(root));
  const told: number[][] = [];
  page.body.addEventListener(CHANGE, (({ detail, target }: CustomEvent) => target === (root as unknown) && told.push([detail.from, detail.index])) as never);
  const plate = root.querySelector(".xpui-tabs__plate")!;
  return {
    page, root, row, box, tabs, panels, before, after, copy, told, plate,
    settle: () => page.frames(120),
    shown: () => panels.flatMap((panel, i) => (panel.hasAttribute("data-xpui-open") ? [i] : [])),
    isMoving: () => root.hasAttribute("data-xpui-moving"),
    x: () => value(plate, "--xpui-tabs-x"),
    says: () => tabs.map((tab) => `${tab.getAttribute("aria-selected")} ${tab.getAttribute("tabindex")}`),
    look: () => [panels.map((panel) => [...panel.given.keys()].filter((name) => name.startsWith("data-")).join()), tabs.map((tab) => tab.getAttribute("aria-selected")), root.getAttribute("data-xpui-moving"), value(plate, "--xpui-tabs-x"), row.scrollLeft],
  };
}

test("roles and names: a list of tabs with a name, each tab with its panel, and one stop for the Tab key", () => {
  const { page, row, tabs, panels, says, before, after } = open();
  assert.deepEqual([row.getAttribute("role"), row.getAttribute("aria-label")], ["tablist", "Project"]);
  for (const [i, tab] of tabs.entries()) {
    assert.equal(tab.getAttribute("role"), "tab");
    assert.equal(tab.getAttribute("draggable"), "false", "a swipe of the row would drag the link away");
    assert.equal(page.document.getElementById(tab.getAttribute("aria-controls")!), panels[i]);
    assert.equal(tab.getAttribute("href"), `#${panels[i]!.id}`);
    assert.equal(panels[i]!.getAttribute("role"), "tabpanel");
    assert.equal(page.document.getElementById(panels[i]!.getAttribute("aria-labelledby")!), tab);
  }
  assert.deepEqual(says(), ["true 0", "false -1", "false -1", "false -1"]);
  before.focus();
  page.press("Tab");
  assert.equal(page.active, tabs[0]);
  page.press("Tab");
  assert.equal(page.active, panels[0], "then the open panel");
  assert.ok(after.isConnected);
});

test("a press opens a tab: its panel comes, and at rest nothing is left of the movement", () => {
  const { page, tabs, told, says, shown, settle, isMoving, plate } = open();
  page.click(tabs[2]!);
  assert.deepEqual([shown(), isMoving()], [[2], true]);
  assert.deepEqual(says(), ["false -1", "false -1", "true 0", "false -1"]);
  settle();
  assert.deepEqual([shown(), isMoving(), page.waiting()], [[2], false, 0]);
  assert.deepEqual([...(plate.style as unknown as { properties: Map<string, string> }).properties.keys()], [], "the stylesheet draws it alone");
  page.click(tabs[2]!);
  assert.deepEqual(told, [[0, 2]], "the open one again is no change");
});

test("the plate glides from tab to tab, and one that is caught on its way goes on from there", () => {
  const { page, tabs, x, settle } = open();
  page.click(tabs[3]!);
  assert.equal(x(), "0px");
  page.frames(3);
  const caught = parseFloat(x());
  assert.ok(caught > 0 && caught < 309);
  page.click(tabs[1]!);
  assert.equal(parseFloat(x()), caught, "no jump");
  settle();
  assert.equal(page.waiting(), 0);
});

test("the panels travel together, skip unrelated tabs and reverse without a jump", () => {
  const { page, tabs, panels, settle, isMoving } = open();
  const shifts = () => panels.map((panel) => value(panel, "--xpui-tabs-shift"));
  page.click(tabs[3]!);
  assert.deepEqual(shifts(), ["0%", "", "", "100%"]);
  page.frames(5);
  const during = shifts();
  assert.ok(parseFloat(during[0]!) < 0 && parseFloat(during[3]!) > 0);
  assert.ok(Math.abs(parseFloat(during[3]!) - parseFloat(during[0]!) - 100) < 0.001);
  page.click(tabs[0]!);
  assert.deepEqual(shifts(), during);
  settle();
  assert.deepEqual(shifts(), ["", "", "", ""]);
  page.click(tabs[1]!);
  page.click(tabs[0]!);
  assert.equal(isMoving(), false, "a reversal before the first frame leaves no slide behind");
});

test("fast keys: the last one wins, and only one panel is ever open", () => {
  const { page, tabs, panels, shown, settle, isMoving } = open();
  tabs[0]!.focus();
  for (let i = 1; i < 4; i++) {
    page.press("ArrowRight");
    page.frames(1);
    assert.deepEqual(shown(), [i]);
    assert.deepEqual(panels.map((panel) => panel.inert), panels.map((_, j) => j !== i), "the one that still fades takes no focus");
  }
  settle();
  assert.deepEqual([shown(), isMoving()], [[3], false]);
});

test("arrow keys go round and open at once, Home and End go to the ends, and the focus goes along", () => {
  const { page, tabs, told, copy } = open();
  tabs[0]!.focus();
  for (const [key, to] of [["ArrowLeft", 3], ["ArrowRight", 0], ["ArrowRight", 1], ["End", 3], ["Home", 0]] as const) {
    assert.ok(page.press(key).defaultPrevented, `${key} does not scroll the page`);
    assert.deepEqual([copy.index, page.active], [to, tabs[to]]);
  }
  assert.equal(told.length, 5);
  assert.ok(!page.press("ArrowDown").defaultPrevented, "up and down are the page's");
  assert.ok(!page.press("ArrowRight", { altKey: true }).defaultPrevented, "and this is the browser's way back");
  assert.equal(copy.index, 0);
});

test("written from the right, the left arrow goes on", () => {
  const { page, tabs, copy } = open({}, { rtl: true });
  tabs[0]!.focus();
  page.press("ArrowLeft");
  assert.equal(copy.index, 1);
  page.press("ArrowRight");
  assert.equal(copy.index, 0);
});

test("where Enter opens them, an arrow key only goes there; Enter or Space opens it", () => {
  const { page, tabs, copy, told } = open({ opens: "enter" });
  tabs[0]!.focus();
  page.press("ArrowRight");
  assert.deepEqual([copy.index, page.active, told], [0, tabs[1], []]);
  page.press("Enter");
  assert.equal(copy.index, 1);
  page.press("ArrowRight");
  assert.ok(page.press(" ").defaultPrevented, "Space would scroll the page");
  assert.equal(copy.index, 2);
  assert.deepEqual(told, [[0, 1], [1, 2]]);
});

test("a press that asks for a window of its own is the browser's", () => {
  const { page, tabs, copy } = open();
  for (const key of ["ctrlKey", "metaKey", "shiftKey", "altKey"]) page.clickOn(tabs[1]!, 1, { [key]: true });
  assert.equal(copy.index, 0);
  let click: Event | undefined;
  tabs[1]!.addEventListener("click", ((event: Event) => (click = event)) as never);
  page.click(tabs[1]!);
  assert.ok(click!.defaultPrevented, "or the page would jump to the panel");
});

test("more tabs than room: the open one comes into view with a piece of its neighbour, and the page itself never scrolls", () => {
  const { page, row, tabs, copy } = open({ holds: "settings" }, { width: 300 });
  tabs[0]!.focus();
  page.press("ArrowRight");
  assert.equal(row.scrollLeft, 0, "it is in view already");
  page.press("ArrowRight");
  assert.equal(row.scrollLeft, 206 + 100 + 32 - 300);
  page.press("End");
  assert.equal(row.scrollLeft, 618 + 100 + 32 - 300);
  page.press("ArrowLeft");
  page.press("ArrowLeft");
  page.press("ArrowLeft");
  assert.equal(row.scrollLeft, 309 - 32);
  assert.equal(copy.index, 3);
});

test("out of view at first: one that an address opens, and one that an arrow key only goes to, come into view too", () => {
  const page = fakePage();
  page.hash = "#xpui-tabs-6";
  assert.equal(open({ holds: "settings" }, { page, width: 300 }).row.scrollLeft, 515 + 100 + 32 - 300);
  const { row, tabs, copy, page: other } = open({ holds: "settings", opens: "enter" }, { width: 300 });
  tabs[0]!.focus();
  other.press("End");
  assert.deepEqual([row.scrollLeft, copy.index], [618 + 100 + 32 - 300, 0]);
});

test("a new width looks again for the open one; corners and spacing ask for nothing", () => {
  const { page, row, tabs } = open({ holds: "settings" }, { width: 800 });
  page.click(tabs[5]!);
  row.box = { ...row.box, width: 300 };
  assert.equal(page.watching.size, 1, "only the width of the row is watched");
  for (const { told } of page.watching) told([{ contentRect: { width: 0 } }]);
  assert.equal(row.scrollLeft, 0, "ignore skipped rows until their width is known");
  for (const { told } of page.watching) told([{ contentRect: { width: 300 } }]);
  assert.equal(row.scrollLeft, 515 + 100 + 32 - 300);
});

test("an address that names a panel opens it, when the page comes and later", () => {
  const page = fakePage();
  page.hash = "#xpui-tabs-3";
  const { copy, shown, root, told } = open({}, { page });
  assert.deepEqual([copy.index, shown(), root.hasAttribute("data-xpui-moving")], [2, [2], false]);
  page.hash = "#xpui-tabs-2";
  page.window.dispatchEvent(new Event("hashchange"));
  assert.deepEqual([copy.index, told], [1, [[2, 1]]]);
  page.hash = "#elsewhere";
  page.window.dispatchEvent(new Event("hashchange"));
  assert.equal(copy.index, 1);
});

test("a script opens one without telling anybody, and one that isn't there does nothing", () => {
  const { copy, told, page, before } = open();
  before.focus();
  copy.open(2);
  for (const nowhere of [-1, 4, NaN]) copy.open(nowhere);
  assert.deepEqual([copy.index, told, page.active], [2, [], before]);
});

test("with less movement the next one is there at once", () => {
  const { page, tabs, shown, isMoving } = open();
  page.prefersReduced(true);
  page.click(tabs[1]!);
  assert.deepEqual([shown(), isMoving(), page.waiting()], [[1], false, 0]);
});

test("copies on one page keep ids of their own, also one that is put in front and mounted later, and tabs inside tabs keep to themselves", () => {
  const page = fakePage();
  const first = open({}, { page });
  const second = open({}, { page });
  const [third] = page.read(markup({})) as [Item];
  page.body.prepend(third);
  mount(asRoot(third));
  for (const one of [first.root, second.root, third]) {
    for (const tab of one.querySelectorAll(".xpui-tabs__tab")) {
      const panel = page.document.getElementById(tab.getAttribute("aria-controls")!)!;
      assert.ok(one.contains(panel));
      assert.equal(page.document.getElementById(panel.getAttribute("aria-labelledby")!), tab);
      assert.equal(tab.getAttribute("href"), `#${panel.id}`);
    }
  }
  first.panels[0]!.append(second.root);
  first.copy.destroy();
  const outer = mount(asRoot(first.root));
  page.click(second.tabs[1]!);
  assert.deepEqual([outer.index, second.copy.index], [0, 1]);
  outer.open(2);
  assert.deepEqual(second.says(), ["false -1", "true 0", "false -1", "false -1"], "what is in a panel keeps its own");
});

/** Whether a rule with this selector (compound parts, with a space or a `>` between) applies to this one. */
function applies(at: Item, tokens: string[]): boolean {
  if (!at.matches(tokens.at(-1)!)) return false;
  const rest = tokens.slice(0, -1);
  if (rest.length === 0) return true;
  const isParent = rest.at(-1) === ">";
  for (let up = at.parentNode as Item | null; up && typeof up.matches === "function"; up = up.parentNode as Item | null) {
    if (applies(up, isParent ? rest.slice(0, -1) : rest)) return true;
    if (isParent) return false;
  }
  return false;
}
const rulesFor = (property: string, word: string, at: Item): string[] =>
  sheet.filter((one) => one.property === property && !isInside(one.rule, /./) && one.rule.prelude.includes(word)).flatMap((one) =>
    one.rule.prelude.split(/,(?![^(]*\))/).map((selector) => selector.trim().replace(/\s+/g, " ")).filter((selector) => selector.includes(word) && applies(at, selector.split(" "))));

test("tabs inside tabs: the plate of the inner one is not hidden, nor its fill taken, by the outer one at rest", () => {
  const page = fakePage();
  const outer = open({}, { page });
  const inner = open({}, { page });
  outer.copy.destroy();
  outer.panels[0]!.append(inner.root);
  const copy = mount(asRoot(outer.root));
  page.click(inner.tabs[1]!);
  assert.deepEqual([inner.isMoving(), outer.isMoving()], [true, false]);
  assert.deepEqual(rulesFor("display", "__plate", inner.plate), [], "the inner plate glides in view");
  assert.deepEqual(rulesFor("background", "[aria-selected", inner.tabs[1]!), [], "the plate stands for the open one while it glides");
  assert.deepEqual(rulesFor("background", "__plate", inner.plate).length, 1, "and the plate has its own fill");
  inner.settle();
  assert.equal(inner.isMoving(), false);
  assert.equal(rulesFor("display", "__plate", inner.plate).length, 1, "at rest it is gone");
  assert.equal(rulesFor("background", "[aria-selected", inner.tabs[1]!).length, 1, "and the open tab has its fill");
  copy.destroy();
});

test("an id with a quote in it is looked for as it is written", () => {
  const page = fakePage();
  const [around] = page.read(tabsMarkup({ label: "Odd", tabs: [{ name: "One", body: html`1` }, { name: "Two", body: html`2` }], id: 'a"b' }).toString()) as [Item];
  page.body.append(around);
  const document = page.document as unknown as { querySelectorAll(selector: string): Item[] };
  const ask = document.querySelectorAll.bind(document);
  // a browser throws at a selector whose quotes do not close
  document.querySelectorAll = (selector: string) => {
    if (selector.replace(/\\"/g, "").split('"').length % 2 === 0) throw new SyntaxError(`not a selector: ${selector}`);
    return ask(selector);
  };
  const copy = mount(asRoot(around));
  assert.deepEqual(around.querySelectorAll(".xpui-tabs__panel").map((panel) => panel.id), ['a"b-1', 'a"b-2']);
  copy.destroy();
});

test("inside another piece they are mounted by that piece, and end with it", () => {
  const page = fakePage();
  const [around] = page.read(html`<div>${tabsMarkup({ label: "Export", tabs: [{ name: "PDF", body: html`One` }, { name: "PNG", body: html`Two` }], index: 1, id: "export", opens: "enter", share: true, className: "xpui-x__tabs" })}</div>`.toString()) as [Item];
  page.body.append(around);
  const root = around.querySelector(".xpui-tabs")!;
  assert.deepEqual([root.className, root.getAttribute("data-xpui"), root.getAttribute("data-xpui-opens"), root.getAttribute("data-xpui-share")], ["xpui-tabs xpui-x__tabs", null, "enter", "true"]);
  const life = new AbortController();
  mountTabs(asRoot(around), life.signal);
  assert.ok(root.querySelector(".xpui-tabs__plate"));
  assert.equal(mount(asRoot(root)).index, 1);
  life.abort();
  assert.ok(!root.querySelector(".xpui-tabs__plate"));
});

test("destroy, also on the way, puts the markup back and leaves nothing running", () => {
  for (const frames of [undefined, 0, 4, 200]) {
    const { page, root, tabs, copy } = open({ holds: "settings" }, { width: 300 });
    if (frames !== undefined) {
      page.click(tabs[2]!);
      page.frames(frames);
    }
    copy.destroy();
    mock.timers.tick(1000);
    page.frames(2);
    const all = (of: Item): object[] => [of, ...of.inside()].map((at) => [at.localName, at.className, Object.fromEntries([...at.given].filter(([name]) => name !== "class").sort())]);
    assert.deepEqual(all(root), all(page.read(markup({ holds: "settings" }))[0]!));
    const inline = [root, ...root.inside()].flatMap((at) => [...(at.style as unknown as { properties: Map<string, string> }).properties.keys()]);
    assert.deepEqual([inline, page.waiting(), page.watching.size], [[], 0, 0]);
    assert.deepEqual([...root.inside()].flatMap((at) => at.listeners.map(({ type }) => type)), []);
    assert.ok(!page.window.listeners.some(({ type }) => type === "hashchange"));
    copy.open(1);
    assert.equal(tabs[1]!.getAttribute("aria-selected"), "false");
  }
});

const sheet = readCss(readFileSync(new URL("tabs.css", import.meta.url), "utf8")).declarations;
/** What the stylesheet says for exactly this selector, or inside this at-rule. */
const styled = (selector: string, property: string, within?: RegExp): string | undefined =>
  sheet.findLast((one) => one.property === property && one.rule.prelude.replace(/\s+/g, " ") === selector && (within ? isInside(one.rule, within) : !isInside(one.rule, /./)))?.value;

test("what the stylesheet promises: one height for all panels, words on top, and all of it without a script", () => {
  assert.equal(styled(".xpui-tabs__panel", "grid-area"), "1 / 1", "the page below never moves");
  assert.equal(styled(".xpui-tabs__panel", "visibility"), "hidden", "a closed one keeps its room and takes no focus");
  assert.equal(styled(".xpui-tabs__panel[data-xpui-open]", "visibility"), "visible");
  assert.ok(!sheet.some(({ property, rule }) => /clip-path|mask/.test(property) && rule.prelude.includes("panel")), "no edge runs through the words of a panel");
  const layer = (part: string): number => Number(styled(`.xpui-tabs__${part}`, "z-index") ?? 0);
  assert.ok(layer("plate") < layer("name"), "the plate glides under the words");
  assert.deepEqual([styled(".xpui-tabs__row", "padding"), styled(".xpui-tabs__box", "margin-block-start")], ["var(--xpui-tabs-in)", "var(--xpui-space-2)"], "one surface for the names, and one for what they show");
  assert.equal(styled(".xpui-tabs__panel", "grid-area", /scripting: none/), "auto");
  assert.equal(styled(".xpui-tabs__panel", "visibility", /scripting: none/), "visible");
  assert.equal(styled(".xpui-tabs__row", "overflow"), "auto hidden");
  assert.equal(styled(".xpui-tabs__row", "overscroll-behavior-x"), "contain", "swiped past its end it does not turn the page back");
  assert.equal(styled(".xpui-tabs[hidden]", "display"), "none");
  assert.equal(styled(".xpui-tabs :is(.xpui-tabs__tab:focus-visible, .xpui-tabs__panel:focus-visible)", "outline-color", /forced-colors/), "CanvasText", "the ring is seen on the highlight");
});

test("the demo goes to the second and back, and ends at rest", async () => {
  await checkDemo(demo, () => {
    const { page, copy, look, tabs } = open();
    return { page, copy, look, use: () => page.click(tabs[1]!) };
  });
});
