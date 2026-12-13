import assert from "node:assert/strict";
import { test } from "node:test";
import { contrast, cssOf, lightAt, mixed, skyAt, SUNRISE, SUNSET } from "../src/behaviours/sky.ts";

const minutes = Array.from({ length: 1440 }, (_, i) => i);

test("the sky has no jump between two minutes or two heights, and midnight meets itself", () => {
  for (const height of [0, 0.25, 0.5, 0.75, 1]) {
    for (const minute of minutes) {
      const [from, to] = [skyAt(minute, height), skyAt(minute + 1, height)];
      assert.ok(to.every((value, i) => Math.abs(value - from[i]!) <= 6), `${minute} at ${height}: ${from} to ${to}`);
    }
  }
  for (const minute of minutes) assert.ok(skyAt(minute, 0.5).every((value, i) => Math.abs(value - skyAt(minute, 0.53)[i]!) <= 12), `${minute}`);
  assert.deepEqual(skyAt(0), skyAt(1440));
});

test("the day comes up from the horizon and stays there longest", () => {
  const light = (minute: number, height: number): number => contrast(skyAt(minute, height), [0, 0, 0]);
  for (const minute of [5 * 60, 6 * 60, 7 * 60, 19 * 60, 20 * 60, 21 * 60]) assert.ok(light(minute, 0) > light(minute, 0.5) && light(minute, 0.5) > light(minute, 1), `${minute}`);
});

test("the sun by day, the moon by night, each from the left over the top to the right", () => {
  assert.deepEqual([0, SUNRISE - 1, SUNRISE, 720, SUNSET - 1, SUNSET].map((minute) => lightAt(minute).body), ["moon", "moon", "sun", "sun", "sun", "moon"]);
  for (const minute of minutes) {
    const [now, next] = [lightAt(minute), lightAt(minute + 1)];
    assert.ok(now.along >= 0 && now.along < 1 && now.height >= 0 && now.height <= 1 && now.strength >= 0 && now.strength <= 1 && Math.abs(now.x) <= 1);
    if (now.body === next.body) assert.ok(next.x > now.x && next.along - now.along < 0.002, `${minute}`);
    else assert.ok(now.height < 0.01 && next.height < 0.01 && now.strength < 0.01 && next.strength < 0.01, "they change places out of sight");
  }
  assert.ok(Math.abs(lightAt(13 * 60).x) < 0.001 && lightAt(13 * 60).height > 0.999);
  assert.deepEqual(lightAt(-60), lightAt(1380), "a day before and a day after are the same day");
});

test("the sun is brighter than the sky it stands in, at every minute", () => {
  const light = (color: readonly [number, number, number]): number => contrast(color, [0, 0, 0]);
  for (const minute of minutes) assert.ok(light(lightAt(minute).color) > light(skyAt(minute)), `${minute}`);
});

test("colours are written as CSS has them", () => {
  assert.equal(cssOf([1, 2, 3]), "rgb(1 2 3)");
  assert.equal(cssOf([1, 2, 3], 0.25), "rgb(1 2 3 / 0.250)");
  assert.deepEqual(mixed([0, 0, 0], [100, 200, 50], 0.5), [50, 100, 25]);
  assert.equal(Math.round(contrast([255, 255, 255], [0, 0, 0])), 21);
});
