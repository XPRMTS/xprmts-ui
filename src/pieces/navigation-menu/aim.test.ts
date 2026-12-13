import assert from "node:assert/strict";
import { test } from "node:test";
import { isBetween, isOnTheWay, shareSeen } from "./aim.ts";

const panel = { left: 100, top: 80, right: 500, bottom: 480 };
const entry = { left: 260, top: 10, right: 340, bottom: 54 };

test("a pointer that goes to the panel at a slant is on its way, and one that goes along the row is not", () => {
  assert.ok(isOnTheWay({ x: 300, y: 40 }, { x: 340, y: 50 }, panel));
  assert.ok(isOnTheWay({ x: 300, y: 40 }, { x: 270, y: 50 }, panel));
  assert.ok(!isOnTheWay({ x: 300, y: 40 }, { x: 380, y: 40 }, panel));
  assert.ok(!isOnTheWay({ x: 300, y: 40 }, { x: 380, y: 41 }, panel)); // it would come down far beside it
  assert.ok(!isOnTheWay({ x: 300, y: 40 }, { x: 300, y: 30 }, panel)); // away
  assert.ok(!isOnTheWay({ x: 300, y: 40 }, { x: 300, y: 40 }, panel)); // it rests
});

test("with the panel above, the way is up", () => {
  const above = { left: 100, top: -400, right: 500, bottom: 0 };
  assert.ok(isOnTheWay({ x: 300, y: 40 }, { x: 320, y: 30 }, above));
  assert.ok(!isOnTheWay({ x: 300, y: 30 }, { x: 320, y: 40 }, above));
});

test("the gap between an entry and its panel belongs to both, as wide as the entry", () => {
  assert.ok(isBetween({ x: 300, y: 70 }, entry, panel));
  assert.ok(!isBetween({ x: 350, y: 70 }, entry, panel));
  assert.ok(isBetween({ x: 300, y: 5 }, entry, { ...panel, top: -300, bottom: 0 }));
});

test("words are whole where the ground stands as it will, and gone before an edge reaches them", () => {
  const words = { left: 120, top: 200, right: 450, bottom: 240 };
  assert.equal(shareSeen(words, panel, panel), 1);
  assert.equal(shareSeen(words, { ...panel, bottom: 241 }, panel), 0);
  assert.equal(shareSeen(words, { ...panel, bottom: 100 }, panel), 0);
  assert.equal(shareSeen(words, { ...panel, left: 121 }, panel), 0);
  assert.equal(shareSeen(words, { ...panel, right: 451 }, panel), 0);
});

test("the further an edge has passed the words, the more is seen of them", () => {
  const words = { left: 120, top: 200, right: 450, bottom: 240 };
  let last = -1;
  for (let bottom = 238; bottom <= 480; bottom += 2) {
    const share = shareSeen(words, { ...panel, bottom }, panel);
    assert.ok(share >= last, `${bottom}: ${share} after ${last}`);
    last = share;
  }
  assert.equal(last, 1);
});

test("words that lie on the edge for good, in a panel that scrolls, are shown", () => {
  assert.equal(shareSeen({ left: 120, top: 460, right: 450, bottom: 480 }, panel, panel), 1);
});
