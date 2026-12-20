import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, Item } from "../dialog/fake-page.ts";
import { events, mount } from "./date-range-picker.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { outlineOf, pathOf, placeAt, pulled, reach, twoIn } from "./stretch.ts";

// the page that stands in for the browser has no custom validity: this one keeps it as a field does
Object.assign(Item.prototype, {
  setCustomValidity(this: Item, words: string): void {
    if (words) this.setAttribute("data-test-wrong", words);
    else this.removeAttribute("data-test-wrong");
  },
});

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(values: object = {}, before?: (texts: Item[]) => void) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [form] = page.read(`<form>${piece.markup(attributes(rootAttributes(piece, all)), all as never)}</form>`) as [Item];
  page.body.append(form);
  const picker = form.querySelector(".xpui-date-range-picker")!;
  before?.(picker.querySelectorAll(".xpui-form-field__control"));
  // the calendar 280 x 216: a day 40 wide, a week 36 high
  Object.assign(picker.querySelector(".xpui-date-range-picker__stage")!, { box: { left: 0, top: 0, width: 280, height: 216 } });
  const copy = mount(asRoot(picker));
  const told: { start: string; end: string; nights: number; days: number }[] = [];
  picker.addEventListener(events.change, ((event: CustomEvent) => void told.push(event.detail)) as never);
  const texts = picker.querySelectorAll(".xpui-form-field__control");
  const sheet = (): Item => picker.querySelector(".xpui-date-range-picker__sheet:not([data-xpui-leaving])")!;
  const day = (iso: string): Item => sheet().querySelector(`[data-xpui-day="${iso}"]`)!;
  return {
    page, form, picker, copy, texts, told, day,
    isos: (): string[] => picker.querySelectorAll(".xpui-date-range-picker__iso").map((one) => one.value),
    count: (): string => Array.from((picker.querySelector(".xpui-date-range-picker__counted") as unknown as HTMLElement).children, (part) => part.textContent).join(" "),
    line: (): string => {
      const line = picker.querySelector(".xpui-date-range-picker__line") as unknown as HTMLElement;
      return line.children[line.hasAttribute("data-xpui-turned") ? 1 : 0]!.textContent;
    },
    said: (): string => picker.querySelector(".xpui-date-range-picker__said")!.textContent,
    /** Where a day of December 2026 is, for a pointer: the sheet begins on Sunday, November 29. */
    at: (iso: string, more: object = {}): object => {
      const i = Math.round((Date.parse(iso) - Date.parse("2026-11-29")) / 864e5);
      return { clientX: (i % 7) * 40 + 20, clientY: Math.floor(i / 7) * 36 + 18, ...more };
    },
    stage: (): Item => picker.querySelector(".xpui-date-range-picker__stage")!,
    type(index: number, text: string): void {
      texts[index]!.value = text;
      texts[index]!.dispatchEvent(new Event("input", { bubbles: true }));
    },
  };
}

