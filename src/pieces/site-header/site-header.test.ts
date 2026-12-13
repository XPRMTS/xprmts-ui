import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { BEHIND_ATTRIBUTE } from "../../behaviours/behind.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, type Item } from "../dialog/fake-page.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { mount } from "./site-header.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** The header of the example on a page, on a phone: its menu button is there. */
function open() {
  const page = fakePage();
  Object.assign(globalThis, { ResizeObserver: (page.window as unknown as { ResizeObserver: unknown }).ResizeObserver });
  Object.assign(page.window, { location: { origin: "here", href: "here/start" } });
  const all = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  for (const link of root.querySelectorAll("a")) Object.assign(link, { origin: "here", target: "" });
  const part = (name: string): Item => root.querySelector(`.xpui-site-header__${name}`)!;
  const menu = part("menu");
  const marked = (within: Item): (string | null)[] => within.querySelectorAll('[aria-current="page"]').map((link) => link.getAttribute("href"));
  return {
    page, root, menu, opener: part("open"), copy: mount(asRoot(root)),
    row: root.querySelector(".xpui-navigation-menu")!,
    /** A link of the menu that is not marked yet. */
    link: menu.querySelectorAll(".xpui-site-header__rows a").find((at) => !at.hasAttribute("aria-current"))!,
    marked,
    isHeld: () => page.document.querySelector("html")!.hasAttribute(BEHIND_ATTRIBUTE),
  };
}

test("the button opens the menu over the page, and each way out closes it and gives the focus back", () => {
  const { page, menu, opener } = open();
  for (const out of [menu.querySelector(".xpui-site-header__close")!, menu, menu.querySelector('[data-xpui-does="main"]')!]) {
    page.click(opener);
    assert.equal(menu.matches(":modal"), true);
    assert.equal(menu.contains(page.active!), true, "the focus is in the menu");
    page.click(out);
    assert.equal(menu.open, false, out.is);
    assert.equal(page.active, opener);
  }
});

test("sections keep direct links and open on the current destination after a selection", () => {
  const { page, menu, opener, copy } = open();
  page.click(opener);
  const controls = menu.querySelector(".xpui-site-header__sections")!.querySelectorAll("button");
  const groups = menu.querySelectorAll(".xpui-site-header__group");
  assert.deepEqual(controls.map((button) => button.textContent), ["Visit", "Courses", "Help"]);
  page.click(controls[1]!);
  assert.deepEqual(groups.map((group) => group.hasAttribute("inert")), [false, true, false, true]);
  page.click(groups[2]!.querySelector("a")!);
  page.click(opener);
  assert.equal(controls[1]!.getAttribute("aria-pressed"), "true");
  copy.destroy();
  assert.equal(menu.querySelector(".xpui-site-header__sections"), null);
  assert.ok(groups.every((group) => !group.hasAttribute("inert")));
});

test("closing keeps the modal and its scroll lock until the shadow finishes, unless reopened", async () => {
  const { page, menu, opener, copy, isHeld } = open();
  let done!: () => void;
  Object.assign(menu, { getAnimations: () => [{
    transitionProperty: "box-shadow",
    finished: new Promise<void>((resolve) => { done = resolve; }),
  }] });
  page.click(opener);
  copy.close();
  assert.ok(menu.open && isHeld());
  copy.open();
  done();
  await Promise.resolve();
  await Promise.resolve();
  assert.ok(menu.open && isHeld());
  const cancel = new Event("cancel", { cancelable: true });
  menu.dispatchEvent(cancel);
  assert.ok(cancel.defaultPrevented && menu.open);
  done();
  await Promise.resolve();
  await Promise.resolve();
  assert.ok(!menu.open && !isHeld());
  assert.equal(page.active, opener);
});

test("the page behind stands still exactly as long as the menu is open", async () => {
  const { page, root, menu, opener, copy, isHeld } = open();
  assert.equal(isHeld(), false);
  page.click(opener);
  assert.equal(isHeld(), true);
  copy.close();
  assert.equal(isHeld(), false);
  // the browser closes it with Escape, and the page can take the header away
  copy.open();
  menu.close();
  await Promise.resolve();
  assert.equal(isHeld(), false);
  copy.open();
  root.remove();
  await Promise.resolve();
  assert.equal(isHeld(), false);
});

test("a link in the menu closes it, and its page is marked there and in the row", () => {
  const { page, row, menu, opener, link, marked } = open();
  page.click(opener);
  page.click(link);
  assert.equal(menu.open, false);
  assert.deepEqual(marked(menu), [link.getAttribute("href")]);
  assert.deepEqual(marked(row), [link.getAttribute("href")]);
});

test("a page that is chosen in the row is marked in the menu too", () => {
  const { page, row, menu, link, marked } = open();
  const href = link.getAttribute("href");
  page.click(row.querySelectorAll("a").find((at) => at.getAttribute("href") === href)!);
  assert.deepEqual(marked(row), [href]);
  assert.deepEqual(marked(menu), [href]);
});

test("woken up by Back after a link in the menu, both mark the page they are on", () => {
  const { page, row, menu, opener, link, marked } = open();
  const start = marked(menu);
  assert.deepEqual(marked(row), start);
  page.click(opener);
  page.click(link);
  page.window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
  assert.deepEqual(marked(row), start);
  assert.deepEqual(marked(menu), start);
});

test("the lines people copy hear the button in the row and in the menu", async () => {
  Object.assign(globalThis, { ResizeObserver: class { observe(): void {} disconnect(): void {} } });
  await checkDemo(demo, () => {
    const page = openPage();
    const root = Object.assign(page.add(), { querySelectorAll: () => [] });
    Object.assign(root.ownerDocument.defaultView!, { addEventListener() {} });
    Object.assign(root.children, { ".xpui-site-header__menu": Object.assign(page.add({}, root), { open: false, close() {} }), ".xpui-site-header__open": page.add({}, root) });
    const main = page.add({ "data-xpui-does": "main" }, root);
    return { page, copy: mount(asRoot(root)), look: () => "", use: () => void root.dispatchEvent(Object.defineProperty(new Event("click"), "target", { value: main })) };
  });
});
