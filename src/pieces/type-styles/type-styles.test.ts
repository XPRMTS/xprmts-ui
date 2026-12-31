import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { readCss, type Declaration } from "../../../scripts/lint/css.ts";
import { colorIn, namedColorIn } from "../../../scripts/lint/values.ts";
import { attributes, normalizeValues, rootAttributes } from "../../core/index.ts";
import { looks } from "../../tokens/index.ts";
import { demo } from "./demo.ts";
import { typeClass, typeStyles } from "./markup.ts";
import { piece } from "./piece.ts";
import { place } from "./place.ts";

/** Every value that is not a token alone: the piece's own factors, offsets, measures and room. Anything else with a number in it fails. */
const OWN = new Set([
  "font-weight: calc(var(--xpui-display-weight) + var(--xpui-display-weight-gain) * clamp(0, (56 - tan(atan2(var(--xpui-display-size), 1px))) / 16, 1))",
  "line-height: calc(var(--xpui-body-leading) - 0.35)",
  "font-size: clamp(var(--xpui-body-size) * 1.25, var(--xpui-title-size) * 0.75, var(--xpui-body-size) * 1.75)",
  "font-size: clamp(var(--xpui-body-size) * 1.125, var(--xpui-title-size) * 0.6, var(--xpui-body-size) * 1.5)",
  "font-size: clamp(var(--xpui-body-size) * 1.0625, var(--xpui-title-size) * 0.5, var(--xpui-body-size) * 1.25)",
  "font-weight: 400",
  "max-width: 44ch",
  "font-size: calc(var(--xpui-body-size) * 1.25)",
  "line-height: calc(var(--xpui-body-leading) - 0.1)",
  "max-width: 50ch",
  "font-size: calc(var(--xpui-body-size) * 0.875)",
  "max-width: 40ch",
  "font-size: calc(var(--xpui-body-size) * 0.8125)",
  "line-height: calc(var(--xpui-body-leading) - 0.15)",
  "padding: 0.1em 0.4em",
  "border-radius: calc(var(--xpui-radius) / 3)",
  "font-size: 0.875em",
  "max-width: 100%",
  "tab-size: 2",
  "grid-template-columns: minmax(0, 1fr)",
  "width: 100%",
]);

const folder = new URL(".", import.meta.url);
const source = readFileSync(new URL("type-styles.css", folder), "utf8");
const sheet = readCss(source);
const ids = typeStyles.map(({ id }) => id);

/** The declarations of the rules whose selector names exactly this style (also in a list), outside a media or support query. */
const rulesOf = (id: string): Declaration[] =>
  sheet.declarations.filter(({ rule }) => rule.prelude.split(",").some((part) => part.trim().replace(/:is\(.*\)/, "") === `.${typeClass(id)}` || part.trim() === `pre.${typeClass(id)}` || part.trim().startsWith(`.${typeClass(id)}[`)));
const valueOf = (id: string, property: string): string | undefined => rulesOf(id).findLast((declaration) => declaration.property === property)?.value;
/** The piece's own markup, without the links and script that a copy for a page adds around it. */
function markup(values: Record<string, string>): string {
  const all = normalizeValues(piece, values);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
}

test("every style has a class, in the list and in the stylesheet", () => {
  assert.deepEqual(ids, ["display", "h1", "h2", "h3", "h4", "lead", "body", "small", "caption", "label", "figures", "code", "quote"]);
  assert.equal(new Set(ids).size, ids.length, "no two styles share a name");
  for (const id of ids) {
    assert.ok(sheet.rules.some((rule) => new RegExp(`\\.${typeClass(id)}(?![\\w-])`).test(rule.prelude)), `${typeClass(id)} has no rule`);
    assert.ok(rulesOf(id).length > 0, `${typeClass(id)} sets nothing of its own`);
  }
  // the stylesheet holds no class of this family that the list does not know
  const named = new Set([...source.matchAll(/\.xpui-type-([a-z0-9]+)(?![\w-])/g)].map(([, id]) => id!));
  for (const id of named) assert.ok(id === "styles" || ids.includes(id), `.xpui-type-${id} is not a style in the list`);
});

test("the catalog sets every style in its own class, under its name and its class name", () => {
  const all = markup({ show: "all" });
  for (const { id, name } of typeStyles) {
    assert.ok(all.includes(`class="${typeClass(id)}`), `${id} is not shown`);
    assert.ok(all.includes(`>${name}</span>`), `${name} is not named`);
    assert.ok(all.includes(`>${typeClass(id)}</code>`), `${typeClass(id)} is not written out`);
  }
  assert.equal(markup({ show: "all" }).match(/<h[1-6]\b/g), null, "the catalog adds no heading to the page's outline");
});

test("the card at rest is a heading, a line of body and a figure, and the figure is the real number of styles", () => {
  const card = markup({});
  assert.match(card, /<h2 class="xpui-type-h1">/);
  assert.match(card, /<p class="xpui-type-body">/);
  assert.ok(card.includes(`data-xpui-size="large">${typeStyles.length}</span>`), "the figure counts the list");
  assert.equal(card.includes("xpui-type-display"), false);
});