test("the stretch's sums: it stops before a closed day, runs to the week's end and on below, and its edge stands where the hand is", () => {
  const open = (day: number): boolean => day !== 10;
  assert.deepEqual([reach(3, 8, open), reach(3, 14, open), reach(14, 2, open), reach(5, 5, open)], [{ end: 8 }, { end: 9, wall: 10 }, { end: 11, wall: 10 }, { end: 5 }]);
  assert.equal(outlineOf(2, 5).length, 1, "within a week: one piece");
  assert.equal(outlineOf(12, 16).length, 2, "two weeks that don't lie under each other: one piece each");
  assert.equal(outlineOf(2, 30).length, 5, "each selected week has its own band");
  const week = outlineOf(1, 9, "to");
  assert.deepEqual(week.map((band) => band.map(({ across }) => across)), [[1, 7, 7, 1], [0, 2, 2, 0]]);
  assert.deepEqual(week.map((band) => band.filter((point) => point.held).length), [0, 2]);
  assert.equal(outlineOf(0, 7).length, 1, "a Saturday end cannot bleed into Sunday");
  assert.deepEqual(outlineOf(-9, 0), [], "nothing on this sheet");
  assert.deepEqual(outlineOf(40, 60)[0]!.map(({ across, down }) => [across, down]), [[5, 5], [7, 5], [7, 6], [5, 6]], "cut at the sheet's end");
  const held = outlineOf(2, 5.5, "to")[0]!;
  assert.deepEqual(held.map((corner) => corner.held === true), [false, true, true, false], "only the edge under the hand is held");
  // a corner under the hand stays square, the others are round
  const path = pathOf(held, ({ across, down }) => [across * 10, down * 10], 4, 0);
  assert.match(path, /^M20 4C/);
  assert.match(path, /L55 0L55 10L/);
  assert.equal(pathOf([], () => [0, 0], 4), "");
  assert.deepEqual([placeAt(3.25, 1.5), placeAt(-2, 9), placeAt(9, -1)], [{ index: 10, share: 0.25 }, { index: 35, share: 0 }, { index: 6, share: 1 }]);
  assert.deepEqual([pulled(4, 7, 0.5), pulled(4, 2, 0.25), pulled(4, 4, 0.9), pulled(4, 7, 0.5, 0.25)], [{ from: 4, to: 7.5 }, { from: 2.25, to: 5 }, { from: 4, to: 5 }, { from: 4, to: 7.75 }]);
  assert.deepEqual([twoIn("12/17/2026 - 12/24/2026"), twoIn("12/17/2026 to 12/24/2026"), twoIn("12/17/2026–12/24/2026"), twoIn("12/17/2026"), twoIn("2026-12-17")], [["12/17/2026", "12/24/2026"], ["12/17/2026", "12/24/2026"], ["12/17/2026", "12/24/2026"], undefined, undefined]);
});

test("clicking an endpoint starts a fresh range, dragging resizes through the release date", () => {
  const { page, copy, day, isos, count, at, stage } = open();
  copy.set("2026-12-08", "2026-12-15");
  day("2026-12-08").click();
  assert.deepEqual([isos(), count()], [["2026-12-08", ""], ""]);
  day("2026-12-19").click();
  assert.deepEqual(isos(), ["2026-12-08", "2026-12-19"]);
  page.pointer("pointerdown", day("2026-12-19"), at("2026-12-19"));
  page.pointer("pointermove", stage(), at("2026-12-16"));
  page.pointer("pointerup", stage(), at("2026-12-15", { buttons: 0 }));
  assert.deepEqual(isos(), ["2026-12-08", "2026-12-15"]);
});

test("two presses, in either order; Escape restores the previous selection; a closed day stops it and says so", () => {
  const { page, day, isos, count, told, said, line } = open();
  assert.deepEqual([isos(), count()], [["2026-12-08", "2026-12-11"], "3 nights"]);
  day("2026-12-16").click();
  assert.deepEqual([isos(), said()], [["2026-12-16", ""], "Wednesday, December 16, 2026. Pick end"]);
  day("2026-12-14").click();
  assert.deepEqual([isos(), count(), told.at(-1)], [["2026-12-14", "2026-12-16"], "2 nights", { start: "2026-12-14", end: "2026-12-16", nights: 2, days: 3 }]);
  day("2026-12-16").click();
  day("2026-12-16").focus();
  page.press("Escape");
  assert.deepEqual(isos(), ["2026-12-14", "2026-12-16"], "Escape puts it back");
  day("2026-12-25").click();
  assert.deepEqual(isos(), ["2026-12-14", "2026-12-16"], "a closed day does nothing");
  day("2026-12-21").click();
  day("2026-12-30").click(); // over the 25th: it stops on the 24th
  assert.deepEqual([isos(), count(), line()], [["2026-12-21", "2026-12-24"], "3 nights", "December 25 is closed: ends December 24"]);
});

