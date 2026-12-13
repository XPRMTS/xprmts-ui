import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { rootAttributes } from "../../core/root.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { demo } from "./demo.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { createLayer } from "../../behaviours/dismiss.ts";
import { attributes, html } from "../../core/index.ts";
import { mountPopovers } from "./inside.ts";
import { popoverMarkup } from "./markup.ts";
import { piece } from "./piece.ts";
import { events, mount } from "./popover.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (values: object): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};

/** What a screen reader gets of it: everything that is not hidden from it. */
const read = (item: Item): string => (item.hasAttribute("aria-hidden") ? "" : item.nodes.map((node) => (typeof node === "string" ? node : read(node))).join(""));
/** Only one of the button's words is ever to be seen, and only that one is its name: the state's own, else the label. */
function nameOf(button: Item): string {
  const words = button.querySelector(".xpui-button__words")!;
  const state = button.getAttribute("data-xpui-state");
  const rest = button.querySelector(".xpui-button__slice")!;
  return read((state && words.querySelector(`.xpui-button__${state}`)) || words.querySelector(".xpui-button__label")!) + read(rest);
}

/** A button, the popover with its own markup, and another button after it. */
function open(values: object = {}, page: Page = fakePage()) {
  const [root] = page.read(markup(values)) as [Item];
  const [before, after] = page.read("<button>Before</button><button>After</button>") as [Item, Item];
  page.body.append(before, root, after);
  const opener = root.querySelector(".xpui-popover__opener")!;
  const panel = root.querySelector(".xpui-popover__panel")!;
  opener.box = { left: 400, top: 300, width: 92, height: 44 };
  panel.box = { left: 400, top: 347, width: 316, height: 130 };
  const copy = mount(asRoot(root));
  const told: (boolean | string)[][] = [];
  // heard from above, as a page does that has many
  page.body.addEventListener(events.toggle, (({ detail, target }: CustomEvent) => target === root && told.push(detail.open ? [true] : [false, detail.reason])) as never);
  const number = (name: string): number => Number((root.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-opener-${name}`).replace("px", ""));
  return {
    page, root, opener, panel, before, after, copy, told, number,
    settle: () => page.frames(120),
    isShown: () => panel.matches(":popover-open"),
    says: () => [opener.getAttribute("aria-expanded"), root.getAttribute("data-xpui-at")],
    look: () => [number("open"), opener.getAttribute("aria-expanded"), root.getAttribute("data-xpui-at"), panel.getAttribute("popover"), panel.matches(":popover-open")],
  };
}

// first, and without printing an element: a failing test prints what it compared, and that must not be the whole page
test("an element of the fake page shows its name and nothing else", () => {
  const { page, root, opener } = open();
  for (const item of [root, opener, page.document, page.window]) assert.equal(Object.keys(item).join(), "is");
  assert.notEqual(root.is, opener.is);
});

test("a comparison of two elements that fails says so in a few words", () => {
  const { root, opener } = open();
  for (const compare of [() => assert.equal(opener, root), () => assert.deepEqual([opener], [root]), () => assert.equal(undefined, root)]) {
    assert.throws(compare, ({ message }: Error) => message.length < 600 && message.includes(root.is));
  }
});

test("events that set each other off, and an element put inside itself, end with an error at once", () => {
  const { page, before, after, root, opener } = open();
  before.addEventListener("ping", (() => after.dispatchEvent(new Event("ping"))) as never);
  after.addEventListener("ping", (() => before.dispatchEvent(new Event("ping"))) as never);
  assert.throws(() => before.dispatchEvent(new Event("ping")), /set each other off/);
  assert.equal(page.nested, 0);
  assert.throws(() => opener.append(root), /inside itself/);
});

test("a press opens it and takes the focus to the panel; a second press closes it and brings the focus back", () => {
  const { page, opener, panel, told, settle, isShown, says, number } = open();
  page.click(opener);
  assert.ok(isShown());
  assert.equal(page.active, panel);
  settle();
  assert.deepEqual([number("open"), ...says()], [1, "true", "below"]);
  page.click(opener);
  assert.deepEqual([says()[0], page.active], ["false", opener]);
  assert.ok(isShown(), "it stays until its movement is over");
  settle();
  assert.deepEqual([isShown(), ...says(), page.waiting()], [false, "false", null, 0]);
  assert.deepEqual(told, [[true], [false, "opener"]]);
});

test("by keyboard the focus goes to the first thing inside, Tab walks through, on to what follows, and closes it", () => {
  for (const key of ["Enter", " "]) {
    const { page, opener, panel, after, told, settle, isShown } = open();
    opener.focus();
    page.press(key);
    const [first, second] = [panel.querySelector("input"), panel.querySelector("button")];
    assert.equal(page.active, first);
    page.press("Tab");
    assert.equal(page.active, second);
    assert.ok(isShown());
    page.press("Tab");
    assert.equal(page.active, after, "the focus goes on, and is not taken back");
    settle();
    assert.ok(!isShown());
    assert.deepEqual(told, [[true], [false, "left"]]);
  }
});

test("Tab on its button goes into an open panel and never past it, and Shift+Tab comes back to the button", () => {
  const { page, opener, panel, before, settle, isShown } = open();
  page.click(opener);
  opener.focus();
  assert.ok(isShown(), "its own button is not outside");
  page.press("Tab");
  assert.equal(page.active, panel.querySelector("input"));
  page.press("Tab", { shiftKey: true });
  assert.equal(page.active, opener);
  assert.ok(isShown());
  page.press("Tab", { shiftKey: true });
  assert.equal(page.active, before);
  settle();
  assert.ok(!isShown());
});

test("Escape closes it from anywhere and the focus comes back; a press beside it closes it too", () => {
  const { page, opener, after, told, settle, isShown } = open();
  opener.focus();
  page.press("Enter");
  page.press("Tab");
  assert.ok(page.press("Escape").defaultPrevented);
  assert.equal(page.active, opener);
  settle();
  assert.ok(!isShown());
  page.press("Enter");
  page.click(after);
  assert.equal(page.active, after);
  assert.deepEqual(told, [[true], [false, "escape"], [true], [false, "outside"]]);
});

test("open, close and open again while it still moves: it stays, and the late end takes nothing away", () => {
  const { page, opener, settle, isShown, number, says } = open();
  page.click(opener);
  page.frames(4);
  const high = number("open");
  assert.ok(high > 0 && high < 1);
  page.click(opener);
  page.frames(2);
  page.click(opener);
  settle();
  assert.deepEqual([isShown(), number("open"), ...says()], [true, 1, "true", "below"]);
  // opened and closed before a single frame was drawn
  page.click(opener);
  settle();
  page.click(opener);
  page.click(opener);
  settle();
  assert.deepEqual([isShown(), ...says(), page.waiting()], [false, "false", null, 0]);
});

test("a press on a link inside closes it and says so, also when the page keeps the link from leaving", () => {
  for (const keeps of [false, true]) {
    const { page, opener, panel, told, isShown } = open({ holds: "words" });
    const [link] = page.read(`<a href="#people"><span>People</span></a>`) as [Item];
    panel.querySelector(".xpui-popover__body")!.append(link);
    if (keeps) page.document.addEventListener("click", ((event: Event) => event.preventDefault()) as never, { capture: true });
    page.click(opener);
    page.click(link.querySelector("span")!);
    assert.deepEqual(told, [[true], [false, "inside"]]);
    assert.equal(page.active, opener);
    page.click(opener);
    page.click(panel.querySelector("[data-xpui-close]")!);
    assert.equal(told.length, 4);
    page.click(opener);
    for (const key of ["ctrlKey", "metaKey", "shiftKey"]) link.dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), { [key]: true }));
    page.click(panel.querySelector(".xpui-popover__title")!);
    assert.deepEqual([told.length, isShown()], [5, true], "a link in a new tab leaves it open, and so does a press on the words");
  }
});

test("Copy copies the value and says so; when it may not, the value is selected", async () => {
  const { page, opener, panel } = open();
  const [copy, value, said] = [".xpui-popover__copy", ".xpui-popover__value", ".xpui-popover__said"].map((part) => panel.querySelector(part)!) as [Item, Item, Item];
  const passed = async () => {
    for (let i = 0; i < 2; i++) {
      await new Promise(setImmediate);
      page.frames(60); // the second sheet is out, and the button says it
    }
  };
  page.click(opener);
  page.click(copy);
  await passed();
  assert.deepEqual([page.clipboard.text, copy.getAttribute("data-xpui-state"), said.textContent], ["relaunch.example", "done", "Copied"]);
  mock.timers.tick(2000);
  page.clipboard.refuses = true;
  page.click(copy);
  await passed();
  assert.deepEqual([copy.getAttribute("data-xpui-state"), page.selected, page.active, said.textContent], ["failed", value, value, "Not copied. The link is selected, so you can copy it yourself."]);
});

test("what it says it is, before and after the script has come", () => {
  for (const stands of [false, true]) {
    const page = fakePage();
    const [root] = page.read(markup({ stands })) as [Item];
    page.body.append(root);
    const [opener, panel] = [root.querySelector(".xpui-popover__opener")!, root.querySelector(".xpui-popover__panel")!];
    const says = () => ({
      ...Object.fromEntries(["type", "aria-haspopup", "aria-expanded", "popovertarget"].map((name) => [name, opener.getAttribute(name)])),
      name: nameOf(opener), controls: page.document.getElementById(opener.getAttribute("aria-controls")!) === panel,
      role: panel.getAttribute("role"), called: page.document.getElementById(panel.getAttribute("aria-labelledby")!)!.textContent, tabindex: panel.getAttribute("tabindex"),
    });
    const written = says();
    assert.deepEqual(written, {
      type: "button", "aria-haspopup": "dialog", "aria-expanded": String(stands), popovertarget: stands ? null : panel.id,
      name: "Share", controls: true, role: "dialog", called: "Share this project", tabindex: "-1",
    });
    mount(asRoot(root));
    assert.deepEqual(says(), { ...written, popovertarget: null }, "the browser no longer opens it as well");
    assert.equal(opener.getAttribute("data-xpui-held"), "false", "its button is mounted");
    assert.ok(opener.matches(".xpui-opener") && opener.parentNode === root, "the shared stylesheet finds it there");
    for (const drawn of root.querySelectorAll("svg")) assert.ok(drawn.closest('[aria-hidden="true"]'));
  }
});

test("the button that copies has one name at a time, and a screen reader's line goes when the button takes it back", async () => {
  const { page, opener, panel, copy: popover } = open();
  const [copy, value, said] = [".xpui-popover__copy", ".xpui-popover__value", ".xpui-popover__said"].map((part) => panel.querySelector(part)!) as [Item, Item, Item];
  const now = () => [copy.getAttribute("data-xpui-state"), nameOf(copy), said.textContent];
  const passed = async () => {
    for (let i = 0; i < 2; i++) {
      await new Promise(setImmediate);
      page.frames(60);
    }
  };
  page.click(opener);
  assert.deepEqual([value.getAttribute("aria-label"), said.getAttribute("role"), ...now()], ["Link", "status", null, "Copy", ""]);
  value.focus();
  assert.equal(page.selected, value);
  page.click(copy);
  assert.deepEqual(now(), [null, "Copy", ""], "it says nothing before it is true");
  await passed();
  assert.deepEqual(now(), ["done", "Copied", "Copied"]);
  mock.timers.tick(10_000);
  assert.deepEqual(now(), [null, "Copy", ""]);
  page.clipboard.refuses = true;
  page.click(copy);
  await passed();
  assert.deepEqual(now(), ["failed", "Failed", "Not copied. The link is selected, so you can copy it yourself."]);
  mock.timers.tick(5000);
  page.frames(60);
  assert.deepEqual(now(), [null, "Copy", ""], "and later it is itself again");
  page.clipboard.refuses = false;
  page.click(copy);
  popover.destroy();
  await passed();
  assert.equal(said.textContent, "", "what comes back late says nothing any more");
  const other = open();
  other.page.click(other.opener);
  other.page.click(other.panel.querySelector(".xpui-popover__copy")!);
  await passed();
  other.copy.destroy();
  assert.equal(other.panel.querySelector(".xpui-popover__said")!.textContent, "");
});

test("it is gone as soon as nothing of it is left to see, and is never higher than 480 px", () => {
  const { page, opener, panel, isShown } = open();
  opener.box.top = 100;
  page.click(opener);
  page.frames(200);
  // the panel is 130 px high in here, and 40 of them are what scrolls
  assert.equal((panel.querySelector(".xpui-popover__body")!.style as unknown as CSSStyleDeclaration).maxHeight, `${480 - 130 + 40}px`);
  page.click(opener);
  let frames = 0;
  while (isShown() && frames < 200) page.frames(1), frames++;
  assert.ok(frames * 16 < 230, `${frames * 16} ms`);
});

test("a control that closes it can open something else, which stays", () => {
  const { page, opener, panel, settle } = open({ holds: "words" });
  const [dialog] = page.read(`<div role="dialog" popover="manual"><button>Keep it</button></div>`) as [Item];
  page.body.append(dialog);
  const add = panel.querySelector("[data-xpui-close]")!;
  const asked: string[] = [];
  const layer = createLayer({ opener: asRoot(add), panel: asRoot(dialog), signal: new AbortController().signal }, { close: (reason) => asked.push(reason) });
  add.addEventListener("click", (() => (dialog.showPopover(), layer.open())) as never);
  page.click(opener);
  settle();
  page.click(add);
  settle();
  assert.deepEqual([asked, panel.matches(":popover-open"), page.active], [[], false, dialog.querySelector("button")]);
});

test("a control in a popover inside it closes that one alone", () => {
  for (const stands of [false, true]) {
    const outer = open({ holds: "words", stands });
    const inner = open({ holds: "words" }, outer.page);
    outer.panel.querySelector(".xpui-popover__body")!.append(inner.root);
    if (!stands) outer.page.click(outer.opener);
    outer.page.click(inner.opener);
    assert.deepEqual([outer.copy.isOpen, inner.copy.isOpen], [true, true]);
    outer.page.click(inner.panel.querySelector("[data-xpui-close]")!);
    assert.deepEqual([outer.copy.isOpen, inner.copy.isOpen], [true, false]);
  }
});

test("standing, a key that an input method is using does not close it, nor one that somebody else has taken", () => {
  const { page, panel, copy, opener, told } = open({ stands: true });
  panel.querySelector("input")!.focus();
  page.press("Escape", { isComposing: true });
  page.press("Escape", { keyCode: 229 });
  const keeps = (event: Event): void => event.preventDefault();
  panel.addEventListener("keydown", keeps as never);
  page.press("Escape");
  assert.ok(copy.isOpen);
  copy.close();
  copy.close();
  assert.equal(page.active, opener, "closed by a script with the focus in it, the focus is on its button");
  const other = open({ stands: true });
  other.panel.querySelector("input")!.focus();
  assert.ok(other.page.press("Escape").defaultPrevented, "and nothing around it closes as well");
  assert.deepEqual([told, other.told, other.page.active], [[[false, "call"]], [[false, "escape"]], other.opener]);
});

// a popover can stand in the panel of another: what the outer one says about itself is not about the inner one
test("the stylesheet reaches only the button and the panel of the very root that says where it stands", () => {
  const css = readFileSync(join(import.meta.dirname, "popover.css"), "utf8").replace(/\/\*[^]*?\*\//g, "");
  const selectors = [...css.matchAll(/([^{};]+)\{/g)].flatMap(([, all]) => all!.split(/,(?![^(]*\))/)).map((one) => one.trim());
  const placed = selectors.filter((one) => /^\.xpui-popover(?:\[|:not\()[^ ]*[ ]+\S/.test(one));
  assert.ok(placed.length >= 2);
  for (const one of placed) assert.match(one, /^\S+ > \.xpui-popover__(?:opener|panel)/);
  for (const name of ["open", "left", "right"]) assert.match(css, new RegExp(`^\\.xpui-popover \\{[^}]*--xpui-opener-${name}:`), "and each root starts with values of its own");
});

test("written for another piece it stands on the side it opens to, and lives as long as that piece", () => {
  const page = fakePage();
  const words = { label: "Who?", title: "Only you", body: html`<a href="#who">Who</a>` };
  const [around] = page.read(`<div>${popoverMarkup({ ...words, className: "theirs", id: "who", side: "above", align: "end", stands: true })}${popoverMarkup(words)}</div>`) as [Item];
  page.body.append(around);
  const [standing, other] = around.querySelectorAll(".xpui-popover") as [Item, Item];
  assert.deepEqual(["class", "data-xpui-side", "data-xpui-align", "data-xpui-stands", "data-xpui-at"].map((name) => standing.getAttribute(name)), ["xpui-popover theirs", "above", "end", "true", "above"]);
  assert.deepEqual(["data-xpui-side", "data-xpui-align", "data-xpui-stands", "data-xpui-at"].map((name) => other.getAttribute(name)), [null, null, null, null]);
  assert.equal(standing.querySelector(".xpui-popover__panel")!.id, "who");
  const life = new AbortController();
  mountPopovers(asRoot(around), life.signal);
  const [opener, panel] = [other.querySelector(".xpui-popover__opener")!, other.querySelector(".xpui-popover__panel")!];
  page.click(opener);
  assert.ok(panel.matches(":popover-open"));
  life.abort();
  page.click(opener);
  assert.ok(!panel.matches(":popover-open"));
  assert.equal(opener.getAttribute("popovertarget"), panel.id, "and the browser can open it again");
});

test("the stylesheet hears on which side the panel stands and where its button is, also when it turns or shifts", () => {
  const cases = [
    [{}, { left: 400, top: 300 }, ["below", 0, 224]],
    [{ align: "end" }, { left: 400, top: 300 }, ["below", 224, 0]],
    [{ align: "center" }, { left: 400, top: 300 }, ["below", 112, 112]],
    [{}, { left: 900, top: 300 }, ["below", 224, 0]],
    [{}, { left: 0, top: 300 }, ["below", -8, 232]], // the button reaches past the panel
    [{}, { left: 400, top: 740 }, ["above", 0, 224]],
    [{ side: "above" }, { left: 400, top: 300 }, ["above", 0, 224]],
    [{ side: "above" }, { left: 400, top: 10 }, ["below", 0, 224]],
  ] as const;
  for (const [values, at, is] of cases) {
    const { page, root, opener, number } = open(values);
    Object.assign(opener.box, at);
    page.click(opener);
    assert.deepEqual([root.getAttribute("data-xpui-at"), number("left"), number("right")], is);
  }
});

test("one that stands open takes no focus, closes for nobody elsewhere, and is gone into by keyboard", () => {
  const { page, opener, panel, before, after, told, settle, says, root } = open({ stands: true });
  assert.deepEqual([...says(), panel.getAttribute("popover"), page.active], ["true", "below", null, undefined]);
  page.click(before);
  page.press("Escape");
  page.press("Tab");
  page.press("Enter");
  assert.equal(page.active, panel.querySelector("input"), "Enter goes in");
  assert.deepEqual(told, []);
  page.press("Escape");
  assert.equal(page.active, opener);
  settle();
  assert.deepEqual([...says(), panel.getAttribute("popover")], ["false", null, null], "it folds in its own place");

  page.click(opener);
  assert.ok(panel.matches(":popover-open"), "opened by a press it is over the page");
  assert.ok((root.style as unknown as CSSStyleDeclaration).height !== "", "and its room stays");
  settle();
  page.click(after);
  settle();
  assert.deepEqual([...says(), panel.getAttribute("popover"), (root.style as unknown as CSSStyleDeclaration).height], ["false", null, null, ""]);
  assert.deepEqual(told, [[false, "escape"], [true], [false, "outside"]]);
});

test("a script opens and closes one that stands open in its place, and leaves the focus alone", () => {
  const { page, copy, panel, after, settle, says, number } = open({ stands: true });
  after.focus();
  copy.close();
  settle();
  assert.deepEqual([...says(), copy.isOpen], ["false", null, false]);
  copy.open();
  settle();
  assert.deepEqual([...says(), copy.isOpen, panel.getAttribute("popover"), page.active], ["true", "below", true, null, after]);
  assert.deepEqual([number("left"), number("right")], [0, 224], "its corners are those of where it stands");
  assert.equal(open({ stands: true, side: "above" }).root.getAttribute("data-xpui-at"), "above");
});

test("two copies of one markup keep their own ids, and only one is open at a time", () => {
  const first = open();
  const second = open({}, first.page);
  assert.notEqual(first.panel.id, second.panel.id);
  for (const { opener, panel } of [first, second]) {
    assert.equal(opener.getAttribute("aria-controls"), panel.id);
    assert.equal(first.page.document.getElementById(panel.getAttribute("aria-labelledby")!)!.parentNode!.parentNode, panel);
  }
  first.page.click(first.opener);
  first.page.click(second.opener);
  first.settle();
  assert.deepEqual([first.isShown(), second.isShown(), first.told.at(-1)], [false, true, [false, "outside"]]);
  second.copy.close();
  first.settle();
  first.copy.open();
  second.copy.open();
  first.settle();
  assert.deepEqual([first.isShown(), second.isShown()], [false, true], "also when a script opens them");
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

test("Enter that is held down does not go on pressing what has the focus next", () => {
  const { page, opener, panel, told } = open({ holds: "words" });
  opener.focus();
  page.press("Enter");
  assert.equal(page.active, panel.querySelector("button"));
  assert.ok(page.press("Enter", { repeat: true }).defaultPrevented);
  const [area] = page.read("<textarea></textarea>") as [Item];
  panel.querySelector(".xpui-popover__body")!.append(area);
  area.focus();
  assert.ok(!page.press("Enter", { repeat: true }).defaultPrevented, "in a text it makes new lines");
  assert.deepEqual(told, [[true]]);
});

test("destroy, also while it is open or on its way, puts the markup back and leaves nothing running", () => {
  for (const values of [{}, { stands: true }]) {
    for (const frames of [undefined, 0, 4, 200, "folding"] as const) {
      const first = open(values); // ours is the second of two, so its ids are not the written ones
      const theirs = new Set(first.page.document.listeners);
      const { page, root, opener, panel, copy } = open(values, first.page);
      const inline = (of: Item): string[] => [...(of.style as unknown as { properties: Map<string, string> }).properties.keys()];
      if (frames !== undefined) {
        if (copy.isOpen) page.click(opener), page.frames(200);
        page.click(opener);
        page.frames(frames === "folding" ? 200 : frames);
        if (frames === "folding") page.click(opener), page.frames(4);
      }
      const told: Event[] = [];
      root.addEventListener(events.toggle, ((event: Event) => told.push(event)) as never);
      copy.destroy();
      page.frames(3);
      const fresh = page.read(markup(values))[0]!;
      for (const part of ["", ".xpui-popover__opener", ".xpui-popover__panel", ".xpui-popover__title"]) {
        const [now, then] = [part ? root.querySelector(part)! : root, part ? fresh.querySelector(part)! : fresh];
        for (const name of ["id", "popover", "popovertarget", "aria-expanded", "aria-controls", "aria-labelledby", "inert", "data-xpui-at"]) assert.equal(now.getAttribute(name), then.getAttribute(name), `${part} ${name}`);
      }
      assert.deepEqual([inline(root), inline(panel), page.waiting(), page.watching.size], [[], [], 0, 0]);
      assert.ok(!panel.matches(":popover-open"));
      copy.open();
      copy.close();
      page.click(opener);
      assert.equal(told.length, 0);
      assert.ok(!panel.matches(":popover-open"));
      assert.deepEqual([...page.document.listeners, ...root.listeners, ...opener.listeners, ...panel.listeners].filter((one) => one.type !== events.toggle && !theirs.has(one)), []); // that one is this file's own
    }
  }
});

test("the demo folds the standing one in its place, and ends at rest", async () => {
  await checkDemo(demo, () => {
    const { page, copy, look, opener } = open({ stands: true });
    return { page, copy, look, use: () => (page.click(opener), page.frames(200), page.click(opener)) };
  });
  const { page, copy, isShown } = open();
  for (const closes of [false, true]) {
    const used = open({ stands: true });
    used.page.click(used.opener);
    used.settle();
    used.page.click(used.opener);
    if (closes) used.page.click(used.opener);
    demo.rest(used.copy);
    used.settle();
    assert.deepEqual(used.look(), open({ stands: true }).look(), "from over the page it goes back to its place");
  }
  if (typeof demo.play === "function") await demo.play(copy, { wait: async () => {} });
  page.frames(10);
  assert.ok(!isShown(), "the other one does not open over the page by itself");
});
