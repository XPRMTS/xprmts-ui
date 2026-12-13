import assert from "node:assert/strict";
import { test } from "node:test";
import { contrast, cssOf, lightAt, type Color } from "../../behaviours/sky.ts";
import { daylightAt, glowOf, slitAt } from "./daylight.ts";

const minutes = Array.from({ length: 1440 }, (_, i) => i);
const colorsIn = (css: string): Color[] => [...css.matchAll(/rgb\((\d+) (\d+) (\d+)(?: \/ [\d.]+)?\)/g)].map(([, ...its]) => its.map(Number) as unknown as Color);
const color = (css: string): Color => colorsIn(css)[0]!;
/** Light that is added to what is behind it, as the browser's `screen` does. */
const under = (field: Color, light: Color, share: number): Color => field.map((value, i) => 255 - ((255 - value) * (255 - light[i]! * share)) / 255) as unknown as Color;

test("every word reads at 4.5 to 1 or more at all 1440 minutes: on the sky, on the sun or moon, and in its glow", () => {
  const lowest = { ink: Infinity, quiet: Infinity, chosen: Infinity };
  for (const minute of minutes) {
    const { sky, field, ink, quiet, sun, glow } = daylightAt(minute);
    for (const ground of [...colorsIn(sky), sun, under(color(field), sun, glow)]) {
      lowest.ink = Math.min(lowest.ink, contrast(color(ink), ground));
      lowest.quiet = Math.min(lowest.quiet, contrast(color(quiet), ground));
    }
    lowest.chosen = Math.min(lowest.chosen, contrast(color(ink), color(field)));
  }
  assert.ok(lowest.ink >= 4.5 && lowest.quiet >= 4.5 && lowest.chosen >= 4.5, JSON.stringify(lowest));
});

test("the veil under a minute goes away from the ink, so its name reads better on it", () => {
  for (const minute of minutes) {
    const { ink, veil } = daylightAt(minute);
    assert.ok(contrast(color(veil), color(ink)) > 15, `${minute}`);
  }
});

test("words that are not chosen step back where there is room for it", () => {
  const { field, ink, quiet } = daylightAt(720);
  assert.ok(contrast(color(quiet), color(field)) < contrast(color(ink), color(field)) - 3);
  assert.ok(minutes.filter((minute) => daylightAt(minute).quiet !== daylightAt(minute).ink).length > 600, "by day, and by night the moon is behind them");
});

test("the ink changes twice a day, at dawn and at dusk, and the sun is as good as gone then", () => {
  const turns = minutes.slice(1).filter((minute) => daylightAt(minute).ink !== daylightAt(minute - 1).ink);
  assert.equal(turns.length, 2);
  assert.ok(turns[0]! > 6 * 60 && turns[0]! < 7 * 60 && turns[1]! > 19 * 60 && turns[1]! < 20.2 * 60, String(turns));
  for (const turn of turns) assert.ok(lightAt(turn).height < 0.12, `${turn}: ${lightAt(turn).height}`);
});

test("the glow is the sun's own colour, runs out softly and ends in nothing", () => {
  for (const minute of [0, 450, 780, 1110, 1290]) {
    const day = daylightAt(minute);
    const glow = glowOf(day, 10, 20, 30);
    assert.ok(colorsIn(glow).every((its) => cssOf(its) === cssOf(day.sun)));
    const shares = [...glow.matchAll(/\/ ([\d.]+)\)/g)].map(([, share]) => Number(share));
    assert.ok(shares.every((share, i) => i === 0 || share <= shares[i - 1]!) && shares.at(-1) === 0, String(shares));
  }
});

test("a blade shows the sky of its hour from the top to the horizon, lighter below at dawn", () => {
  const colors = colorsIn(slitAt(6));
  assert.equal(colors.length, 5);
  assert.ok(contrast(colors.at(-1)!, [0, 0, 0]) > contrast(colors[0]!, [0, 0, 0]) * 2);
});
