import assert from "node:assert/strict";
import { test } from "node:test";
import { figureOf, inHalf, isTwelveHour, limitsOf, nearest, onStep, read, stepped, timeOf, valueOf, wordsOf, type Clock, type Half } from "./clock.ts";

const twelve: Clock = { isTwelve: true, am: "am", pm: "pm" };
const full: Clock = { ...twelve, isTwelve: false };
const at = (hour: number, minute = 0): number => hour * 60 + minute;
const reads = (text: string, clock = twelve, half: Half = "am"): string | undefined => {
  const found = read(text, clock, half);
  return found && valueOf(found.time);
};

test("the value a form has, both ways", () => {
  for (let time = 0; time < 1440; time++) assert.equal(timeOf(valueOf(time)), time);
  assert.equal(valueOf(at(9, 5)), "09:05");
  assert.equal(valueOf(undefined), "");
  assert.equal(timeOf("18:30:15"), at(18, 30));
  for (const value of ["", "24:00", "9:30", "18:60", "18:300", "noon", " 18:30"]) assert.equal(timeOf(value), undefined, value);
});

test("a time in words, on both clocks", () => {
  const times = [at(0), at(0, 5), at(9, 30), at(12), at(12, 59), at(13), at(23, 59)];
  assert.deepEqual(times.map((time) => wordsOf(time, twelve)), ["12:00 am", "12:05 am", "9:30 am", "12:00 pm", "12:59 pm", "1:00 pm", "11:59 pm"]);
  assert.deepEqual(times.map((time) => wordsOf(time, full)), ["00:00", "00:05", "09:30", "12:00", "12:59", "13:00", "23:59"]);
  assert.equal(figureOf(at(18, 30), twelve), "6:30");
});

test("the clock follows the language, and the setting wins", () => {
  assert.deepEqual(["en-US", "de-DE", "en-GB", "ja-JP", "en-AU"].map((language) => isTwelveHour("auto", language)), [true, false, false, false, true]);
  assert.equal(isTwelveHour("12", "de-DE"), true);
  assert.equal(isTwelveHour("24", "en-US"), false);
});

test("every way of writing a time from the design note is read", () => {
  const written: Readonly<Record<string, string>> = {
    "7": "07:00", "745": "07:45", "7:45": "07:45", "7.45": "07:45", "1130": "11:30", "11:30": "11:30", "2:45pm": "14:45", "2:45 pm": "14:45",
    "11:55 p.m.": "23:55", "3p": "15:00", "19:45": "19:45", "19h45": "19:45", "7 45": "07:45", "0745": "07:45", "1945": "19:45", "19h": "19:00", "7h": "07:00",
    "3 P": "15:00", "3 a. m.": "03:00", "12am": "00:00", "12pm": "12:00", "12:30 am": "00:30", "0:30": "00:30", "0:30 pm": "12:30", "19:45 pm": "19:45",
    " 9:30 ": "09:30", "９：３０": "09:30", "113": "01:13", "130": "01:30", "12": "00:00",
  };
  for (const [text, value] of Object.entries(written)) assert.equal(reads(text), value, `"${text}"`);
});

test("nonsense is no time", () => {
  for (const text of ["", " ", "x", "pm", ":30", "7:5", "7:", "7:4p", "7:60", "760", "24", "24:00", "25", "2500", "12345", "7:45:30", "-7", "7 x", "19 am", "7pmx", "1:2:3"]) {
    assert.equal(reads(text), undefined, `"${text}"`);
  }
});

test("without am or pm a time stays in its half of the day, and only on a 12-hour clock", () => {
  assert.equal(reads("7", twelve, "pm"), "19:00");
  assert.equal(reads("12", twelve, "pm"), "12:00");
  assert.equal(reads("12:15", twelve, "am"), "00:15");
  assert.equal(reads("0:30", twelve, "pm"), "00:30");
  assert.equal(reads("7a", twelve, "pm"), "07:00");
  assert.equal(reads("7", full, "pm"), "07:00");
  assert.equal(reads("12", full, "am"), "12:00");
  assert.equal(reads("7pm", full), "19:00");
});

