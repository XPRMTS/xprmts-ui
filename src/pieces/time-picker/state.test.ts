import assert from "node:assert/strict";
import { test } from "node:test";
import { limitsOf, timeOf, valueOf, type Half } from "./clock.ts";
import { createState, type Rules, type State } from "./state.ts";

interface Sample extends Partial<Pick<Rules, "isNeeded" | "isLocked">> {
  readonly min?: string;
  readonly max?: string;
  readonly step?: number;
  readonly isTwelve?: boolean;
}

/** A state that writes down what a page would hear. */
function open(start = "", { min = "", max = "", step = 5, isTwelve = true, ...more }: Sample = {}) {
  const heard: string[] = [];
  const said: string[] = [];
  const rules = { clock: { isTwelve, am: "am", pm: "pm" }, limits: limitsOf({ min: timeOf(min), max: timeOf(max), step }), isNeeded: false, isLocked: false, ...more };
  let drawn: string | undefined;
  const state: State = createState(timeOf(start), () => rules, {
    show: () => (drawn = valueOf(state.time)),
    tell(what) {
      assert.equal(drawn, valueOf(state.time), "what is told is drawn already");
      heard.push(`${what} ${valueOf(state.time)}`);
    },
    stopped: (at) => said.push(at),
  });
  return { state, heard, said, rules, value: () => valueOf(state.time) };
}
const at = (value: string): number => timeOf(value)!;

/** Types a text key by key. Gives the value after every key. */
function keys({ state, value }: ReturnType<typeof open>, text: string): string[] {
  return Array.from(text, (_, i) => {
    state.typed(text.slice(0, i + 1));
    return value();
  });
}

const typed: readonly (readonly [text: string, after: readonly string[], end: string])[] = [
  ["7", [""], "07:00"],
  ["745", ["", "", ""], "07:45"],
  ["7:45", ["", "", "", "07:45"], "07:45"],
  ["7.45", ["", "", "", "07:45"], "07:45"],
  ["1130", ["", "", "", "11:30"], "11:30"], // and not 1:13 on the way
  ["11:30", ["", "", "", "", "11:30"], "11:30"],
  ["2:45pm", ["", "", "", "02:45", "14:45", "14:45"], "14:45"],
  ["2:45 pm", ["", "", "", "02:45", "02:45", "14:45", "14:45"], "14:45"],
  ["11:55 p.m.", ["", "", "", "", "11:55", "11:55", "23:55", "23:55", "23:55", "23:55"], "23:55"],
  ["3p", ["", "15:00"], "15:00"],
  ["19:45", ["", "", "", "", "19:45"], "19:45"],
  ["19h45", ["", "", "", "", "19:45"], "19:45"],
  ["12", ["", ""], "00:00"],
];

test("typing from empty, key by key: it follows whole times only, and Enter takes all of it", () => {
  for (const [text, after, end] of typed) {
    const picker = open();
    picker.state.type();
    assert.deepEqual(keys(picker, text), after, text);
    assert.equal(picker.state.isTyping, true);
    assert.ok(picker.heard.every((event) => event.startsWith("input")), "nothing is settled yet");
    picker.state.take();
    assert.equal(picker.value(), end, text);
    assert.deepEqual(picker.heard.filter((event) => event.startsWith("change")), [`change ${end}`], text);
    assert.equal(picker.state.isTyping, false);
  }
});

test("typing from a set time, key by key: the half of the day is the one it was in when typing began", () => {
  for (const [text, after, end] of typed) {
    const picker = open("21:20");
    const saysHalf = /[ph]/.test(text) || text === "19:45";
    const inEvening = (value: string): string => (value === "" ? "21:20" : value < "12:00" ? valueOf(at(value) + 720) : value);
    picker.state.type();
    assert.deepEqual(keys(picker, text), after.map(inEvening), text);
    picker.state.take();
    assert.equal(picker.value(), saysHalf ? end : inEvening(end), text);
    assert.equal(picker.heard.filter((event) => event.startsWith("change")).length, 1, text);
  }
});

test("a letter taken away again takes its half of the day with it", () => {
  const picker = open("09:30");
  for (const text of ["2:45p", "2:45"]) picker.state.typed(text);
  assert.equal(picker.value(), "02:45");
  picker.state.take();
  assert.equal(picker.value(), "02:45");
});

test("Escape puts back what was there, also nothing, and no change is told", () => {
  for (const start of ["", "09:30"]) {
    for (const [text] of typed) {
      const picker = open(start);
      picker.state.type();
      keys(picker, text);
      picker.state.giveUp();
      picker.state.take(); // what losing the focus does afterwards
      assert.equal(picker.value(), start, text);
      assert.ok(picker.heard.every((event) => event.startsWith("input")), text);
      if (picker.heard.length > 0) assert.equal(picker.heard.at(-1), `input ${start}`, "whoever listened to the way hears the way back");
    }
  }
});