test("sizes, weights, leading and tracking come from tokens, and nothing is a length of its own", () => {
  // the weight formula's 1px is the house's own: it turns a length into a number
  const bare = (value: string): string => value.replaceAll("tan(atan2(1cqi, 1px))", "").replaceAll("tan(atan2(var(--xpui-display-size), 1px))", "");
  for (const { property, value, line, rule } of sheet.declarations) {
    const where = `line ${line}: ${property}: ${value}`;
    assert.equal(colorIn(value), undefined, `${where}: a color of its own`);
    // a number in a value is either the piece's own, written in OWN, or it is wrong
    if (/\d/.test(value.replace(/var\(--[\w-]+\)/g, "").replace(/\b0\b/g, ""))) assert.ok(OWN.has(`${property}: ${value}`), `${where}: not a token and not in OWN`);
    if (rule.prelude.startsWith("@media (forced-colors") || rule.parents.some((parent) => parent.prelude.startsWith("@media (forced-colors"))) continue;
    assert.equal(namedColorIn(bare(value)), undefined, `${where}: a named colour`);
    assert.doesNotMatch(bare(value), /\b\d*\.?\d+(?:px|rem|pt|pc|cm|mm|in|vw|vh|vmin|vmax)\b/, `${where}: a length of its own`);
    if (/^font-family$/.test(property)) assert.match(value, /^var\(--xpui-font-(?:display|sans|mono)\)$/, where);
    if (property === "font-size") assert.match(value, /var\(--xpui-(?:display-size|body-size|title-size|label-size)\)|^0\.\d+em$/, where);
    if (property === "line-height") assert.match(value, /var\(--xpui-(?:display|title|body|label)-leading\)/, where);
    if (property === "letter-spacing") assert.match(value, /^(?:0|var\(--xpui-(?:display|title|control|label)-tracking\))$/, where);
    if (property === "color") assert.match(value, /^var\(--xpui-bone(?:-2)?\)$/, where);
  }
  // a weight is a token, or 400 as the other pieces write it, and the weights are ones that the fonts declare (Inter 400 to 600)
  for (const { property, value } of sheet.declarations.filter(({ property }) => property === "font-weight")) {
    assert.ok(/var\(--xpui-(?:display|title|control|label)-weight\)/.test(value) || value === "400", `${property}: ${value}`);
  }
  for (const weight of [looks.library.tokens["control-weight"], looks.library.tokens["label-weight"], looks.library.tokens["title-weight"]]) {
    assert.ok(Number(weight) >= 400 && Number(weight) <= 600, `a token the styles use weighs ${weight}`);
  }
});

