import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { mountTooltips } from "./inside.ts";
import { tooltipMarkup } from "./markup.ts";
import { piece } from "./piece.ts";
import { mount } from "./tooltip.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (values: object): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};

const PITCH = 44; // a tool
const PLATE = 100;

/** A row in its own markup between two buttons. No page has a layout here, so this says where things are. */
function open(values: object = {}, page: Page = fakePage()) {
  const [root] = page.read(markup(values)) as [Item];
  const [before, after] = page.read("<button>Before</button><button>After</button>") as [Item, Item];
  page.body.append(before, root, after);
  const plate = root.querySelector(".xpui-tooltip__plate")!;
  const tools = root.querySelectorAll(".xpui-tooltip__tool");
  root.box = { left: 0, top: 0, width: tools.length * PITCH, height: 88 };
  plate.box = { left: 0, top: 0, width: PLATE, height: 32 };
  tools.forEach((tool, i) => (tool.box = { left: i * PITCH, top: 43, width: PITCH, height: 40 }));
  const copy = mount(asRoot(root));
  const number = (name: string): number => Number((root.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-tooltip-${name}`).replace("px", ""));
  const isOpen = (): boolean => root.hasAttribute("data-xpui-at") && number("open") > 0;
  const named = (): number => tools.findIndex((tool) => tool.hasAttribute("data-xpui-named"));
  const part = (name: string): string => plate.querySelector(`.xpui-tooltip__${name}`)!.textContent;
  return {
    page, root, plate, tools, before, after, copy, number, isOpen, named, part,
    at: () => parseFloat((plate.style as unknown as CSSStyleDeclaration).left) + number("x"),
    settle: () => page.frames(120),
    over: (on: Item, pointerType = "mouse") => page.pointer("pointerover", on, { pointerType, buttons: 0 }),
    out: () => page.pointer("pointerleave", root, { buttons: 0 }),
    middle: (i: number) => ({ clientX: i * PITCH + 22, clientY: 60, pointerType: "touch" }),
    look: () => [named(), part("word"), part("key"), number("open"), number("x"), number("y"), root.getAttribute("data-xpui-at"), plate.matches(":popover-open"), tools.map((tool) => tool.getAttribute("aria-describedby"))],
  };
}

test("the name comes after a short wait, runs along at once, and goes a moment after the pointer has left", () => {
  const { tools, over, out, named, isOpen, part, settle, plate, page } = open();
  over(tools[0]!);
  mock.timers.tick(39);
  assert.ok(!isOpen() && named() === -1);
  mock.timers.tick(1);
  settle();
  assert.deepEqual([named(), part("word"), part("key"), plate.matches(":popover-open")], [0, "Download", "D", true]);
  over(tools[4]!);
  assert.deepEqual([named(), part("word"), part("key")], [4, "Move to bin", ""]);
  out();
  mock.timers.tick(119);
  assert.equal(named(), 4);
  mock.timers.tick(1);
  assert.equal(named(), -1);
  settle();
  assert.deepEqual([isOpen(), plate.matches(":popover-open"), page.waiting()], [false, false, 0]);
});

test("it runs from where it is to its new place, and has no way to go when it comes", () => {
  const { tools, over, settle, number, at } = open({ stands: true });
  settle();
  assert.deepEqual([at(), number("x")], [PITCH + 22 - PLATE / 2, 0]);
  over(tools[3]!);
  assert.ok(Math.abs(at() - 16) < 0.01, "it has not jumped");
  settle();
  assert.deepEqual([at(), number("x")], [3 * PITCH + 22 - PLATE / 2, 0]);
  over(tools[0]!);
  settle();
  assert.equal(at(), 0, "in a place of its own it keeps inside the row");
  over(tools[4]!);
  settle();
  assert.equal(at(), 5 * PITCH - PLATE);
});

test("it can be read from its first frame on, also when it comes back while it is going", () => {
  const { tools, over, out, page, root } = open();
  const opacity = (): number => Number((root.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-tooltip-open")) * 1.4; // as the stylesheet has it
  over(tools[0]!);
  mock.timers.tick(40);
  assert.ok(opacity() > 0.9);
  page.frames(60);
  out();
  mock.timers.tick(120);
  page.frames(6);
  assert.ok(opacity() < 0.9);
  over(tools[1]!);
  mock.timers.tick(40);
  assert.ok(opacity() > 0.9);
});

test("whoever passes by, or presses first, sees no name", () => {
  const { page, tools, over, out, named, isOpen } = open();
  over(tools[0]!);
  mock.timers.tick(30);
  out();
  mock.timers.tick(1000);
  assert.ok(!isOpen());
  over(tools[1]!);
  page.pointer("pointerdown", tools[1]!);
  mock.timers.tick(1000);
  assert.equal(named(), -1);
});

test("it stays while the pointer is on the name itself", () => {
  const { tools, over, out, named, plate } = open();
  over(tools[0]!);
  mock.timers.tick(40);
  out();
  mock.timers.tick(100);
  over(plate);
  mock.timers.tick(5000);
  assert.equal(named(), 0);
});

test("by keyboard it is there at once, and goes with the focus", () => {
  const { page, before, named, number, settle, tools } = open();
  before.focus();
  page.press("Tab");
  assert.deepEqual([page.active, named(), number("open")], [tools[0], 0, 1]);
  page.press("Tab");
  assert.deepEqual([named(), number("open")], [1, 1]);
  for (let i = 0; i < 4; i++) page.press("Tab");
  assert.equal(named(), -1);
  settle();
  page.click(tools[2]!);
  mock.timers.tick(1000);
  assert.equal(named(), -1, "a press by mouse brings the focus, and no name");
});

test("when the pointer leaves, the name is back at the tool with the focus", () => {
  const { page, before, tools, over, out, named } = open();
  before.focus();
  page.press("Tab");
  over(tools[3]!);
  assert.equal(named(), 3);
  out();
  mock.timers.tick(120);
  assert.equal(named(), 0);
});

test("Escape takes the name away, leaves the focus, and goes no further. The next one is somebody else's", () => {
  const { page, before, tools, named } = open();
  before.focus();
  page.press("Tab");
  assert.ok(page.press("Escape").defaultPrevented);
  assert.deepEqual([named(), page.active], [-1, tools[0]]);
  assert.ok(!page.press("Escape").defaultPrevented);
});

test("one that only stands there takes no Escape away from the page, and one in use does", () => {
  const { page, tools, over, named, copy } = open({ stands: true });
  copy.point("move");
  assert.ok(!page.press("Escape").defaultPrevented);
  assert.equal(named(), 2);
  over(tools[2]!);
  assert.ok(page.press("Escape").defaultPrevented);
  assert.equal(named(), -1);
});

test("a finger that rests reads, slides along, and presses nothing when it lets go", () => {
  const { page, tools, root, named, middle, settle } = open();
  let presses = 0;
  root.addEventListener("click", (() => presses++) as never);
  const click = (on: Item): void => void on.dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), { detail: 1 }));
  page.pointer("pointerdown", tools[0]!, middle(0));
  mock.timers.tick(259);
  assert.equal(named(), -1);
  mock.timers.tick(1);
  assert.equal(named(), 0);
  assert.equal((root.querySelector(".xpui-tooltip__frame")!.style as unknown as CSSStyleDeclaration).top, "17px", "above the thumb");
  page.pointer("pointermove", tools[0]!, middle(4));
  assert.equal(named(), 4);
  page.pointer("pointermove", tools[0]!, { ...middle(4), clientY: 300 });
  assert.equal(named(), 4, "far off it keeps the last one");
  page.pointer("pointerup", tools[0]!, middle(4));
  click(tools[0]!);
  assert.equal(presses, 0);
  mock.timers.tick(120);
  assert.equal(named(), -1);
  settle();
  page.pointer("pointerdown", tools[0]!, middle(0));
  mock.timers.tick(100);
  page.pointer("pointerup", tools[0]!, middle(0));
  click(tools[0]!);
  mock.timers.tick(1000);
  assert.deepEqual([presses, named()], [1, -1], "a short tap is a press, and shows no name");
});

test("a quick tap right after reading is a press again", () => {
  const { page, tools, root, named, middle } = open();
  let presses = 0;
  root.addEventListener("click", (() => presses++) as never);
  page.pointer("pointerdown", tools[0]!, middle(0));
  mock.timers.tick(260);
  page.pointer("pointerup", tools[0]!, middle(0));
  page.click(tools[1]!, "touch");
  mock.timers.tick(1000);
  assert.deepEqual([presses, named()], [1, -1]);
});

test("a finger that moves on before that scrolls the page", () => {
  const { page, tools, named, middle } = open();
  const touch = (): Event => {
    const event = new Event("touchmove", { bubbles: true, cancelable: true });
    tools[0]!.dispatchEvent(event);
    return event;
  };
  page.pointer("pointerdown", tools[0]!, middle(0));
  page.pointer("pointermove", tools[0]!, { ...middle(0), clientY: 80 });
  assert.ok(!touch().defaultPrevented);
  mock.timers.tick(1000);
  assert.equal(named(), -1);
  page.pointer("pointercancel", tools[0]!, middle(0));
  page.pointer("pointerdown", tools[0]!, middle(0));
  mock.timers.tick(260);
  assert.ok(touch().defaultPrevented, "one that reads keeps the page where it is");
});

test("a key that is shown works while the focus or the pointer is on the row, and nowhere else", () => {
  const { page, before, tools, over, out } = open();
  const pressed: string[] = [];
  page.body.addEventListener("click", ((event: Event) => pressed.push((event.target as unknown as Item).getAttribute("data-xpui-value")!)) as never);
  page.press("d");
  over(tools[2]!);
  page.press("d");
  out();
  page.press("d");
  assert.deepEqual(pressed, ["download"]);
  tools[4]!.focus();
  page.press("M");
  page.press("m", { ctrlKey: true });
  page.press("m", { repeat: true });
  assert.deepEqual(pressed, ["download", "move"]);
  before.focus();
  over(tools[2]!);
  page.press("c");
  assert.deepEqual(pressed, ["download", "move"], "the focus is in something else on the page");
});

test("what a screen reader gets: names for icons, and more about words", () => {
  const icons = open();
  assert.deepEqual([icons.root.getAttribute("role"), icons.root.getAttribute("aria-label"), icons.plate.getAttribute("role")], ["group", "Brand guide.pdf", "tooltip"]);
  assert.deepEqual(icons.tools.map((tool) => [tool.getAttribute("aria-label"), tool.getAttribute("title"), tool.getAttribute("aria-keyshortcuts")]), [["Download", null, "D"], ["Copy link", null, "C"], ["Move to folder", null, "M"], ["Add to favorites", null, "F"], ["Move to bin", null, null]]);
  icons.tools[0]!.focus();
  icons.over(icons.tools[0]!);
  mock.timers.tick(40);
  assert.equal(icons.tools[0]!.getAttribute("aria-describedby"), null, "the same words are not said twice");

  const words = open({ holds: "words" }, icons.page);
  words.over(words.tools[2]!);
  mock.timers.tick(40);
  assert.equal(words.tools[2]!.textContent, "Edit");
  assert.equal(icons.page.document.getElementById(words.tools[2]!.getAttribute("aria-describedby")!), words.plate, "and not the plate of the other row");
  assert.equal(words.part("word"), "Change the file itself");
  words.over(words.tools[0]!);
  assert.equal(words.tools[2]!.getAttribute("aria-describedby"), null);
});

test("a tool that has only a title keeps its name, and one without any words gets no plate", () => {
  const page = fakePage();
  const [root] = page.read('<div class="xpui-tooltip"><button class="xpui-tooltip__tool" title="Print"></button><button class="xpui-tooltip__tool">Send</button><span class="xpui-tooltip__plate" id="tip" popover="manual"><span class="xpui-tooltip__word"></span><kbd class="xpui-tooltip__key"></kbd></span></div>') as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  const [print, send] = root.querySelectorAll("button") as [Item, Item];
  assert.equal(print.getAttribute("aria-label"), "Print");
  page.pointer("pointerover", send);
  mock.timers.tick(1000);
  assert.ok(!root.hasAttribute("data-xpui-at"));
  copy.destroy();
  assert.deepEqual([print.getAttribute("title"), print.getAttribute("aria-label")], ["Print", null]);
});

test("it closes no menu and takes no focus", () => {
  const { page, before, tools, over } = open();
  before.focus();
  over(tools[0]!);
  mock.timers.tick(40);
  assert.equal(page.active, before);
  assert.ok(!(Symbol.for("xpui.layers") in page.document), "it is in no stack of layers");
});

test("less movement: it only fades, and is at the next tool at once", () => {
  const page = fakePage();
  page.prefersReduced(true);
  const { tools, over, out, number, isOpen, settle } = open({}, page);
  over(tools[0]!);
  mock.timers.tick(40);
  page.frames(3);
  assert.ok(number("open") > 0 && number("open") < 1);
  over(tools[3]!);
  assert.equal(number("x"), 0);
  out();
  mock.timers.tick(120);
  settle();
  assert.ok(!isOpen());
});

test("destroy leaves the page as it was written, also while a name is shown, and it can be mounted again", () => {
  for (const values of [{}, { stands: true }, { holds: "words" }]) {
    const { page, root, tools, over, copy, plate } = open(values);
    const all = (): unknown => [root, ...root.inside()].map((item) => [...item.given].filter(([, value]) => value !== null).map(String).sort());
    over(tools[2]!);
    mock.timers.tick(40);
    page.frames(3);
    copy.destroy();
    const left = all();
    const [fresh] = page.read(markup(values)) as [Item];
    assert.deepEqual(left, [fresh, ...fresh.inside()].map((item) => [...item.given].map(String).sort()));
    assert.equal(root.textContent, fresh.textContent);
    assert.deepEqual([...(root.style as unknown as { properties: Map<string, string> }).properties, ...(plate.style as unknown as { properties: Map<string, string> }).properties], []);
    page.frames(5);
    mock.timers.tick(2000);
    assert.deepEqual([page.waiting(), all()], [0, left]);
    const again = mount(asRoot(root));
    again.point("edit" in values ? "edit" : tools[0]!.getAttribute("data-xpui-value")!);
    assert.ok(tools[0]!.hasAttribute("data-xpui-named"));
  }
});

test("written for another piece it lives as long as that piece", () => {
  const page = fakePage();
  const [around] = page.read(`<div>${tooltipMarkup({ name: "File", className: "theirs", side: "below", tools: [{ label: "Open", value: "open", more: "In a new window" }] })}</div>`) as [Item];
  page.body.append(around);
  const life = new AbortController();
  mountTooltips(asRoot(around), life.signal);
  const root = around.querySelector(".xpui-tooltip.theirs")!;
  const tool = root.querySelector("button")!;
  page.pointer("pointerover", tool);
  mock.timers.tick(40);
  assert.equal(root.getAttribute("data-xpui-at"), "below");
  life.abort();
  assert.deepEqual([root.getAttribute("data-xpui-at"), tool.getAttribute("title")], [null, "In a new window"]);
});

test("the demo", async () => {
  await checkDemo(demo, () => {
    const { page, copy, look, tools } = open({ stands: true });
    return { page, copy, look, use: () => page.click(tools[1]!) };
  });
  const { page, copy, isOpen } = open();
  if (typeof demo.play === "function") await demo.play(copy, { wait: async () => {} });
  page.frames(10);
  assert.ok(!isOpen(), "the other one does not come over the page by itself");
});
