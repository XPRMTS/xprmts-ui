import assert from "node:assert/strict";
import { test } from "node:test";
import { daylightAt, skyAt, type Ground } from "./daylight.ts";

const grounds = ["light", "dark"] as const;
const minutes = Array.from({ length: 1440 }, (_, i) => i);
const channels = (color: string): number[] => {
  assert.match(color, /^rgb\(\d{1,3} \d{1,3} \d{1,3}\)$/);
  return color.match(/\d+/g)!.map(Number);
};

/** WCAG contrast, worked out here a second time, on the colours as they are written to the page. */
function contrast(one: string, other: string): number {
  const light = (color: string): number => {
    const [r, g, b] = channels(color).map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const [high, low] = [light(one), light(other)].sort((a, b) => b - a);
  return (high! + 0.05) / (low! + 0.05);
}

test("every word reads at 4.5 to 1 or more, at all 1440 minutes, chosen or not, on both grounds", () => {
  for (const ground of grounds) {
    const lowest = { ink: Infinity, quiet: Infinity, box: Infinity };
    for (const minute of minutes) {
      const { field, ink, quiet, box } = daylightAt(minute, ground);
      lowest.ink = Math.min(lowest.ink, contrast(ink, field));
      lowest.quiet = Math.min(lowest.quiet, contrast(quiet, field));
      lowest.box = Math.min(lowest.box, contrast(ink, box));
    }
    assert.ok(lowest.ink >= 4.5 && lowest.quiet >= 4.5 && lowest.box >= 7, `${ground}: ${JSON.stringify(lowest)}`);
    // the numbers of the design note, so that a changed stop is noticed
    assert.equal(lowest.ink.toFixed(2), { light: "4.57", dark: "4.54" }[ground]);
    assert.equal(lowest.box.toFixed(2), { light: "7.24", dark: "7.18" }[ground]);
  }
});

test("words that are not chosen are quieter wherever there is room for it", () => {
  for (const ground of grounds) {
    assert.ok(contrast(daylightAt(720, ground).quiet, skyAt(720, ground)) < contrast(daylightAt(720, ground).ink, skyAt(720, ground)) - 3);
    const dawn = ground === "light" ? 382 : 377;
    assert.equal(daylightAt(dawn, ground).quiet, daylightAt(dawn, ground).ink, "there the ink has nothing to spare");
  }
});

test("the ink changes twice a day, at dawn and at dusk", () => {
  const turns = (ground: Ground): number[] => minutes.slice(1).filter((minute) => daylightAt(minute, ground).ink !== daylightAt(minute - 1, ground).ink);
  assert.deepEqual(turns("light"), [6 * 60 + 22, 19 * 60 + 20]);
  assert.deepEqual(turns("dark"), [6 * 60 + 18, 19 * 60 + 21]);
});

test("the light has no jump between two minutes, the day is one on both grounds, and midnight meets itself", () => {
  for (const ground of grounds) {
    for (const minute of minutes) {
      const [from, to] = [channels(skyAt(minute, ground)), channels(skyAt(minute + 1, ground))];
      assert.ok(to.every((value, i) => Math.abs(value - from[i]!) <= 14), `${ground}, minute ${minute}: ${from} to ${to}`);
    }
    assert.equal(skyAt(0, ground), skyAt(1440, ground));
  }
  for (let minute = 402; minute <= 1145; minute++) assert.equal(skyAt(minute, "light"), skyAt(minute, "dark"));
  assert.notEqual(skyAt(60, "light"), skyAt(60, "dark"));
});

test("every half hour of the afternoon is blue, and of the morning and evening yellow", () => {
  const isBlue = (minute: number): boolean => channels(skyAt(minute, "light"))[2]! > channels(skyAt(minute, "light"))[0]!;
  for (let minute = 690; minute <= 960; minute += 30) assert.ok(isBlue(minute), String(minute));
  for (const minute of [540, 570, 600, 630, 660, 990, 1020, 1050]) assert.ok(!isBlue(minute), String(minute));
});

test("the colours are the ones of the design note: each stop, and the words and the box on four minutes", () => {
  // worked out a second time from the table in the note, outside of this code
  const stops = [0, 276, 348, 402, 468, 552, 666, 677, 688, 780, 876, 963, 975, 987, 1050, 1116, 1145, 1165, 1230, 1320, 1440];
  const day = ["208 120 123", "250 182 136", "248 214 148", "240 221 161", "223 220 210", "186 222 240", "169 215 241", "167 213 241", "180 217 239", "221 217 206", "240 213 165", "244 191 134", "239 141 103", "231 128 112"];
  const note = {
    light: ["26 29 64", "39 36 81", "102 61 112", ...day, "172 67 83", "95 45 103", "40 36 81", "26 29 64"],
    dark: ["55 60 113", "65 63 121", "115 71 125", ...day, "176 70 86", "114 60 123", "68 62 120", "55 60 113"],
  };
  for (const ground of grounds) assert.deepEqual(stops.map((minute) => skyAt(minute, ground)), note[ground].map((color) => `rgb(${color})`));

  const on = (minute: number, ground: Ground): string[] => {
    const { field, ink, quiet, box } = daylightAt(minute, ground);
    return [field, ink, quiet, box].map((color) => channels(color).join(" "));
  };
  assert.deepEqual(on(0, "light"), ["26 29 64", "255 255 255", "159 160 175", "19 21 47"]);
  assert.deepEqual(on(1290, "light"), ["58 40 88", "255 255 255", "172 165 185", "43 30 65"]);
  assert.deepEqual(on(0, "dark"), ["55 60 113", "255 255 255", "171 173 195", "41 44 84"]);
  assert.deepEqual([on(720, "light")[0], on(720, "light")[1], on(720, "light")[3]], ["180 219 240", "2 3 10", "218 237 248"]);
});

test("the quiet words step back by 42%, and where that is too much, just as far as 4.6 to 1", () => {
  for (const ground of grounds) {
    for (const minute of minutes) {
      const { field, ink, quiet } = daylightAt(minute, ground);
      const [from, to] = [channels(ink), channels(field)];
      const whole = `rgb(${from.map((value, i) => Math.round(value + (to[i]! - value) * 0.42)).join(" ")})`;
      if (contrast(whole, field) >= 4.6) assert.equal(quiet, whole, `${ground}, minute ${minute}`);
      else assert.ok(quiet === ink || (contrast(quiet, field) >= 4.6 && contrast(quiet, field) < 4.8), `${ground}, minute ${minute}: ${contrast(quiet, field)}`);
    }
  }
});

test("a quiet word the box passes under can be read at least as well as beside it", () => {
  for (const ground of grounds) {
    for (const minute of minutes) {
      const { field, quiet, box } = daylightAt(minute, ground);
      assert.ok(contrast(quiet, box) >= contrast(quiet, field), `${ground}, minute ${minute}`);
    }
  }
});
