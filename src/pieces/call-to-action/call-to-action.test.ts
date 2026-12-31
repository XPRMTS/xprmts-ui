import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { isInside, readCss, splitOutside } from "../../../scripts/lint/css.ts";
import { contrast } from "../../../test/support/contrast.ts";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { attributes, html, type Html } from "../../core/index.ts";
import { onLight } from "../../tokens/color.ts";
import { accents, looks } from "../../tokens/index.ts";
import { mount } from "./call-to-action.ts";
import { fieldInside } from "../form-field/markup.ts";
import { menuMarkup } from "../menu/markup.ts";
import { callToActionInside } from "./markup.ts";
import { piece } from "./piece.ts";
import { rootAttributes } from "../../core/root.ts";
import { normalizeValues } from "../../core/index.ts";

const source = readFileSync(new URL("call-to-action.css", import.meta.url), "utf8");
const sheet = readCss(source);
const markup = (values: Record<string, string> = {}): string => {
  const all = normalizeValues(piece, values);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};
/** Every declaration of a property in rules whose selector says `part`. */
const declared = (part: RegExp, property: string) => sheet.declarations.filter(({ rule, property: p }) => part.test(rule.prelude) && p === property);
const count = (text: string, what: RegExp): number => text.match(new RegExp(what, "g"))?.length ?? 0;

test("it is one sentence and one of our main buttons, and the bars and the strip are only for the eye", () => {
  const band = markup();
  assert.equal(count(band, /<button /), 1);
  assert.match(band, /<button class="xpui-button xpui-call-to-action__button"/, "our button, written by its helper");
  assert.doesNotMatch(band, /data-xpui-kind/, "the main kind, with its slice");
  assert.equal(count(band, /class="xpui-call-to-action__(?:strip|bar)"/), 3);
  assert.equal(count(band, /class="xpui-call-to-action__(?:strip|bar)"[^>]*aria-hidden="true"/), 3, "never read out");
  assert.match(band, /<p class="xpui-call-to-action__line xpui-display xpui-display-title">Your first draft takes about ten minutes\.<\/p>/);
  assert.doesNotMatch(band, /\u2014/, "no em-dash for a visitor");
});

test("the band brings its own light ground, and the bars the dark one", () => {
  const band = markup();
  assert.match(band, /^<div class="xpui-call-to-action" data-xpui="call-to-action" data-xpui-ground="light">/);
  assert.equal(count(band, /class="xpui-call-to-action__bar" data-xpui-at="(?:top|bottom)" data-xpui-ground="dark"/), 2);
});

test("unlit it reads at once: the words pass 4.5:1 on the gray, and more as it comes up to white", () => {
  const { tokens } = looks.library;
  const ink = onLight(tokens.bone);
  const unlit = contrast(ink, onLight(tokens["surface-2"]));
  const lit = contrast(ink, onLight(tokens.surface));
  assert.ok(unlit >= 4.5, `unlit ${unlit.toFixed(2)}`);
  assert.ok(lit > unlit, `lit ${lit.toFixed(2)}`);
  for (const [name, accent] of Object.entries(accents)) {
    const button = contrast(onLight(accent["on-block"]), onLight(accent.block));
    assert.ok(button >= 4.5, `${name}: the button's words ${button.toFixed(2)}`);
  }
});

test("nothing over the button takes a click: the bars and the strip lie under the words and take no pointer", () => {
  for (const part of [/__strip/, /__bar$/]) {
    assert.deepEqual(declared(part, "pointer-events").map(({ value }) => value), ["none"]);
    assert.deepEqual(declared(part, "z-index").map(({ value }) => value), ["-1"]);
  }
  assert.deepEqual(declared(/^\.xpui-call-to-action$/, "isolation").map(({ value }) => value), ["isolate"], "so -1 stays inside the band");
});

test("it is lit unless the scroll says otherwise, and always where movement is reduced", () => {
  assert.match(source, /@property --xpui-call-to-action-scroll \{ syntax: "<number>"; inherits: true; initial-value: 1; \}/);
  assert.match(source, /@property --xpui-call-to-action-reach \{ syntax: "<number>"; inherits: true; initial-value: 0; \}/);
  const [lit] = declared(/^\.xpui-call-to-action$/, "--xpui-call-to-action-lit");
  assert.equal(lit?.value, "max(var(--xpui-call-to-action-scroll, 1), var(--xpui-call-to-action-reach, 0), 1 - var(--xpui-motion, 1))");
  assert.deepEqual(declared(/data-xpui-light="lit"\]$/, "--xpui-call-to-action-lit").map(({ value }) => value), ["1"]);
});

