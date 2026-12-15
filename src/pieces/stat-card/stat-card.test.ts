import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { lengthsOf, valueOf } from "./lengths.ts";
import { piece } from "./piece.ts";
import { mount } from "./stat-card.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(values: object = {}) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  const press = root.querySelector(".xpui-stat-card__press")!;
  const room = (): string => (root.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-stat-card-open");
  return { page, root, copy, press, room };
}

test("a tap puts the earlier value beside the number, and another puts it away", () => {
  const { page, press, room, copy } = open();
  press.dispatchEvent(new Event("click", { bubbles: true }));
  assert.equal(press.getAttribute("aria-pressed"), "true");
  page.frames(5, 20);
  const half = Number(room());
  assert.ok(half > 0 && half < 1, `on its way: ${half}`);
  page.frames(200, 20);
  assert.equal(room(), "1");
  press.dispatchEvent(new Event("click", { bubbles: true }));
  page.frames(300, 20);
  assert.deepEqual([press.getAttribute("aria-pressed"), room(), page.waiting()], ["false", "", 0]);
  void copy;
});

test("the number rolls to what it is told, with its words and its earlier value", () => {
  const { copy } = open({ number: "long" });
  assert.deepEqual(copy.now(), { number: "1,284,930", change: "12% more than last week", earlier: "1,147,259, Dec 5" });
  copy.set("1,300,000", "1% more than yesterday", { trend: "up", earlier: { number: "1,284,930", date: "Today" } });
  assert.deepEqual(copy.now(), { number: "1,300,000", change: "1% more than yesterday", earlier: "1,284,930, Today" });
});

test("numbers are read as they are written, and the bars are true to them", () => {
  assert.deepEqual([valueOf("1,284,930"), valueOf("1.284,93"), valueOf("12.5"), valueOf("1,5"), valueOf("1,284"), valueOf("$9"), valueOf("none")], [1284930, 1284.93, 12.5, 1.5, 1284, 9, Number.NaN]);
  assert.deepEqual(lengthsOf("1,284,930", "1,147,259"), { now: 1, was: 0.8929 });
  assert.deepEqual(lengthsOf("100", "250"), { now: 0.4, was: 1 }, "the larger one is the whole width, whichever it is");
  assert.deepEqual(lengthsOf("0", "5"), { now: 0, was: 0 }, "nothing to compare: no bars");
});

test("all of it stands at the left edge at rest: no springs before the words, and nothing but the earlier value is moved by pointing", () => {
  const { root } = open({ number: "long" });
  assert.equal(root.querySelectorAll(".xpui-stat-card__spacer").length, 0);
  const css = readFileSync(new URL("./stat-card.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /spacer/);
  assert.match(css, /text-align: start;\n\}/);
  const rule = (name: string): string => css.match(new RegExp(`\\.xpui-stat-card__${name} \\{([^}]*)\\}`))?.[1] ?? "";
  for (const name of ["row", "name", "number", "figures"]) assert.doesNotMatch(rule(name), /--xpui-stat-card-open/, `${name} is not moved by the card opening`);
  const earlier = rule("earlier");
  assert.doesNotMatch(earlier, /overflow|width|clip/, "the earlier value is whole at every frame: not wiped open, not cut");
  assert.match(earlier, /translate: calc\(\(var\(--xpui-stat-card-open\) - 1\) \* 12px/);
});

test("two bars of true length wait under the words, and follow a new number", () => {
  const { root, copy } = open({ number: "long" });
  const bars = root.querySelector(".xpui-stat-card__bars")!;
  const length = (name: string): string => (bars.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-stat-card-${name}`);
  assert.equal(bars.getAttribute("aria-hidden"), "true");
  assert.match(bars.getAttribute("style") ?? "", /--xpui-stat-card-now: 1; --xpui-stat-card-was: 0\.8929/);
  copy.set("1,300,000", "1% more than yesterday", { trend: "up", earlier: { number: "650,000", date: "Today" } });
  assert.deepEqual([length("now"), length("was")], ["1", "0.5"]);
});

test("the earlier value and the accent come on one movement and end exactly", () => {
  const { page, copy, room } = open();
  copy.hint(true);
  page.frames(1000, 8);
  assert.deepEqual([room(), page.waiting()], ["1", 0]);
  copy.hint(false);
  page.frames(1000, 8);
  assert.deepEqual([room(), page.waiting()], ["", 0]);
});

test("the bars stand at their true length at rest, and pointing only changes their colour", () => {
  const css = readFileSync(new URL("./stat-card.css", import.meta.url), "utf8");
  const rule = (selector: string): string => css.match(new RegExp(`${selector.replace(/[.:()]/g, "\\$&")} \\{([^}]*)\\}`))?.[1] ?? "";
  const fill = rule(".xpui-stat-card__bar::before");
  assert.match(fill, /translate: calc\(\(var\(--xpui-stat-card-length\) - 1\) \* 100%\) 0/, "the length at rest is the true one");
  assert.doesNotMatch(fill, /--xpui-stat-card-open/, "pointing does not move or size the bar");
  assert.doesNotMatch(rule(".xpui-stat-card__bar:dir(rtl)::before"), /--xpui-stat-card-open/);
  assert.doesNotMatch(rule(".xpui-stat-card__bar"), /--xpui-stat-card-open/);
  assert.match(rule(".xpui-stat-card__bar--now"), /color-mix\(in oklab, var\(--xpui-accent\) clamp\(0%, calc\(var\(--xpui-stat-card-open\) \* 100%\), 100%\), var\(--xpui-bone-2\)\)/, "the accent comes with the opening, grey at rest");
  assert.doesNotMatch(rule(".xpui-stat-card__bar--was"), /accent|--xpui-stat-card-open/, "the earlier bar stays grey");
  assert.match(rule(".xpui-stat-card__bar--was"), /--xpui-bone-2/, "grey, a step quieter than the present one");
});

test("with less movement the earlier value is there at once", () => {
  const { page, copy, room } = open();
  page.prefersReduced(true);
  copy.hint(true);
  assert.deepEqual([room(), page.waiting()], ["1", 0]);
});

test("its demo can be stopped anywhere, and leaves the card as it was", () =>
  checkDemo(demo, () => {
    const { page, root, copy, room } = open();
    return { page, copy, look: () => [copy.now(), room()], use: () => void root.dispatchEvent(new Event("click", { bubbles: true })) };
  }));
