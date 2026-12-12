import assert from "node:assert/strict";
import { test } from "node:test";
import { bladeAt, cellsOf, cutAt, hourWidth, INSET, markAt, middleOf, openAt, parted, pitchOf, rowOf, under, type Under } from "./row.ts";

const widths = [256, 282, 314, 316, 323, 432, 440, 976];
const hours = Array.from({ length: 24 }, (_, i) => i);
const places = [-1, ...hours];
const near = (one: number, other: number): boolean => Math.abs(one - other) < 0.001;
const on = (width: number, place: number, x: number, y = 20, step = 15): Under => under(rowOf(width, 112), place, { x, y }, place < 0 ? undefined : cellsOf(step), true);

test("the widths of the design note", () => {
  assert.deepEqual([256, 282, 314, 440, 976].map((width) => rowOf(width, 112).open), [119, 119, 125, 147, 164]);
  const blade = (width: number, place: number): string => (pitchOf(rowOf(width, 112), place) - 3).toFixed(1);
  assert.deepEqual([282, 314, 440].map((width) => blade(width, 9)), ["4.1", "5.2", "9.7"]);
  assert.deepEqual([282, 314, 440].map((width) => blade(width, -1)), ["3.8", "4.9", "9.2"]);
});

test("the row is always full: every blade 3px from the next, wherever the open place stands or passes", () => {
  for (const width of widths) {
    const row = rowOf(width, 112);
    for (let place = -1; place <= 23; place += 0.25) {
      const parts = hours.map((hour) => bladeAt(row, place, hour)).filter((blade) => blade.width > 0);
      parts.push({ x: openAt(row, place), width: row.open });
      parts.sort((a, b) => a.x - b.x);
      const last = parts.at(-1)!;
      assert.ok(parts[0]!.x >= -0.001 && last.x + last.width <= width + 0.001, `${width}, ${place}`);
      for (const [i, part] of parts.slice(1).entries()) {
        const gap = part.x - parts[i]!.x - parts[i]!.width;
        assert.ok(gap > 2.999 && gap < 2 * 3 + 0.001, `${width}, ${place}: ${gap}`);
        if (Number.isInteger(place)) assert.ok(near(gap, 3));
      }
    }
  }
});

test("all 24 blades are found under a pointer, from empty and from every hour, and the open place too", () => {
  for (const width of widths) {
    const row = rowOf(width, 112);
    for (const place of places) {
      for (const hour of hours) {
        const its = on(width, place, middleOf(row, place, hour));
        if (hour === place) assert.notEqual(its.on, "hour");
        else assert.deepEqual(its, { on: "hour", hour }, `${width}, at ${place}`);
      }
      // the gaps belong to someone as well
      for (let x = 0; x <= width; x++) assert.ok(on(width, place, x));
      assert.deepEqual([on(width, place, -50), on(width, place, width + 50)].map((its) => (its.on === "hour" ? its.hour : its.on)), [0, 23]);
    }
  }
});

test("what a finger has: quarters at least 24 by 44, am and pm at least 26 high and 46 wide, and nothing shared", () => {
  for (const width of [256, 282, 314, 440]) {
    const place = 14;
    const size: Record<string, { xs: Set<number>; ys: Set<number> }> = {};
    const left = openAt(rowOf(width, 112), place);
    for (let x = 0; x < rowOf(width, 112).open; x++) {
      for (let y = 0; y < 112; y++) {
        const its = on(width, place, left + x + 0.5, y + 0.5);
        const name = its.on === "minute" ? `:${its.minute}` : its.on === "half" ? its.half : its.on;
        const all = (size[name] ??= { xs: new Set(), ys: new Set() });
        all.xs.add(x);
        all.ys.add(y);
      }
    }
    for (const name of [":0", ":15", ":30", ":45"]) assert.ok(size[name]!.xs.size >= 23 && size[name]!.ys.size === 44, `${width} ${name}: ${size[name]!.xs.size}`);
    assert.deepEqual([size["am"]!.xs.size, size["am"]!.ys.size, size["pm"]!.xs.size, size["pm"]!.ys.size], [46, 27, 46, 34]);
  }
});