test("the scroll moves it only with a mouse or a pen, and only where the browser can tie it to the scroll", () => {
  const timelines = sheet.declarations.filter(({ property }) => /^animation(?:-timeline)?$/.test(property));
  assert.equal(timelines.length, 2);
  for (const { rule } of timelines) {
    assert.ok(isInside(rule, /\(any-pointer:\s*fine\)/), "a thumb's scroll changes no light");
    assert.ok(isInside(rule, /@supports \(animation-timeline: view\(\)\)/), "elsewhere it is simply lit");
  }
  const [range] = declared(/:not\(\[data-xpui-light="lit"\]\)/, "animation-range");
  assert.equal(range?.value, "entry 0% entry 100%", "lit once the whole band is in the window, which every page can scroll to");
});

test("reaching for it with a hand or the keyboard lights it all", () => {
  assert.deepEqual(declared(/:focus-within$/, "--xpui-call-to-action-reach").map(({ value }) => value), ["1"]);
  const hover = declared(/:hover$/, "--xpui-call-to-action-reach");
  assert.equal(hover.length, 1);
  assert.ok(isInside(hover[0]!.rule, /\(hover:\s*hover\)/));
});

test("the light changes no size: only the bars and the strip follow it, on whole pixels", () => {
  const users = sheet.declarations.filter(({ value }) => /--xpui-call-to-action-(?:lit|dark)\b/.test(value));
  const where = [...new Set(users.map(({ rule, property }) => `${rule.prelude} ${property}`))];
  assert.deepEqual(where, [
    ".xpui-call-to-action --xpui-call-to-action-dark",
    ".xpui-call-to-action__strip --xpui-call-to-action-over-surface",
    ".xpui-call-to-action__strip --xpui-call-to-action-over-bone",
    ".xpui-call-to-action__strip inset-block",
    ".xpui-call-to-action__bar height",
  ]);
  const [dark] = declared(/^\.xpui-call-to-action$/, "--xpui-call-to-action-dark");
  assert.match(dark!.value, /^round\(.*, 1px\)$/);
});

test("a long word never reaches past the band: the columns may shrink to the band, so the word breaks inside it", () => {
  const columns = sheet.declarations.filter(({ rule, property }) => property === "grid-template-columns" && /^\.xpui-call-to-action__set$/.test(rule.prelude));
  assert.deepEqual(columns.filter(({ rule }) => !isInside(rule, /@container/)).map(({ value }) => value), ["minmax(0, 1fr)"]);
  assert.deepEqual(
    columns.filter(({ rule }) => isInside(rule, /min-width:\s*560px/)).map(({ value }) => value),
    ["minmax(0, 1fr) auto"],
    "beside each other, the sentence's column is the one that gives way",
  );
  assert.deepEqual(declared(/__line$/, "overflow-wrap").map(({ value }) => value), ["break-word"]);
  assert.deepEqual(declared(/__line$/, "justify-self").map(({ value }) => value), ["stretch"], "the line is as wide as its column allows, not as wide as its longest word");
});

/** The oklab lightness of `#rrggbb`, 0 to 1: the number the stylesheet reads as `l` in a relative color. */
const lightness = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt) as [number, number, number];
  return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
};
/** The half of a `light-dark()` token for a dark ground; a plain value is its own. */
const onDark = (value: string): string => value.match(/^light-dark\(.+, (.+)\)$/)?.[1] ?? value;
const mix = (under: string, over: string, strength: number): string =>
  `#${[1, 3, 5].map((at) => Math.round(parseInt(under.slice(at, at + 2), 16) * (1 - strength) + parseInt(over.slice(at, at + 2), 16) * strength).toString(16).padStart(2, "0")).join("")}`;