test("am and pm are read in the page's own words, and as a and p", () => {
  const korean: Clock = { isTwelve: true, am: "오전", pm: "오후" };
  assert.equal(reads("7:45 오후", korean), "19:45");
  assert.equal(reads("7:45 오전", korean, "pm"), "07:45");
  assert.equal(reads("7p", korean), "19:00");
  assert.equal(reads("7 ΜΜ", { isTwelve: true, am: "πμ", pm: "μμ" }), "19:00");
});

test("a time is whole with a letter, with a mark and two figures, or with four figures", () => {
  const whole = (text: string): boolean | undefined => read(text, twelve, "am")?.isWhole;
  for (const text of ["2:45", "2.45", "2 45", "19h45", "1130", "0745", "3p", "11p", "2:45pm"]) assert.equal(whole(text), true, text);
  for (const text of ["1", "11", "113", "745", "7h"]) assert.equal(whole(text), false, text);
});

test("limits: none, given, and turned round", () => {
  assert.deepEqual(limitsOf({}), { from: 0, until: 1439, last: at(23, 55), step: 5 });
  assert.deepEqual(limitsOf({ min: at(8), max: at(18), step: 15 }), { from: at(8), until: at(18), last: at(18), step: 15 });
  assert.deepEqual(limitsOf({ min: at(22), max: at(6), step: 15 }), { from: 0, until: 1439, last: at(23, 45), step: 15 });
  for (const step of [0, -5, NaN, Infinity, 1000]) assert.equal(limitsOf({ step }).step, 5);
});

test("sliding goes by steps from midnight, and stops at the limits themselves", () => {
  const day = limitsOf({ min: at(8, 10), max: at(17, 50), step: 15 });
  assert.equal(onStep(0, day), at(8, 10));
  assert.equal(onStep(at(8, 20), day), at(8, 15));
  assert.equal(onStep(at(23), day), at(17, 50));
  assert.equal(onStep(1439, limitsOf({})), at(23, 55));
  for (let time = -100; time < 1600; time++) {
    const to = onStep(time, day);
    assert.ok(to >= day.from && to <= day.until && (to % 15 === 0 || to === day.from || to === day.until));
  }
  assert.deepEqual([at(7), at(12, 3), at(19)].map((time) => nearest(time, day)), [at(8, 10), at(12, 3), at(17, 50)]);
});

test("the keys go to the next quarter, or step, and never back from 23:59", () => {
  const go = (time: number, way: 1 | -1, by: "step" | "hour" = "step", limits = limitsOf({})): string => valueOf(stepped(time, way, by, limits));
  assert.deepEqual([go(at(7, 47), 1), go(at(7, 47), -1), go(at(7, 45), 1), go(at(7, 45), -1)], ["08:00", "07:45", "08:00", "07:30"]);
  assert.deepEqual([go(at(7, 47), 1, "hour"), go(at(0, 30), -1, "hour"), go(at(23, 30), 1, "hour")], ["08:47", "00:00", "23:55"]);
  assert.deepEqual([go(at(23, 59), 1), go(at(23, 59), 1, "hour"), go(at(23, 59), -1)], ["23:59", "23:59", "23:45"]);
  assert.deepEqual([go(0, -1), go(at(23, 50), 1)], ["00:00", "23:55"]);
  assert.deepEqual([10, 20, 30, 60].map((step) => go(at(7, 30), 1, "step", limitsOf({ step }))), ["07:40", "07:40", "08:00", "08:00"]);
  const work = limitsOf({ min: at(8), max: at(18) });
  assert.deepEqual([go(at(8), -1, "hour", work), go(at(17, 30), 1, "hour", work), go(at(7), -1, "step", work), go(at(7), 1, "step", work)], ["08:00", "18:00", "07:00", "08:00"]);
});

test("the other half of the day, and back", () => {
  for (let time = 0; time < 1440; time++) assert.equal(inHalf(inHalf(time, "pm"), time < 720 ? "am" : "pm"), time);
});