test("the sizes are the tokens' own: no multiplier of the page's root size, so a token in rem is not scaled twice", () => {
  assert.doesNotMatch(source, /type-up|1rem|\brem\b|@supports \(font-size/);
  for (const id of ["display", "h1", "h2", "h3", "h4", "lead", "body", "small", "caption", "label", "quote"]) assert.ok(valueOf(id, "font-size"), `${id} has a size`);
  assert.equal(valueOf("display", "font-size"), "var(--xpui-display-size)");
  assert.equal(valueOf("h1", "font-size"), "var(--xpui-title-size)");
  assert.equal(valueOf("body", "font-size"), "var(--xpui-body-size)");
  assert.equal(valueOf("label", "font-size"), "var(--xpui-label-size)");
});

test("nothing in a fixed height or width can clip a line: no height, no overflow that hides", () => {
  for (const { property, value } of sheet.declarations) {
    assert.doesNotMatch(property, /^(?:height|min-height|max-height|line-clamp|-webkit-line-clamp)$/, `${property} could clip a line`);
    if (/^overflow/.test(property)) assert.ok(!/hidden|clip|scroll|auto/.test(value), `${property}: ${value} could cut a line off`);
    if (property === "white-space") assert.ok(value !== "nowrap", "nothing is held on one line");
    if (property === "width" || property === "max-width") assert.match(value, /^(?:100%|\d+ch)$/, `${property}: ${value}`);
  }
});

test("reading styles keep a line to 50ch (about 65 characters of Inter) or less, and wrap as the house does", () => {
  for (const id of ["lead", "body", "small", "caption", "quote"]) {
    const measure = valueOf(id, "max-width");
    assert.match(measure ?? "", /^\d+ch$/, `${id} has a measure`);
    assert.ok(parseInt(measure!, 10) <= 50, `${id}: ${measure}`);
  }
  // each measure as the note says it: about 57, 65, 65, 52 and 57 characters of Inter (1ch is a zero, about 1.3 characters)
  assert.deepEqual(Object.fromEntries(["lead", "body", "small", "caption", "quote"].map((id) => [id, valueOf(id, "max-width")])), { lead: "44ch", body: "50ch", small: "50ch", caption: "40ch", quote: "44ch" });
  for (const id of ["display", "h1", "h2", "h3", "h4", "caption"]) assert.equal(valueOf(id, "text-wrap"), "balance", id);
  for (const id of ["lead", "body", "small", "quote"]) assert.equal(valueOf(id, "text-wrap"), "pretty", id);
  // the one headline that breaks anywhere is the house's own, so a long word in a narrow column never leaves it
  assert.equal(valueOf("display", "overflow-wrap"), "anywhere");
  for (const id of ["h1", "h2", "h3", "h4", "lead", "body", "small", "caption", "quote"]) assert.equal(valueOf(id, "overflow-wrap"), "break-word", id);
});

test("figures and the label are tabular, code is mono, and the display style is the house's own headline", () => {
  assert.equal(valueOf("figures", "font-variant-numeric"), "tabular-nums");
  assert.equal(valueOf("label", "font-variant-numeric"), "tabular-nums");
  assert.equal(valueOf("label", "text-transform"), "uppercase");
  assert.equal(valueOf("code", "font-family"), "var(--xpui-font-mono)");
  assert.equal(valueOf("label", "font-family"), "var(--xpui-font-mono)");
  assert.equal(valueOf("display", "font-family"), "var(--xpui-font-display)");
  assert.equal(valueOf("display", "font-variant-numeric"), "var(--xpui-display-figures)");
  // none of the sans styles sets a figure width of its own, so only these two choose one
  const tabular = sheet.declarations.filter(({ property, value }) => property === "font-variant-numeric" && value === "tabular-nums").length;
  assert.equal(tabular, 2);
});

test("no style is in italics, and meaning that colour carries is also in a shape, a size or a case", () => {
  for (const { property, value } of sheet.declarations) assert.doesNotMatch(`${property} ${value}`, /italic|oblique/);
  assert.ok(!/\bem\b|<i\b|<cite/.test(markup({ show: "all" }).replace(/\d+em/g, "")), "no emphasis tags in the markup");
  // second text (bone-2) also differs from body in size or in face and case, and code and a quote keep a hairline for a forced palette
  for (const id of ["small", "caption", "label"]) {
    assert.equal(valueOf(id, "color"), "var(--xpui-bone-2)", id);
    assert.notEqual(valueOf(id, "font-size"), valueOf("body", "font-size"), id);
  }
  assert.match(valueOf("code", "border") ?? "", /var\(--xpui-hairline\) solid/);
  assert.match(valueOf("quote", "border-inline-start") ?? "", /var\(--xpui-hairline\) solid/);
  const forced = sheet.rules.filter((rule) => rule.prelude === "@media (forced-colors: active)");
  assert.equal(forced.length, 1);
  assert.deepEqual(
    sheet.declarations.filter(({ rule }) => rule.parents.includes(forced[0]!)).map(({ property, value }) => `${property}: ${value}`).sort(),
    ["border-color: CanvasText", "border-inline-start-color: CanvasText"],
  );
});

test("nothing moves and nothing runs: no animation, no transition, no script of its own", () => {
  assert.doesNotMatch(source, /@keyframes|(?<![\w-])(?:animation|transition|transform|translate|scale|rotate)(?:-[a-z]+)*\s*:|:hover|:focus/);
  assert.equal(demo.play && typeof demo.play === "object" && "none" in demo.play, true, "the demo has nothing to play");
  const files = readdirSync(folder).filter((file) => /\.ts$/.test(file) && !file.endsWith(".test.ts"));
  const moduleText = readFileSync(new URL("type-styles.ts", folder), "utf8");
  assert.match(moduleText, /createMount\(defaults, \(\) => \(\{\}\)\)/, "the module mounts nothing");
  for (const file of files) {
    const text = readFileSync(new URL(file, folder), "utf8");
    assert.doesNotMatch(text, /addEventListener|requestAnimationFrame|setTimeout|setInterval|MutationObserver|ResizeObserver|IntersectionObserver|document\.|window\.|\.style\b|import\(/, `${file} runs something`);
  }
  // and the markup brings no script and no inline style
  for (const values of [{}, { show: "all" }]) assert.doesNotMatch(markup(values), /<script|\sstyle=|\son[a-z]+=/);
});

test("the piece is whole: a name, two shows, a place, and the card needs no more than 240px", () => {
  assert.equal(piece.name, "type-styles");
  assert.deepEqual(piece.params.filter(({ id }) => id === "show").map((param) => param.kind === "enum" && param.options.map(({ value }) => value)), [["specimen", "all"]]);
  assert.deepEqual((piece.presets ?? []).map(({ id }) => id), ["all"]);
  assert.ok(place.width.least <= 240);
  assert.ok(markup({}).includes('data-xpui="type-styles"') && markup({ show: "all" }).includes('data-xpui-show="all"'));
  // sentence case in the copy, and no em-dash
  for (const text of [markup({}), markup({ show: "all" })]) assert.doesNotMatch(text, /\u2014|&mdash;/);
});
