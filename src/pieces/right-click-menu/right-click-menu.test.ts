import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { events, mount } from "./right-click-menu.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const PITCH = 40;

/** The files and the menu on a page without layout: this says where things are. */
function open(values: object = {}) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const [host, panel, opener] = [".xpui-menu", ".xpui-menu__panel", ".xpui-menu__opener"].map((selector) => root.querySelector(selector)!) as [Item, Item, Item];
  const files = root.querySelectorAll(".xpui-right-click-menu__file");
  const items = root.querySelectorAll(".xpui-menu__item");
  host.box = { left: 100, top: 50, width: 360, height: 200 };
  files.forEach((file, i) => (file.box = { left: 108, top: 56 + i * PITCH, width: 344, height: PITCH }));
  opener.box = { left: 0, top: 0, width: 0, height: 0 };
  panel.box = { left: 0, top: 0, width: 196, height: items.length * PITCH };
  items.forEach((item, i) => (item.box = { left: 0, top: i * PITCH, width: 196, height: PITCH }));
  const copy = mount(asRoot(root));
  const told: string[] = [];
  root.addEventListener(events.choose, (({ detail }: CustomEvent) => told.push(`${detail.value} ${detail.file}`)) as never);
  const at = (name: string): string => (host.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-right-click-menu-${name}`);
  const asked = (type: string, on: Item, more: object = {}): Event => {
    const sent = Object.assign(new Event(type, { bubbles: true, cancelable: true }), { pointerType: "mouse", ...more });
    on.dispatchEvent(sent);
    return sent;
  };
  return { page, root, host, panel, files, items, copy, told, at, asked, isShown: () => panel.matches(":popover-open"), lit: () => files.map((file) => file.hasAttribute("data-xpui-target")) };
}

test("a right click opens the menu at the pointer for that file, which stays lit; Escape, a press outside and a choice close it and give the focus back", () => {
  const { page, root, files, items, told, at, asked, isShown, lit, panel } = open();
  const hint = root.querySelector(".xpui-right-click-menu__hint")!;
  const sent = asked("contextmenu", files[1]!, { clientX: 200, clientY: 120 });
  assert.ok(sent.defaultPrevented, "the browser's own menu stays away");
  assert.deepEqual([isShown(), at("x"), at("y"), lit(), files[1]!.getAttribute("aria-describedby") === hint.id, panel.getAttribute("aria-label")], [true, "100px", "70px", [false, true, false, false], true, "Options for Moodboard.png"]);
  page.frames(120);
  page.press("Escape");
  assert.equal(page.active, files[1]);
  page.frames(120);
  assert.ok(!isShown());

  asked("contextmenu", files[2]!, { clientX: 300, clientY: 200 });
  page.pointer("pointerdown", page.body, { clientX: 900, clientY: 700 });
  page.active?.blur(); // what a press on bare ground does
  mock.timers.tick(1);
  assert.equal(page.active, files[2]);
  page.frames(120);
  assert.ok(!isShown());

  asked("contextmenu", files[0]!, { clientX: 150, clientY: 90 });
  page.click(items[1]!);
  assert.deepEqual([told, page.active], [["duplicate brand-guide"], files[0]]);
  assert.ok(!asked("contextmenu", page.body, {}).defaultPrevented, "away from the files the browser's own menu stays");
});

test("by keyboard Shift+F10 and the menu key open it under the focused file with the first choice lit, and the contextmenu that follows moves nothing", () => {
  const { page, files, items, at, asked, isShown, copy } = open();
  files[2]!.focus();
  const down = page.press("F10", { shiftKey: true });
  assert.deepEqual([down.defaultPrevented, isShown(), page.active, copy.isOpen], [true, true, items[0], true]);
  const placed = [at("x"), at("y")];
  asked("contextmenu", files[2]!, { clientX: 1, clientY: 1 });
  assert.deepEqual([at("x"), at("y")], placed);
  page.press("Escape");
  assert.equal(page.active, files[2]);
  page.frames(120);
  page.press("F10");
  page.press("ContextMenu", { repeat: true });
  assert.ok(!isShown(), "F10 alone and a key held down open nothing");
  page.press("ContextMenu");
  assert.ok(isShown());
});

test("a finger that rests opens it and does not scroll the page after that; one that moves first is left to scroll; and the demo ends at rest", async () => {
  const { page, files, items, told, at, asked, isShown, copy, lit } = open();
  const touch = { pointerType: "touch", pointerId: 3, isPrimary: true };
  asked("pointerdown", files[1]!, { ...touch, clientX: 200, clientY: 120 });
  mock.timers.tick(320);
  assert.ok(!isShown(), "not before it has rested");
  asked("pointermove", page.body, { ...touch, clientX: 200, clientY: 140 });
  mock.timers.tick(1000);
  assert.ok(!isShown(), "it was a scroll");

  asked("pointerdown", files[1]!, { ...touch, clientX: 200, clientY: 120 });
  assert.ok(!asked("touchmove", files[1]!).defaultPrevented);
  mock.timers.tick(500);
  assert.deepEqual([isShown(), lit()], [true, [false, true, false, false]]);
  assert.ok(asked("touchmove", files[1]!).defaultPrevented);
  asked("contextmenu", files[1]!, { ...touch, clientX: 200, clientY: 120 });
  asked("pointerup", page.body, touch);
  assert.ok(asked("mousedown", files[1]!, { detail: 1 }).defaultPrevented, "the mouse events that follow a finger would take the focus from the menu");
  assert.ok(!asked("click", files[1]!, { detail: 0 }).defaultPrevented, "a key or a script that clicks is not held back");
  mock.timers.tick(320);
  assert.ok(!asked("click", files[1]!, { detail: 1 }).defaultPrevented, "and nothing after the finger has been up a while");
  assert.ok(copy.isOpen);
  page.press("ArrowDown");
  assert.equal(page.active, items[0], "after a finger the keys work in the menu");
  page.press("Enter");
  assert.deepEqual(told, ["rename moodboard"], "and Enter chooses");
  page.frames(120);

  // a browser that sends its own contextmenu first: the timer then has nothing to open, and the mouse events after it are not presses
  asked("pointerdown", files[2]!, { ...touch, clientX: 200, clientY: 170 });
  asked("contextmenu", files[2]!, { ...touch, clientX: 200, clientY: 170 });
  const x = at("x");
  mock.timers.tick(500);
  assert.deepEqual([copy.isOpen, at("x"), lit()], [true, x, [false, false, true, false]]);
  assert.ok(asked("click", files[2]!, { detail: 1 }).defaultPrevented);

  await checkDemo(demo, () => {
    const one = open();
    return {
      page: one.page,
      copy: one.copy,
      look: () => [one.copy.isOpen, one.lit(), one.page.active === one.files[0]],
      use: () => {
        one.asked("contextmenu", one.files[0]!, { clientX: 150, clientY: 90 });
        one.page.click(one.items[0]!);
      },
    };
  });
});
