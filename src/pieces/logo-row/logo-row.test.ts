import assert from "node:assert/strict";
import { test } from "node:test";
import { render } from "../../core/index.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { edgesFor, mount } from "./logo-row.ts";
import { logoPlaces } from "./markup.ts";
import { piece, sampleMarks } from "./piece.ts";
import { heftOf, MOST, sizeRow, weigh } from "./weigh.ts";

const near = (actual: number, expected: number, within: number, what: string): void =>
  assert.ok(Math.abs(actual - expected) <= within, `${what}: ${actual} is not within ${within} of ${expected}`);

test("ink is what a browser fills: a hole drawn the other way round is left out, and overlapping shapes count once", () => {
  near(weigh("M0 0H10V10H0Z M3 3V7H7V3Z").ink, 84, 0.01, "a square with a hole");
  near(weigh("M0 0H10V10H0Z M5 0H15V10H5Z").ink, 150, 0.01, "two squares that overlap");
  const disc = weigh("M10 0C15.523 0 20 4.477 20 10C20 15.523 15.523 20 10 20C4.477 20 0 15.523 0 10C0 4.477 4.477 0 10 0Z");
  near(disc.ink, Math.PI * 100, 0.5, "a disc of radius 10");
  assert.deepEqual([disc.box.x, disc.box.y, disc.box.width, disc.box.height].map(Math.round), [0, 0, 20, 20]);
  near(weigh("M0 0Q10 10 20 0Z").ink, 200 / 3, 0.2, "the area under a quadratic curve, to 0.3 %");
});

test("an outline it can't read is refused, with what to do", () => {
  assert.throws(() => weigh("M0 0 a5 5 0 0 0 10 0Z"), /absolute M, L, H, V, Q, C and Z/);
  assert.throws(() => weigh(""), /draws nothing/);
  // no area: a line, a fold-back, rings that cancel out. Heft 0 would size the other marks to nothing, or write width="NaN"
  for (const d of ["M0 0L10 0L10 0Z", "M0 0L0 10L0 5Z", "M0 0H10V10H0Z M0 0V10H10V0Z"]) assert.throws(() => weigh(d), /no area to fill/, d);
  assert.throws(() => logoPlaces([{ ...sampleMarks[0]!, d: "M0 0L0 10L0 5Z" }]), /no area to fill/);
});

test("every sample mark is as heavy as the others, and none is larger than its room", () => {
  const sized = sizeRow(sampleMarks.map(({ d }) => weigh(d)));
  const hefts = sized.map((one) => heftOf(one) * one.scale ** 2);
  near(Math.max(...hefts) / Math.min(...hefts), 1, 1e-9, "heaviest to lightest");
  for (const one of sized) assert.ok(one.width <= MOST.width + 1e-9 && one.height <= MOST.height + 1e-9, `${one.width} x ${one.height}`);
  assert.ok(
    sized.some((one) => Math.abs(one.width - MOST.width) < 1e-9 || Math.abs(one.height - MOST.height) < 1e-9),
    "the one that first meets the edge of its room is as large as it may be",
  );
});

test("the color comes in from the side of the hand, goes out to the side it leaves by, and a color on its way turns without a jump", () => {
  assert.deepEqual(edgesFor({ a: 0, b: 0 }, true, "left"), { start: { a: 0, b: 0 }, to: { a: 0, b: 1 } });
  assert.deepEqual(edgesFor({ a: 1, b: 1 }, true, "right"), { start: { a: 1, b: 1 }, to: { a: 0, b: 1 } });
  assert.deepEqual(edgesFor({ a: 0, b: 1 }, false, "right"), { to: { a: 1, b: 1 } });
  assert.deepEqual(edgesFor({ a: 0, b: 1 }, false, "left"), { to: { a: 0, b: 0 } });
  // half out to the right, and the hand comes back: it carries on from where it is
  assert.deepEqual(edgesFor({ a: 0.5, b: 1 }, true, "left"), { to: { a: 0, b: 1 } });
});

