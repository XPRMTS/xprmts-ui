import assert from "node:assert/strict";
import { test } from "node:test";
import { cleaned, decimalsOf, wordsIn } from "./data.ts";
import { namesBeside, namesShown, type Place } from "./names.ts";
import { scaleAround, scaleFor } from "./scale.ts";

test("the scale has round steps, few of them, with every value and zero on it", () => {
  const rows = [[182, 347], [0.0012, 0.0037], [1_284_300, 1_702_840], [-15, 31], [-8, -3], [7, 7, 7], [0, 0], [], [null, 5], [99.9999999], [1e-7], [3e11]];
  for (const values of rows) {
    for (const parts of [2, 4, 6]) {
      const { lo, hi, steps } = scaleFor(values, parts);
      const about = `${values} in ${parts}: ${steps}`;
      const known = values.filter((value) => value !== null) as number[];
      assert.ok(steps.includes(0), `zero is there: ${about}`);
      assert.ok(known.every((value) => value >= lo - 1e-9 * hi && value <= hi * (1 + 1e-9)), `all on it: ${about}`);
      assert.ok(steps.length >= 2 && steps.length <= Math.max(2, parts + 1) + 1, `not too many: ${about}`);
      const step = (hi - lo) / (steps.length - 1);
      assert.ok([1, 2, 2.5, 5, 10].some((round) => Math.abs(step / 10 ** Math.floor(Math.log10(step)) - round) < 1e-6), `round: ${about}`);
    }
  }
  assert.deepEqual(scaleFor([182, 214, 347], 4).steps, [0, 100, 200, 300, 400]);
  assert.deepEqual(scaleFor([-15, 31], 4).steps, [-20, 0, 20, 40]);
  // a line stays near its data when its lowest value is over half its highest, and has zero otherwise
  assert.deepEqual(scaleAround([18, 24], 4).steps, [18, 20, 22, 24]);
  assert.ok(scaleAround([2, 24], 4).steps.includes(0) && scaleAround([18, 24], 4, true).steps.includes(0));
  assert.ok(scaleAround([7, 7, 7], 4).steps.includes(0) && scaleAround([null, null], 4).steps.length >= 2);
});

test("names never touch, and the one that is read is always there", () => {
  for (const [count, cell, wide] of [[31, 8.5, 14], [12, 22, 24], [7, 40, 28], [1, 270, 40], [5, 50, 90]] as const) {
    const places: Place[] = Array.from({ length: count }, (_, i) => ({ at: cell * (i + 0.5), wide }));
    const shown = namesShown(places);
    const apart = (names: ReadonlySet<number>): boolean => {
      const inOrder = [...names].sort((a, b) => a - b);
      return inOrder.every((i, j) => j === 0 || places[i]!.at - places[inOrder[j - 1]!]!.at >= wide + 8);
    };
    assert.ok(shown.has(0) && apart(shown), `${count} at rest`);
    for (let read = 0; read < count; read++) {
      const beside = namesBeside(shown, places, read);
      assert.ok(beside.has(read) && apart(beside), `${count}, reading ${read}`);
    }
  }
});

test("numbers are written with sign, unit and steady decimals, and short only on the scale", () => {
  const plain = wordsIn("en", { unit: "", before: "", signed: false });
  const change = wordsIn("en", { unit: "%", before: "", signed: true });
  assert.deepEqual([plain.full(1284300), plain.scale(1284300), plain.scale(9500)], ["1,284,300", "1.3M", "9,500"]);
  assert.deepEqual([change.full(12), change.full(-11), change.full(0)], ["+12%", "−11%", "0%"]);
  assert.equal(wordsIn("en", { unit: "", before: "$", signed: false }).full(-7, 2), "−$7.00");
  assert.equal(decimalsOf({ names: ["a", "b", "c"], series: [{ name: "x", values: [7.5, null, 24] }] }), 1);
  // what is drawn and what is said agree: three digits of the smallest value, and every value written as itself
  const small = { names: ["a", "b"], series: [{ name: "x", values: [0.0052, 0.012] }] };
  assert.deepEqual([decimalsOf(small), plain.full(0.0052, decimalsOf(small)), plain.full(0.012, decimalsOf(small)), plain.full(0.0052), plain.full(0.012)], [4, "0.0052", "0.0120", "0.0052", "0.012"]);
  const odd = { names: ["a", "b", "c"], series: [{ name: "x", values: [100 / 3, 12, 0.1 + 0.2] }] };
  assert.deepEqual([decimalsOf(odd), plain.full(12, decimalsOf(odd)), plain.full(100 / 3, decimalsOf(odd)), plain.full(0.1 + 0.2)], [2, "12.00", "33.33", "0.3"]);
  // from 100 up the decimals stay: 149.5 and 150.4 are drawn as they are said, and a long number is rounded to two
  const large = { names: ["a", "b"], series: [{ name: "x", values: [149.5, 150.4] }] };
  assert.deepEqual([decimalsOf(large), plain.full(149.5, decimalsOf(large)), plain.full(150.4, decimalsOf(large)), plain.full(149.5)], [1, "149.5", "150.4", "149.5"]);
  assert.deepEqual([plain.full(1234567.891, 2), plain.full(1234567.891), plain.full(100 / 3)], ["1,234,567.89", "1,234,567.89", "33.33"]);
  // a value that is not a number is missing, and never throws
  assert.ok(Number.isFinite(decimalsOf({ names: ["a", "b"], series: [{ name: "x", values: [Number.NaN, 5.5] }] })));
  assert.deepEqual(cleaned({ names: ["a", "b", "c"], series: [{ name: "x", values: [Number.NaN, Infinity, 5] }] }).series[0]!.values, [null, null, 5]);
  const tiny = { names: ["a", "b"], series: [{ name: "x", values: [2e-7, 5e-7] }] };
  assert.deepEqual([decimalsOf(tiny), plain.full(2e-7, decimalsOf(tiny)), plain.full(2e-7), plain.scale(2e-7)], [7, "0.0000002", "0.0000002", "0.0000002"]);
  // a number on its way is only rounded: 180 to 0 does not go through 1, 0.488 and 0.404
  assert.deepEqual([180, 90.4, 1, 0.488, 0.404, 0.188, 0].map((value) => plain.full(value, 0)), ["180", "90", "1", "0", "0", "0", "0"]);
  // the whole of a stack of 0.3, -0.1 and -0.2 is zero, with no sign
  assert.equal(change.full(0.3 - 0.1 - 0.2, 1), "0.0%");
  assert.equal(wordsIn("en", { unit: "", before: "", signed: false }).full(0.3 - 0.1 - 0.2, 1), "0.0");
});
