import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, Item } from "../dialog/fake-page.ts";
import { events, mount } from "./date-picker.ts";
import { addDays, addMonths, asciiDigits, formatDay, layoutOf, parseTyped, sheetOf, toIso, weekStartOf, wordsOf } from "./dates.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";

// the page that stands in for the browser has no custom validity: this one keeps it as a field does
Object.assign(Item.prototype, {
  setCustomValidity(this: Item, words: string): void {
    if (words) this.setAttribute("data-test-wrong", words);
    else this.removeAttribute("data-test-wrong");
  },
});

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(values: object = { range: true, stands: true }) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(`<form>${piece.markup(attributes(rootAttributes(piece, all)), all as never)}</form>`) as [Item];
  page.body.append(root);
  const picker = root.querySelector(".xpui-date-picker")!;
  // the count is one line of 18px high, as in the stylesheet
  Object.assign(picker.querySelector(".xpui-date-picker__count")!, { box: { left: 0, top: 0, width: 100, height: 18 } });
  const copy = mount(asRoot(picker));
  const told: { start: string; end: string; nights: number }[] = [];
  picker.addEventListener(events.change, ((event: CustomEvent) => void told.push(event.detail)) as never);
  const texts = picker.querySelectorAll(".xpui-form-field__control");
  const day = (iso: string): Item => picker.querySelector(`[data-xpui-day="${iso}"]`)!;
  return {
    page, root, picker, copy, texts, told, day,
    isos: (): string[] => picker.querySelectorAll(".xpui-date-picker__iso").map((one) => one.value),
    /** As it is read: the words, and the number between them once it has stopped turning. */
    count: (): string => {
      mock.timers.tick(700);
      const [before, after] = picker.querySelectorAll(".xpui-date-picker__words").map((one) => one.textContent);
      const number = picker.querySelector(".xpui-date-picker__number")!;
      return `${before}${number.hasAttribute("hidden") ? "" : number.querySelector(".xpui-rolling-number__said")!.textContent}${after}`;
    },
    title: (): string => picker.querySelector(".xpui-date-picker__sheet:not([data-xpui-leaving]) .xpui-date-picker__title")!.textContent,
    /** The nights as they are drawn, once nothing moves any more: from the first day to as far as the stay reaches, the same in each row. */
    nights: (): number => {
      page.frames(120);
      const all = picker.querySelectorAll(".xpui-date-picker__sheet:not([data-xpui-leaving]) .xpui-date-picker__nights[data-xpui-shown]").map((row) => {
        const [from, to] = ["from", "to"].map((end) => Number(row.style[`--xpui-date-picker-${end}`]));
        return to! - from!;
      });
      assert.ok(all.every((one) => one === all[0]), `the rows agree: ${all}`);
      return all[0] ?? 0;
    },
    point(iso: string): void {
      picker.querySelector(`[data-xpui-day="${iso}"]`)!.dispatchEvent(Object.assign(new Event("pointerover", { bubbles: true }), { pointerType: "mouse" }));
    },
    type(index: number, text: string): void {
      texts[index]!.value = text;
      texts[index]!.dispatchEvent(new Event("input", { bubbles: true }));
    },
  };
}

/** Days are read as a language writes them, and a week begins where the language says. */
function checkLanguage(): void {
  const us = layoutOf("en-US");
  const de = layoutOf("de-DE");
  assert.deepEqual([us.order.join(""), us.shape, de.order.join(""), de.shape], ["mdy", "MM/DD/YYYY", "dmy", "DD.MM.YYYY"]);
  const same = (text: string, layout: typeof us, done = true): string | undefined => {
    const day = parseTyped(text, layout, done);
    return day && toIso(day);
  };
  assert.deepEqual([same("12/24/2026", us), same("24.12.2026", de), same("24-12-2026", de), same("2026-12-24", de), same("24122026", de), same("٢٤.١٢.٢٠٢٦", de)], Array(6).fill("2026-12-24"));
  assert.deepEqual([same("31.06.2026", de), same("24.12.26", de, false), same("24.12.26", de, true), same("1.2", de)], [undefined, undefined, "2026-12-24", undefined], "only a day that is there, and four figures of the year while typing");
  assert.deepEqual([weekStartOf("en-US"), weekStartOf("de-DE")], [0, 1]);
  const sheet = sheetOf(2026, 12, 1);
  assert.deepEqual([sheet.length, toIso(sheet[0]!), toIso(sheet[41]!)], [42, "2026-11-30", "2027-01-10"], "six weeks, the most a month can need");
  assert.equal(toIso(addMonths({ y: 2026, m: 1, d: 31 }, 1)), "2026-02-28");
  assert.equal(toIso(addDays({ y: 2026, m: 12, d: 31 }, 1)), "2027-01-01");
}

