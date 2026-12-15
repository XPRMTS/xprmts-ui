import assert from "node:assert/strict";
import { test } from "node:test";
import { inOrder } from "./table.ts";

test("it sorts numbers as numbers, words as people do, and leaves what is empty at the end both ways", () => {
  const sorted = (items: (string | number)[], direction: "ascending" | "descending"): (string | number)[] => inOrder(items, (item) => item, direction);
  assert.deepEqual(sorted([8, 120, -3, 20], "descending"), [120, 20, 8, -3]);
  assert.deepEqual(sorted(["Room 10", "", "room 2", "Loft"], "ascending"), ["Loft", "room 2", "Room 10", ""]);
  assert.deepEqual(sorted(["9:30", "", "14:15"], "descending"), ["14:15", "9:30", ""]);
});

test("rows that are the same keep the order they had", () => {
  const rows = [{ is: "a", on: 1 }, { is: "b", on: 2 }, { is: "c", on: 1 }];
  for (const [direction, order] of [["ascending", "acb"], ["descending", "bac"]] as const) assert.equal(inOrder(rows, ({ on }) => on, direction).map(({ is }) => is).join(""), order);
});
