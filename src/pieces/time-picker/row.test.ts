import assert from "node:assert/strict";
import { test } from "node:test";
import { asideOf, besideOf, bladeAt, cellOf, cellsOf, gripAfter, gripAt, hourWidth, middleOf, openAt, parted, pitchOf, riseOf, rowOf, skyIn, slideAt, under, type Under } from "./row.ts";

const widths = [256, 282, 314, 316, 323, 432, 440, 976];
const hours = Array.from({ length: 24 }, (_, i) => i);
const places = [-1, ...hours];
const near = (one: number, other: number): boolean => Math.abs(one - other) < 0.001;
const WORDS = 28;
const HIGH = 216;
const its = (width: number) => rowOf(width, HIGH, WORDS);
/** What lies under a point: 6:30 pm is as wide as twice its size, and Clear 32px. `y` counts from the lower edge where it is negative. */
const on = (width: number, place: number, x: number, y = 100, step = 15): Under =>
  under(its(width), place, { x, y: y < 0 ? HIGH + y : y }, place < 0 ? {} : { cells: cellsOf(step), halves: { figure: 2 * its(width).figure, words: WORDS, below: "pm" }, clear: 32 });

test("the open place has 62% of the row, and on a wide one it grows with the height", () => {
  assert.deepEqual([240, 314, 323, 976, 1400].map((width) => its(width).open), [149, 195, 200, 605, 620]);
  assert.deepEqual([[1600, 384], [1900, 460], [2000, 600]].map(([width, height]) => rowOf(width!, height!).open), [768, 920, 1200]);
  assert.ok(near(rowOf(314, HIGH).figure, 0.34 * 195), "without am and pm the time is larger");
});

test("the time fits in every row from 240 to 2000 wide and 80 to 600 high, as large as both let it be", () => {
  for (let width = 240; width <= 2000; width += 40) for (let height = 80; height <= 600; height += 20) for (const share of [0, 0.6, 1.2]) {
    const guess = rowOf(width, height, 20);
    const words = share * guess.figure;
    const row = rowOf(width, height, words);
    const name = `${width} by ${height}, ${share}`;
    assert.ok(row.figure * 2.6 + besideOf(row, words) <= row.open + 0.001, `${name}: ${row.figure}`);
    assert.ok(row.band >= 0.2 * height && near(2 * row.band + 0.727 * row.figure, height), `${name}: ${row.band} free above and below`);
    assert.ok(row.figure >= 24, `${name}: ${row.figure}`);
    if (share < 1) assert.ok(row.figure > 0.2 * row.open || row.figure > 0.7 * height, `${name}: it has the room it can get`);
    assert.ok(row.minutes === 0 ? row.band < 37 : 0.78 * row.minutes >= 24 && row.minutes < row.band, `${name}: the minutes go only where there is no room`);
  }
});

test("the widest time has air on both sides, the same for the eye, also where the row ends: 11:45 pm and 23:45", () => {
  // this face in the weight of the time, as shares of its size: a figure, the colon, how close they stand, and the air inside before a 1, before a 2 and behind a 5
  const [FIGURE, COLON, CLOSER] = [0.647, 0.269, 0.065];
  const AIR = { before1: 0.094, before2: 0.073, behind5: 0.071, behindPm: 0.027 };
  const long = 4 * (FIGURE - CLOSER) + COLON - CLOSER + 0.065; // the room behind the last figure makes up for how close it would stand to a next one
  for (const width of [240, 314, 480, 681, 992, 2000]) for (const height of [80, 112, 216, 384, 600]) {
    const words = 1.444 * rowOf(width, height, 1).word; // pm
    for (const is24 of [false, true]) {
      const row = rowOf(width, height, is24 ? 0 : words);
      const from = row.open / 2 - asideOf(row, is24 ? 0 : words) - (long * row.figure) / 2;
      const left = from + (is24 ? AIR.before2 : AIR.before1) * row.figure;
      const end = from + long * row.figure + (is24 ? -AIR.behind5 * row.figure : besideOf(row, words) - AIR.behindPm * row.word);
      const name = `${width} by ${height}, ${is24 ? "23:45" : "11:45 pm"}`;
      const right = row.open - end;
      assert.ok(right >= 0.07 * row.open && left >= 0.07 * row.open, `${name}: ${left.toFixed(1)} and ${right.toFixed(1)} of ${row.open}`);
      assert.ok(Math.abs(left - right) <= 0.01 * row.open, `${name}: ${left.toFixed(1)} on the left, ${right.toFixed(1)} on the right`);
    }
  }
});

