import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import { everyIcon } from "./all.ts";
import * as drawings from "./drawings.ts";
import { icon } from "./icon.ts";
import { PHOSPHOR } from "./sources.ts";

/** Phosphor's grid. */
const GRID = 256;
/** Phosphor Bold keeps its shapes this far inside the grid's edge: the eye comes closest, at 3.97. */
const KEYLINE = 3.5;
const MIRRORED = ["arrow-right", "arrow-left", "chevron-right", "chevron-left", "external"];

/**
 * In bytes. Per icon: its path, and the markup of one decorative icon. For all: the paths, every drawing gzipped, and one icon
 * with `icon()`: 1179 gzipped, of which about 730 is the `html` helper and about 330 is `icon()` itself.
 */
const BUDGET = { path: 700, svg: 850, paths: 10500, everyGzipped: 3900, oneWithIconGzipped: 1300 };

type Point = readonly [number, number];

/** Where a path goes: its ends, and points along every curve and arc. Throws on anything that is not path data. */
function pointsOf(d: string): Point[] {
  const tokens = d.match(/[MLHVCSQTAZ]|-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) ?? [];
  assert.equal(tokens.join("").replace(/-/g, ""), d.replace(/[\s,-]/g, ""), `"${d}" has something that is not path data`);
  const points: Point[] = [];
  let i = 0;
  let command = "";
  let at: Point = [0, 0];
  let start: Point = [0, 0];
  let control: Point | undefined;
  /** The last control point of a quadratic curve, which T reflects. */
  let quad: Point | undefined;
  const number = (): number => {
    const token = tokens[i++];
    assert.ok(token !== undefined && !/[a-z]/i.test(token), `"${d}": a number is missing after ${command}`);
    return Number(token);
  };
  const go = (to: Point): void => void points.push((at = to));
  while (i < tokens.length) {
    if (/[a-z]/i.test(tokens[i]!)) command = tokens[i++]!;
    else assert.ok(command !== "" && !/z/i.test(command), `"${d}" must start with M`);
    const relative = command === command.toLowerCase();
    const x = (n: number): number => (relative ? at[0] + n : n);
    const y = (n: number): number => (relative ? at[1] + n : n);
    const kind = command.toUpperCase();
    if (points.length === 0) assert.equal(kind, "M", `"${d}" must start with M`);
    if (kind === "M") {
      go([x(number()), y(number())]);
      start = at;
      command = relative ? "l" : "L";
      control = undefined;
    } else if (kind === "L") {
      const [a, b] = [number(), number()];
      go([x(a), y(b)]);
      control = undefined;
    } else if (kind === "H") {
      go([x(number()), at[1]]);
      control = undefined;
    } else if (kind === "V") {
      go([at[0], y(number())]);
      control = undefined;
    } else if (kind === "Z") {
      go(start);
      control = undefined;
    } else if (kind === "C" || kind === "S") {
      const from = at;
      const c1: Point = kind === "C" ? [x(number()), y(number())] : control ? [2 * from[0] - control[0], 2 * from[1] - control[1]] : from;
      const c2: Point = [x(number()), y(number())];
      const to: Point = [x(number()), y(number())];
      for (let t = 1 / 16; t <= 1; t += 1 / 16) {
        const s = 1 - t;
        points.push([s ** 3 * from[0] + 3 * s * s * t * c1[0] + 3 * s * t * t * c2[0] + t ** 3 * to[0], s ** 3 * from[1] + 3 * s * s * t * c1[1] + 3 * s * t * t * c2[1] + t ** 3 * to[1]]);
      }
      at = to;
      control = c2;
    } else if (kind === "Q" || kind === "T") {
      const from = at;
      const c: Point = kind === "Q" ? [x(number()), y(number())] : quad ? [2 * from[0] - quad[0], 2 * from[1] - quad[1]] : from;
      const to: Point = [x(number()), y(number())];
      for (let t = 1 / 16; t <= 1; t += 1 / 16) {
        const s = 1 - t;
        points.push([s * s * from[0] + 2 * s * t * c[0] + t * t * to[0], s * s * from[1] + 2 * s * t * c[1] + t * t * to[1]]);
      }
      at = to;
      control = undefined;
      quad = c;
      continue;
    } else if (kind === "A") {
      const [rx0, ry0, turn, large, sweep] = [number(), number(), number(), number(), number()];
      const to: Point = [x(number()), y(number())];
      assert.equal(turn, 0, `"${d}": an arc is not turned`);
      assert.ok((large === 0 || large === 1) && (sweep === 0 || sweep === 1), `"${d}": an arc's flags are 0 or 1`);
      points.push(...arcPoints(at, to, rx0, ry0, large === 1, sweep === 1));
      at = to;
      control = undefined;
    } else assert.fail(`"${d}": ${command} is not used in this set`);
    quad = undefined;
  }
  return points;
}