test("nonsense and an empty field leave the time as it was", () => {
  for (const start of ["", "09:30"]) {
    for (const text of ["", "x", "25:00", "7:60", "11:3"]) {
      const picker = open(start);
      picker.state.type();
      picker.state.typed("10:15"); // it has followed this far
      picker.state.typed(text);
      picker.state.take();
      assert.equal(picker.value(), start, text);
      assert.equal(picker.heard.filter((event) => event.startsWith("change")).length, 0, text);
    }
  }
});

test("where the limits leave one half of the day only, a time without am or pm is in that one", () => {
  const ends = (text: string, sample: Sample, start = ""): string => {
    const picker = open(start, sample);
    picker.state.typed(text);
    picker.state.take();
    return picker.value();
  };
  const work = { min: "08:00", max: "18:00" };
  assert.deepEqual(["2", "2:45", "9", "12", "12:30", "5:59"].map((text) => ends(text, work)), ["14:00", "14:45", "09:00", "12:00", "12:30", "17:59"]);
  assert.equal(ends("9", work, "14:00"), "09:00", "from the afternoon as well");
  assert.equal(ends("7", work), "08:00", "in neither: the nearest limit, as before");
  assert.equal(ends("2am", work), "08:00", "who says am means am");
  assert.equal(ends("8", { min: "06:00", max: "22:00" }), "08:00", "both are possible: the half it is in");
  assert.equal(ends("8", { min: "06:00", max: "22:00" }, "14:00"), "20:00");
  const picker = open("", work);
  assert.deepEqual(keys(picker, "2:45"), ["", "", "", "14:45"], "and it follows there");
});

test("whoever pressed pm meant it, also where the limits leave only the morning for that hour", () => {
  const picker = open("", { min: "08:00", max: "18:00" });
  picker.state.choose("pm");
  picker.state.typed("9");
  picker.state.take();
  assert.deepEqual([picker.value(), picker.said], ["18:00", ["until"]]);
  const pressedOnTheWay = open("", { min: "08:00", max: "18:00" });
  pressedOnTheWay.state.typed("9");
  pressedOnTheWay.state.choose("pm");
  pressedOnTheWay.state.take();
  assert.deepEqual([pressedOnTheWay.value(), pressedOnTheWay.said], ["18:00", ["until"]]);
});

test("what is no time is said to be none, once, and only when nothing else comes of it", () => {
  const after = (start: string, ...does: ((state: ReturnType<typeof open>["state"]) => void)[]): unknown[] => {
    const picker = open(start);
    for (const act of does) act(picker.state);
    return [picker.value(), picker.said];
  };
  const banana = (state: ReturnType<typeof open>["state"]): void => state.typed("banana");
  for (const start of ["", "09:30"]) {
    assert.deepEqual(after(start, banana), [start, []], "not while someone types");
    assert.deepEqual(after(start, banana, (state) => state.take(), (state) => state.take()), [start, ["nonsense"]]);
    assert.deepEqual(after(start, (state) => state.typed("25:00"), (state) => state.take()), [start, ["nonsense"]]);
    for (const text of ["", "  "]) assert.deepEqual(after(start, (state) => state.typed(text), (state) => state.take()), [start, []], "emptied");
    assert.deepEqual(after(start, (state) => state.type(), (state) => state.take()), [start, []], "nothing typed");
    assert.deepEqual(after(start, banana, (state) => state.giveUp()), [start, []], "Escape");
    assert.deepEqual(after(start, banana, (state) => state.pickHour(15)), [start ? "15:30" : "15:00", []], "an hour pressed instead");
  }
});

test("typing on a 24-hour clock has no halves", () => {
  for (const [text, end] of [["7", "07:00"], ["12", "12:00"], ["0030", "00:30"], ["7pm", "19:00"]] as const) {
    const picker = open("21:20", { isTwelve: false });
    picker.state.typed(text);
    picker.state.take();
    assert.equal(picker.value(), end, text);
  }
});

test("am or pm chosen while there is no time counts for what is typed next", () => {
  const picker = open();
  picker.state.choose("pm");
  assert.deepEqual([picker.state.half, picker.value(), picker.heard.length], ["pm", "", 0]);
  picker.state.type();
  assert.deepEqual(keys(picker, "2:45"), ["", "", "", "14:45"]);
  picker.state.take();
  assert.equal(picker.value(), "14:45");
  // Escape, or nothing typed: the choice stays, and there is still no time
  for (const end of ["giveUp", "take"] as const) {
    const other = open();
    other.state.choose("pm");
    other.state.typed("2:45");
    if (end === "take") other.state.typed("");
    other.state[end]();
    assert.deepEqual([other.state.half, other.value()], ["pm", ""], end);
  }
});