test("a linked mark is a link with its name as words; a plain one is a picture with that name", () => {
  const [one, two] = sampleMarks;
  const text = logoPlaces([{ ...one!, href: "/work/quarrow" }, two!]).toString();
  assert.match(text, /<a class="xpui-logo-row__mark" href="\/work\/quarrow"><span class="xpui-logo-row__inks"><svg class="xpui-logo-row__ink"[^>]*aria-hidden="true"/);
  assert.match(text, /<span class="xpui-logo-row__name">Quarrow<\/span><\/a>/);
  assert.match(text, /<span class="xpui-logo-row__mark"><span class="xpui-logo-row__inks"><svg class="xpui-logo-row__ink"[^>]*role="img" aria-label="Odvine"/);
  // the copy in color is never read out and never pressed
  assert.equal(text.match(/<span class="xpui-logo-row__print" aria-hidden="true">/g)?.length, 2);
  // each place carries its own two colors, and nothing else, in its style
  assert.deepEqual(text.match(/style="[^"]*"/g), [`style="--xpui-pair-light: ${one!.light}; --xpui-pair-dark: ${one!.dark}"`, `style="--xpui-pair-light: ${two!.light}; --xpui-pair-dark: ${two!.dark}"`]);
});

test("a color that is not a hex color is refused, so nothing else gets into a style attribute", () => {
  assert.throws(() => logoPlaces([{ ...sampleMarks[0]!, light: "red; background: url(x)" }]), /Write it as #rrggbb/);
});

test("no marks, no places; one mark stands alone at its full size", () => {
  assert.equal(logoPlaces([]).toString(), "");
  const one = logoPlaces([sampleMarks[2]!]).toString();
  assert.equal(one.match(/<li /g)?.length, 1);
  const [width, height] = (one.match(/width="([\d.]+)" height="([\d.]+)"/) ?? []).slice(1).map(Number);
  assert.ok(width === MOST.width || height === MOST.height, `${width} x ${height}`);
});

test("the example renders six linked marks, each the same size in ink and in color", () => {
  const markup = render(piece, {}, "html");
  assert.equal(markup.match(/<li class="xpui-logo-row__place"/g)?.length, 6);
  // the links are paths, not "#": a copy of the lines in a page of its own never sends a press to the top of that page
  assert.equal(markup.match(/<a class="xpui-logo-row__mark" href="\/work\/[a-z]+">/g)?.length, 6);
  assert.doesNotMatch(markup, /href="#"/);
  const sizes = [...markup.matchAll(/<svg class="xpui-logo-row__(ink|own)" viewBox="([^"]+)" width="([^"]+)" height="([^"]+)"/g)].map(([, , box, w, h]) => `${box} ${w} ${h}`);
  assert.equal(sizes.length, 12);
  for (let i = 0; i < 12; i += 2) assert.equal(sizes[i], sizes[i + 1]);
});

/**
 * Four linked places, two to a line. In a browser the focus has left a link before the next one has it, so at `focusout` the
 * next one does not match `:focus-visible` yet; the fake page does the same.
 */
function keyed(dir: "ltr" | "rtl") {
  const page = fakePage();
  const [root] = page.read(`<ul class="xpui-logo-row" dir="${dir}">${logoPlaces(sampleMarks.slice(0, 4).map((mark) => ({ ...mark, href: "/x" })))}</ul>`) as [Item];
  page.body.append(root);
  const places = root.querySelectorAll(".xpui-logo-row__place");
  const lefts = dir === "ltr" ? [0, 100, 0, 100] : [100, 0, 100, 0];
  for (const [i, place] of places.entries()) place.box = { left: lefts[i]!, top: i < 2 ? 0 : 64, width: 100, height: 64 };
  mount(asRoot(root));
  const read = (place: Item): string => {
    const [a, b] = ["a", "b"].map((name) => Number((place.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-logo-row-${name}`) || 0)) as [number, number];
    if (b - a >= 0.999) return "whole";
    if (b - a <= 0) return "clear";
    return a === 0 ? "from the left" : b === 1 ? "from the right" : "between";
  };
  const settle = (): void => page.frames(240);
  return { page, places, read, settle };
}

for (const dir of ["ltr", "rtl"] as const) {
  const [before, after] = dir === "ltr" ? (["left", "right"] as const) : (["right", "left"] as const);
  const [first, second, third] = [0, 1, 2];
  const side = (to: "left" | "right") => (to === "left" ? "from the left" : "from the right");

  test(`${dir}: Shift+Tab to the place before it, the old color leaves toward it and the new one comes in from it`, () => {
    const { page, places, read, settle } = keyed(dir);
    page.press("Tab");
    page.press("Tab");
    settle();
    assert.equal(read(places[second]!), "whole");
    page.press("Tab", { shiftKey: true });
    page.frames(3);
    // the first place lies on the `before` side of the second: its color comes in from the side where the second is
    assert.equal(read(places[first]!), side(after), "the place it moved to");
    assert.equal(read(places[second]!), side(before), "the place it left");
  });

  test(`${dir}: Tab from the end of one line to the start of the next, the color keeps to the sides that face each other`, () => {
    const { page, places, read, settle } = keyed(dir);
    for (let i = 0; i < 2; i++) page.press("Tab");
    settle();
    page.press("Tab");
    page.frames(3);
    // in left to right the next line's start lies to the left of the line's end, and in right to left to the right of it
    assert.equal(read(places[third]!), side(after), "the place it moved to");
    assert.equal(read(places[second]!), side(before), "the place it left");
  });

  test(`${dir}: Tab to the next place on the line, the old color leaves toward it`, () => {
    const { page, places, read, settle } = keyed(dir);
    page.press("Tab");
    settle();
    page.press("Tab");
    page.frames(3);
    assert.equal(read(places[second]!), side(before), "the place it moved to");
    assert.equal(read(places[first]!), side(after), "the place it left");
  });
}