/** Points along an arc that is not turned, after the SVG spec's conversion from its ends to its centre (F.6.5). */
function arcPoints(from: Point, to: Point, rx0: number, ry0: number, large: boolean, sweep: boolean): Point[] {
  const [hx, hy] = [(from[0] - to[0]) / 2, (from[1] - to[1]) / 2];
  const grow = Math.max(1, Math.sqrt(hx ** 2 / rx0 ** 2 + hy ** 2 / ry0 ** 2));
  const [rx, ry] = [rx0 * grow, ry0 * grow];
  const square = Math.max(0, (rx ** 2 * ry ** 2 - rx ** 2 * hy ** 2 - ry ** 2 * hx ** 2) / (rx ** 2 * hy ** 2 + ry ** 2 * hx ** 2));
  const k = (large === sweep ? -1 : 1) * Math.sqrt(square);
  const [cx, cy] = [(k * rx * hy) / ry + (from[0] + to[0]) / 2, (-k * ry * hx) / rx + (from[1] + to[1]) / 2];
  const angle = (px: number, py: number): number => Math.atan2((py - cy) / ry, (px - cx) / rx);
  const a0 = angle(...from);
  let span = angle(...to) - a0;
  if (sweep && span < 0) span += 2 * Math.PI;
  if (!sweep && span > 0) span -= 2 * Math.PI;
  return Array.from({ length: 33 }, (_, n): Point => [cx + rx * Math.cos(a0 + (span * n) / 32), cy + ry * Math.sin(a0 + (span * n) / 32)]);
}

const camel = (name: string): string => name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

test("every icon is exported once under its own name, and the list for the library's page has each of them", () => {
  const exported = Object.entries(drawings);
  assert.equal(everyIcon.length, exported.length);
  assert.equal(new Set(everyIcon).size, everyIcon.length);
  for (const [key, drawing] of exported) {
    assert.match(drawing.name, /^[a-z]+(?:-[a-z]+)*$/, `${key}: a name is small words joined by "-"`);
    assert.equal(key, camel(drawing.name), `${drawing.name} is exported as ${camel(drawing.name)}`);
    assert.ok(everyIcon.includes(drawing), `${drawing.name} is in everyIcon`);
  }
  assert.ok(everyIcon.length >= 30 && everyIcon.length <= 44, `about 40 icons, not ${everyIcon.length}`);
});