test("typed or pasted in a language, the form gets the day as 2026-12-24, and a reset brings the first days back", () => {
  checkLanguage();
  const { picker, texts, isos, told, type, count, root } = open({ range: true, stands: true });
  assert.deepEqual([texts.map((one) => one.value), isos(), count()], [["12/18/2026", "12/22/2026"], ["2026-12-18", "2026-12-22"], "4 nights"]);
  type(0, "12/20/2026");
  assert.deepEqual([isos(), count(), told.at(-1)?.nights], [["2026-12-20", "2026-12-22"], "2 nights", 2], "the days follow what is typed");
  type(1, "12/2/2026"); // pasted with the wrong order of figures: that is the 2nd of December
  assert.equal(isos()[1], "2026-12-02");
  assert.equal(picker.querySelector(".xpui-date-picker__field:nth-of-type(2) .xpui-form-field__control")?.getAttribute("data-xpui-wrong") ?? texts[1]!.getAttribute("data-xpui-wrong"), "The last day is before the first");
  type(1, "13/45/2026");
  assert.deepEqual([isos()[1], texts[1]!.getAttribute("data-xpui-wrong")], ["", "Write the day as MM/DD/YYYY"]);
  type(1, "12/24/2026"); // closed on the 24th and the 25th
  assert.deepEqual([isos()[1], texts[1]!.getAttribute("data-xpui-wrong")], ["", "This day can't be chosen"]);
  type(1, "12/27/2026"); // a stay never runs over a closed day, and says which
  assert.deepEqual([isos(), texts[1]!.getAttribute("data-xpui-wrong"), count()], [["2026-12-20", ""], "December 24 is closed", "December 24 is closed"]);
  type(1, "12/23/2026");
  assert.deepEqual([isos(), count()], [["2026-12-20", "2026-12-23"], "3 nights"]);
  root.dispatchEvent(new Event("reset", { bubbles: true }));
  mock.timers.tick(1);
  assert.deepEqual([isos(), texts.map((one) => one.value)], [["2026-12-18", "2026-12-22"], ["12/18/2026", "12/22/2026"]]);
});

test("the keyboard: arrows move over the days and the months, Enter chooses, the last day is the nights", () => {
  const { page, picker, day, isos, count, title, nights, copy, told } = open({ range: true, stands: true });
  assert.deepEqual([title(), nights()], ["December 2026", 4]);
  day("2026-12-18").focus();
  page.press("ArrowRight");
  assert.equal(page.active, day("2026-12-19"));
  page.press("ArrowDown");
  assert.equal(page.active, day("2026-12-26"), "a week down");
  page.press("Home");
  assert.equal(page.active, day("2026-12-20"), "the week begins on Sunday here");
  page.press("PageDown");
  assert.deepEqual([title(), page.active?.getAttribute("data-xpui-day")], ["January 2027", "2027-01-20"]);
  page.press("PageUp");
  page.press("Enter");
  assert.deepEqual([isos(), count(), nights()], [["2026-12-20", ""], "Now the last day", 0], "a first press starts the stay");
  day("2026-12-23").click();
  assert.deepEqual([isos(), count(), nights(), copy.value()], [["2026-12-20", "2026-12-23"], "3 nights", 3, { start: "2026-12-20", end: "2026-12-23" }]);
  assert.equal(told.at(-1)?.nights, 3);
  day("2026-12-21").click(); // on or before the first day starts again
  day("2026-12-19").click();
  assert.deepEqual(isos(), ["2026-12-19", ""]);
  day("2026-12-24").click(); // closed days can't be chosen
  assert.deepEqual(isos(), ["2026-12-19", ""]);
  assert.ok(picker.querySelector('[aria-selected="true"]'));
});

