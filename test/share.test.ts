import assert from "node:assert/strict";
import { test } from "node:test";
import { decode, definePiece, encode, html, normalizeValues, type NumberParam } from "../src/core/index.ts";
import { accentNames, colorTokens, curveNames, displayNames } from "../src/tokens/index.ts";
import { piece as lamp } from "./fixtures/pieces/lamp/piece.ts";

const defaults = normalizeValues(lamp, {});

test("a piece on its defaults is just a version", () => {
  assert.equal(encode(lamp, defaults), "v=1");
  assert.deepEqual(decode(lamp, "v=1"), defaults);
});

test("a link names only what differs, in the order of the list", () => {
  const code = encode(lamp, { ...defaults, spring: { stiffness: 200, zeta: 1 }, size: 300, accent: "teal", glow: "#FF5A1F" });
  assert.equal(code, "v=1&accent=teal&size=300&glow=ff5a1f&spring=200/1");
});

test("decode(encode(values)) is the values, for 2000 random settings", () => {
  let seed = 7;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
  for (let i = 0; i < 2000; i++) {
    const values = normalizeValues(lamp, {
      look: pick(["inherit", "library", "xprmts", "studio", "tetraxp"]),
      accent: pick(["inherit", ...accentNames]),
      display: pick(["inherit", ...displayNames]),
      size: 120 + random() * 360,
      side: pick(["below", "above"]),
      marks: random() > 0.5,
      glow: random() > 0.5 ? pick(colorTokens) : `#${Math.floor(random() * 0xffffff).toString(16).padStart(6, "0")}`,
      brightness: random(),
      spring: { stiffness: 40 + random() * 960, zeta: 0.94 + random() * 0.06 },
      press: pick(curveNames),
    });
    assert.deepEqual(decode(lamp, encode(lamp, values)), values);
    assert.deepEqual(decode(lamp, `#${encode(lamp, values)}&frame=phone`), values);
  }
});

test("a link that names an accent or a headline from before gives the look's own, and keeps the rest", () => {
  assert.deepEqual(decode(lamp, "v=1&display=slate&size=300"), { ...defaults, size: 300 });
  for (const accent of ["midnight", "ultramarine", "moonlight"]) {
    assert.deepEqual(decode(lamp, `v=1&accent=${accent}&size=300`), { ...defaults, accent: "inherit", size: 300 });
  }
});

test("a hostile link ends in valid values and nothing else", () => {
  const cases: readonly (readonly [string, Partial<typeof defaults>])[] = [
    ["", {}],
    ["size=999999", { size: 480 }],
    ["size=-5", { size: 120 }],
    ["size=241.7", { size: 240 }],
    ["size=1e9", {}],
    ["size=NaN&size=300", {}],
    ["size=300&size=400", { size: 300 }],
    ["size=0x10", {}],
    ["side=%3Cscript%3E", {}],
    ["side=toString&marks=yes", {}],
    ["glow=red", {}],
    ["glow=ff5a1f;}body{display:none", {}],
    ["glow=url(//evil.example)", {}],
    ["glow=%23ff5a1f", { glow: "#ff5a1f" }],
    ["glow=fff", {}],
    ["spring=9999/0.1", { spring: { stiffness: 1000, zeta: 0.94 } }],
    ["spring=300/1/2", {}],
    ["spring=/", {}],
    ["press=cubic-bezier(1,2,3,4)", {}],
    ["look=studio%22%20onload%3D%22alert(1)", {}],
    ["__proto__=1&constructor=2&hasOwnProperty=3", {}],
    ["v=-1&size=300", { size: 300 }],
    ["v=99999999999&size=300&unknown=1", { size: 300 }],
    ["%E0%A4%A&size=300", { size: 300 }],
  ];
  for (const [code, expected] of cases) assert.deepEqual(decode(lamp, code), { ...defaults, ...expected }, code);
  assert.equal(({} as Record<string, unknown>)["size"], undefined);
});

/** The same piece a version later: the default hold grew, and `amount` became `sparks`. */
const hold = { kind: "number", id: "holdMs", label: "Hold", group: "Hold", description: "", min: 100, max: 3000, step: 10, unit: "ms" } as const satisfies Omit<NumberParam, "drives" | "default">;
const burn = definePiece({
  name: "burn",
  title: "Burn",
  version: "2.0.0",
  linkVersion: 2,
  files: { css: "burn.css", module: "burn.ts" },
  migrate: { 1: ({ amount, ...raw }) => ({ holdMs: "1200", ...raw, ...(amount !== undefined && { sparks: amount }) }) },
  params: [
    { ...hold, drives: { option: "holdMs" }, default: 1400 },
    { ...hold, id: "sparks", drives: { option: "sparks" }, default: 200 },
  ],
  markup: (root) => html`<div ${root}></div>`,
});

test("an old link still means what it meant", () => {
  assert.equal(decode(burn, "v=1").holdMs, 1200);
  assert.equal(decode(burn, "v=2").holdMs, 1400);
  assert.equal(decode(burn, "v=1&holdMs=900").holdMs, 900);
  assert.equal(decode(burn, "v=1&amount=300").sparks, 300);
  assert.equal(decode(burn, "v=1&amount=%3Cb%3E").sparks, 200);
});