test("every icon is one path on Phosphor's grid of 256, inside its keyline", () => {
  for (const { name, d } of everyIcon) {
    const points = pointsOf(d);
    assert.ok(points.length >= 2, `${name} draws something`);
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const box = { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
    for (const [side, value] of Object.entries(box)) {
      assert.ok(value >= KEYLINE - 0.02 && value <= GRID - KEYLINE + 0.02, `${name}: its ${side} edge is at ${value.toFixed(2)}, outside ${KEYLINE} to ${GRID - KEYLINE}`);
    }
  }
});

test("the path reader itself: a box, an arc and a curve land where they should, and nonsense is refused", () => {
  const ring = pointsOf("M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0");
  assert.ok(ring.every(([x, y]) => Math.abs(Math.hypot(x - 8, y - 8) - 6) < 1e-9), "a ring of 6 round the middle");
  assert.ok(Math.min(...ring.map(([, y]) => y)) < 2.01 && Math.max(...ring.map(([, y]) => y)) > 13.99, "it goes all the way round");
  const bow = pointsOf("M2 8Q8 2 14 8T26 8");
  assert.ok(Math.abs(Math.min(...bow.map(([, y]) => y)) - 5) < 1e-9 && Math.abs(Math.max(...bow.map(([, y]) => y)) - 11) < 1e-9, "a quadratic and its reflection bend 3 either way");
  const box = pointsOf("M2 2h12v12H2z");
  assert.deepEqual(box.at(-1), [2, 2]);
  assert.throws(() => pointsOf("M2 2h12 url(#x)"), /not path data/);
  assert.throws(() => pointsOf("L2 2"), /start with M/);
});

const attributesOf = (svg: string): Record<string, string> => {
  const tag = /^<svg ([^>]*)>/.exec(svg)?.[1] ?? "";
  return Object.fromEntries([...tag.matchAll(/([a-z-]+)(?:="([^"]*)")?/gi)].map(([, name, value]) => [name!, value ?? ""]));
};

test("an icon is a filled shape in the text's colour alone, with no line, no id and nothing it fetches", () => {
  for (const drawing of everyIcon) {
    const svg = icon(drawing).toString();
    const said = attributesOf(svg);
    assert.equal(said["viewBox"], "0 0 256 256");
    assert.equal(said["fill"], "currentColor");
    assert.deepEqual(Object.keys(said).filter((name) => name.startsWith("stroke")), [], `${drawing.name} has no line`);
    assert.equal(said["data-xpui-icon"], drawing.name);
    assert.equal(svg.match(/<path /g)?.length, 1, `${drawing.name} is one path`);
    assert.match(svg, /^<svg [^>]*><path d="[^"]*"\/><\/svg>$/, `${drawing.name}: an svg with one path in it and nothing else`);
    assert.doesNotMatch(svg, /\bid=|url\(|#[0-9a-f]{3}|\brgb|\bhsl|<(?:defs|mask|clipPath|linearGradient|radialGradient|use|style|script|image|text|title)\b/i, `${drawing.name}: no id, colour, link or part that could clash on a page`);
    const colours = [...svg.matchAll(/(?:fill|stroke|color)="([^"]*)"/g)].map(([, value]) => value);
    assert.deepEqual([...new Set(colours)], ["currentColor"]);
  }
});

test("an icon is hidden from a screen reader, unless it is given a name", () => {
  const plain = attributesOf(icon(drawings.close).toString());
  assert.equal(plain["aria-hidden"], "true");
  assert.equal(plain["role"], undefined);
  assert.equal(plain["aria-label"], undefined);

  const named = attributesOf(icon(drawings.close, { label: "Close" }).toString());
  assert.equal(named["role"], "img");
  assert.equal(named["aria-label"], "Close");
  assert.equal(named["aria-hidden"], undefined);

  assert.match(icon(drawings.search, { label: `"Find" <now>` }).toString(), /aria-label="&quot;Find&quot; &lt;now&gt;"/);
  for (const label of ["", "   "]) assert.throws(() => icon(drawings.close, { label }), /a label says what the icon does/);
});

test("size and class are the caller's, and a size that is no size is refused", () => {
  const said = attributesOf(icon(drawings.plus, { size: 24, className: "xpui-button__icon" }).toString());
  assert.equal(said["width"], "24");
  assert.equal(said["height"], "24");
  assert.equal(said["class"], "xpui-icon xpui-button__icon");
  assert.equal(attributesOf(icon(drawings.plus).toString())["width"], "16");
  for (const size of [0, -16, Number.NaN, Number.POSITIVE_INFINITY]) assert.throws(() => icon(drawings.plus, { size }), /size is a number of px/);
});

test("on a page written from the right, exactly the arrows that point along the line are mirrored", () => {
  assert.deepEqual(everyIcon.filter((drawing) => "mirrors" in drawing).map(({ name }) => name).sort(), [...MIRRORED].sort());
  for (const drawing of everyIcon) {
    const said = attributesOf(icon(drawing).toString());
    assert.equal("data-xpui-mirrors" in said, MIRRORED.includes(drawing.name), `${drawing.name}: mirrored ${MIRRORED.includes(drawing.name)}`);
  }
  assert.ok(!("data-xpui-mirrors" in attributesOf(icon(drawings.arrowRight, { mirrors: false }).toString())), "an arrow on a map keeps its way");
  assert.ok("data-xpui-mirrors" in attributesOf(icon(drawings.play, { mirrors: true }).toString()));
});

test("the set is small: each icon, all of them, and a page that imports two gets two", async () => {
  const paths = everyIcon.map(({ d }) => d.length);
  for (const { name, d } of everyIcon) assert.ok(d.length <= BUDGET.path, `${name}: its path is ${d.length} bytes, over ${BUDGET.path}`);
  for (const drawing of everyIcon) {
    const bytes = icon(drawing).toString().length;
    assert.ok(bytes <= BUDGET.svg, `${drawing.name}: its markup is ${bytes} bytes, over ${BUDGET.svg}`);
  }
  const total = paths.reduce((sum, bytes) => sum + bytes, 0);
  assert.ok(total <= BUDGET.paths, `all paths are ${total} bytes, over ${BUDGET.paths}`);

  const bundle = async (contents: string): Promise<string> =>
    (await build({ stdin: { contents, resolveDir: import.meta.dirname, loader: "ts" }, bundle: true, write: false, minify: true, format: "esm", target: "es2022", logLevel: "silent" })).outputFiles[0]!.text;
  const every = gzipSync(await bundle(`export { everyIcon } from "./all.ts";`), { level: 9 }).length;
  assert.ok(every <= BUDGET.everyGzipped, `every drawing: ${every} bytes gzipped, over ${BUDGET.everyGzipped}`);
  const one = gzipSync(await bundle(`import { icon, search } from "./index.ts"; console.log(icon(search));`), { level: 9 }).length;
  assert.ok(one <= BUDGET.oneWithIconGzipped, `one icon with icon(): ${one} bytes gzipped, over ${BUDGET.oneWithIconGzipped}`);

  const two = await bundle(`import { icon, search, close } from "${join(import.meta.dirname, "index.ts")}"; console.log(icon(search), icon(close));`);
  assert.ok(two.includes(drawings.search.d) && two.includes(drawings.close.d), "the two it imports are there");
  const others = everyIcon.filter((drawing) => drawing !== drawings.search && drawing !== drawings.close && !drawings.search.d.includes(drawing.d) && !drawings.close.d.includes(drawing.d));
  assert.deepEqual(others.filter(({ d }) => two.includes(d)).map(({ name }) => name), [], "no other icon comes with them");
});

test("every icon names the Phosphor Bold glyph it is, from one pinned version", () => {
  assert.equal(PHOSPHOR.package, "@phosphor-icons/core");
  assert.match(PHOSPHOR.version, /^\d+\.\d+\.\d+$/, "an exact version, not a range");
  assert.equal(PHOSPHOR.weight, "bold");
  assert.deepEqual(Object.keys(PHOSPHOR.names), everyIcon.map(({ name }) => name));
  const glyphs = Object.values(PHOSPHOR.names);
  assert.equal(new Set(glyphs).size, glyphs.length, "no glyph stands for two of ours");
  for (const glyph of glyphs) assert.match(glyph, /^[a-z]+(?:-[a-z]+)*$/);
});