test("the row is always full: every blade begins where the one before ends, wherever the open place stands or passes", () => {
  for (const width of widths) {
    const row = its(width);
    for (let place = -1; place <= 23; place += 0.25) {
      const parts = hours.map((hour) => bladeAt(row, place, hour)).filter((blade) => blade.width > 0);
      parts.push({ x: openAt(row, place), width: row.open });
      parts.sort((a, b) => a.x - b.x);
      const last = parts.at(-1)!;
      assert.ok(near(parts[0]!.x, 0) && near(last.x + last.width, width), `${width}, ${place}`);
      for (const [i, part] of parts.slice(1).entries()) assert.ok(near(part.x, parts[i]!.x + parts[i]!.width), `${width}, ${place}`);
    }
  }
});

test("a slide: the grip keeps its time, the edges are midnight and the end of the day, and nothing between does nothing", () => {
  const row = its(1000);
  for (const [x, time] of [[300, 390], [50, 390], [900, 1410], [500, 0], [10, 1439], [0, 600], [1000, 600]] as const) {
    const grip = gripAt(row, x, time);
    const timeAt = (at: number): number => slideAt(row, gripAfter(row, grip, at), at);
    assert.deepEqual([timeAt(0), timeAt(3), Math.round(timeAt(997)), Math.round(timeAt(1000))], [0, 0, 1439, 1439]);
    if (x > 0 && x < 1000) assert.ok(near(slideAt(row, grip, x), time));
    let last = -1;
    for (let at = 0; at <= 1000; at += 5) {
      const now = timeAt(at);
      assert.ok(now >= last && (time === 0 || time === 1439 || now > last), `${x}, ${time}: ${at}`);
      last = now;
    }
  }
  assert.deepEqual([slideAt(row, { x: 300, time: 390 }, -80), Math.round(slideAt(row, { x: 300, time: 390 }, 1200))], [0, 1439], "beyond the edges it stays");
});

test("a slide: the open place is always under the hand", () => {
  for (const width of widths) {
    const row = its(width);
    for (const hour of [0, 6, 12, 18, 23]) for (const share of [0.02, 0.3, 0.5, 0.9]) {
      const from = openAt(row, hour) + share * row.open;
      const grip = { x: from, time: hour * 60 + 30 };
      for (let x = 0; x <= width; x += width / 50) {
        const left = openAt(row, Math.min(23, slideAt(row, grip, x) / 60));
        const slack = 0.5 * pitchOf(row, 0) + 0.001; // half an hour, which the grip had gone on by
        assert.ok(x >= left - slack && x <= left + row.open + slack, `${width}: ${hour}, ${share}, ${x}`);
      }
    }
  }
});

test("a slide: past an edge a place in the row has one time, wherever the hand began, and out of nothing it has it at once", () => {
  const row = its(1000);
  const grip = { x: 300, time: 390 };
  assert.equal(gripAfter(row, grip, 500), grip);
  for (const edge of [-5, 3, 997, 1005]) for (const x of [0, 250, 500, 1000]) assert.ok(near(slideAt(row, gripAfter(row, grip, edge), x), slideAt(row, gripAt(row, x, undefined), x)));
  assert.deepEqual(gripAt(row, 500, undefined), { x: 500, time: 719.5 });
  assert.deepEqual(gripAt(row, 500, 60), { x: 500, time: 60 });
});

test("the sun comes up in the lower left, is highest in the middle and goes down on the right, out of sight at both ends", () => {
  for (const [width, height] of [[240, 80], [680, 112], [314, 216], [1600, 384], [300, 600]] as const) {
    const row = rowOf(width, height, 20);
    for (const size of [row.sun, row.moon]) {
      const [up, noon, down] = [skyIn(row, size, 0, 0), skyIn(row, size, 0.5, 1), skyIn(row, size, 1, 0)];
      assert.ok(up.y - size >= height && down.y - size >= height, "it is gone");
      assert.ok(up.x < noon.x && noon.x < down.x && near(noon.x, row.open / 2));
      assert.ok(noon.y - size > 0 && noon.y < height / 2 + 1, `${width} by ${height}: whole, and high up`);
    }
  }
});

