import assert from "node:assert/strict";
import { test } from "node:test";
import { defineSpring, definePiece, html, type Param, type PieceValues } from "../src/core/index.ts";
import type { AccentName } from "../src/tokens/index.ts";
import { piece as lamp } from "./fixtures/pieces/lamp/piece.ts";

const size = { kind: "number", id: "size", label: "Size", group: "Shape", description: "", drives: { css: "--xpui-thing-size" }, default: 4, min: 0, max: 10, step: 2 } as const;

/** An enum whose only option is `value`. */
const side = (value: string): Param => ({ kind: "enum", id: "side", label: "Side", group: "Shape", description: "", drives: { attr: "data-xpui-side" }, default: value, options: [{ value, label: "Side" }] });

const define = (change: { name?: string; version?: string; linkVersion?: number; params?: readonly Param[]; head?: string }): unknown =>
  definePiece({
    name: "thing",
    title: "Thing",
    version: "1.0.0",
    linkVersion: 1,
    files: { css: "thing.css", module: "thing.ts" },
    params: [size],
    markup: (root) => html`<div ${root}></div>`,
    ...change,
  });

test("a sound definition passes, and starts with the look", () => {
  assert.doesNotThrow(() => define({}));
  assert.deepEqual(lamp.params.slice(0, 3).map(({ id }) => id), ["look", "accent", "display"]);
});

test("a definition with a mistake in it never loads", () => {
  const mistakes: readonly (readonly [Parameters<typeof define>[0], RegExp])[] = [
    [{ name: "Thing" }, /kebab-case/],
    [{ version: "1" }, /version must look like/],
    [{ linkVersion: 2 }, /migrate\[1\] is missing/],
    [{ params: [size, size] }, /"size" is already used/],
    [{ params: [{ ...size, id: "v" }] }, /"v" is already used/],
    [{ params: [{ ...size, id: "look" }] }, /"look" is already used/],
    [{ params: [{ ...size, id: "the-size" }] }, /camelCase/],
    [{ params: [{ ...size, drives: { css: "--xpui-radius" } }] }, /must start with --xpui-thing-/],
    [{ params: [{ ...size, drives: { option: "motion" } }] }, /"data-xpui-motion" is already used/],
    [{ params: [{ ...size, default: 11 }] }, /refuse its default/],
    [{ params: [{ ...size, default: 3 }] }, /refuse its default/],
    [{ params: [side("1+1")] }, /the option "1\+1" may hold only/],
    [{ params: [side("#1")] }, /the option "#1" may hold only/],
    [{ params: [side("50%25")] }, /may hold only/],
    [{ params: [side("a&look=tetraxp")] }, /may hold only/],
    [{ params: [side("")] }, /may hold only/],
    [{ params: [{ ...size, kind: "spring", default: { stiffness: 300, zeta: 0.5 } }] }, /refuse its default/],
    [{ head: "" }, /head: it is empty/],
    [{ head: "  " }, /head: it is empty/],
    [{ head: `a()</script><script>b()` }, /head: one line, with no "<"/],
    [{ head: `a()</SCRIPT >` }, /head: one line/],
    [{ head: `a()<!--` }, /head: one line/],
    [{ head: `a()\nb()` }, /head: one line/],
    [{ head: `a()\u2028b()` }, /head: one line/],
    [{ head: "x".repeat(321) }, /head: more than 320 bytes/],
    [{ head: "é".repeat(161) }, /head: more than 320 bytes/], // bytes, not letters
  ];
  for (const [change, message] of mistakes) assert.throws(() => define(change), message);
});

test("a head line is one short line of script, and may be there or not", () => {
  assert.doesNotThrow(() => define({ head: "(function(h){h.className=\"a&&b\"})(document.documentElement)" }));
  assert.doesNotThrow(() => define({ head: "x".repeat(320) }));
  assert.equal((define({}) as { head?: string }).head, undefined);
});

test("a spring that would bounce is refused", () => {
  assert.throws(() => defineSpring(300, 0.93), RangeError);
  assert.throws(() => defineSpring(300, NaN), RangeError);
  assert.deepEqual(defineSpring(300, 0.94), { stiffness: 300, zeta: 0.94 });
});

/** Checked by the compiler, not at run time: a piece's values have exact types. */
export function types(values: PieceValues<typeof lamp>): void {
  const size: number = values.size;
  const side: "below" | "above" = values.side;
  const accent: "inherit" | AccentName = values.accent;
  // @ts-expect-error there is no such side
  const wrong: boolean = values.side === "left";
  // @ts-expect-error there is no such parameter
  void values.height;
  void [size, side, accent, wrong];
}
