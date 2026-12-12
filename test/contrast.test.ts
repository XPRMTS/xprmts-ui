import assert from "node:assert/strict";
import { test } from "node:test";
import { accentNames, lookNames } from "../src/tokens/index.ts";
import { resolve, seenOn } from "./support/cascade.ts";
import { contrast } from "./support/contrast.ts";

const TEXT = 4.5;
const EDGE = 3;

/** [what, on what, how much] */
const pairs: readonly (readonly [string, string, number])[] = [
  ...["bone", "bone-2", "bone-3"].flatMap((text) => ["ground", "surface", "surface-2"].map((back) => [text, back, TEXT] as const)),
  ["on-accent", "accent", TEXT],
  ["on-accent-hover", "accent-hover", TEXT],
  ["on-block", "block", TEXT],
  ["on-block", "trouble", TEXT],
  ["bone", "blade-named", TEXT],
  ["bone", "blade-open", TEXT],
  ["lit", "ground", TEXT],
  ["lit", "surface", TEXT],
  ["lit", "surface-2", EDGE], // headlines only on the lightest surface
  ...["edge", "accent-edge", "focus"].flatMap((line) => ["ground", "surface", "surface-2"].map((back) => [line, back, EDGE] as const)),
];

const SLICE = [["accent", "block", 2.6], ["done", "ground", TEXT], ["done", "surface", TEXT], ["trouble", "ground", TEXT], ["trouble", "surface", TEXT]] as const;

for (const look of lookNames) {
  for (const accent of [undefined, ...accentNames]) {
    // the sites have one ground, whatever the page says
    for (const ground of look === "library" ? (["light", "dark"] as const) : (["dark"] as const)) {
      test(`contrast: ${look} on ${ground}, ${accent ?? "its own accent"}`, () => {
        const tokens = seenOn(ground, resolve([{ look, ...(accent && { accent }) }]));
        for (const [front, back, least] of look === "library" && accent === undefined ? [...pairs, ...SLICE] : pairs) {
          const ratio = contrast(tokens[front]!, tokens[back]!);
          assert.ok(ratio >= least, `${front} on ${back} is ${ratio.toFixed(2)}:1, under ${least}:1`);
        }
      });
    }
  }
}

test("the contrast formula agrees with known pairs", () => {
  assert.equal(contrast("#ffffff", "#000000").toFixed(2), "21.00");
  assert.equal(contrast("#777777", "#ffffff").toFixed(2), "4.48");
  assert.equal(contrast("rgb(255 255 255 / 0.5)", "#000000").toFixed(2), "5.28");
});