test("am or pm pressed in the middle of typing is part of the same time: one change", () => {
  const picker = open("", { min: "08:00", max: "18:00" });
  picker.state.typed("2");
  picker.state.choose("pm");
  picker.state.take();
  assert.deepEqual([picker.value(), picker.heard, picker.said], ["14:00", ["input 14:00", "change 14:00"], []]);
  // before the first key as well: the figure that stands there is what is meant
  const other = open("09:30");
  other.state.type();
  other.state.choose("pm");
  assert.equal(other.value(), "21:30");
  other.state.take();
  assert.deepEqual(other.heard, ["input 21:30", "change 21:30"]);
  // and with nothing typed at all, it is still chosen
  const empty = open();
  empty.state.type();
  empty.state.choose("pm");
  empty.state.take();
  assert.deepEqual([empty.state.half, empty.value(), empty.heard.length], ["pm", "", 0]);
});

test("the chosen am or pm changes nothing, the other one moves the time by half a day", () => {
  const picker = open("15:00");
  picker.state.choose("pm");
  assert.deepEqual([picker.value(), picker.heard], ["15:00", []]);
  picker.state.choose("am");
  assert.deepEqual([picker.value(), picker.heard], ["03:00", ["input 03:00", "change 03:00"]]);
  for (const half of ["am", "pm"] satisfies Half[]) {
    const full = open("15:00", { isTwelve: false });
    full.state.choose(half);
    assert.equal(full.value(), "15:00");
  }
});

test("an hour pressed: full from nothing, then the minutes stay, so one that was missed is put right by the next", () => {
  for (let hour = 0; hour < 24; hour++) {
    const picker = open();
    picker.state.pickHour((hour + 1) % 24);
    picker.state.pickHour(hour);
    assert.equal(picker.value(), valueOf(hour * 60));
    picker.state.pickMinute(45);
    picker.state.pickHour(23 - hour);
    assert.equal(picker.value(), valueOf((23 - hour) * 60 + 45));
  }
  const picker = open();
  picker.state.pickMinute(15); // no hour yet
  assert.equal(picker.value(), "");
});

test("outside the limits the nearest allowed time is taken, and it says which end", () => {
  const work = { min: "08:00", max: "18:00", step: 15 };
  const ways: readonly (readonly [(state: State) => void, string, string])[] = [
    [(state) => state.pickHour(3), "08:00", "from"],
    [(state) => state.pickHour(22), "18:00", "until"],
    [(state) => state.pickHour(18), "18:00", "until"], // 18:30, because the minutes stay
    [(state) => state.choose("pm"), "18:00", "until"],
    [(state) => (state.typed("7"), state.take()), "08:00", "from"],
    [(state) => (state.typed("7pm"), state.take()), "18:00", "until"],
  ];
  for (const [way, end, limit] of ways) {
    const picker = open("09:30", work);
    way(picker.state);
    assert.deepEqual([picker.value(), picker.said], [end, [limit]]);
  }
  // it doesn't follow there while someone types: 7pm is on the way to nothing yet
  const picker = open("09:30", work);
  assert.deepEqual(keys(picker, "7pm"), ["09:30", "09:30", "09:30"]);
  assert.deepEqual(picker.said, []);
  // 9:47 is not on the step, and allowed
  picker.state.typed("9:47");
  picker.state.take();
  assert.equal(picker.value(), "09:47");
});

test("a slide tells input for every step and change once, when it settles", () => {
  const picker = open("09:30", { max: "10:00", step: 15 });
  picker.state.begin();
  for (const time of [571, 576, 584, 586, 593, 640, 900]) picker.state.slideTo(time);
  assert.deepEqual(picker.heard, ["input 09:45", "input 10:00"]);
  assert.equal(picker.state.isSliding, true);
  picker.state.settle();
  picker.state.settle();
  assert.deepEqual(picker.heard, ["input 09:45", "input 10:00", "change 10:00"]);
  assert.deepEqual(picker.said, [], "sliding only stops there");
  picker.state.slideTo(600); // no hand on it
  assert.equal(picker.heard.length, 3);
});

test("a press that slides on is one change, and one that comes back to where it began is none", () => {
  const picker = open();
  picker.state.begin();
  picker.state.pickHour(9);
  picker.state.slideTo(at("09:40"));
  picker.state.settle();
  assert.deepEqual(picker.heard, ["input 09:00", "input 09:40", "change 09:40"]);
  picker.state.begin();
  picker.state.slideTo(at("11:00"));
  picker.state.slideTo(at("09:40"));
  picker.state.settle();
  assert.equal(picker.heard.filter((event) => event.startsWith("change")).length, 1);
});