test("a press near the lower edge of pm is the minutes', and without a time there are none", () => {
  const row = rowOf(314, 112);
  const right = openAt(row, 14) + row.open - 10;
  assert.deepEqual(on(314, 14, right, 70), { on: "minute", minute: 45, cell: 3 });
  assert.deepEqual(on(314, 14, right, 64), { on: "figure" });
  assert.deepEqual(on(314, 14, right, 50), { on: "half", half: "pm" });
  assert.deepEqual(on(314, -1, 30, 90), { on: "figure" });
  assert.equal(under(row, 14, { x: right, y: 50 }, cellsOf(15), false).on, "figure", "a 24-hour clock");
});

test("the names of the hours begin where their blades do, and glide there", () => {
  const row = rowOf(440, 112);
  for (const place of places) for (const hour of [0, 6, 12, 18]) {
    assert.ok(near(markAt(row, place, hour), hour === place ? openAt(row, place) : bladeAt(row, place, hour).x), `${hour} at ${place}`);
  }
  for (const hour of [0, 6, 12, 18]) {
    let last = markAt(row, -1, hour);
    for (let place = -1; place <= 23; place += 0.02) {
      const x = markAt(row, place, hour);
      assert.ok(Math.abs(x - last) < 8, `no jump at ${place.toFixed(2)}`);
      last = x;
    }
  }
});

test("under a thumb an hour opens to about 15px at 314, the order stays, and the edges hold", () => {
  const row = rowOf(314, 112);
  for (const place of [-1, 9]) for (const hour of hours.filter((hour) => hour !== place)) {
    const at = middleOf(row, place, hour);
    const { x, width } = bladeAt(row, place, hour);
    const open = parted(row, x + width, at, 1) - parted(row, x, at, 1);
    assert.ok(open > 9 && open < 19, `${hour}: ${open}`);
    let last = 0;
    for (let to = 0; to <= 314; to += 0.5) {
      const moved = parted(row, to, at, 1);
      assert.ok(moved >= last - 0.001 && moved <= 314);
      last = moved;
    }
    assert.equal(parted(row, x, at, 0), x);
  }
});

test("minutes: named up to four, marks with the quarters below for finer steps, none for an hour", () => {
  const names = (step: number): string => cellsOf(step).names.map((name) => name ?? "-").join(" ");
  assert.deepEqual([names(15), names(30), names(20)], [":00 :15 :30 :45", ":00 :30", ":00 :20 :40"]);
  assert.equal(names(5), ":00 - - :15 - - :30 - - :45 - -");
  assert.equal(names(10), ":00 - - :30 - -");
  assert.equal(names(1), names(5), "sixty could not be told apart");
  assert.deepEqual([2, 3, 4].map((step) => cellsOf(step).count), [12, 20, 15], "nor thirty");
  for (const step of [60, 7, 45, 90]) assert.equal(cellsOf(step).count, 0);
});

test("the chosen minute is cut out where its cell is, and a press there finds it", () => {
  for (const width of [256, 282, 314, 440]) for (const step of [5, 10, 15, 30]) {
    const row = rowOf(width, 112);
    const cells = cellsOf(step);
    const inside = row.open - 2 * INSET;
    for (const [cell, minute] of cells.minutes.entries()) {
      const { left, right } = cutAt(row, cells, minute);
      assert.ok(near(inside - left - right, hourWidth(row) / cells.count - 3));
      const x = openAt(row, 9) + INSET + left + (inside - left - right) / 2;
      assert.deepEqual(on(width, 9, x, 90, step), { on: "minute", minute, cell });
    }
    const end = cutAt(row, cells, 59);
    assert.ok(near(end.right, 0), "59 stays inside");
  }
});