test("lit, the strip stands out from the bars by 3:1 in every look, and the words on it keep 4.5:1", () => {
  const [lift] = declared(/^\.xpui-call-to-action$/, "--xpui-call-to-action-lift");
  assert.ok(lift, "how much of the look's own light is laid over the gray where the look is dark");
  const [surface] = declared(/__strip$/, "--xpui-call-to-action-over-surface");
  const [bone] = declared(/__strip$/, "--xpui-call-to-action-over-bone");
  assert.match(surface!.value, /^oklch\(from var\(--xpui-surface\) l c h \/ calc\(min\(1, max\(0, \(l - 0\.5\) \* 100\)\) \* var\(--xpui-call-to-action-lit\)\)\)$/);
  assert.match(bone!.value, /^oklch\(from var\(--xpui-bone\) l c h \/ calc\(min\(1, max\(0, \(l - 0\.5\) \* 100\)\) \* var\(--xpui-call-to-action-lit\) \* var\(--xpui-call-to-action-lift\)\)\)$/);
  const step = (hex: string): number => Math.min(1, Math.max(0, (lightness(hex) - 0.5) * 100));
  for (const [name, { tokens }] of Object.entries(looks)) {
    // the band says its ground is light, so a look with two grounds gives its light half; the bars say dark
    const own = (token: "ground" | "surface" | "surface-2" | "bone", half: (value: string) => string): string => half(tokens[token]);
    const surface2 = own("surface-2", onLight), faceSurface = own("surface", onLight), faceBone = own("bone", onLight);
    // the same layers as the stylesheet: the gray, the surface laid over it where the look is light, our own bone where it is dark
    let strip = mix(surface2, faceSurface, step(faceSurface));
    strip = mix(strip, faceBone, step(faceBone) * Number(lift!.value));
    const bars = own("ground", onDark);
    const edge = contrast(strip, bars);
    assert.ok(edge >= 3, `${name}: the lit strip ${strip} against the bars ${bars} is ${edge.toFixed(2)}:1`);
    const words = contrast(faceBone, strip);
    assert.ok(words >= 4.5, `${name}: the sentence on the lit strip is ${words.toFixed(2)}:1`);
    if (name !== "library") assert.ok(lightness(strip) > lightness(surface2), `${name}: lighter than the gray it came from, never a shade darker`);
  }
});

