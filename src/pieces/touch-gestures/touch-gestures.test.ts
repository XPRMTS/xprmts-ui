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
import { events, mount } from "./touch-gestures.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (): string => {
  const all = normalizeValues(piece, {} as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};

/** The piece on a page, 400 by 300, with a sheet 124 high at its foot. */
function open() {
  const page = fakePage();
  const [root] = page.read(markup()) as [Item];
  page.body.append(root);
  const part = (name: string): Item => root.querySelector(`.xpui-touch-gestures__${name}`)!;
  const [stage, stack, sheet, about] = [part("stage"), part("stack"), part("sheet"), part("about")];
  stage.box = stack.box = { left: 0, top: 0, width: 400, height: 300 };
  sheet.box = { left: 0, top: 200, width: 400, height: 124 };
  const written = root.outer;
  const copy = mount(asRoot(root));
  const told: string[] = [];
  root.addEventListener(events.step, (({ detail }: CustomEvent) => told.push(`${detail.index} by ${detail.by}`)) as never);
  root.addEventListener(events.close, (({ detail }: CustomEvent) => told.push(`close by ${detail.by}`)) as never);
  let at = 1000;
  /** A hand from one point to the next, `ms` apart: down at the first unless it is down already, and up at the last unless it stays. */
  const drag = (on: Item, points: readonly (readonly [number, number])[], { ms = 16, down = true, up = true, pointerType = "mouse" } = {}): void => {
    for (const [i, [clientX, clientY]] of points.entries()) page.pointer(i === 0 && down ? "pointerdown" : "pointermove", on, { clientX, clientY, at: i === 0 && down ? at : (at += ms), pointerType });
    if (!up) return;
    const [clientX, clientY] = points.at(-1)!;
    page.pointer("pointerup", on, { clientX, clientY, at: (at += ms), buttons: 0, pointerType });
    page.pointer("click", on, { clientX, clientY, detail: 1, at, pointerType });
    at += 1000;
  };
  const number = (of: Item, name: string): number => Number((of.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-touch-gestures-${name}`));
  return {
    page, root, stage, stack, sheet, about, copy, told, drag, written,
    at: () => number(stack, "at"),
    opened: () => number(sheet, "open"),
    settle: () => page.frames(200),
    look: () => [copy.index, number(stack, "at"), number(sheet, "open"), sheet.hasAttribute("hidden"), about.getAttribute("aria-expanded")],
  };
}

const along = (from: number, to: number, steps: number): [number, number][] => Array.from({ length: steps + 1 }, (_, i) => [from + ((to - from) * i) / steps, 150]);

test("its demo can be stopped anywhere, and leaves the pictures as they were", () =>
  checkDemo(demo, () => {
    const one = open();
    return { ...one, use: () => (one.stage.focus(), void one.page.press("ArrowRight")) };
  }));

test("a pull, a side, the arrows and Previous and Next all step; at an end its button rests and the focus goes to the other", () => {
  const { page, root, drag, stack, at, settle, told, copy } = open();
  const [back, next] = [root.querySelector(".xpui-touch-gestures__back")!, root.querySelector(".xpui-touch-gestures__next")!];
  const rests = (): boolean[] => [back.hasAttribute("disabled"), next.hasAttribute("disabled")];
  assert.deepEqual(rests(), [true, false], "nothing before the first");
  drag(stack, along(300, 250, 10), { ms: 40, up: false });
  assert.ok(at() > 0.05 && at() < 0.2, `it leans with the hand, less than the hand: ${at()}`);
  drag(stack, [[250, 150]], { ms: 40, down: false });
  settle();
  assert.deepEqual([copy.index, at(), told], [0, 0, []], "short: home");
  drag(stack, along(300, 260, 2), { ms: 12 });
  settle();
  page.pointer("click", stack, { clientX: 380, clientY: 150, detail: 1, at: 90_000 });
  next.focus();
  const key = (on: Item, repeat: boolean): Event => {
    const down = Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key: "Enter", repeat });
    on.dispatchEvent(down);
    if (!down.defaultPrevented) on.dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), { detail: 0 })); // a button clicks on Enter, and on each repeat
    return down;
  };
  key(next, false); // held down from here on
  assert.deepEqual([copy.index, told, rests()], [3, ["1 by pull", "2 by tap", "3 by press"], [false, true]]);
  assert.ok(page.active === back, "the focus is on Previous now");
  assert.ok(key(back, true).defaultPrevented, "the Enter still held from Next presses nothing on Previous");
  assert.equal(copy.index, 3);
  back.dispatchEvent(Object.assign(new Event("keyup", { bubbles: true }), { key: "Enter" }));
  page.press("Enter");
  page.body.setAttribute("dir", "rtl");
  page.pointer("click", stack, { clientX: 20, clientY: 150, detail: 1, at: 95_000 });
  assert.deepEqual([copy.index, told.slice(3)], [3, ["2 by press", "3 by tap"]], "from the right, the left third is forward");
});

test("arrows step and Escape closes the sheet; a key held from before does nothing; a pull down closes it too", () => {
  const { page, stage, about, sheet, drag, told, opened, settle, copy } = open();
  /** A key that is down, and goes on: no keyup between. */
  const down = (key: string, repeat: boolean): void => void page.active!.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key, repeat }));
  stage.focus();
  down("ArrowRight", true);
  assert.deepEqual(told, [], "held down from before");
  page.press("ArrowRight");
  down("ArrowRight", false);
  down("ArrowRight", true);
  page.press("ArrowLeft");
  assert.deepEqual(told, ["1 by key", "2 by key", "3 by key", "2 by key"], "its own repeats go on");
  about.focus();
  page.press("Enter");
  settle();
  assert.deepEqual([opened(), sheet.hasAttribute("hidden"), about.getAttribute("aria-expanded")], [1, false, "true"]);
  let dialogCloses = 0; // a layer around the piece, which hears keys late on the page
  page.document.addEventListener("keydown", ((event: KeyboardEvent) => event.key === "Escape" && !event.defaultPrevented && dialogCloses++) as never);
  page.press("Escape");
  settle();
  assert.equal(dialogCloses, 0, "the sheet goes first, and a dialog around it stays");
  assert.deepEqual([opened(), sheet.hasAttribute("hidden"), about.getAttribute("aria-expanded"), told.at(-1)], [0, true, "false", "close by key"]);
  copy.open();
  settle();
  drag(sheet, [[200, 210], [200, 230], [200, 250]], { ms: 40, up: false });
  assert.ok(opened() < 1 && opened() > 0.6, `it follows the hand down: ${opened()}`);
  drag(sheet, [[200, 250]], { ms: 40, down: false });
  settle();
  assert.equal(opened(), 1, "40px of 124 is not enough: it comes back");
  drag(sheet, [[200, 210], [200, 230], [200, 260], [200, 270]], { ms: 40 });
  settle();
  assert.deepEqual([opened(), sheet.hasAttribute("hidden"), told.at(-1)], [0, true, "close by pull"]);
});

test("destroy stops all work and puts the markup back, and it can be mounted again", () => {
  const { page, root, stack, sheet, about, copy, drag, told, settle, look, written: before } = open();
  const written = () => [root.getAttribute("data-xpui-live"), sheet.getAttribute("hidden"), sheet.id, about.getAttribute("aria-expanded"), about.getAttribute("aria-controls"), root.querySelector(".xpui-touch-gestures__now")!.textContent, stack.querySelectorAll("[aria-hidden]").length];
  copy.step(1);
  copy.open();
  drag(stack, along(300, 250, 4), { up: false });
  copy.destroy();
  assert.equal(page.waiting() <= 1, true, "at most the frame already asked for");
  page.frames(5);
  assert.equal(page.waiting(), 0, "no frame is asked for");
  assert.deepEqual(written(), [null, "", "xpui-touch-gestures-sheet", "false", null, "1", 0]);
  assert.equal(root.outer, before);
  assert.deepEqual(look().slice(1, 3), [0, 0], "no number of its own is left on the plates or the sheet");
  drag(stack, along(300, 100, 10));
  page.press("ArrowRight");
  settle();
  assert.deepEqual(told, [], "it hears nothing any more");
  const again = mount(asRoot(root));
  assert.ok(again !== copy);
  again.step(1);
  assert.equal(again.index, 1);
  again.destroy();
});

test("a position button can skip pictures and reverse during a move", () => {
  const { page, root, copy, told, settle, at } = open();
  const stops = root.querySelectorAll(".xpui-touch-gestures__jump");
  page.click(stops[3]!);
  assert.equal(copy.index, 3);
  page.frames(3);
  page.click(stops[1]!);
  settle();
  assert.equal(at(), 1);
  assert.deepEqual(told, ["3 by press", "1 by press"]);
  assert.deepEqual([...stops].map((button) => button.getAttribute("aria-pressed")), ["false", "true", "false", "false"]);
  copy.destroy();
  assert.ok([...stops].every((button) => !button.hasAttribute("aria-pressed")));
});