test("a closed day in the way says so in the line: where the stay stops, or that it begins again from the day that was pressed", () => {
  const { page, copy, day, isos, line, said, picker, at, stage } = open({ filled: false });
  const wall = (): Item => sheetWall();
  const sheetWall = (): Item => picker.querySelector(".xpui-date-range-picker__sheet:not([data-xpui-leaving]) .xpui-date-range-picker__wall")!;
  day("2026-12-28").click();
  day("2026-12-23").click(); // 25 and 26 are closed: the nearest of them stops it, from the 28th
  assert.deepEqual([isos(), line()], [["2026-12-27", "2026-12-28"], "December 26 is closed: ends December 27"]);
  assert.match(said(), /December 26 is closed: ends December 27$/);
  assert.equal(wall().hasAttribute("hidden"), true, "the bar would stand at the end of a row, where the stretch goes on in the next: it is not drawn");
  day("2026-12-20").click();
  day("2026-12-30").click(); // forward: the bar stands against the stay, in its row
  assert.deepEqual([isos(), line(), wall().hasAttribute("hidden")], [["2026-12-20", "2026-12-24"], "December 25 is closed: ends December 24", false]);
  day("2026-12-14").click();
  assert.equal(line(), "December 2026", "a press that closes nothing says the month again");

  copy.set("2026-12-24"); // the first day, and the last still to be chosen
  day("2026-12-28").click(); // no night fits before the 25th: it begins again from the day that was pressed
  assert.deepEqual([isos(), line()], [["2026-12-28", ""], "December 25 is closed: starts again December 28"]);
  assert.equal(said(), "Monday, December 28, 2026. December 25 is closed: starts again December 28");
  page.frames(120);
  assert.equal(Number(wall().style["--xpui-date-range-picker-stands"]), 0, "and no bar stands in the grid for it");
  stage().dispatchEvent(Object.assign(new Event("pointermove", { bubbles: true }), { pointerType: "mouse", pointerId: 1, isPrimary: true, ...at("2026-12-28") }));
  assert.equal(line(), "December 25 is closed: starts again December 28", "the pointer that stays on the pressed day leaves it");
  stage().dispatchEvent(Object.assign(new Event("pointermove", { bubbles: true }), { pointerType: "mouse", pointerId: 1, isPrimary: true, ...at("2026-12-30") }));
  assert.equal(line(), "December 2026", "pointing at a day that fits ends it");
  day("2026-12-30").click();
  assert.deepEqual([isos(), line()], [["2026-12-28", "2026-12-30"], "December 2026"]);
  page.frames(120);
});

test("the line is never higher than its bar: the words that fit are the ones said, down to the closed day alone", () => {
  const { picker, day, copy, line, said } = open({ filled: false });
  const bar = picker.querySelector(".xpui-date-range-picker__bar")!;
  const probe = picker.querySelector(".xpui-date-range-picker__probe")!;
  // a bar of 40px with lines of 18: two lines fit, three do not. The width: so many letters to a line
  const room = { letters: 100 };
  Object.defineProperty(bar, "offsetHeight", { get: () => 40 });
  Object.defineProperty(probe, "offsetHeight", { get: () => Math.ceil(probe.textContent.length / room.letters) * 18 });
  const press = (): void => {
    copy.set("2026-12-24");
    day("2026-12-28").click();
  };
  press();
  assert.equal(line(), "December 25 is closed: starts again December 28", "room enough: the whole of it");
  room.letters = 20; // 47 letters: three lines. In short, 37: two
  press();
  assert.equal(line(), "Dec 25 is closed: starts again Dec 28");
  assert.match(said(), /December 25 is closed: starts again December 28$/, "a screen reader hears the whole, and the same words in any width");
  room.letters = 12; // two lines are 24 letters: the closed day alone
  press();
  assert.equal(line(), "December 25 is closed");
  room.letters = 10; // 20 letters: and that one only in short
  press();
  assert.equal(line(), "Dec 25 is closed");
  copy.set("2026-12-20");
  day("2026-12-30").click(); // a stay that is cut: the same order
  assert.equal(line(), "Dec 25 is closed");
  room.letters = 18;
  copy.set("2026-12-20");
  day("2026-12-30").click();
  assert.equal(line(), "Dec 25 is closed: ends Dec 24");
  room.letters = 100;
  copy.set("2026-12-20");
  day("2026-12-30").click();
  assert.equal(line(), "December 25 is closed: ends December 24");
  assert.equal(picker.querySelector(".xpui-date-range-picker__line")!.children.length, 3, "the probe is the line's third part, and the two that turn are the first two");
});

