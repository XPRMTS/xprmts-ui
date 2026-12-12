import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { readCss } from "../scripts/lint/css.ts";
import { springCurve, springDuration, springMotion } from "../src/core/index.ts";
import { accents, colorTokens, displays, looks, springs, tokensCss, type LookTokens } from "../src/tokens/index.ts";
import { resolve } from "./support/cascade.ts";

const only = (tokens: Readonly<Record<string, string>>, like: object): Record<string, string | undefined> =>
  Object.fromEntries(Object.keys(like).map((name) => [name, tokens[name]]));

test("every token the stylesheet declares is prefixed", () => {
  for (const { property, rule } of readCss(tokensCss()).declarations) {
    if (!rule.prelude.startsWith(".xpui-")) assert.match(property, /^--xpui-[a-z0-9-]+$/);
  }
});

test("naming a look gives exactly that look", () => {
  for (const [name, look] of Object.entries(looks)) {
    assert.deepEqual(only(resolve([{ look: name }]), look.tokens), { ...look.tokens });
  }
});

test("a page that names no look gets the library's", () => {
  assert.deepEqual(only(resolve([{}]), looks.library.tokens), { ...looks.library.tokens });
});

test("a look writes only what differs", () => {
  const studio = readCss(tokensCss()).declarations.filter(({ rule }) => rule.prelude === '[data-xpui-look="studio"]' && rule.parents.length === 0);
  for (const { property, value } of studio) {
    assert.notEqual(looks.library.tokens[property.replace("--xpui-", "") as keyof LookTokens], value, property);
  }
});

test("looks nest: the inner one takes nothing from the outer one", () => {
  for (const inner of Object.keys(looks)) {
    assert.deepEqual(resolve([{ look: "tetraxp" }, { look: inner }]), resolve([{ look: inner }]), inner);
  }
});

test("the accent and the display treatment lie over any look, at any screen size, on the same element or inside it", () => {
  for (const look of Object.keys(looks)) {
    for (const [accent, tokens] of Object.entries(accents)) {
      assert.deepEqual(only(resolve([{ look, accent }]), tokens), tokens);
      assert.deepEqual(resolve([{ look }, { accent }]), resolve([{ look, accent }]));
    }
    for (const [display, tokens] of Object.entries(displays)) {
      for (const screen of [undefined, "phone", "wide"] as const) {
        assert.deepEqual(only(resolve([{ look, display, accent: "moonlight" }], screen), tokens), tokens);
      }
      assert.equal(resolve([{ look, display }])["ground"], looks[look as keyof typeof looks].tokens.ground);
    }
  }
});

test("label sizes step with the screen, each look in its own way", () => {
  const size = (look: string, screen?: "phone" | "wide"): string | undefined => resolve([{ look }], screen)["label-size"];
  assert.deepEqual([size("library", "phone"), size("library"), size("library", "wide")], ["11px", "11px", "12px"]);
  assert.deepEqual([size("studio", "phone"), size("studio"), size("studio", "wide")], ["11px", "11px", "11px"]);
  assert.deepEqual([size("tetraxp", "phone"), size("tetraxp"), size("tetraxp", "wide")], ["11px", "10.5px", "12px"]);
});

test("labels weigh what each site's own labels weigh", () => {
  const weights = Object.keys(looks).map((look) => [look, resolve([{ look }])["label-weight"]]);
  assert.deepEqual(Object.fromEntries(weights), { library: "500", xprmts: "500", studio: "500", tetraxp: "400" });
});

test("asking for stillness brings every duration to almost nothing, here and below", () => {
  const still = resolve([{ motion: "reduced" }, { look: "studio" }]);
  const timed = Object.entries(still).filter(([name]) => name.startsWith("time-") || name.endsWith("-duration"));
  assert.equal(timed.length, 11);
  for (const [name, value] of timed) assert.equal(value, "0.01ms", name);
  assert.equal(still["motion"], "0");
});

test("a spring is the same motion in CSS and in JavaScript", () => {
  for (const [name, spring] of Object.entries(springs)) {
    const points = springCurve(spring).slice("linear(".length, -1).split(", ").map(Number);
    const duration = springDuration(spring);
    const real = springMotion(spring, { from: 0, to: 1 });
    for (let i = 0; i <= 200; i++) {
      const at = (i / 200) * (points.length - 1);
      const before = Math.floor(at);
      const from = points[before]!;
      const drawn = from + ((points[before + 1] ?? from) - from) * (at - before);
      const off = Math.abs(drawn - real((duration * i) / 200).value);
      assert.ok(off < 0.005, `${name} is ${off.toFixed(4)} off at ${i / 2}%`);
    }
    assert.equal(points.at(-1), 1);
    assert.equal(resolve([{}])[`spring-${name}`], springCurve(spring));
  }
});

test("no colour token could be mistaken for a hex colour in a link", () => {
  assert.ok(colorTokens.includes("flame-glow"));
  for (const name of colorTokens) assert.doesNotMatch(name, /^[0-9a-f]+$/);
});

const fonts = join(import.meta.dirname, "../src/fonts");
const faces = readCss(readFileSync(join(fonts, "fonts.css"), "utf8"));
const families = (stack: string): string[] => [...stack.matchAll(/"([^"]+)"/g)].map(([, family]) => family!);

test("every family in the library's stacks is declared", () => {
  const declared = faces.declarations.filter(({ property }) => property === "font-family").map(({ value }) => value);
  for (const display of Object.values(displays)) {
    for (const family of [...families(display["font-display"]), ...families(display["index-font"])]) assert.ok(declared.includes(`"${family}"`), family);
  }
});

test("a treatment is a whole setting: no two share a size, a leading, a tracking or the place of the small line", () => {
  const all = Object.values(displays);
  for (const token of ["font-display", "display-size", "display-leading", "display-tracking", "title-size", "index-size", "index-tracking", "index-mark", "index-place"] as const) {
    assert.equal(new Set(all.map((display) => display[token])).size, all.length, token);
  }
});

test("a headline uses every token of its treatment", () => {
  const css = tokensCss();
  for (const token of Object.keys(displays.print)) assert.ok(css.includes(`var(--xpui-${token})`), token);
});

test("the XPRMTS looks set the Inter and JetBrains Mono that ship, after the page's own", () => {
  for (const look of ["xprmts", "studio"] as const) {
    assert.match(looks[look].tokens["font-sans"], /^"Inter", "xpui Inter", "xpui Inter Fallback", /);
    assert.match(looks[look].tokens["font-mono"], /^"JetBrains Mono", "xpui JetBrains Mono", "xpui JetBrains Mono Fallback", /);
  }
});

test("every font file is used and travels with its licence", () => {
  const files = readdirSync(fonts);
  const css = readFileSync(join(fonts, "fonts.css"), "utf8");
  for (const file of files.filter((name) => name.endsWith(".woff2"))) {
    assert.ok(css.includes(`url("${file}")`), file);
    const family = file.match(/^(big-shoulders-stencil|league-gothic|inter|jetbrains-mono)/)![0];
    assert.ok(existsSync(join(fonts, `${family}-OFL.txt`)));
    assert.match(readFileSync(join(fonts, `${family}-OFL.txt`), "utf8"), /SIL OPEN FONT LICENSE Version 1\.1/);
  }
});
