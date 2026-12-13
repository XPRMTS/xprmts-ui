import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { isInside, readCss } from "../scripts/lint/css.ts";
import { REJECTED_FACE } from "../scripts/lint/values.ts";
import { springCurve, springDuration, springMotion } from "../src/core/index.ts";
import { accents, colorTokens, displays, looks, springs, tokensCss, type Look, type LookTokens } from "../src/tokens/index.ts";
import { roundCss } from "../src/tokens/round.ts";
import { siteHeadline } from "../src/tokens/displays.ts";
import { resolve, seenOn } from "./support/cascade.ts";

const only = (tokens: Readonly<Record<string, string>>, like: object): Record<string, string | undefined> =>
  Object.fromEntries(Object.keys(like).map((name) => [name, tokens[name]]));

test("every token the stylesheet declares is prefixed", () => {
  for (const { property, rule } of readCss(tokensCss()).declarations) {
    const isOurs = /^\.xpui-|\.xpui-light$|^:(?:where|is)\(|^@property --xpui-[a-z0-9-]+$/.test(rule.prelude);
    if (!isOurs && property !== "color-scheme") assert.match(property, /^--xpui-[a-z0-9-]+$/);
  }
});

test("the cut is closed and cuts nothing off until a piece says how wide its slice is", () => {
  const all = readCss(tokensCss()).declarations.filter(({ property }) => property === "clip-path");
  // the one that is not a slice: the upper sheet of a button that copies, whole until the two step apart
  const [sheets, cuts] = [all.filter(({ value }) => value.includes("--xpui-copies-")), all.filter(({ value }) => !value.includes("--xpui-copies-"))];
  assert.equal(sheets.length, 1);
  assert.match(sheets[0]!.value, /^inset\(calc\(var\(--xpui-copies-apart, 0\) \*/);
  assert.equal(cuts.length, 4);
  for (const { value } of cuts) assert.match(value, /var\(--xpui-cut-slice, 0px\)/);
});

test("naming a look gives exactly that look", () => {
  for (const [name, look] of Object.entries(looks)) {
    assert.deepEqual(only(resolve([{ look: name }]), look.tokens), { ...look.tokens });
  }
});

const sites = JSON.parse(readFileSync(join(import.meta.dirname, "fixtures/site-looks.json"), "utf8")) as Record<string, { tokens: Record<string, string> }>;

test("the three sites look exactly as they did before the library had a look of its own", () => {
  const isDisplay = (name: string): boolean => name in siteHeadline; // the headline settings have their own tests
  for (const [name, { tokens, ...screens }] of Object.entries(sites)) {
    const { title, tokens: now, contrast, ...more } = looks[name as keyof typeof looks] as Look;
    assert.deepEqual(only({ ...now }, tokens), tokens, title);
    assert.deepEqual(more, screens, title);
    assert.equal(contrast, undefined);
    for (const [screen, changes] of [[undefined, {}], ...Object.entries(screens)] as ["phone" | "wide" | undefined, object][]) {
      const seen = Object.fromEntries(Object.entries({ ...tokens, ...changes }).filter(([token]) => !isDisplay(token)));
      assert.deepEqual(only(resolve([{ look: name }], screen), seen), seen, `${title}, ${screen ?? "any screen"}`);
    }
    assert.ok(!Object.values(now).some((value) => value.includes("light-dark(")), `${title} has one ground`);
  }
});

test("the library's look has both grounds, and its own corner, cut and gap", () => {
  const tokens = resolve([{}]);
  const pick = (ground: "light" | "dark"): string[] => ["ground", "surface", "surface-2", "bone", "bone-2", "accent", "on-accent", "block", "on-block"].map((name) => seenOn(ground, tokens)[name]!);
  assert.deepEqual(pick("light"), ["#f8f8f8", "#ffffff", "#e9e9ec", "#111113", "#5b5b63", "#2b45e8", "#ffffff", "#0c1138", "#ffffff"]);
  assert.deepEqual(pick("dark"), ["#0d0d0e", "#1a1a1c", "#28282b", "#f4f4f5", "#a3a3ab", "#5b74ff", "#0a0e2c", "#f4f5fa", "#0c1138"]);
  assert.deepEqual(["radius", "radius-card", "radius-cut", "gap-cut"].map((name) => tokens[name]), ["12px", "calc(var(--xpui-radius) * 5 / 3)", "2px", "3px"]);
  assert.deepEqual([seenOn("light", tokens)["shadow-float"], seenOn("dark", tokens)["shadow-float"]], ["0 16px 40px rgb(12 17 56 / 0.12)", "0 16px 40px rgb(0 0 0 / 0.5)"]);
});

test("the box inside another follows its corner, a hairline less and never below nothing, in every look", () => {
  for (const look of Object.keys(looks)) assert.equal(resolve([{ look }])["radius-nested"], "max(0px, calc(var(--xpui-radius) - var(--xpui-hairline)))");
});

test("a build tool for older browsers finds every light-dark() inside a question it leaves alone", () => {
  const { declarations } = readCss(tokensCss());
  const byGround = declarations.filter(({ value }) => value.includes("light-dark("));
  assert.ok(byGround.length > 50);
  for (const { rule, property } of byGround) assert.ok(isInside(rule, /^@supports \(color: light-dark\(/), `${rule.prelude} ${property}`);
});

test("a pair of colours from a script becomes one that follows the ground, only where an element asks for it", () => {
  const made = readCss(tokensCss()).declarations.filter(({ property }) => property === "--xpui-pair");
  assert.deepEqual(made.map(({ rule, value }) => [rule.prelude, value]), [["[data-xpui-pair]", "light-dark(var(--xpui-pair-light), var(--xpui-pair-dark))"]]);
});

test("a browser that does not know light-dark() still gets the focus ring, the hairlines and the line of a link", () => {
  const plain = readCss(tokensCss()).declarations.filter(({ rule, property }) => rule.prelude === ":root, [data-xpui-look]" && !isInside(rule, /^@/) && /^--xpui-(?:focus|line|edge|lit)$/.test(property));
  const light = seenOn("light", resolve([{}]));
  assert.deepEqual(plain.map(({ property, value }) => [property, value]), ["focus", "line", "edge", "lit"].map((name) => [`--xpui-${name}`, light[name]]));
});

test("a ground and a look say the colour of their words again, and give way to anything that names its own", () => {
  const { declarations } = readCss(tokensCss());
  const said = (prelude: string, property: string): string | undefined => declarations.find((one) => one.rule.prelude === prelude && one.property === property)?.value;
  assert.equal(said(":where([data-xpui-ground], [data-xpui-look])", "color"), "var(--xpui-bone)");
  assert.equal(said('[data-xpui-ground="dark"]', "color-scheme"), "dark");
  for (const site of ["xprmts", "studio", "tetraxp"]) assert.equal(said(`[data-xpui-look="${site}"]`, "color-scheme"), "dark");
});

test("the springs and the accents are the ones in the design", () => {
  const stiffness = Object.entries(springs).map(([name, spring]) => [name, spring.stiffness, spring.zeta]);
  assert.deepEqual(stiffness.slice(0, 5), [["touch", 1024, 1], ["track", 1296, 1], ["turn", 676, 1], ["share", 81, 1], ["breathe", 49, 1]]);
  const seen = (accent: string, ground: "light" | "dark"): string => ["accent", "block", "on-accent", "on-block"].map((name) => seenOn(ground, resolve([{ accent }]))[name]).join(" ");
  assert.deepEqual(Object.keys(accents).map((accent) => [seen(accent, "light"), seen(accent, "dark")]), [
    ["#2b45e8 #0c1138 #ffffff #ffffff", "#5b74ff #f4f5fa #0a0e2c #0c1138"],
    ["#0b6b78 #06242a #ffffff #ffffff", "#35b4c4 #f4f5fa #04191d #06242a"],
    ["#b0234f #330a19 #ffffff #ffffff", "#f76d92 #f4f5fa #24050f #330a19"],
    ["#5a5f70 #15161b #ffffff #ffffff", "#9499aa #f4f5fa #0f1014 #15161b"],
  ]);
});

test("someone who asks for more contrast gets darker idle slices, in the library's look only", () => {
  const idle = (look: string, screen?: "contrast"): string => seenOn("light", resolve([{ look }], screen))["blade"]!;
  assert.deepEqual([idle("library"), idle("library", "contrast")], ["#b4b4bc", "#85858d"]);
  assert.equal(idle("studio", "contrast"), idle("studio"));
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
        assert.deepEqual(only(resolve([{ look, display, accent: "teal" }], screen), tokens), tokens);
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
  assert.equal(timed.length, 20);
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

test("no text face, headline or file of the library is one of the rejected", () => {
  const { tokens } = looks.library;
  for (const named of [tokens["font-sans"], tokens["font-mono"], JSON.stringify(displays), readFileSync(join(fonts, "fonts.css"), "utf8")]) assert.doesNotMatch(named, REJECTED_FACE);
});

test("the library's own headline is the sans of everything else, and nothing shouts", () => {
  const tokens = resolve([{}]);
  assert.equal(tokens["font-display"], tokens["font-sans"]);
  assert.deepEqual(["display-case", "index-case", "display-figures"].map((name) => tokens[name]), ["none", "none", "normal"]);
});

test("the library's headline is lighter the larger it is, and a small heading heavier still", () => {
  const { "display-weight": weight, "display-weight-gain": gain, "title-weight": title } = displays.plain;
  assert.deepEqual([weight, Number(weight) + Number(gain), title], ["460", 500, "540"]);
  const sum = readCss(tokensCss()).declarations.filter(({ rule, property }) => rule.prelude === ".xpui-display" && property === "font-weight" && isInside(rule, /^@supports \(font-weight: /));
  assert.equal(sum.length, 1);
  // the size is read on the headline itself, so one that a page sets further down counts too
  assert.match(sum[0]!.value, /var\(--xpui-display-weight-gain\).*atan2\(var\(--xpui-display-size\), 1px\)/);
});

test("each site sets its own face plainly, and keeps its labels in capitals", () => {
  const names = ["display-weight", "display-weight-gain", "title-weight", "display-width", "display-case", "display-figures", "index-case", "index-size", "index-mode", "index-mark"];
  for (const [look, face] of [["xprmts", /^"Instrument Serif"/], ["studio", /^"Instrument Serif"/], ["tetraxp", /^var\(--font-bodoni/]] as const) {
    const tokens = resolve([{ look }]);
    assert.match(tokens["font-display"]!, face);
    assert.deepEqual(names.map((name) => tokens[name]), ["400", "0", "400", "100%", "none", "normal", "uppercase", "11px", "horizontal-tb", "none"], look);
  }
});

test("a treatment is a whole setting: no two share a size, a leading, a tracking, the place of the small line, or how the letters are cut", () => {
  const all = Object.values(displays);
  const distinct = (what: string, values: readonly string[]): void => assert.equal(new Set(values).size, all.length, what);
  for (const token of ["font-display", "display-size", "display-leading", "display-tracking", "title-size", "title-leading", "title-tracking", "index-size", "index-tracking", "index-place"] as const) {
    distinct(token, all.map((display) => display[token]));
  }
  distinct("the cut", all.map((display) => [display["display-weight"], display["display-width"], display["display-case"], display["display-figures"]].join()));
});

test("the file of each headline has the weight and the width it asks for", () => {
  for (const [name, display] of Object.entries(displays)) {
    const face = faces.declarations.find(({ property, value }) => property === "font-family" && value === `"${families(display["font-display"])[0]}"`)!.rule;
    const range = (property: string): number[] => faces.declarations.find((declaration) => declaration.rule === face && declaration.property === property)?.value.split(" ").map(parseFloat) ?? [100];
    for (const [property, asked] of [
      ["font-weight", display["display-weight"]],
      ["font-weight", String(Number(display["display-weight"]) + Number(display["display-weight-gain"]))],
      ["font-weight", display["title-weight"]],
      ["font-stretch", display["display-width"]],
    ] as const) {
      const [from = NaN, to = from] = range(property);
      assert.ok(parseFloat(asked) >= from && parseFloat(asked) <= to, `${name}: ${property} ${asked}`);
    }
  }
});

test("a headline and its small line take each property from its own token", () => {
  const { declarations } = readCss(tokensCss());
  const tokensOf = (selector: string): Record<string, string> =>
    Object.fromEntries(declarations.filter(({ rule, value }) => rule.prelude === selector && value.startsWith("var(--xpui-")).map(({ property, value }) => [property, value.slice("var(--xpui-".length, -1)]));
  assert.deepEqual(tokensOf(".xpui-display"), {
    "font-family": "font-display",
    "font-size": "display-size",
    "font-weight": "display-weight",
    "font-stretch": "display-width",
    "font-variant-numeric": "display-figures",
    "line-height": "display-leading",
    "letter-spacing": "display-tracking",
    "text-transform": "display-case",
  });
  assert.deepEqual(tokensOf(".xpui-display-title"), { "font-size": "title-size", "line-height": "title-leading", "font-weight": "title-weight", "letter-spacing": "title-tracking" });
  assert.deepEqual(tokensOf(".xpui-display-index"), {
    padding: "index-room",
    background: "index-mark",
    "font-family": "index-font",
    "font-size": "index-size",
    "font-stretch": "display-width",
    "font-variant-numeric": "display-figures",
    color: "index-color",
    "letter-spacing": "index-tracking",
    "text-transform": "index-case",
    "writing-mode": "index-mode",
  });
});

test("a poster's title is set at its narrowest, and no small line is ever faked or made bold", () => {
  assert.equal(displays.credits["display-width"], "75%");
  const index = Object.fromEntries(readCss(tokensCss()).declarations.filter(({ rule }) => rule.prelude === ".xpui-display-index").map(({ property, value }) => [property, value]));
  assert.deepEqual([index["font-weight"], index["font-synthesis"]], ["400", "none"]);
  for (const look of ["xprmts", "studio", "tetraxp"]) assert.deepEqual(["index-room", "index-tracking", "index-color"].map((name) => resolve([{ look }])[name]), ["0", "0.18em", "currentColor"]);
});

test("a headline outside a set adds nothing to the grid it stands in", () => {
  const placed = readCss(tokensCss()).declarations.filter(({ property }) => property === "grid-area").map(({ rule }) => rule.prelude);
  assert.deepEqual(placed, [".xpui-display-set > .xpui-display", ".xpui-display-set > .xpui-display-index"]);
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

test("the round corner turns on each piece by itself, not on the page, and a part of a piece follows its piece", () => {
  const css = roundCss;
  const turning = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(([, , does]) => does!.includes("transition:")).map(([, on]) => on!.trim());
  assert.deepEqual(turning, [":where([data-xpui])"]); // on the page it would style every element again for each frame
  assert.match(css, /:where\(:root, \[data-xpui\]\) \{\s*--xpui-radius-round: clamp/);
  for (const file of ["button/button.css", "avatar/avatar.css"]) {
    const own = readCss(readFileSync(new URL(`../src/pieces/${file}`, import.meta.url), "utf8")).declarations;
    for (const { property, value, rule } of own) {
      if (property === "transition" && value.includes("--xpui-radius-round")) assert.match(rule.prelude, /\[data-xpui\]/, "on a part it would set out after its piece, and arrive later");
    }
  }
});
