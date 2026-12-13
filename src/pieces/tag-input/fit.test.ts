import assert from "node:assert/strict";
import { test } from "node:test";
import { fitLine } from "./fit.ts";

const four = [50, 50, 50, 50];

test("on one line the newest tags stay and the oldest are counted in front, and the count takes room only when it is there", () => {
  assert.deepEqual(fitLine(four, 200, 30), { from: 0, to: 4 }, "all four have room, so nothing is counted");
  assert.deepEqual(fitLine(four, 199, 30), { from: 1, to: 4 }, "one less pixel: the oldest goes into the count, which takes its 30");
  assert.deepEqual(fitLine(four, 160, 30), { from: 2, to: 4 });
  assert.deepEqual(fitLine(four, 80, 30), { from: 3, to: 4 }, "the newest alone, with the count");
  assert.deepEqual(fitLine(four, 40, 30), { from: 4, to: 4 }, "no tag has room: all of them are in the count and the place to type stays");
  assert.deepEqual(fitLine([], 100, 30), { from: 0, to: 0 });
});

test("the box never needs more than its room: what is shown and the counts always add up to no more than it", () => {
  for (let room = 0; room <= 260; room++) {
    const { from, to } = fitLine(four, room, 30);
    const used = (to - from) * 50 + (from > 0 ? 30 : 0);
    assert.ok(used <= Math.max(room, 0) || to === from, `room ${room}: ${used} used`);
  }
});

test("after pressing a count the line starts at that tag, shows at least one, and counts what is behind it too", () => {
  assert.deepEqual(fitLine(four, 100, 30, 0), { from: 0, to: 1 }, "from the first: one tag and the count behind it");
  assert.deepEqual(fitLine(four, 200, 30, 0), { from: 0, to: 4 });
  assert.deepEqual(fitLine(four, 160, 30, 1), { from: 1, to: 3 }, "the count in front takes 30, two tags 100, and one behind them is counted: 30");
  assert.deepEqual(fitLine(four, 10, 30, 2), { from: 2, to: 3 }, "never none, however narrow");
  assert.deepEqual(fitLine(four, 200, 30, 9), { from: 3, to: 4 }, "a place past the end is the last tag");
});