test("pointing past a closed day the stay stops the day before and says why, and what is shown is what is chosen", () => {
  const { page, day, isos, count, nights, point, picker } = open();
  day("2026-12-20").click();
  point("2026-12-22");
  assert.deepEqual([nights(), count()], [2, "2 nights"]);
  point("2026-12-30");
  assert.deepEqual([nights(), count()], [3, "3 nights. December 24 is closed"]);
  point("2026-12-21");
  assert.deepEqual([nights(), count()], [1, "1 night"], "and it shrinks back");
  point("2026-12-24");
  assert.deepEqual([nights(), isos()], [3, ["2026-12-20", ""]], "nothing is chosen yet");
  day("2026-12-30").click();
  assert.deepEqual([nights(), isos(), count()], [3, ["2026-12-20", "2026-12-23"], "3 nights. December 24 is closed"]);

  day("2026-12-23").click(); // the next day is closed: no night fits
  point("2026-12-28");
  assert.deepEqual([nights(), count()], [0, "December 24 is closed"]);
  day("2026-12-28").click();
  assert.deepEqual([isos(), count()], [["2026-12-28", ""], "December 24 is closed: starts again December 28"], "so it starts there, and says why");
  page.frames(200);
  assert.equal(page.waiting(), 0, "at rest nothing runs");
  assert.equal(picker.querySelectorAll("[data-xpui-shown]").length, 1);
});

test("a calendar that stands open never closes: its button takes the focus into it, and Escape leaves it as it is", () => {
  for (const values of [{ range: true, stands: true }, { stands: true }]) {
    const { page, picker, copy, day, told } = open(values);
    const opener = picker.querySelector(".xpui-date-picker__opener")!;
    const panel = picker.querySelector(".xpui-date-picker__panel")!;
    const toggles: unknown[] = [];
    picker.addEventListener("xpui-date-picker-toggle", ((event: CustomEvent) => void toggles.push(event.detail)) as never);
    const standing = (): unknown[] => [copy.isOpen, panel.hasAttribute("popover"), opener.getAttribute("aria-expanded"), picker.getAttribute("data-xpui-at"), panel.hasAttribute("inert")];
    const first = standing();
    assert.deepEqual(first, [true, false, "true", "below", false]);
    page.click(opener);
    assert.equal(page.active, day(values.range ? "2026-12-18" : toIso(sheetOf(2026, 12, 0).find((one) => one.m === 12 && one.d === 13)!)), "the chosen day, or today, takes the focus");
    mock.timers.tick(700);
    assert.deepEqual(standing(), first, "the calendar stays as it stood");
    page.press("Escape");
    mock.timers.tick(700);
    assert.deepEqual([standing(), toggles], [first, []], "Escape leaves it standing, and nothing is told");
    assert.ok(page.active?.hasAttribute("data-xpui-day"), "the focus stays in the calendar");
    page.click(opener); // again: it does not close, and does not come back over the page lower down
    opener.click(); // and from the keyboard, which is a click with no detail
    mock.timers.tick(700);
    assert.equal(page.active?.hasAttribute("data-xpui-day"), true);
    assert.deepEqual([standing(), toggles], [first, []]);
    copy.close();
    page.press("Escape");
    mock.timers.tick(700);
    assert.deepEqual([standing(), toggles], [first, []], "the call to close changes nothing either");
    day("2026-12-21").click();
    assert.equal(told.length, 1, "a day can still be chosen");
  }
});