test("all 24 blades are found under a pointer, from empty and from every hour, and the open place too", () => {
  for (const width of widths) {
    const row = its(width);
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

test("what a finger has: quarters at least 24 by 44, am and pm 24 by 24, Clear 44 by 44, and nothing shared", () => {
  for (const width of [256, 282, 314, 440]) {
    const place = 14;
    const size: Record<string, { xs: Set<number>; ys: Set<number> }> = {};
    const left = openAt(its(width), place);
    for (let x = 0; x < its(width).open; x++) {
      for (let y = 0; y < HIGH; y++) {
        const its = on(width, place, left + x + 0.5, y + 0.5);
        const name = its.on === "minute" ? `:${its.minute}` : its.on === "half" ? its.half : its.on;
        const all = (size[name] ??= { xs: new Set(), ys: new Set() });
        all.xs.add(x);
        all.ys.add(y);
      }
    }
    const has = (name: string): readonly [number, number] => [size[name]!.xs.size, size[name]!.ys.size];
    for (const name of [":0", ":15", ":30", ":45"]) assert.ok(has(name)[0] >= 24 && has(name)[1] >= 44, `${width} ${name}: ${has(name)}`);
    for (const name of ["am", "pm"]) assert.ok(has(name)[0] >= 24 && has(name)[1] >= 24, `${width} ${name}: ${has(name)}`);
    assert.ok(has("clear")[0] >= 44 && has("clear")[1] === 44, `${width} Clear: ${has("clear")}`);
  }
});

test("in the lowest rows am, pm and Clear still have 24px, and the minutes are no part of it", () => {
  for (const [width, height] of [[240, 80], [680, 80], [680, 112]] as const) {
    const row = rowOf(width, height, 20);
    const left = openAt(row, 9);
    const seen: Record<string, number> = {};
    const line = height - row.band;
    for (let y = 0; y < height; y++) {
      const { on, ...its } = under(row, 9, { x: left + (row.open + 2 * row.figure) / 2 + 2, y: y + 0.5 }, { cells: cellsOf(5), halves: { figure: 2 * row.figure, words: 20, below: "am" } });
      const name = "half" in its ? its.half : on;
      seen[name] = (seen[name] ?? 0) + 1;
      const corner = under(row, 9, { x: left + row.open - row.inset - 4, y: y + 0.5 }, { clear: 30 }).on;
      seen[corner] = (seen[corner] ?? 0) + 1;
    }
    assert.ok(seen["am"]! >= 24 && seen["pm"]! >= 24 && seen["clear"]! >= 24 && !seen["minute"], `${width} by ${height}, line ${line}: ${JSON.stringify(seen)}`);
  }
});

test("the chosen half is the lower one, and what isn't shown has no place", () => {
  const row = its(314);
  const x = openAt(row, 14) + row.open - 12;
  const line = HIGH - row.band;
  const halves = (below: "am" | "pm") => ({ halves: { figure: 100, words: WORDS, below } });
  const [low, high] = [{ x, y: line - 4 }, { x, y: line - row.word - 8 }];
  assert.deepEqual([under(row, 14, low, halves("pm")), under(row, 14, low, halves("am"))], [{ on: "half", half: "pm" }, { on: "half", half: "am" }]);
  assert.deepEqual([under(row, 14, high, halves("pm")), under(row, 14, high, halves("am"))], [{ on: "half", half: "am" }, { on: "half", half: "pm" }]);
  for (const y of [10, HIGH / 2, line - 4, HIGH - 30]) assert.equal(under(row, 14, { x, y }, {}).on, "figure");
  assert.equal(on(314, 14, openAt(row, 14) + 60, HIGH / 2).on, "figure", "beside them is the time");
});

test("under a pointer an hour opens to about 15px at 314, the order stays, and the edges and the open place hold", () => {
  const row = its(314);
  for (const place of [-1, 9]) for (const hour of hours.filter((hour) => hour !== place)) {
    const at = middleOf(row, place, hour);
    const { x, width } = bladeAt(row, place, hour);
    const to = (x: number): number => parted(row, place, x, at, 1);
    const open = to(x + width) - to(x);
    assert.ok(open > width + 4 && open < 19, `${hour}: ${open}`);
    if (hour === 15) assert.ok(open > 12, `${hour}: ${open}`);
    const left = openAt(row, place);
    let last = 0;
    for (let x = 0; x <= 314; x += 0.5) {
      assert.ok(to(x) >= last - 0.001 && to(x) <= 314, `${hour} at ${x}`);
      if (x >= left && x <= left + row.open) assert.ok(near(to(x), x), "the time stays where it is");
      last = to(x);
    }
    assert.equal(parted(row, place, x, at, 0), x);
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

test("every mark is found under a pointer, has the minutes that fall into it, and the marks rise towards the chosen one", () => {
  for (const width of [256, 282, 314, 440, 1600]) for (const step of [5, 10, 15, 30]) {
    const row = its(width);
    const cells = cellsOf(step);
    for (const [cell, minute] of cells.minutes.entries()) {
      const x = openAt(row, 9) + row.inset + ((cell + 0.5) * hourWidth(row)) / cells.count - 1;
      assert.deepEqual(on(width, 9, x, -12, step), { on: "minute", minute, cell });
      assert.equal(cellOf(cells, minute), cell);
      assert.equal(cellOf(cells, minute + step - 1), cell);
    }
    assert.equal(cellOf(cells, 59), cells.count - 1);
  }
  const rises = cellsOf(5).minutes.map((_, cell) => riseOf(cellsOf(5), cell, 30));
  assert.equal(rises.indexOf(Math.max(...rises)), 6);
  assert.ok(rises[5]! > rises[4]! && rises[7]! > rises[8]! && rises[0]! < 0.01 && near(rises[6]!, 1));
});
