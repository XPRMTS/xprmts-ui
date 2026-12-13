import assert from "node:assert/strict";
import { test } from "node:test";
import { wayAt } from "./way.ts";

test("at every point of the way and on every screen the edges stand on whole pixels, the colours meet and no ground shows in a cut", () => {
  for (const ratio of [1, 1.25, 1.5, 2]) for (const left of [0, 0.4]) {
    for (const [steps, width, thin] of [[2, 420, undefined], [4, 560, undefined], [4, 350, 44], [4, 323.33, 40], [7, 350, 29]] as const) {
      const none = Array(steps + 1).fill(0), cut = Math.round(3 * ratio) / ratio;
      const lane = { steps, width, thin, slice: 68, cut, ratio, left, more: none };
      for (let at = 1; at <= steps + 1; at += 1 / 64) {
        const open = none.map((_, i) => Math.max(0, 1 - Math.abs(at - 1 - i)));
        const { ground, parts } = wayAt(at, open, none, lane), where = `${steps} steps at ${at}, ${ratio}`;
        const isWhole = (px: number) => px <= 0 || px >= width || Math.abs((left + px) * ratio - Math.round((left + px) * ratio)) < 1e-6;
        assert.equal(Math.round(parts.reduce((all, part) => all + part.width, 0) * 1000) / 1000, width, where);
        if (at === steps + 1 || (at === steps - 1 && thin)) assert.ok(parts.reduce((far, { from, here, ahead }) => Math.max(far, from + here[1], from + ahead[1]), 0) > width - 1e-6, `${where}: the fill stops before the end`);
        let reached = 0;
        for (const { from, width: wide, ...colours } of parts) {
          assert.ok(wide >= 0 && isWhole(from), where);
          let inner = 0;
          for (const [start, stop] of [colours.behind, colours.here, colours.ahead]) {
            if (stop === 0) continue;
            assert.ok(isWhole(from + stop) && start <= inner && stop > inner, `${where}: a gap between two colours`);
            inner = stop;
          }
          if (inner > 0) reached = from + inner;
          assert.ok(from === 0 || ground >= from || inner === 0, `${where}: ground in a cut`);
        }
        assert.ok(ground <= reached + cut + 1e-6, `${where}: a hole before the ground`);
      }
    }
  }
});