test("what the line has tried or said before leaves nothing behind that could be taller than its bar: the probe and the back part are empty", () => {
  const { page, picker, day, copy, line } = open({ filled: false });
  const parts = Array.from(picker.querySelector(".xpui-date-range-picker__line")!.children as unknown as ArrayLike<Item>);
  const bar = picker.querySelector(".xpui-date-range-picker__bar")!;
  const room = { letters: 100 };
  Object.defineProperty(bar, "offsetHeight", { get: () => 40 });
  Object.defineProperty(parts[2]!, "offsetHeight", { get: () => Math.ceil(parts[2]!.textContent.length / room.letters) * 18 });
  const restart = (): void => {
    copy.set("2026-12-24");
    day("2026-12-28").click();
  };
  const back = (): string => parts.slice(0, 2).map((part) => part.textContent).filter((words) => words !== line()).join("");
  restart();
  assert.equal(parts[2]!.textContent, "", "the words that were tried are not left on the probe");
  page.frames(200);
  assert.deepEqual([line(), back()], ["December 25 is closed: starts again December 28", ""], "and the part that was turned away is empty once the turn has ended");
  // narrower: the words step down at once, in place, with nothing of the longer ones left to be seen over the days
  room.letters = 20;
  for (const watching of page.watching) watching.told([]);
  assert.equal(line(), "Dec 25 is closed: starts again Dec 28");
  assert.equal(parts.slice(0, 2).filter((part) => part.textContent !== "").length, 1, "one of the two parts holds words, with no turn");
  assert.equal(picker.querySelector(".xpui-date-range-picker__line")!.style["--xpui-date-range-picker-cut"], "1.0000");
  assert.equal(parts[2]!.textContent, "");
  room.letters = 100;
  for (const watching of page.watching) watching.told([]);
  assert.equal(line(), "December 25 is closed: starts again December 28", "and wider they go back up");
});

test("the cell that counts the nights is not drawn while there is nothing to count, and keeps its room", () => {
  const { page, copy, picker, day } = open();
  const cell = picker.querySelector(".xpui-date-range-picker__count")!;
  page.frames(200);
  assert.equal(cell.hasAttribute("data-xpui-shut"), false, "days are chosen: it says how many");
  copy.set("", "");
  page.frames(200);
  assert.equal(cell.hasAttribute("data-xpui-shut"), true, "nothing chosen: no thin bar of color between the days");
  assert.ok(picker.querySelector(".xpui-date-range-picker__room"), "its room is still there");
  day("2026-12-16").click();
  day("2026-12-19").click();
  page.frames(200);
  assert.equal(cell.hasAttribute("data-xpui-shut"), false);
  picker.querySelectorAll(".xpui-form-field__control")[0]!.value = "13/45/2026";
  picker.querySelectorAll(".xpui-form-field__control")[0]!.dispatchEvent(new Event("input", { bubbles: true }));
  page.frames(200);
  assert.equal(cell.hasAttribute("data-xpui-shut"), true, "a day that was refused leaves no night to count");
});

test("the keys: arrows only go, Shift and arrows pull from the end that has the focus, Enter begins and ends", () => {
  const { page, day, isos, count, line } = open();
  day("2026-12-11").focus();
  page.press("ArrowRight");
  assert.deepEqual([page.active?.getAttribute("data-xpui-day"), isos()], ["2026-12-12", ["2026-12-08", "2026-12-11"]]);
  page.press("ArrowLeft");
  page.press("ArrowRight", { shiftKey: true });
  page.press("ArrowDown", { shiftKey: true });
  assert.deepEqual([isos(), count()], [["2026-12-08", "2026-12-19"], "11 nights"], "the last day moved, the first stayed");
  page.press("ArrowDown", { shiftKey: true });
  assert.deepEqual([isos(), line()], [["2026-12-08", "2026-12-24"], "December 25 is closed: ends December 24"]);
  page.press("PageDown");
  assert.equal(line(), "January 2027");
  page.press("Enter");
  assert.deepEqual(isos(), ["2027-01-24", ""]);
  page.press("ArrowRight");
  page.press("ArrowRight");
  page.press("Enter");
  assert.deepEqual([isos(), count()], [["2027-01-24", "2027-01-26"], "2 nights"]);
});

