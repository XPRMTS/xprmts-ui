import assert from "node:assert/strict";
import { test } from "node:test";
import { markOn, seenOf, settleAt, stopsOf } from "../src/behaviours/scroll-place.ts";

/** Four groups as the command menu has them, with a line of 9 between two groups. */
const row = (top: number) => ({ top, height: 40, pad: 13 });
const title = (top: number) => ({ top, height: 26, pad: 6, leads: true });
const rows = [title(0), row(26), row(66), title(115), row(141), row(181), title(230), row(256), title(305), row(331)];
const [room, most] = [221, 150];

test("a list comes to rest with a whole row at its top or foot, and never on a title that has no row under it", () => {
  assert.deepEqual(stopsOf(rows, room, most), [0, 75, 150]);
  const plain = Array.from({ length: 12 }, (_, i) => row(i * 40));
  const stops = stopsOf(plain, 200, 280);
  assert.deepEqual([stops[0], stops.at(-1)], [0, 280]);
  for (const stop of stops) assert.equal(stop % 40, 0);
});

test("it settles on in the way the hand went, and goes back only after hardly a movement", () => {
  const stops = [0, 75, 150];
  for (const [at, way, came, to] of [[25, 1, 0, 75], [70, -1, 75, 75], [60, -1, 75, 0], [6, 1, 0, 0], [76, 1, 0, 75], [100, 1, 0, 150], [100, -1, 150, 75], [148, 1, 75, 150]] as const) {
    assert.equal(settleAt(stops, at, way, came), to, `from ${came} to ${at}`);
  }
});

test("the mark runs from one end of its track to the other, and no word is seen that the end of the list would cut", () => {
  const list = { all: 2000, room: 200 };
  const [first, last] = [markOn(200, { ...list, at: 0 }), markOn(200, { ...list, at: 1800 })];
  assert.deepEqual([first.from, last.from + last.size], [0, 200]);
  assert.ok(first.size >= 36, "long enough to take hold of");
  assert.equal(markOn(200, { ...list, at: -50 }).from, 0, "also while a phone pulls the list past its end");
  assert.deepEqual([0, 13, 14, 27].map((at) => seenOf(row(0), at, at + 200)), [1, 0, 0, 0]);
  assert.deepEqual([200, 190, 187, 180].map((foot) => seenOf(row(160), 0, foot) > 0), [true, true, false, false]);
});

test("the mark has no light around it: its stylesheet says no shadow, no blur and no gradient", async () => {
  const { scrollPlaceCss } = await import("../src/tokens/scroll-place.ts");
  assert.doesNotMatch(scrollPlaceCss, /shadow|blur|gradient|edge-light|part\(/);
});

test("what draws the mark and cuts the list sets no mask, no shadow, no blur and no gradient (the fake page cannot host its shadow tree, so the source is read)", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../src/behaviours/scroll-place.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /["'](?:-webkit-)?mask(?:-image)?["']|["']box-shadow["']|["']filter["']|blur\(|linear-gradient|linearGradient|radial-gradient/);
});

test("a row's words are there whole or not there: never a share in between, at any pixel the list may stand on", () => {
  const seen = new Set<number>();
  for (let at = -40; at <= 400; at += 0.25) {
    for (const [from, to] of [[at, at + 200], [at - 200, at]] as const) seen.add(seenOf(row(160), from, to)).add(seenOf(row(0), from, to));
  }
  assert.deepEqual([...seen].sort(), [0, 1]);
});
