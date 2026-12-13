import assert from "node:assert/strict";
import { test } from "node:test";
import { lastAbove, minutesLeft, slugOf, wordsOf } from "./table-of-contents.ts";

test("words are counted as a reader would, minutes come at 230 a minute, and nothing countable says nothing", () => {
  assert.deepEqual([wordsOf("One two  three\nfour"), wordsOf("Dash \u2014 and 1,200 more."), wordsOf(" \n "), wordsOf("don't stop")], [4, 4, 0, 2]);
  assert.deepEqual([minutesLeft(2300, 230), minutesLeft(1000, 230), minutesLeft(100, 230), minutesLeft(0, 230), minutesLeft(NaN, 230), minutesLeft(500, 0)], ["About 10 min left", "About 4 min left", "Under a minute left", "", "", ""]);
  assert.deepEqual([slugOf("Choosing a paper"), slugOf("  Why it\u2019s two readers? "), slugOf("???")], ["choosing-a-paper", "why-it-s-two-readers", "section"]);
});

test("the reading line is the last part above it, and a part with no box never moves it", () => {
  const none = undefined;
  assert.deepEqual([lastAbove(0, () => 0, 100), lastAbove(3, (i) => [200, 300, 400][i], 100), lastAbove(3, (i) => [-50, 20, 400][i], 100), lastAbove(3, (i) => [-50, 20, 90][i], 100)], [-1, -1, 1, 2]);
  // a phone-only line under each heading is display: none, and reads no top
  const tops = [-300, none, -100, none, 40, none, 500, none, 900];
  assert.equal(lastAbove(tops.length, (i) => tops[i], 100), 4);
  assert.equal(lastAbove(3, (i) => [none, none, none][i], 100), -1);
  assert.equal(lastAbove(3, (i) => [none, 20, none][i], 100), 1);
  // the same answer as looking at every part, for any run of parts and holes
  let seed = 7;
  const next = (): number => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  for (let round = 0; round < 300; round++) {
    let at = -500 + next() * 400;
    const run = Array.from({ length: 1 + Math.floor(next() * 40) }, () => ((at += next() * 60), next() < 0.35 ? none : at));
    const line = next() * 600 - 200;
    const want = run.reduce((found, top, index) => (top !== none && top < line ? index : found), -1);
    assert.equal(lastAbove(run.length, (i) => run[i], line), want, JSON.stringify([run, line]));
  }
});