test("typed, pasted as two, or counted in days; reset and the form", () => {
  const { form, texts, isos, count, line, type, told } = open();
  type(0, "12/17/2026 - 12/24/2026");
  assert.deepEqual([isos(), texts.map((text) => text.value), count()], [["2026-12-17", "2026-12-24"], ["12/17/2026", "12/24/2026"], "7 nights"]);
  type(1, "13/45/2026");
  texts[1]!.setAttribute("aria-invalid", "true"); // as the field does when it is left
  assert.deepEqual([isos()[1], texts[1]!.getAttribute("data-test-wrong")], ["", "Write the day as MM/DD/YYYY"]);
  type(0, "1/30/2027 - 5/22/2027");
  assert.deepEqual([isos(), count(), texts[1]!.hasAttribute("aria-invalid"), line()], [["2027-01-30", "2027-05-22"], "112 nights", false, "January 2027"], "the other field's complaint is taken back");
  type(1, "1/20/2027");
  assert.deepEqual([isos(), texts[1]!.getAttribute("data-test-wrong")], [["2027-01-30", ""], "The last day is before the first"]);
  assert.equal(told.at(-1)?.start, "2027-01-30");
  form.dispatchEvent(new Event("reset", { bubbles: true }));
  mock.timers.tick(1);
  assert.deepEqual([isos(), texts.map((text) => text.value)], [["2026-12-08", "2026-12-11"], ["12/08/2026", "12/11/2026"]]);
  const days = open({ counts: "days" });
  assert.equal(days.count(), "4 days", "days count the first and the last");
  const empty = open({ filled: false });
  assert.deepEqual([empty.isos(), empty.said(), empty.count()], [["", ""], "", ""], "nothing is said before anyone asks");
});

test("the short date previews the keyboard choice without changing a submitted date", () => {
  const { page, picker, day, isos, copy } = open({ filled: false });
  day("2026-12-10").focus();
  page.press("Enter");
  page.press("ArrowRight");
  const dates = picker.querySelectorAll(".xpui-date-range-picker__summary");
  assert.deepEqual(Array.from(dates, (date) => date.textContent), ["Dec 10", "Dec 11"]);
  assert.equal(dates[1]!.hasAttribute("data-xpui-preview"), true);
  assert.equal(isos()[1], "");
  page.press("Enter");
  assert.equal(dates[1]!.hasAttribute("data-xpui-preview"), false);
  assert.equal(isos()[1], "2026-12-11");
  copy.destroy();
  assert.equal(picker.querySelectorAll(".xpui-date-range-picker__summary").length, 0);
});

test("taken away it puts the markup back, and can be mounted again", () => {
  const { picker, copy, texts } = open();
  copy.destroy();
  assert.deepEqual([texts.map((text) => [text.name, text.value]), picker.querySelectorAll(".xpui-date-range-picker__iso").length, picker.querySelector(".xpui-date-range-picker__stage")!.children.length], [[["arrival", "2026-12-08"], ["departure", "2026-12-11"]], 0, 0]);
  const again = mount(asRoot(picker));
  assert.equal(again.value().nights, 3);
});

