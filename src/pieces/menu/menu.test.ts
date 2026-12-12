import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { contrast } from "../../../test/support/contrast.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { accents } from "../../tokens/accents.ts";
import { looks } from "../../tokens/looks.ts";
import { demo } from "./demo.ts";
import { mountMenus } from "./inside.ts";
import { menuMarkup } from "./markup.ts";
import { events, mount } from "./menu.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (values: object): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};

const PITCH = 40; // a row

/** A button, the menu with its own markup, and another button after it. No page has a layout here, so this says where things are. */
function open(values: object = {}, page: Page = fakePage()) {
  const [root] = page.read(markup(values)) as [Item];
  const [before, after] = page.read("<button>Before</button><button>After</button>") as [Item, Item];
  page.body.append(before, root, after);
  const opener = root.querySelector(".xpui-menu__opener")!;
  const panel = root.querySelector(".xpui-menu__panel")!;
  const list = root.querySelector(".xpui-menu__list")!;
  const items = root.querySelectorAll(".xpui-menu__item");
  opener.box = { left: 400, top: 300, width: 100, height: 38 };
  panel.box = { left: 400, top: 341, width: 196, height: items.length * PITCH };
  list.box = { ...panel.box };
  items.forEach((item, i) => (item.box = { left: 0, top: i * PITCH, width: 196, height: PITCH }));
  const copy = mount(asRoot(root));
  const told: string[] = [];
  // heard from above, as a page does that has many
  page.body.addEventListener(events.toggle, (({ detail, target }: CustomEvent) => target === root && told.push(detail.open ? "open" : detail.reason)) as never);
  page.body.addEventListener(events.choose, (({ detail, target }: CustomEvent) => target === root && told.push(`chose ${detail.value}`)) as never);
  const number = (name: string): number => Number((root.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-opener-${name}`).replace("px", ""));
  const near = (): number => items.findIndex((item) => item.hasAttribute("data-xpui-near"));
  return {
    page, root, opener, panel, items, before, after, copy, told, number, near,
    /** The number of the choice that has the focus. */
    at: () => items.indexOf(page.active!),
    onChoice: (i: number) => ({ clientX: 450, clientY: 341 + i * PITCH + 20 }),
    settle: () => page.frames(120),
    isShown: () => panel.matches(":popover-open"),
    look: () => [number("open"), opener.getAttribute("aria-expanded"), root.getAttribute("data-xpui-at"), panel.getAttribute("popover"), panel.matches(":popover-open"), near(), root.querySelectorAll("[data-xpui-chosen]").length],
  };
}

test("a press opens it and takes the focus to the menu, with nothing lit; a second press closes it", () => {
  const { page, opener, panel, told, settle, isShown, near, look } = open();
  page.click(opener);
  assert.deepEqual([isShown(), page.active, near()], [true, panel, -1]);
  settle();
  page.click(opener);
  assert.equal(page.active, opener);
  settle();
  assert.deepEqual(look(), open().look());
  assert.deepEqual([told, page.waiting()], [["open", "opener"], 0]);
});

test("it opens as the mouse goes down, and the rest of that press leaves it open", () => {
  const { page, opener, isShown, told } = open();
  page.pointer("pointerdown", opener);
  assert.ok(isShown());
  page.pointer("pointerup", opener, { buttons: 0 });
  opener.dispatchEvent(Object.assign(new Event("click", { bubbles: true }), { detail: 1 }));
  assert.deepEqual([isShown(), told], [true, ["open"]]);
  page.pointer("pointerdown", opener, { button: 2 });
  assert.deepEqual(told, ["open"], "the other button of the mouse does nothing");
});

/** What a screen reader gets of it: everything that is not hidden from it. */
const read = (item: Item): string => (item.hasAttribute("aria-hidden") ? "" : item.nodes.map((node) => (typeof node === "string" ? node : read(node))).join(""));

test("what it says it is, before and after the script has come", () => {
  for (const values of [{}, { stands: true }, { holds: "links" }]) {
    const stands = "stands" in values;
    const page = fakePage();
    const [root] = page.read(markup(values)) as [Item];
    page.body.append(root);
    const [opener, panel] = [root.querySelector(".xpui-menu__opener")!, root.querySelector(".xpui-menu__panel")!];
    const says = () => ({
      ...Object.fromEntries(["type", "aria-haspopup", "aria-expanded", "popovertarget"].map((name) => [name, opener.getAttribute(name)])),
      controls: page.document.getElementById(opener.getAttribute("aria-controls")!) === panel, role: panel.getAttribute("role"), called: panel.getAttribute("aria-label"), tabindex: panel.getAttribute("tabindex"),
      choices: root.querySelectorAll(".xpui-menu__item").map((item) => [item.localName, item.getAttribute("type") ?? item.getAttribute("href"), item.getAttribute("role"), read(item), item.getAttribute("aria-keyshortcuts")]),
    });
    const written = says();
    const isLinks = "holds" in values;
    assert.deepEqual(written, {
      type: "button", "aria-haspopup": "menu", "aria-expanded": String(stands), popovertarget: stands ? null : panel.id,
      controls: true, role: "menu", called: isLinks ? "Go to" : "Options for Brand guide.pdf", tabindex: "-1",
      choices: isLinks
        ? [["a", "#files", "menuitem", "Files", null], ["a", "#people", "menuitem", "People", null], ["a", "#settings", "menuitem", "Settings", null]]
        : [["button", "button", "menuitem", "Rename", "F2"], ["button", "button", "menuitem", "Duplicate", null], ["button", "button", "menuitem", "Move to folder", null], ["button", "button", "menuitem", "Delete", "Delete"]],
    });
    mount(asRoot(root));
    assert.deepEqual(says(), { ...written, popovertarget: null });
    assert.equal(opener.getAttribute("data-xpui-held"), "false", "its button is mounted");
    assert.ok(opener.matches(".xpui-opener") && opener.parentNode === root, "the shared stylesheet finds it there");
    assert.deepEqual(page.stops().map((at) => at.localName), ["button"], "Tab goes past the choices");
    for (const drawn of root.querySelectorAll("svg")) assert.equal(drawn.getAttribute("aria-hidden"), "true");
  }
});

test("while a press slides the focus stays on the button, and goes into the menu when that press is over", () => {
  const { page, opener, panel, near, onChoice, items } = open();
  opener.focus();
  page.pointer("pointerdown", opener, { clientX: 450, clientY: 320 });
  page.pointer("pointermove", opener, onChoice(1));
  assert.deepEqual([near(), page.active], [1, opener], "or the ring of a key that was pressed before would come along");
  page.pointer("pointermove", opener, { clientX: 450, clientY: 320 });
  page.pointer("pointerup", opener, { clientX: 450, clientY: 320, buttons: 0 });
  opener.dispatchEvent(Object.assign(new Event("click", { bubbles: true }), { detail: 1 }));
  assert.deepEqual([near(), page.active], [-1, panel]);
  page.press("ArrowDown");
  assert.equal(page.active, items[0]);
});

test("a second finger, another pointer and a menu that has scrolled", () => {
  const { page, root, opener, told, near, onChoice, isShown } = open();
  page.pointer("pointerdown", opener, { isPrimary: false });
  assert.ok(!isShown());
  page.pointer("pointerdown", opener, { clientX: 450, clientY: 320 });
  page.pointer("pointermove", opener, { ...onChoice(2), pointerId: 9 });
  page.pointer("pointerup", opener, { ...onChoice(2), pointerId: 9 });
  assert.deepEqual([near(), told], [-1, ["open"]]);
  root.querySelector(".xpui-menu__list")!.scrollTop = PITCH;
  page.pointer("pointermove", opener, onChoice(1));
  assert.equal(near(), 2);
  page.pointer("pointermove", opener, { clientX: 600, clientY: 361 });
  assert.equal(near(), 1, "a little beside it still counts");
  page.pointer("pointermove", opener, { clientX: 640, clientY: 361 });
  assert.equal(near(), -1);
  page.pointer("pointercancel", opener);
  page.pointer("pointermove", opener, onChoice(3));
  assert.deepEqual([near(), isShown()], [-1, true], "that press is over");
});

test("a held key chooses once, and one that an input method or somebody else has is left alone", () => {
  const { page, opener, at, told, panel } = open();
  opener.focus();
  assert.ok(page.press("Enter", { repeat: true }).defaultPrevented);
  page.press("ArrowDown");
  page.press("ArrowDown", { isComposing: true });
  page.press("ArrowDown", { ctrlKey: true });
  page.press("F2", { repeat: true });
  page.press(" ", { repeat: true });
  assert.deepEqual([at(), told], [0, ["open"]]);
  const taken = new AbortController();
  panel.addEventListener("keydown", ((event: Event) => event.preventDefault()) as never, { signal: taken.signal });
  page.press("ArrowDown");
  taken.abort();
  assert.equal(at(), 0);
  opener.dispatchEvent(new Event("keydown", { bubbles: true })); // a browser that fills in a field sends one without a key
});

test("the chosen one stays marked while the menu goes", () => {
  for (const side of ["below", "above"]) {
    const { page, opener, items, settle } = open({ side });
    page.click(opener);
    page.click(items[1]!);
    assert.deepEqual(items.map((item) => item.hasAttribute("data-xpui-chosen")), [false, true, false, false]);
    page.click(opener);
    assert.ok(!items[1]!.hasAttribute("data-xpui-chosen"), "opened again on its way, nothing is chosen");
    page.click(items[2]!);
    settle();
    assert.ok(!items[2]!.hasAttribute("data-xpui-chosen"));
  }
});

test("written for another piece it stands on the side it opens to, and lives as long as that piece", () => {
  const page = fakePage();
  const words = { label: "Options", name: "Options", items: [{ label: "Rename", value: "rename" }, { label: "Delete", value: "delete", takesAway: true }] };
  const [around] = page.read(`<div>${menuMarkup({ ...words, className: "theirs", id: "file", side: "above", align: "end", stands: true })}${menuMarkup(words)}</div>`) as [Item];
  page.body.append(around);
  const [standing, other] = around.querySelectorAll(".xpui-menu") as [Item, Item];
  const says = (item: Item) => ["class", "data-xpui-side", "data-xpui-align", "data-xpui-stands", "data-xpui-at"].map((name) => item.getAttribute(name));
  assert.deepEqual([says(standing), says(other)], [["xpui-menu theirs", "above", "end", "true", "above"], ["xpui-menu", null, null, null, null]]);
  assert.equal(standing.querySelector(".xpui-menu__panel")!.id, "file");
  assert.deepEqual(standing.querySelectorAll(".xpui-menu__item").map((item) => item.hasAttribute("data-xpui-takes-away")), [false, true]);
  const life = new AbortController();
  mountMenus(asRoot(around), life.signal);
  const [opener, panel] = [other.querySelector(".xpui-menu__opener")!, other.querySelector(".xpui-menu__panel")!];
  page.click(opener);
  assert.ok(panel.matches(":popover-open"));
  life.abort();
  page.click(opener);
  assert.ok(!panel.matches(":popover-open"));
});

test("a finger that scrolls lights nothing, and one that rests or taps does", () => {
  const { page, opener, items, near, told } = open();
  page.click(opener, "touch");
  const press = (type: string): void => page.pointer(type, items[1]!, { pointerType: "touch" });
  press("pointerdown");
  mock.timers.tick(40);
  press("pointercancel");
  mock.timers.tick(1000);
  assert.equal(near(), -1);
  press("pointerdown");
  mock.timers.tick(70);
  assert.equal(near(), 1);
  press("pointercancel");
  assert.equal(near(), -1);
  page.click(items[1]!, "touch");
  assert.deepEqual(told, ["open", "chosen", "chose duplicate"]);
});

test("a script lights a choice only while it is open", () => {
  const { copy, near, told } = open();
  copy.point("move");
  assert.equal(near(), -1);
  copy.open();
  assert.ok(copy.isOpen);
  copy.point("move");
  assert.equal(near(), 2);
  copy.close();
  assert.deepEqual([near(), copy.isOpen, told], [-1, false, ["open", "call"]]);
});

test("press, slide, let go chooses in one movement", () => {
  const { page, opener, told, near, onChoice, settle, look } = open();
  page.pointer("pointerdown", opener, { clientX: 450, clientY: 320 });
  page.pointer("pointermove", opener, { clientX: 452, clientY: 323 });
  assert.equal(near(), -1, "a hand is never quite still");
  page.pointer("pointermove", opener, onChoice(0));
  page.pointer("pointermove", opener, onChoice(2));
  assert.equal(near(), 2);
  page.pointer("pointerup", opener, { ...onChoice(2), buttons: 0 });
  assert.deepEqual(told, ["open", "chosen", "chose move"]);
  assert.equal(page.active, opener);
  settle();
  assert.deepEqual(look(), open().look());
});

test("let go beside it closes it and chooses nothing; let go on its button or on one that is off leaves it open", () => {
  const press = (to: (menu: ReturnType<typeof open>) => [Item, object], values = {}) => {
    const menu = open(values);
    menu.page.pointer("pointerdown", menu.opener, { clientX: 450, clientY: 320 });
    const [on, at] = to(menu);
    menu.page.pointer("pointermove", on, at);
    menu.page.pointer("pointerup", on, { ...at, buttons: 0 });
    return menu.told;
  };
  assert.deepEqual(press(({ after }) => [after, { clientX: 900, clientY: 600 }]), ["open", "outside"]);
  assert.deepEqual(press(({ opener }) => [opener, { clientX: 480, clientY: 330 }]), ["open"]);
  assert.deepEqual(press(({ items, onChoice }) => [items[3]!, onChoice(3)], { holds: "order" }), ["open"]);
});

test("a finger that only passes over the button opens nothing; one that rests on it opens it, and slides to a choice", () => {
  const { page, opener, told, onChoice, isShown } = open();
  const touch = { pointerType: "touch" };
  page.pointer("pointerdown", opener, { ...touch, clientX: 450, clientY: 320 });
  mock.timers.tick(90);
  page.pointer("pointercancel", opener, touch); // the browser scrolls the page with it
  mock.timers.tick(1000);
  assert.ok(!isShown());

  page.pointer("pointerdown", opener, { ...touch, clientX: 450, clientY: 320 });
  mock.timers.tick(170);
  assert.ok(isShown());
  page.pointer("pointermove", opener, { ...touch, ...onChoice(1) });
  page.pointer("pointerup", opener, { ...touch, ...onChoice(1) });
  assert.deepEqual(told, ["open", "chosen", "chose duplicate"]);

  page.click(opener, "touch");
  assert.deepEqual(told.slice(3), ["open"], "a short tap opens it as well");
});

test("by keyboard: Enter, Space and both arrows open it, with the first or the last choice lit", () => {
  for (const [key, first] of [["Enter", 0], [" ", 0], ["ArrowDown", 0], ["ArrowUp", 3]] as const) {
    const { page, opener, at, near, number } = open();
    opener.focus();
    page.press(key);
    assert.deepEqual([at(), near(), number("open")], [first, first, 1], `${key}: it stands at once`);
  }
});

test("arrows go round, Home and End to the ends, a letter to the next choice that begins so", () => {
  const { page, opener, at } = open();
  opener.focus();
  page.press("Enter");
  const go = (key: string): number => (page.press(key), at());
  assert.deepEqual(["ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowUp", "Home", "End"].map(go), [1, 2, 3, 0, 3, 0, 3]);
  assert.equal(go("d"), 1, "Duplicate");
  assert.equal(go("d"), 3, "the same letter goes on to Delete");
  mock.timers.tick(700);
  assert.equal(go("d"), 1);
  assert.equal(go("e"), 3, "letters typed together are one word");
  mock.timers.tick(700);
  assert.equal(go("x"), 3, "nothing begins so");
});

test("Enter and Space choose, and the focus is back on the button before the page hears of it", () => {
  for (const key of ["Enter", " "]) {
    const { page, root, opener, told } = open();
    let was: Item | undefined;
    root.addEventListener(events.choose, (() => (was = page.active)) as never);
    opener.focus();
    page.press("ArrowDown");
    page.press("ArrowDown");
    page.press(key);
    assert.deepEqual(told, ["open", "chosen", "chose duplicate"]);
    assert.equal(was, opener);
  }
});

test("Escape brings the focus back; Tab closes it and goes on; a press beside it closes it", () => {
  const { page, opener, after, told } = open();
  opener.focus();
  page.press("Enter");
  assert.ok(page.press("Escape").defaultPrevented);
  assert.equal(page.active, opener);
  page.press("Enter");
  page.press("Tab");
  assert.equal(page.active, after);
  page.click(opener);
  page.click(after);
  assert.equal(page.active, after);
  assert.deepEqual(told, ["open", "escape", "open", "left", "open", "outside"]);
});

test("the key a choice names chooses it, open or not, and only while the focus is here", () => {
  const { page, opener, after, told } = open();
  opener.focus();
  page.press("F2");
  page.press("F2", { ctrlKey: true });
  page.press("Enter");
  page.press("Delete");
  after.focus();
  page.press("F2");
  assert.deepEqual(told, ["chose rename", "open", "chosen", "chose delete"]);
});

test("one that is off can be reached, says so, and is not chosen", () => {
  const { page, opener, items, at, told } = open({ holds: "order" });
  opener.focus();
  page.press("ArrowUp");
  assert.equal(at(), 3);
  let heard = 0;
  page.document.addEventListener("click", (() => heard++) as never);
  page.press("Enter");
  page.press(" ");
  page.click(items[3]!);
  assert.deepEqual([told, heard], [["open"], 0]);
});

test("a link closes it and says so, also when the page keeps the link from leaving; in a new tab it stays open", () => {
  for (const keeps of [false, true]) {
    const { page, opener, items, told } = open({ holds: "links" });
    if (keeps) page.document.addEventListener("click", ((event: Event) => event.preventDefault()) as never, { capture: true });
    page.click(opener);
    page.click(items[1]!.querySelector(".xpui-menu__label")!);
    assert.deepEqual(told, ["open", "chosen", "chose people"]);
    assert.equal(page.active, opener);
    page.click(opener);
    items[0]!.dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), { ctrlKey: true }));
    assert.equal(told.length, 4);
  }
});

test("open, close and open again while it still moves: it stays, and a press is never held up by the movement", () => {
  const { page, opener, items, settle, isShown, number, told } = open();
  page.click(opener);
  page.frames(3);
  page.click(items[0]!);
  assert.deepEqual(told, ["open", "chosen", "chose rename"]);
  page.frames(2);
  page.click(items[1]!);
  assert.equal(told.length, 3, "one that folds back takes no second choice");
  page.click(opener);
  settle();
  assert.deepEqual([isShown(), number("open")], [true, 1]);
});

test("pointing lights a choice and takes the focus along; leaving lets go of both", () => {
  const { page, opener, panel, items, near, at, onChoice } = open();
  page.click(opener);
  page.pointer("pointermove", items[1]!, onChoice(1));
  assert.deepEqual([near(), at()], [1, 1]);
  // the line before the last one: half of the room around it belongs to each
  items[3]!.box.top += 13;
  page.pointer("pointermove", panel, { clientX: 450, clientY: 341 + 3 * PITCH + 5 });
  assert.equal(near(), 2);
  page.pointer("pointermove", panel, { clientX: 450, clientY: 341 + 3 * PITCH + 8 });
  assert.equal(near(), 3);
  page.pointer("pointerleave", panel);
  assert.deepEqual([near(), page.active], [-1, panel]);
});

test("the stylesheet hears on which side it stands and where its button is", () => {
  const cases = [
    [{}, { left: 400, top: 300 }, ["below", 0, 96]],
    [{ align: "end" }, { left: 400, top: 300 }, ["below", 96, 0]],
    [{}, { left: 400, top: 740 }, ["above", 0, 96]],
    [{}, { left: 880, top: 300 }, ["below", 96, 0]], // no room for its left edges: the right ones
    [{}, { left: 900, top: 300 }, ["below", 104, -8]],
  ] as const;
  for (const [values, at, is] of cases) {
    const { page, root, opener, number } = open(values);
    Object.assign(opener.box, at);
    page.click(opener);
    assert.deepEqual([root.getAttribute("data-xpui-at"), number("left"), number("right")], is);
  }
});

test("one that stands open takes no focus, and is gone into by keyboard", () => {
  const { page, opener, panel, before, at, told, settle, look } = open({ stands: true });
  assert.deepEqual([panel.getAttribute("popover"), page.active], [null, undefined]);
  page.click(before);
  page.press("Escape");
  page.press("Tab");
  assert.equal(page.active, opener);
  page.press("Enter");
  assert.equal(at(), 0, "Enter goes in");
  assert.deepEqual(told, []);
  page.press("ArrowDown");
  page.press("Enter");
  assert.equal(page.active, opener);
  settle();
  assert.deepEqual(look(), [0, "false", null, null, false, -1, 0], "it folds in its own place");
  page.click(opener);
  assert.ok(panel.matches(":popover-open"), "opened by a press it is over the page");
  page.press("Escape");
  settle();
  assert.equal(panel.getAttribute("popover"), null);
  assert.deepEqual(told, ["chosen", "chose duplicate", "open", "escape"]);
});

test("two copies of one markup keep their own ids, and only one is open at a time", () => {
  const first = open();
  const second = open({}, first.page);
  assert.notEqual(first.panel.id, second.panel.id);
  first.page.click(first.opener);
  first.page.click(second.opener);
  first.settle();
  assert.deepEqual([first.isShown(), second.isShown()], [false, true]);
});

test("asked for less movement it still fades, and goes", () => {
  const page = fakePage();
  page.prefersReduced(true);
  const { opener, isShown, number, settle } = open({}, page);
  page.click(opener);
  page.frames(3);
  assert.ok(isShown() && number("open") > 0 && number("open") < 1);
  settle();
  assert.deepEqual([number("open"), page.waiting()], [1, 0]);
  page.click(opener);
  settle();
  assert.deepEqual([isShown(), page.waiting()], [false, 0]);
});

test("destroy, also while it is open or on its way, puts the markup back and leaves nothing running", () => {
  for (const values of [{}, { stands: true }]) {
    for (const frames of [undefined, 0, 4, 200]) {
      const { page, root, opener, panel, items, copy } = open(values);
      const inline = (of: Item): string[] => [...(of.style as unknown as { properties: Map<string, string> }).properties.keys()];
      if (frames !== undefined) {
        if (copy.isOpen) page.click(opener), page.frames(200);
        page.pointer("pointerdown", opener);
        page.frames(frames);
      }
      copy.destroy();
      mock.timers.tick(3000);
      page.frames(3);
      const fresh = page.read(markup(values))[0]!;
      for (const part of ["", ".xpui-menu__opener", ".xpui-menu__panel", ".xpui-menu__item"]) {
        const [now, then] = [part ? root.querySelector(part)! : root, part ? fresh.querySelector(part)! : fresh];
        for (const name of ["id", "popover", "popovertarget", "tabindex", "aria-expanded", "aria-controls", "data-xpui-at", "data-xpui-near"]) assert.equal(now.getAttribute(name), then.getAttribute(name), `${part} ${name}`);
      }
      assert.deepEqual([inline(root), inline(panel), ...items.map(inline), page.waiting(), page.watching.size], [[], [], ...items.map(() => []), 0, 0]);
      copy.open();
      copy.point("rename");
      copy.close();
      page.click(opener);
      assert.ok(!panel.matches(":popover-open"));
      assert.deepEqual([...page.document.listeners, ...root.listeners, ...opener.listeners, ...panel.listeners].filter(({ type }) => !type.startsWith("xpui-menu-")), []);
    }
  }
});

test("the words on the colour of trouble can be read with every accent, on both grounds", () => {
  const halves = (value: string): string[] => value.match(/#[0-9a-f]{6}/gi)!;
  const fill = halves(looks.library.tokens.trouble);
  for (const [name, accent] of Object.entries(accents)) {
    halves(accent["on-accent"]).forEach((words, ground) => assert.ok(contrast(words, fill[ground]!) >= 4.5, `${name}: ${contrast(words, fill[ground]!).toFixed(2)}`));
  }
});

test("the demo folds the standing one in its place, and ends at rest", async () => {
  await checkDemo(demo, () => {
    const { page, copy, look, items } = open({ stands: true });
    return { page, copy, look, use: () => page.click(items[0]!) };
  });
  const { page, copy, isShown } = open();
  if (typeof demo.play === "function") await demo.play(copy, { wait: async () => {} });
  page.frames(10);
  assert.ok(!isShown(), "the other one does not open over the page by itself");
});
