import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { papers } from "./papers.ts";
import { piece } from "./piece.ts";
import { events, mount } from "./searchable-select.ts";

/** What a browser's text field has and the fake page's element does not. */
type Field = Item & { readOnly: boolean; selectionStart: number; selectionEnd: number; hidden: boolean };

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const PITCH = 40; // a row

/** A custom property the piece set on an element. The fake element types `style` as never, so it is read as the style declaration it stands in for (as button-group's test does). */
const property = (of: Item, name: string): string => (of.style as unknown as CSSStyleDeclaration).getPropertyValue(name);

/** The piece in a form, with the field at the top of the page. Less movement: the panel and the highlight are there at once. */
function open(values: object = { entries: "8" }, page: Page = fakePage(), reduced = true) {
  page.prefersReduced(reduced);
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  const [form] = page.read("<form></form>") as [Item];
  form.append(root);
  page.body.append(form);
  const input = root.querySelector(".xpui-searchable-select__input")! as Field;
  const panel = root.querySelector(".xpui-searchable-select__panel")!;
  const list = root.querySelector(".xpui-searchable-select__list")!;
  const rows = root.querySelectorAll(".xpui-searchable-select__option") as Field[];
  const box = root.querySelector(".xpui-searchable-select__box")!;
  box.box = { left: 100, top: 200, width: 300, height: 48 };
  input.box = { ...box.box };
  panel.box = { left: 100, top: 256, width: 300, height: 8 * PITCH };
  list.box = { ...panel.box };
  rows.forEach((row, i) => (row.box = { left: 0, top: i * PITCH, width: 300, height: PITCH }));
  // a browser has these; the fake page has none of them
  (root.querySelector(".xpui-searchable-select__empty") as Field).hidden = true; // the markup says hidden
  Object.assign(input, { form, selectionStart: 0, selectionEnd: 0, setCustomValidity() {} });
  Object.assign(page.window, { MutationObserver: class { observe() {} disconnect() {} } });
  const copy = mount(asRoot(root));
  const told: string[] = [];
  page.body.addEventListener(events.choose, (({ detail, target }: CustomEvent) => target === root && told.push(detail.value)) as never);
  const labels = papers(rows.length);
  /** What is typed: the field has this now. */
  const type = (text: string): void => {
    Object.assign(input, { value: text });
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const near = (): number => rows.findIndex((row) => row.id === input.getAttribute("aria-activedescendant"));
  /** What the highlight has a copy of: the words people see on it. */
  const lit = (): string[] => root.querySelectorAll(".xpui-searchable-select__covered").map((line) => line.textContent);
  const visible = (): number[] => rows.flatMap((row, i) => (row.hidden ? [] : [i]));
  const sent = (): string => root.querySelector(".xpui-searchable-select__value")!.value;
  return { page, root, form, input, panel, rows, copy, told, labels, type, near, lit, visible, sent, settle: () => page.frames(120) };
}

test("the form sends the chosen row, keeps it when the field is left with other words, and a reset brings the first one back", () => {
  const { page, input, copy, told, labels, near, sent, form, panel } = open();
  assert.deepEqual([sent(), input.value, input.getAttribute("role")], ["", "", "combobox"]);
  page.click(input);
  assert.deepEqual([panel.matches(":popover-open"), input.getAttribute("aria-expanded"), input.getAttribute("aria-controls")], [true, "true", input.getAttribute("aria-controls")]);
  page.press("ArrowDown");
  page.press("ArrowDown");
  assert.equal(near(), 1);
  assert.equal(page.press("Enter").defaultPrevented, true, "Enter that chooses does not send the form");
  page.frames(120);
  assert.deepEqual([sent(), input.value, told, panel.matches(":popover-open")], [labels[1], labels[1], [labels[1]], false]);

  input.focus();
  page.press("ArrowDown"); // opens on the choice, and the key that opened it does not go on
  assert.equal(near(), 1);
  type(input, "zzz"); // typed words that choose nothing
  page.press("Escape");
  page.frames(120);
  assert.deepEqual([input.value, sent(), panel.matches(":popover-open")], [labels[1], labels[1], false], "the choice is back in the field");

  copy.choose(labels[4]!);
  assert.equal(sent(), labels[4]);
  form.dispatchEvent(new Event("reset", { bubbles: true }));
  mock.timers.tick(1);
  assert.deepEqual([sent(), input.value], ["", ""]);
});

/** Typed into the field: it has this now. */
function type(input: Field, text: string): void {
  Object.assign(input, { value: text });
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

test("keyboard: arrows, Home, End and Enter; narrowing keeps the row the keyboard is on, until that row is gone", () => {
  const { page, input, labels, near, lit, visible, rows, type: write } = open();
  page.click(input);
  page.press("ArrowDown");
  assert.equal(near(), 0);
  page.press("End");
  assert.equal(near(), 7);
  page.press("Home");
  assert.equal(near(), 0);
  page.press("ArrowUp"); // not past the first
  assert.equal(near(), 0);
  for (let i = 0; i < 3; i++) page.press("ArrowDown");
  assert.equal(near(), 3);
  assert.equal(input.getAttribute("aria-activedescendant"), rows[3]!.id);
  assert.deepEqual(lit(), [labels[3]], "the one highlight lies on that row, and on no other");

  // words that the row under the keys has, and others do too: it stays where it is
  const word = labels[3]!.split(" ")[0]!.slice(0, 3).toLowerCase();
  const matching = labels.flatMap((label, i) => (label.toLowerCase().includes(word) ? [i] : []));
  write(word);
  assert.deepEqual([visible(), near()], [matching, 3]);
  // words that it has not: the first one that is left
  const other = labels.findIndex((label, i) => i > 3 && !labels[3]!.toLowerCase().includes(label.split(" ")[0]!.slice(0, 3).toLowerCase()));
  write(labels[other]!.slice(0, 5).toLowerCase());
  assert.ok(near() === visible()[0], "the first row that is left");
  assert.equal(input.value, labels[other]!.slice(0, 5).toLowerCase(), "what was typed stays in the field");
});

test("nothing found says so and offers the next step; five hundred rows narrow at once, and the panel is one list", () => {
  const { page, input, root, type: write, visible, rows, labels } = open({ entries: "500" });
  assert.equal(rows.length, 500);
  page.click(input);
  page.frames(120);
  write("cotton rag, 2");
  const expected = labels.filter((label) => label.toLowerCase().includes("cotton rag, 2")).length;
  assert.deepEqual([visible().length, expected > 0], [expected, true]);
  assert.equal(page.waiting(), 0, "nothing asks for a frame once it has landed");

  write("zzz");
  const empty = root.querySelector(".xpui-searchable-select__empty")! as Field;
  assert.deepEqual([visible().length, empty.hidden, root.querySelector(".xpui-searchable-select__nothing")!.textContent], [0, false, "No paper called “zzz”."]);
  assert.equal(page.press("Enter").defaultPrevented, true, "Enter takes the next step, and does not send the form");
  assert.deepEqual([input.value, visible().length, empty.hidden, page.active === input], ["", 500, true, true]);
});

test("only a list with more rows than room keeps the wheel to itself, and only over the page", () => {
  for (const [stands, high, keeps] of [[false, 480, true], [false, 80, false], [true, 480, false]] as const) {
    const page = fakePage();
    const style = (page.window as unknown as { getComputedStyle(of: Item): object }).getComputedStyle;
    Object.assign(page.window, { getComputedStyle: (of: Item) => ({ ...style(of), maxHeight: "320px" }) });
    const { root, copy, type: write } = open({ entries: "8", stands }, page);
    root.querySelector(".xpui-searchable-select__content")!.box = { left: 0, top: 0, width: 300, height: high };
    copy.open();
    write("o"); // counted again, as after every letter
    assert.equal(root.querySelector(".xpui-searchable-select__list")!.hasAttribute("data-xpui-keeps"), keeps, `${high}px of rows in 320, ${stands ? "in its place" : "over the page"}`);
  }
});

test("a second press on the field closes the list without choosing a row or losing a search edit", () => {
  for (const stands of [false, true]) {
    const { page, copy, input, labels, sent, told, settle, type: write } = open({ entries: "8", stands });
    if (!stands) page.click(input);
    assert.equal(input.getAttribute("aria-expanded"), "true");
    page.click(input);
    settle();
    assert.deepEqual([input.getAttribute("aria-expanded"), sent(), told], ["false", "", []]);

    copy.choose(labels[2]!);
    page.click(input);
    page.click(input);
    assert.deepEqual([input.getAttribute("aria-expanded"), sent(), input.value], ["false", labels[2], labels[2]]);
    page.click(input);
    write("wove");
    page.click(input);
    assert.deepEqual([input.getAttribute("aria-expanded"), input.value, sent()], ["true", "wove", labels[2]]);
    page.press("Escape");
    settle();
    assert.deepEqual([input.getAttribute("aria-expanded"), input.value], ["false", labels[2]]);
  }
});

test("the arrow in the field opens the list and closes it again, and Escape leaves the choice as it was", () => {
  const { page, root, input, copy, panel, labels, sent, settle } = open();
  const arrow = root.querySelector(".xpui-searchable-select__arrow")!;
  copy.choose(labels[2]!);
  const isOpen = (): boolean => panel.matches(":popover-open");
  page.click(arrow);
  assert.deepEqual([isOpen(), page.active === input], [true, true]);
  page.click(arrow);
  settle();
  assert.deepEqual([isOpen(), page.active === input], [false, true]);
  page.click(input);
  type(input, "wove");
  page.press("Escape");
  settle();
  assert.deepEqual([isOpen(), input.value, sent(), input.getAttribute("aria-activedescendant")], [false, labels[2], labels[2], null]);
});

test("the highlight has the words of the row it lies on, also when another row takes the place of the first", () => {
  const { page, input, rows, near, lit, labels } = open({ entries: "120" });
  page.click(input);
  for (const typed of ["l", "li", "lin", "linen"]) {
    type(input, typed);
    rows.filter((row) => !row.hidden).forEach((row, i) => (row.box = { left: 0, top: i * PITCH, width: 300, height: PITCH })); // the browser closes the gaps
    type(input, typed);
    assert.deepEqual(lit(), [labels[near()]], typed);
  }
});

test("a second copy on the page has ids of its own, and everything in it that names one goes along", () => {
  const page = fakePage();
  const [one, two] = [open(undefined, page), open(undefined, page)];
  const ids = [one, two].flatMap(({ root }) => root.querySelectorAll("[id]").map(({ id }) => id));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(two.root.querySelector("label")!.getAttribute("for"), two.input.id);
  page.click(two.input);
  page.press("ArrowDown");
  assert.equal(two.near(), 0);
  assert.equal(one.near(), -1);
});

test("its demo can be stopped anywhere, and leaves the list as it began", async () => {
  await checkDemo(demo, () => {
    const { page, copy, input, root, labels, visible, sent } = open({ entries: "8", stands: true }, fakePage(), false);
    return { page, copy, look: () => [visible(), input.value, sent(), (root.querySelector(".xpui-searchable-select__empty") as Field).hidden], use: () => void copy.choose(labels[2]!) };
  });
});

test("the list is as high however often it was measured, and as high as one that was measured once", () => {
  const page = fakePage();
  const style = (page.window as unknown as { getComputedStyle(of: Item): object }).getComputedStyle;
  Object.assign(page.window, { getComputedStyle: (of: Item) => ({ ...style(of), maxHeight: "320px" }) });
  const { root, rows, type: write, settle } = open({ entries: "8", stands: true }, page);
  const list = root.querySelector(".xpui-searchable-select__list")! as Field;
  const content = root.querySelector(".xpui-searchable-select__content")!;
  /** The rows are `pitch` high each, as a window of another width makes them (words that wrap), and the list is counted again. */
  const measured = (pitch: number): number => {
    rows.forEach((row, i) => (row.box = { left: 0, top: i * pitch, width: 300, height: pitch }));
    content.box = { left: 0, top: 0, width: 300, height: rows.length * pitch };
    write("o"); // counted again, as after every letter
    write("");
    settle();
    return parseFloat(property(list, "--xpui-searchable-select-height"));
  };
  const fresh = measured(40);
  assert.equal(fresh, 320, "eight rows of 40 in 320: all of them");
  assert.deepEqual([measured(40), measured(40)], [fresh, fresh], "measured three times");
  assert.equal(measured(100), 300, "three whole rows of 100 in 320");
  assert.equal(measured(40), fresh, "after a narrower box and then a wider one: as it was, not as the narrow one left it");
});

/** The page counts the rows and the room again, as it does when the corners, the spacing or a face has arrived. */
function resized(page: Page): void {
  for (const watcher of page.watching as Set<{ told(entries: object[]): void }>) watcher.told([]);
  page.frames(1); // The resize callback queues one layout pass.
}

/** A page where the room of a list (its `max-height`) and the height of the rows can be changed, as Spacing does. */
function spaced(values: object) {
  const page = fakePage();
  const room: { most: number; over?: number } = { most: 240 }; // in its place, and over the page, where the page has its own say
  const style = (page.window as unknown as { getComputedStyle(of: Item): object }).getComputedStyle;
  let panel: Item | undefined;
  Object.assign(page.window, { getComputedStyle: (of: Item) => ({ ...style(of), maxHeight: `${panel?.hasAttribute("popover") && room.over !== undefined ? room.over : room.most}px` }) });
  const piece = open(values, page);
  panel = piece.panel;
  const list = piece.root.querySelector(".xpui-searchable-select__list")! as Field;
  const content = piece.root.querySelector(".xpui-searchable-select__content")!;
  /** Rows of `pitch` px, and room for six of them: Spacing. Counted again by the page's own watcher, and typed through to be sure. */
  const space = (pitch: number, most = 6 * pitch): void => {
    room.most = most;
    piece.rows.forEach((row, i) => (row.box = { left: 0, top: i * pitch, width: 300, height: pitch }));
    content.box = { left: 0, top: 0, width: 300, height: piece.rows.length * pitch };
  };
  const height = (): number => parseFloat(property(list, "--xpui-searchable-select-height"));
  return { ...piece, room, space, height, list, resized: () => resized(page) };
}

test("a list that was closed by a choice still follows the spacing: the room it leaves is the room of a fresh one", () => {
  const { copy, labels, space, height, resized: counted, type: write, settle } = spaced({ entries: "8", stands: true });
  space(40);
  write("o");
  write("");
  assert.equal(height(), 240, "fresh: six rows of 40");
  copy.choose(labels[2]!);
  settle();
  space(50);
  counted();
  settle();
  assert.equal(height(), 300, "closed, the spacing is higher: six rows of 50, as a fresh one has it");
  copy.open();
  settle();
  assert.equal(height(), 300, "over the page it opens as high as it stood");
});

test("over the page the list is no higher than it stood in its place, and counting it there leaves that height alone", () => {
  const { copy, root, space, height, room, type: write, settle, panel, labels } = spaced({ entries: "20", stands: true });
  space(40, 320);
  write("o");
  write("");
  assert.equal(height(), 320, "in its place: eight rows of 40 in 320");
  copy.choose(labels[0]!); // it leaves its place ...
  settle();
  copy.open(); // ... and comes again over the page
  settle();
  assert.equal(panel.hasAttribute("popover"), true);
  room.over = 400; // the page has more room over it than in its place
  write("o");
  write("");
  assert.equal(height(), 320, "over the page: as high as it stood, not as the room allows");
  room.over = 200;
  write("o");
  write("");
  assert.equal(height(), 200, "and no higher than the room");
  copy.close();
  settle();
  assert.equal(panel.hasAttribute("popover"), false);
  assert.deepEqual([height(), property(root, "--xpui-searchable-select-left")], [320, "0px"], "back in its place, the room that was there is back");
  copy.open();
  settle();
  room.over = 400;
  write("o");
  write("");
  assert.equal(height(), 320, "counting it over the page did not lower what it stood at");
});

test("a list that was short of room over the page leaves the room of its place as it was, also when nothing was typed", () => {
  const { copy, root, labels, space, height, room, settle } = spaced({ entries: "8", stands: true });
  space(40);
  copy.choose(labels[2]!); // it leaves its place, and the first count in it is the one that comes with the first resize
  settle();
  room.over = 120; // a short window: little room over the page
  copy.open();
  settle();
  assert.equal(height(), 120, "over the page: what the page has");
  copy.close();
  settle();
  assert.deepEqual([height(), property(root, "--xpui-searchable-select-left")], [240, "0px"], "no row changed, and nothing was told: the room is counted when it is back");
});

test("closed in its place it counts again only when its rows or its room are another size, not when only the width is", () => {
  const { copy, root, rows, labels, space, room, resized: counted, settle } = spaced({ entries: "8", stands: true });
  space(40);
  copy.choose(labels[2]!);
  settle();
  let counts = 0;
  Object.defineProperty(rows[3]!, "offsetTop", { get: () => (counts++, 3 * 40) });
  counted(); // another width, the same rows, the same room
  assert.equal(counts, 0, "not counted again");
  room.most = 300;
  counted();
  assert.ok(counts > 0, "the room is another: counted");
  void root;
});

test("a press on the list or the arrow keeps the focus in the field, and a finger's press leaves its tap alone: WebKit drops the click of a tap whose pointerdown was cancelled", () => {
  const { root, panel } = open();
  const arrow = root.querySelector(".xpui-searchable-select__arrow")!;
  const press = (on: Item, type: string, pointerType?: string): boolean => {
    const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), pointerType ? { pointerType } : {});
    on.dispatchEvent(event);
    return event.defaultPrevented;
  };
  for (const on of [panel, arrow]) {
    assert.equal(press(on, "mousedown"), true, "the press of a mouse, or the one that follows a tap, leaves the focus where it is");
    assert.equal(press(on, "pointerdown", "mouse"), true);
    assert.equal(press(on, "pointerdown", "pen"), true);
    assert.equal(press(on, "pointerdown", "touch"), false, "the tap still comes as a click");
  }
});