test("while the other end is only looked at, the form and the page keep what is chosen; only the drawing and the count show it", () => {
  const { page, day, isos, texts, copy, told, count } = open({ filled: false });
  day("2026-12-10").focus();
  page.press("Enter");
  page.press("ArrowRight");
  page.press("ArrowRight");
  page.press("ArrowRight");
  assert.equal(count(), "3 nights", "the count shows the stretch looked at");
  assert.deepEqual([isos(), texts.map((text) => text.value), copy.value().end, told.at(-1)?.end], [["2026-12-10", ""], ["12/10/2026", ""], "", ""], "the form sends only what is chosen");
  page.press("Enter");
  assert.deepEqual([isos(), copy.value().nights], [["2026-12-10", "2026-12-13"], 3]);
  day("2026-12-13").click();
  page.press("ArrowRight");
  assert.deepEqual([isos(), texts[1]!.value], [["2026-12-13", ""], ""]);
  page.press("Escape");
  assert.deepEqual([isos(), texts[1]!.value], [["2026-12-10", "2026-12-13"], "12/13/2026"]);
});

test("the page's own days: what it wrote comes back on reset after a new mount, and what was typed before the script ran is kept", () => {
  const { form, picker, copy, day, isos } = open();
  day("2026-12-14").click();
  day("2026-12-16").click();
  copy.destroy();
  const again = mount(asRoot(picker));
  assert.deepEqual(again.value().start, "2026-12-14", "mounted on what was chosen");
  form.dispatchEvent(new Event("reset", { bubbles: true }));
  mock.timers.tick(1);
  assert.deepEqual(isos(), ["2026-12-08", "2026-12-11"], "reset gives the page's days");
  const early = open({ filled: false }, (texts) => {
    texts[0]!.value = "12/20/2026";
    texts[1]!.value = "12/23/2026";
  });
  assert.deepEqual([early.isos(), early.texts.map((text) => text.value), early.count()], [["2026-12-20", "2026-12-23"], ["12/20/2026", "12/23/2026"], "3 nights"]);
});

test("a typed day that can't be taken stays as typed, with its complaint, when the month turns", () => {
  const { picker, texts, type } = open();
  type(1, "12/28/2026");
  type(0, "12/25/2026");
  const said = texts[0]!.getAttribute("data-test-wrong");
  picker.querySelector('.xpui-date-range-picker__step[data-xpui-way="1"]')!.click();
  assert.deepEqual([texts[0]!.value, texts[0]!.getAttribute("data-test-wrong")], ["12/25/2026", said]);
  assert.ok(said);
});

test("from the page: a stretch over a closed day or past the last stops there; a far year is read at once; taken away, nothing of it is left", () => {
  const { copy, isos, line, picker, day, said } = open();
  copy.set("2026-12-20", "2026-12-30");
  assert.deepEqual([isos(), line()], [["2026-12-20", "2026-12-24"], "December 25 is closed: ends December 24"]);
  copy.set("2027-11-20", "2027-12-30");
  assert.deepEqual(isos(), ["2027-11-20", "2027-11-30"]);
  const far = open({}, (texts) => texts[0]!.closest(".xpui-date-range-picker")!.removeAttribute("data-xpui-max"));
  far.type(0, "12/27/2026");
  const started = performance.now();
  far.type(1, "12/31/9999");
  far.type(1, "12/30/9999");
  const took = performance.now() - started;
  assert.ok(took < 150, `typing a far year takes ${Math.round(took)} ms`);
  assert.equal(far.isos()[1], "9999-12-30");
  day("2027-11-22").click();
  assert.notEqual(said(), "", "something was said");
  copy.destroy();
  assert.deepEqual([picker.querySelector(".xpui-date-range-picker__said")!.textContent, picker.querySelectorAll('[aria-disabled="true"]').length], ["", 0]);
});

test("a finger that rests on a day and lifts without moving chooses nothing: what is seen is what is sent", () => {
  const { page, day, isos, texts, copy, at, stage } = open();
  day("2026-12-16").click();
  page.pointer("pointerdown", day("2026-12-19"), at("2026-12-19", { pointerType: "touch" }));
  mock.timers.tick(230);
  page.pointer("pointerup", stage(), at("2026-12-19", { pointerType: "touch", buttons: 0 })); // a phone sends no click after a long press
  assert.deepEqual([texts.map((text) => text.value), isos(), copy.value().end], [["12/16/2026", ""], ["2026-12-16", ""], ""]);
});