test("a slide the page takes over for scrolling goes back, also to nothing", () => {
  for (const start of ["", "09:30"]) {
    const picker = open(start);
    picker.state.begin();
    picker.state.slideTo(at("14:00"));
    picker.state.takeBack();
    picker.state.settle();
    assert.deepEqual([picker.value(), picker.heard], [start, ["input 14:00", `input ${start}`]]);
  }
});

test("an hour or a key while someone types: what was typed is taken first, and never comes after it", () => {
  const picker = open();
  picker.state.typed("10:15");
  picker.state.pickHour(15);
  picker.state.take();
  assert.deepEqual([picker.value(), picker.heard.filter((event) => event.startsWith("change"))], ["15:15", ["change 10:15", "change 15:15"]]);
});

test("a hand on the row ends typing and takes it", () => {
  const picker = open();
  picker.state.typed("10:15");
  picker.state.begin();
  assert.deepEqual([picker.state.isTyping, picker.heard], [false, ["input 10:15", "change 10:15"]]);
});

test("by key: from nothing it begins at the present time, on the step, within the limits", () => {
  const start = (present: string, sample: Sample = {}): string => {
    const picker = open("", sample);
    picker.state.step(1, "step", at(present));
    return picker.value();
  };
  assert.deepEqual([start("14:02"), start("14:03"), start("23:59"), start("03:00", { min: "08:00" }), start("14:20", { step: 60 })], ["14:00", "14:05", "23:55", "08:00", "14:00"]);
  const picker = open("09:30");
  picker.state.step(1, "step", 0);
  picker.state.step(-1, "hour", 0);
  picker.state.toEnd("last");
  picker.state.toEnd("from");
  picker.state.step(-1, "step", 0); // there is nothing before it
  assert.deepEqual(picker.heard.filter((event) => event.startsWith("change")), ["change 09:45", "change 08:45", "change 23:55", "change 00:00"]);
});

test("clearing, and not where a time is needed", () => {
  const picker = open("18:30");
  picker.state.clear();
  picker.state.clear();
  assert.deepEqual([picker.value(), picker.state.half, picker.heard], ["", undefined, ["input ", "change "]]);
  const needed = open("18:30", { isNeeded: true });
  needed.state.clear();
  assert.equal(needed.value(), "18:30");
  const typing = open("18:30");
  typing.state.typed("2:45");
  typing.state.clear();
  assert.deepEqual([typing.state.isTyping, typing.heard], [false, ["input 14:45", "input ", "change "]]);
});

test("locked, nothing a person does changes it. Locked under a hand, it goes back", () => {
  const picker = open("09:30", { isLocked: true });
  const { state } = picker;
  for (const act of [() => state.pickHour(3), () => state.pickMinute(15), () => state.choose("pm"), () => state.step(1, "step", 0), () => state.toEnd("last"), () => state.clear(), () => state.type(), () => state.typed("7"), () => state.begin(), () => state.slideTo(0)]) act();
  assert.deepEqual([picker.value(), picker.heard, state.isTyping, state.isSliding], ["09:30", [], false, false]);

  for (const begin of [(its: State) => its.typed("10:15"), (its: State) => (its.begin(), its.slideTo(615))]) {
    const held = open("09:30");
    begin(held.state);
    held.rules.isLocked = true;
    held.state.stop();
    assert.deepEqual([held.value(), held.state.isTyping, held.state.isSliding, held.heard.at(-1)], ["09:30", false, false, "input 09:30"]);
  }
});

test("the page sets a time and tells nobody, whatever was under way", () => {
  const picker = open("09:30", { max: "18:00" });
  picker.state.typed("7");
  picker.state.set(at("14:00"));
  picker.state.take();
  picker.state.begin();
  picker.state.set(at("22:00")); // outside: what a page has stored is not changed behind its back
  picker.state.settle();
  assert.deepEqual([picker.value(), picker.heard, picker.said], ["22:00", [], []]);
  picker.state.choose("pm");
  assert.equal(picker.value(), "22:00", "the chosen half changes nothing here either");
  picker.state.step(-1, "step", 0);
  assert.equal(picker.value(), "18:00", "a key comes in from there");
  picker.state.begin();
  picker.state.slideTo(at("22:00"));
  assert.equal(picker.value(), "18:00", "a hand stays inside");
});

test("a listener that sets another time in the middle of it has the last word", () => {
  const state: State = createState(at("09:30"), () => ({ clock: { isTwelve: true, am: "am", pm: "pm" }, limits: limitsOf({}), isNeeded: false, isLocked: false }), {
    show() {},
    tell: (what) => void (what === "input" && state.time === at("10:30") && state.set(at("12:00"))),
    stopped() {},
  });
  state.step(1, "hour", 0);
  assert.equal(valueOf(state.time), "12:00");
});