test("a press that would run a stay over a closed day begins it again, and the count says which day was closed and where it begins", () => {
  const { page, day, isos, count, nights, point, copy } = open();
  day("2026-12-23").click();
  assert.equal(count(), "Now the last day");
  day("2026-12-27").click(); // 24 and 25 are closed
  assert.deepEqual([isos(), count()], [["2026-12-27", ""], "December 24 is closed: starts again December 27"], "it no longer says it waits for the last day, as if nothing had happened");
  point("2026-12-27");
  assert.equal(count(), "December 24 is closed: starts again December 27", "the pointer that stays on the pressed day leaves the words");
  point("2026-12-29");
  assert.deepEqual([nights(), count()], [2, "2 nights"], "pointing at a day that fits ends them");
  day("2026-12-30").click();
  assert.deepEqual([isos(), count()], [["2026-12-27", "2026-12-30"], "3 nights"]);
  day("2026-12-20").click();
  day("2026-12-22").click();
  copy.set("2026-12-23");
  day("2026-12-27").click();
  assert.match(count(), /December 24 is closed/);
  copy.set("2026-12-20");
  assert.equal(count(), "Now the last day", "a stay that is set from the page has no such words");
  day("2026-12-19").click(); // on or before the first day: a plain restart, nothing closed in between
  assert.equal(count(), "Now the last day");
  page.frames(200);
  assert.equal(page.waiting(), 0);
});

test("the words about a closed day take as little room as they must: the calendar never grows for them", () => {
  const { picker, day, count, copy, point } = open();
  const foot = picker.querySelector(".xpui-date-picker__count")!;
  const room = { letters: 100 }; // two lines of 18px are what there is room for
  Object.defineProperty(foot, "offsetHeight", { get: () => Math.ceil(foot.querySelectorAll(".xpui-date-picker__words").reduce((all, part) => all + part.textContent.length, 1) / room.letters) * 18 });
  const restart = (): string => {
    copy.set("2026-12-23");
    day("2026-12-27").click();
    return count();
  };
  assert.equal(restart(), "December 24 is closed: starts again December 27");
  room.letters = 20; // 47 letters are three lines
  assert.equal(restart(), "Dec 24 is closed: starts again Dec 27");
  room.letters = 12;
  assert.equal(restart(), "Dec 24 is closed", "and the closed day alone, where even that is too much");
  room.letters = 20;
  copy.set("2026-12-20");
  day("2026-12-20").click();
  point("2026-12-30");
  assert.equal(count(), "3 nights. December 24 is closed", "a stay that stops: this fits");
  room.letters = 14; // 31 letters, 3 lines; in short 27, 2 lines
  point("2026-12-21");
  point("2026-12-30");
  assert.equal(count(), "3 nights. Dec 24 is closed");
});

test("when the calendar's width changes, the words about a closed day are set again for the room there is, and only then", () => {
  const { page, picker, day, count, copy } = open();
  const foot = picker.querySelector(".xpui-date-picker__count")!;
  const panel = picker.querySelector(".xpui-date-picker__panel")!;
  const room = { letters: 100 };
  Object.defineProperty(foot, "offsetHeight", { get: () => Math.ceil(foot.querySelectorAll(".xpui-date-picker__words").reduce((all, part) => all + part.textContent.length, 1) / room.letters) * 18 });
  const resize = (width: number): void => {
    Object.assign(panel, { box: { ...panel.box, width } });
    for (const watching of page.watching) watching.told([{ target: panel }]);
    page.frames(3);
  };
  copy.set("2026-12-23");
  day("2026-12-27").click();
  assert.equal(count(), "December 24 is closed: starts again December 27");
  room.letters = 20; // narrower: three lines of the long words, two of the short
  resize(250);
  assert.equal(count(), "Dec 24 is closed: starts again Dec 27");
  resize(250); // nothing has changed
  assert.equal(count(), "Dec 24 is closed: starts again Dec 27");
  room.letters = 100;
  resize(400);
  assert.equal(count(), "December 24 is closed: starts again December 27", "and wider they go back up");
  copy.set("2026-12-20");
  room.letters = 5;
  resize(100);
  assert.equal(count(), "Now the last day", "a count with no closed day in it is left as it is");
  page.frames(200);
  assert.equal(page.waiting(), 0, "nothing is left waiting");
});