test("a pull given up with Escape: letting go on its first day begins nothing, and a refused typed day keeps its complaint", () => {
  const { page, day, isos, at, stage, copy } = open();
  page.pointer("pointerdown", day("2026-12-16"), at("2026-12-16"));
  page.pointer("pointermove", stage(), at("2026-12-19"));
  assert.deepEqual([copy.value().start, copy.value().end], ["2026-12-08", "2026-12-11"], "value() is what is chosen, also while a hand pulls");
  page.pointer("pointermove", stage(), at("2026-12-16"));
  page.press("Escape");
  page.pointer("pointerup", day("2026-12-16"), at("2026-12-16", { buttons: 0 }));
  page.clickOn(day("2026-12-16"), 1);
  assert.deepEqual(isos(), ["2026-12-08", "2026-12-11"]);
  const typed = open();
  typed.type(1, "12/28/2026");
  typed.type(0, "12/25/2026");
  typed.page.pointer("pointerdown", typed.day("2026-12-16"), typed.at("2026-12-16"));
  typed.page.pointer("pointermove", typed.stage(), typed.at("2026-12-19"));
  typed.page.press("Escape");
  assert.deepEqual([typed.texts[0]!.value, typed.texts[0]!.getAttribute("data-test-wrong")], ["12/25/2026", "December 25 is closed"]);
  typed.copy.destroy();
  assert.equal(typed.texts[0]!.value, "12/25/2026", "taken away, the typed day stays as typed");
});

test("from the page, a first day that can't be taken is not chosen, and says why", () => {
  const { copy, isos, texts } = open();
  copy.set("2026-12-25", "2026-12-28");
  assert.deepEqual([isos()[0], texts[0]!.value, texts[0]!.getAttribute("data-test-wrong")], ["", "12/25/2026", "December 25 is closed"]);
  copy.set("2027-12-05", "2027-12-10");
  assert.deepEqual([isos(), texts[0]!.getAttribute("data-test-wrong")], [["", ""], "Open until November 30"]);
  copy.set("2026-12-08", "2026-12-11");
  assert.deepEqual([isos(), texts[0]!.hasAttribute("data-test-wrong")], [["2026-12-08", "2026-12-11"], false], "a good one takes the complaint back");
  const closed = open({}, (fields) => {
    fields[0]!.setAttribute("value", "2026-12-26"); // what the page wrote, as the field has it
    fields[0]!.value = "2026-12-26";
  });
  assert.deepEqual([closed.isos()[0], closed.texts[0]!.getAttribute("data-test-wrong")], ["", "December 26 is closed"]);
});

test("with a rule of the page's own, a far year or one before the first day is read at once", () => {
  const far = open({}, (texts) => texts[0]!.closest(".xpui-date-range-picker")!.removeAttribute("data-xpui-max"));
  far.copy.disable(() => false);
  far.type(0, "12/27/2026");
  let started = performance.now();
  far.type(1, "12/31/9999");
  assert.ok(performance.now() - started < 150, `forwards: ${Math.round(performance.now() - started)} ms`);
  started = performance.now();
  far.type(1, "12/31/1000");
  assert.ok(performance.now() - started < 150, `backwards: ${Math.round(performance.now() - started)} ms`);
  assert.equal(far.texts[1]!.getAttribute("data-test-wrong"), "The last day is before the first");
});

test("the demo", async () => {
  await checkDemo(demo, () => {
    const { page, copy, picker, day } = open();
    return { page, copy, look: () => [copy.value(), picker.querySelector(".xpui-date-range-picker__said")!.textContent], use: () => void day("2026-12-21").click() };
  });
});

test("the departure marker lands on the requested date before the tint settles", () => {
  const { picker, page, copy } = open();
  const marker = () => picker.querySelector("[data-xpui-departure]")?.textContent;
  for (const end of ["22", "12", "24", "10"]) {
    copy.set("2026-12-08", "2026-12-" + end);
    assert.equal(marker(), end);
    page.frame();
    assert.equal(marker(), end);
  }
});
