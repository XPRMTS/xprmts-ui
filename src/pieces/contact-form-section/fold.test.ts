import assert from "node:assert/strict";
import { test } from "node:test";
import { EYE, INSIDE, UNDER, awayAt, foldAt, linesPath, sheetPath, stampPath, twoFills } from "./fold.ts";

const sheet = { width: 600, third: 196, lean: 16, radius: 12 };

test("the foot turns up first, then the head comes down, and both lie flat in the end", () => {
  const turns = Array.from({ length: 101 }, (_, i) => foldAt(i / 100, sheet)).map(([head, middle, foot]) => [-head.turn, middle.turn, foot.turn]);
  assert.deepEqual(turns[0], [0, 0, 0].map((zero) => zero || turns[0]![0]!));
  assert.deepEqual(turns[100], [180, 0, 180]);
  for (const [i, [head, , foot]] of turns.entries()) {
    assert.ok(foot! >= head!, `at ${i}`);
    if (i) assert.ok(head! >= turns[i - 1]![0]! && foot! >= turns[i - 1]![2]!, `at ${i}`);
    if (head! > 60) assert.ok(foot! > 90, "the head never meets the foot on its way");
  }
});

test("no third is ever drawn wider than the open letter, and open and shut it has its full size", () => {
  for (let i = 0; i <= 10000; i++) {
    for (const { turn } of foldAt(i / 10000, sheet)) {
      const near = Math.sin((Math.abs(turn) / 180) * Math.PI); // in thirds of the sheet
      const wide = (awayAt(i / 10000) * EYE) / (EYE - near);
      assert.ok(wide <= 1 + 1e-12, `at ${i / 10000} it is ${wide} times as wide`);
    }
  }
  assert.deepEqual([awayAt(0), awayAt(1)], [1, 1]);
});

test("shut, the envelope's lower edge lies INSIDE above the foot's crease, on the foot and on the middle alike", () => {
  const ys = (path: string): number[] => path.match(/-?[\d.]+/g)!.map(Number).filter((_, i) => i % 2);
  const [, middle, foot] = foldAt(1, sheet);
  // the foot lies turned over its crease (2 thirds down): its lowest point is where its outline is highest in its own box
  assert.equal(2 * sheet.third - Math.min(...ys(foot.path)), 2 * sheet.third - INSIDE);
  // the middle's box begins UNDER above the first crease
  assert.equal(sheet.third - UNDER + Math.max(...ys(middle.path)), 2 * sheet.third - INSIDE);
});

test("open and shut there is no shade on the two that turn, and upright it is darkest", () => {
  for (const at of [0, 1]) for (const i of [0, 2]) assert.ok(foldAt(at, sheet)[i]!.shade < 0.001);
  assert.ok(foldAt(0.3, sheet)[2].shade > 0.3);
});

test("open, the three outlines are the sheet, and its sides lean in at the first crease and at the foot", () => {
  assert.match(sheetPath(sheet), /L584\.00 196\.00L600\.00 392\.00/);
  assert.match(foldAt(0, sheet)[1].path, /^M16\.00 0\.00L584\.00 0\.00L600\.00 200\.00L0\.00 200\.00Z$/);
});

test("a stamp is closed and has whole holes on every side", () => {
  const path = stampPath(88, 72);
  assert.equal(path.match(/a/g)!.length, 2 * (Math.round(88 / 9) + Math.round(72 / 9)));
  assert.ok(!path.includes("NaN") && path.endsWith("Z"));
  // moved inside its box it is the same stamp, only further right
  assert.equal(stampPath(88, 72, 30), path.replace(/^M0 0/, "M30 0"));
});

test("the turned-up edge is hard while it is level, and goes through both its heights while it is not", () => {
  assert.equal(twoFills(600, 196, 140, 140), "linear-gradient(0.00000rad, var(--xpui-accent) 56.00px, var(--xpui-contact-face) 56.00px)");
  const [, turn, from, to] = twoFills(600, 196, 140, 132).match(/\((-?[\d.]+)rad.*?([\d.]+)px.*?([\d.]+)px/)!.map(Number);
  const [middle, long] = [(from! + to!) / 2, 600 * Math.abs(Math.sin(turn!)) + 196 * Math.cos(turn!)];
  for (const [px, py] of [[0, 140], [600, 132]] as const) {
    const along = long / 2 + (px - 300) * Math.sin(turn!) - (py - 98) * Math.cos(turn!);
    assert.ok(Math.abs(along - middle) < 0.1, `${px}: ${along} is not ${middle}`);
  }
});

test("between two lines one edge cuts the old and draws the new, and neither is ever anywhere else", () => {
  const path = linesPath([{ y: 280, x: 100, edge: 600 }, { y: 500, x: 60, edge: 200 }]);
  assert.equal(path, "M200 280h400v2h-400z" + "M0 500h200v2h-200zM52 500h16v5h-16z");
  assert.equal(linesPath([{ y: undefined, x: 0, edge: 600 }]), "M0 0");
  // a third one comes before the second has arrived: each has its own piece
  assert.match(linesPath([{ y: 1, x: 900, edge: 600 }, { y: 2, x: 900, edge: 300 }, { y: 3, x: 900, edge: 100 }]), /^M300 1h300.*M100 2h200.*M0 3h100/);
});