/** `[a, b, c]`: the ids, the classes with attributes and pseudo-classes, and the tags, as a selector weighs. */
type Weight = readonly [number, number, number];
const heavier = (a: Weight, b: Weight): number => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
/** What one selector weighs: `:is`, `:not` and `:has` weigh their heaviest argument, `:where` nothing. */
function weigh(selector: string): Weight {
  let rest = selector;
  let total: Weight = [0, 0, 0];
  for (let at = rest.search(/:(?:is|not|has|where)\(/); at >= 0; at = rest.search(/:(?:is|not|has|where)\(/)) {
    const name = rest.slice(at + 1, rest.indexOf("(", at));
    let depth = 0, end = rest.indexOf("(", at);
    for (; end < rest.length; end++) {
      if (rest[end] === "(") depth++;
      if (rest[end] === ")" && --depth === 0) break;
    }
    const heaviest = name === "where" ? [0, 0, 0] as Weight : splitOutside(rest.slice(rest.indexOf("(", at) + 1, end), /,/).map((part) => weigh(part.trim())).sort(heavier).at(-1)!;
    total = [total[0] + heaviest[0], total[1] + heaviest[1], total[2] + heaviest[2]];
    rest = rest.slice(0, at) + rest.slice(end + 1);
  }
  const ids = count(rest, /#[\w-]+/), classes = count(rest, /\.[\w-]+|\[[^\]]*\]|(?<!:):(?!:)[\w-]+/), tags = count(rest.replace(/\[[^\]]*\]/g, ""), /(?:^|[\s>+~])[a-z][\w-]*|::[\w-]+/);
  return [total[0] + ids, total[1] + classes, total[2] + tags];
}

/** A page of markup as a tree, enough to ask a selector of the few kinds the band's rule uses what it reaches. */
interface Node { readonly tag: string; readonly attrs: ReadonlyMap<string, string>; readonly parent: Node | undefined }
function read(text: string): Node[] {
  const nodes: Node[] = [], open: Node[] = [];
  for (const [, closing, tag, attributesText] of text.matchAll(/<(\/?)([a-z][\w-]*)([^>]*)>/g)) {
    if (closing) { open.pop(); continue; }
    const node: Node = { tag: tag!, attrs: new Map([...attributesText!.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(([, name, value]) => [name!, value ?? ""])), parent: open.at(-1) };
    nodes.push(node);
    if (!/^(?:input|img|br|hr|meta|link)$/.test(tag!) && !attributesText!.endsWith("/")) open.push(node);
  }
  return nodes;
}
/** One simple selector (a tag, `.class`, `[attribute]` or `[attribute="value"]`), or that and ` *` for what lies inside it. */
function reaches(node: Node, selector: string): boolean {
  // `.xpui-call-to-action :is(a, b)` and the same with ` *`: only what lies inside a band, so a band inside a dialog is not in the way
  const scoped = selector.match(/^\.xpui-call-to-action :is\((.*)\)( \*)?$/);
  if (scoped) {
    const within = (n: Node): boolean => { for (let up = n.parent; up; up = up.parent) if (reaches(up, ".xpui-call-to-action")) return true; return false; };
    const one = (n: Node): boolean => within(n) && splitOutside(scoped[1]!, /,/).some((part) => reaches(n, part));
    if (!scoped[2]) return one(node);
    for (let up = node.parent; up; up = up.parent) if (one(up)) return true;
    return false;
  }
  const inside = selector.endsWith(" *");
  const simple = inside ? selector.slice(0, -2) : selector;
  const is = (n: Node): boolean => {
    if (/^[a-z][\w-]*$/.test(simple)) return n.tag === simple;
    if (simple.startsWith(".")) return (n.attrs.get("class") ?? "").split(/\s+/).includes(simple.slice(1));
    const [, name, value] = simple.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/) ?? [];
    return name !== undefined && n.attrs.has(name) && (value === undefined || n.attrs.get(name) === value);
  };
  if (!inside) return is(node);
  for (let up = node.parent; up; up = up.parent) if (is(up)) return true;
  return false;
}

// what the band's ring rule is, and what stands in the band, for the tests that follow
const [ring] = declared(/^\.xpui-call-to-action :is\(/, "outline-color");
const [, rule, isList, notList] = ring?.rule.prelude.match(/^(\.xpui-call-to-action :is\(([^)]*)\):focus-visible:not\((.*)\))$/) ?? [];
const named = (isList ?? "").split(",").map((part) => part.trim());
const left = splitOutside(notList ?? "", /,/);
const bandWeight: Weight = [0, 5, 0];
/** The field's own rule: the band's ink through its variable, for the fields that are on the strip. */
const [ownField] = declared(/^\.xpui-call-to-action \.xpui-form-field__control/, "--xpui-form-field-ring");
const leftField = splitOutside(ownField?.rule.prelude.match(/:not\((.*)\)$/)?.[1] ?? "", /,/);
/** The fields in these nodes that the band's variable reaches: inside a band, and not left out. */
const fieldsInked = (nodes: Node[]): Node[] => nodes.filter((node) => (node.attrs.get("class") ?? "").split(/\s+/).includes("xpui-form-field__control") && leftFieldReach(node));
const leftFieldReach = (node: Node): boolean => { let inBand = false; for (let up = node.parent; up; up = up.parent) if (reaches(up, ".xpui-call-to-action")) inBand = true; return inBand && !leftField.some((part) => reaches(node, part)); };
const band = (inside: Html | string): Node[] => read(`<div class="xpui-call-to-action">${inside}</div>`);
/** What the band's rule reaches among these nodes: named by the list and not left out. */
const inked = (nodes: Node[]): Node[] => nodes.filter((node) => named.some((part) => reaches(node, part)) && !left.some((part) => reaches(node, part)));
const withMenu = menuMarkup({ label: "More", name: "More", items: [{ label: "Copy", value: "copy" }, { label: "Delete", value: "delete", takesAway: true }] });
const withField = fieldInside({ id: "name", label: "Name", control: (tie) => html`<input ${tie} type="text">` });

test("inside the band the focus ring of a button, a link or anything put in it is the band's own ink, and it holds 3:1 on the lit strip in every look", () => {
  assert.ok(ring && rule, "one rule, in the form: the band, anything focusable, focus-visible, and what stays out");
  const token = ring.value.match(/^var\(--xpui-([a-z0-9-]+)\)$/)?.[1];
  assert.equal(token, "bone", "the ring is the color of the sentence beside it, so it holds in any look added later");
  assert.ok(isInside(ring.rule, /forced-colors:\s*none/), "where the system's colors take over, the pieces' own Highlight rings stand");
  const [lift] = declared(/^\.xpui-call-to-action$/, "--xpui-call-to-action-lift");
  const step = (hex: string): number => Math.min(1, Math.max(0, (lightness(hex) - 0.5) * 100));
  for (const [name, { tokens }] of Object.entries(looks)) {
    const faceSurface = onLight(tokens.surface), faceBone = onLight(tokens.bone);
    const strip = mix(mix(onLight(tokens["surface-2"]), faceSurface, step(faceSurface)), faceBone, step(faceBone) * Number(lift!.value));
    const edge = contrast(faceBone, strip);
    assert.ok(edge >= 3, `${name}: the ring ${faceBone} on the lit strip ${strip} is ${edge.toFixed(2)}:1`);
  }
  for (const tag of ["a", "button"]) assert.ok(named.includes(tag), `${tag}: a button and a link are named by the rule, not only the band's own button`);
  // the nodes: the band's own button, which the sentence beside it sets the ink for
  const own = inked(band(markup()));
  assert.deepEqual(own.map(({ tag }) => tag), ["button"]);
});

/** Whether a selector draws on the focused thing itself: its last compound has `:focus-visible`, and not as a `:has` or an earlier part. */
const ownsFocus = (selector: string): boolean => /:focus-visible/.test(selector.replace(/:has\([^)]*\)/g, "").split(/\s*[\s>+~]\s*(?![^(]*\))/).at(-1)!);

test("the rule outweighs the button's and the link's own ring in any order of the sheets, and no piece's own ring is as heavy as it", () => {
  assert.deepEqual(weigh(rule!), bandWeight, "the band, an attribute from the list, :focus-visible, and the band with an attribute from what stays out (two)");
  const rings: { file: string; selector: string; weight: Weight }[] = [];
  for (const { name: folder } of readdirSync(new URL("..", import.meta.url), { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
    if (folder === "call-to-action") continue;
    for (const file of readdirSync(new URL(`../${folder}`, import.meta.url)).filter((name) => name.endsWith(".css"))) {
      for (const { rule: each, property } of readCss(readFileSync(new URL(`../${folder}/${file}`, import.meta.url), "utf8")).declarations) {
        if (!/^outline(?:-color)?$/.test(property) || isInside(each, /forced-colors:\s*active/)) continue;
        for (const selector of splitOutside(each.prelude, /,/).map((part) => part.trim()).filter(ownsFocus)) rings.push({ file: `${folder}/${file}`, selector, weight: weigh(selector) });
      }
    }
  }
  assert.ok(rings.length > 15, `the pieces' own rings were found (${rings.length})`);
  assert.ok(!ownsFocus(".xpui-avatar__opener:focus-visible + .xpui-avatar__people > .xpui-avatar__ground") && !ownsFocus(".xpui-menu__item:focus-visible .xpui-menu__row") && ownsFocus(".xpui-menu__item:focus-visible"), "a ring drawn on another part is not in the band's way");
  for (const name of ["button/button.css", "text-link/text-link.css"]) {
    const own = rings.filter(({ file }) => file === name);
    assert.ok(own.length > 0, `${name} has its own ring`);
    for (const { selector, weight } of own) assert.ok(heavier(weight, bandWeight) < 0, `${selector} weighs ${weight}`);
  }
  const ties = rings.filter(({ weight }) => heavier(weight, bandWeight) >= 0);
  assert.deepEqual(ties.map(({ file, selector }) => `${file} ${selector}`), [], "a piece's ring as heavy as the band's would be a tie that the order of the sheets settles");
});

test("what is not on the strip is left out: a field, a menu's panel and what is in it, a dialog, a popover", () => {
  const off = '.xpui-call-to-action :is([popover], dialog, [role="menu"])';
  assert.deepEqual(left, [".xpui-form-field__control", off, `${off} *`], "scoped to inside the band: a band that stands in a dialog is not left out by it");
  const nodes = band(html`${withField}${withMenu}`);
  assert.deepEqual(
    inked(nodes).map(({ tag, attrs }) => `${tag} ${attrs.get("class")}`),
    ["button xpui-button xpui-menu__opener xpui-opener"],
    "in a band with a field and a menu only the menu's opener button is inked: the field, the panel and every item are not",
  );
  assert.equal(nodes.filter((node) => reaches(node, '[role="menu"] *') && node.tag === "button").length, 2, "both items stand in the panel");
  const dialog = read(`<div class="xpui-call-to-action"><dialog><button>Close</button></dialog><div popover><a href="/x">Go</a></div></div>`);
  assert.deepEqual(inked(dialog), [], "a dialog and a popover in the band keep the rings they have");
});

test("a band inside a dialog or a popover keeps its ink: only what lies inside the band is left out", () => {
  for (const [name, around] of [["dialog", "<dialog open>"], ["popover", "<div popover>"]] as const) {
    const close = name === "dialog" ? "</dialog>" : "</div>";
    const page = read(`${around}<div class="xpui-call-to-action">${markup()}${withField}${withMenu}</div>${close}`);
    const tags = inked(page).map((node) => node.attrs.get("class") ?? "");
    assert.ok(tags.some((c) => c.includes("xpui-call-to-action__button")), `${name}: the band's own button is inked`);
    assert.ok(tags.some((c) => c.includes("xpui-menu__opener")), `${name}: and the menu's opener`);
    assert.ok(!tags.some((c) => c.includes("xpui-menu__item")), `${name}: the panel's items still keep their own`);
    assert.equal(fieldsInked(page).length, 1, `${name}: the field in the band takes the band's ink through its variable`);
  }
});

test("a field inside a dialog or a popover in the band keeps its own ring, and a field on the strip takes the band's ink", () => {
  const field = String(withField);
  const dialog = band(`<dialog open>${field}</dialog>`), popover = band(`<div popover>${field}</div>`), plain = band(field);
  assert.equal(fieldsInked(dialog).length, 0, "in a dialog in the band");
  assert.equal(fieldsInked(popover).length, 0, "in a popover in the band");
  assert.equal(fieldsInked(plain).length, 1, "on the strip");
  assert.equal(fieldsInked(read(field)).length, 0, "outside any band");
});

test("a menu's item keeps its own look in the band, and the delete item its trouble ring", () => {
  const items = read(withMenu.toString()).filter((node) => node.attrs.get("class") === "xpui-menu__item");
  assert.equal(items.length, 2);
  assert.equal(band(withMenu).filter((node) => (node.attrs.get("class") ?? "").includes("xpui-menu__item") && named.some((part) => reaches(node, part))).length, 2, "both items are buttons that the list names, so only what stays out keeps them out");
  assert.equal(inked(band(withMenu)).filter((node) => (node.attrs.get("class") ?? "").includes("xpui-menu__item")).length, 0, "the band's rule reaches no item");
  const menu = readCss(readFileSync(new URL("../menu/menu.css", import.meta.url), "utf8"));
  const trouble = menu.declarations.filter(({ property, rule: each }) => property === "outline-color" && /data-xpui-takes-away\]:focus-visible$/.test(each.prelude));
  assert.deepEqual(trouble.map(({ value }) => value), ["var(--xpui-trouble)"], "the item's ring, which nothing in the band sets after it");
  assert.ok(items.some((node) => node.attrs.has("data-xpui-takes-away")), "the delete item stands among them");
});

test("a field in the band: its ring is the band's ink through its own variable, the halo stays as calm as anywhere, and the edge holds 3:1 in every look", () => {
  const own = ownField;
  assert.equal(own?.value, "var(--xpui-bone)");
  assert.ok(own && isInside(own.rule, /forced-colors:\s*none/));
  assert.deepEqual(weigh(own!.rule.prelude), [0, 4, 0], "over the field's own `--xpui-form-field-ring` (0,1,0), whatever order the sheets come in");
  assert.deepEqual(leftField, [`.xpui-call-to-action :is([popover], dialog, [role="menu"]) *`], "off the strip it is the field's own accent, as the ring rule leaves it");
  const field = readCss(readFileSync(new URL("../form-field/form-field.css", import.meta.url), "utf8"));
  const form = (property: string, part: RegExp) => field.declarations.filter(({ property: p, rule: each }) => p === property && part.test(each.prelude));
  assert.deepEqual(form("--xpui-form-field-ring", /^\.xpui-form-field__control$/).map(({ value }) => value), ["var(--xpui-accent)"], "the variable the band sets is the one the field reads");
  assert.deepEqual(form("--xpui-form-field-shown", /:focus-visible:enabled$/).map(({ value }) => value), ["30%"], "the halo's strength is the field's own 30%, set there alone");
  const halo = form("outline", /:focus-visible:enabled$/).map(({ value }) => value);
  assert.deepEqual(halo, ["3px solid color-mix(in oklab, var(--xpui-form-field-ring) var(--xpui-form-field-shown), transparent)"], "the ring's color is the only thing the variable moves");
  assert.deepEqual(sheet.declarations.filter(({ property }) => /^--xpui-form-field-/.test(property)).map(({ property }) => property), ["--xpui-form-field-ring"], "the band sets neither the halo's strength nor its width");
  const [lift] = declared(/^\.xpui-call-to-action$/, "--xpui-call-to-action-lift");
  const step = (hex: string): number => Math.min(1, Math.max(0, (lightness(hex) - 0.5) * 100));
  for (const [name, { tokens }] of Object.entries(looks)) {
    const faceSurface = onLight(tokens.surface), faceBone = onLight(tokens.bone);
    const strip = mix(mix(onLight(tokens["surface-2"]), faceSurface, step(faceSurface)), faceBone, step(faceBone) * Number(lift!.value));
    // the 3:1 of a part of the control (WCAG 1.4.11) is the edge, which turns the full ink and stands on the strip; the halo is its 30% on the same strip and is not asked for 3:1
    const edge = contrast(faceBone, strip);
    assert.ok(edge >= 3, `${name}: the edge ${faceBone} on the strip ${strip} is ${edge.toFixed(2)}:1`);
    const inside = contrast(faceBone, faceSurface);
    assert.ok(inside >= 3, `${name}: the edge against the field's own face is ${inside.toFixed(2)}:1`);
    const halo30 = contrast(mix(strip, faceBone, 0.3), strip);
    assert.ok(halo30 < 3 && halo30 > 1, `${name}: the 30% halo on the strip is ${halo30.toFixed(2)}:1, a quiet addition that the edge carries`);
  }
});

test("the system's colors take over: no bars, and a line round the band", () => {
  const forced = sheet.declarations.filter(({ rule }) => isInside(rule, /forced-colors:\s*active/));
  assert.deepEqual(forced.map(({ property, value }) => `${property}: ${value}`), ["display: none", "outline: var(--xpui-hairline) solid", "outline-offset: calc(-1 * var(--xpui-hairline))"]);
});

test("without a sentence or a button the other stands alone, and a heading is written where asked", () => {
  const alone = callToActionInside({ label: "Start a draft" }).toString();
  assert.equal(count(alone, /<button /), 1);
  assert.doesNotMatch(alone, /<p |<h\d/);
  const words = callToActionInside({ sentence: "Ready when you are." }).toString();
  assert.doesNotMatch(words, /<button/);
  assert.match(callToActionInside({ sentence: "Ready when you are.", level: 2 }).toString(), /<h2 class="xpui-call-to-action__line[^"]*">Ready when you are\.<\/h2>/);
  assert.match(callToActionInside({ sentence: "<b>Bold</b> & more" }).toString(), /&lt;b&gt;Bold&lt;\/b&gt; &amp; more/, "words are only words");
});

test("mounted and destroyed it leaves the band as it was, and can be mounted again", () => {
  const page = openPage();
  const root = page.add();
  Object.assign(root, { querySelectorAll: () => [] });
  const before = [...root.given.entries()].join() + [...root.style.properties.entries()].join();
  const first = mount(asRoot(root));
  first.destroy();
  assert.equal([...root.given.entries()].join() + [...root.style.properties.entries()].join(), before);
  const again = mount(asRoot(root));
  assert.ok(again !== first);
  again.destroy();
});