test("a stay runs on over the end of a row and of a month, and one day has no nights", () => {
  const { page, picker, copy, nights, count } = open();
  copy.set("2026-12-29", "2027-01-05");
  const rows = (): number => picker.querySelectorAll(".xpui-date-picker__sheet:not([data-xpui-leaving]) [data-xpui-shown]").length;
  assert.deepEqual([nights(), count(), rows()], [7, "7 nights", 1]);
  picker.querySelectorAll(".xpui-date-picker__step")[1]!.click();
  page.frames(200);
  assert.deepEqual([nights(), rows()], [7, 2], "January has the same stay in its first two rows");
  copy.set("2027-01-12");
  assert.deepEqual([nights(), rows(), count()], [0, 1, "Now the last day"]);
  const weeks = (month: string): [number, number] => {
    copy.set(`${month}-01`);
    page.frames(200);
    const sheet = picker.querySelector(".xpui-date-picker__sheet:not([data-xpui-leaving])")!;
    return [sheet.querySelectorAll(".xpui-date-picker__row").length, Number(sheet.style["--xpui-date-picker-weeks"])];
  };
  assert.deepEqual([weeks("2026-02"), weeks("2026-12"), weeks("2026-08")], [[4, 4], [5, 5], [6, 6]], "a month has the weeks it needs and no empty one, and says how many");
});

test("it never plays by itself", async () => {
  await checkDemo(demo, () => {
    const { page, copy, picker, day } = open({ range: true, stands: true });
    return { page, copy, look: () => [copy.value(), picker.querySelector(".xpui-date-picker__said")!.textContent], use: () => void day("2026-12-21").click() };
  });
});

test("without the script the fields are plain text that send what is typed, and the script takes the name over and gives it back", () => {
  const page = fakePage();
  const all = normalizeValues(piece, { range: true, stands: true } as never);
  const [form] = page.read(`<form>${piece.markup(attributes(rootAttributes(piece, all)), all as never)}</form>`) as [Item];
  page.body.append(form);
  const picker = form.querySelector(".xpui-date-picker")!;
  const texts = picker.querySelectorAll(".xpui-form-field__control");
  assert.deepEqual(texts.map((one) => [one.name, one.value]), [["arrival", "2026-12-18"], ["departure", "2026-12-22"]], "a typed day is what is sent");
  assert.equal(picker.querySelectorAll(".xpui-date-picker__iso").length, 0, "no hidden field sends the starting day instead");
  assert.equal(picker.hasAttribute("data-xpui-at"), false, "a calendar that nothing draws is not placed");
  assert.equal(picker.hasAttribute("data-xpui-mounted"), false);
  const copy = mount(asRoot(picker));
  assert.equal(picker.hasAttribute("data-xpui-mounted"), true, "the stylesheet hides the calendar only until this is there: after it a closed one keeps its room");
  assert.deepEqual(texts.map((one) => one.name), ["", ""], "the name has moved to the hidden field");
  assert.deepEqual(picker.querySelectorAll(".xpui-date-picker__iso").map((one) => [one.name, one.value, one.type]), [["arrival", "2026-12-18", "hidden"], ["departure", "2026-12-22", "hidden"]]);
  assert.equal(picker.getAttribute("data-xpui-at"), "below", "set when it stands open");
  copy.destroy();
  assert.equal(picker.hasAttribute("data-xpui-mounted"), false);
  assert.deepEqual(texts.map((one) => [one.name, one.value]), [["arrival", "2026-12-18"], ["departure", "2026-12-22"]], "the plain fields are back");
  assert.equal(picker.querySelectorAll(".xpui-date-picker__iso").length, 0);
});

test("a day written in a language with its own calendar is the same day in ours, and reads back as it", () => {
  const day = { y: 2026, m: 12, d: 18 };
  for (const locale of ["th", "th-TH-u-ca-buddhist", "fa", "ar-SA", "ja-JP-u-ca-japanese", "en-u-ca-hebrew"]) {
    const text = formatDay(day, locale);
    const read = parseTyped(text, layoutOf(locale));
    assert.equal(read && toIso(read), "2026-12-18", `${locale}: ${text}`);
    assert.match(asciiDigits(wordsOf(day, locale, { month: "long", year: "numeric" })), /2026/, `${locale}: the year of the heading`);
  }
});
