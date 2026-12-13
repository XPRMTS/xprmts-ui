import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { isInside, readCss, splitOutside } from "../scripts/lint/css.ts";
import { createMount } from "../src/core/runtime/index.ts";
import { tokensCss } from "../src/tokens/index.ts";
import { asRoot, openPage, type FakePage } from "./support/page.ts";

/**
 * The visitor's own choice, stored in the browser, wins both ways: `still` or `moving` on the html element. Without one, the
 * device decides. Three places answer to it, and each is tested against all six combinations: the script a piece reads
 * (`motion.ts`), the token sheet (`css.ts`) and the light's own rule (`slice.ts`).
 */

type Device = "still" | "moving";
type Stored = "still" | "moving" | "none";

const devices: readonly Device[] = ["still", "moving"];
const stores: readonly Stored[] = ["still", "moving", "none"];
const combinations = devices.flatMap((device) => stores.map((stored) => ({ device, stored })));

/** What stands for the visitor in each combination: the choice if there is one, else the device. */
const shouldBeStill = ({ device, stored }: { device: Device; stored: Stored }): boolean => (stored === "none" ? device === "still" : stored === "still");

/** The classes on the html element, as the head line puts them before the first frame. */
const classesOf = (stored: Stored): readonly string[] => (stored === "none" ? [] : [stored]);

let page: FakePage;
beforeEach(() => {
  page = openPage();
});

function startOn(device: Device, stored: Stored): { reduced: () => boolean; heard: boolean[] } {
  page.prefersReduced(device === "still");
  for (const name of classesOf(stored)) page.html.classList.toggle(name, true);
  const heard: boolean[] = [];
  const { motion } = createMount({}, (context) => {
    context.motion.onChange((reduced) => heard.push(reduced));
    return { motion: context.motion };
  })(asRoot(page.add()));
  return { reduced: () => motion.reduced, heard };
}

test("script: all six combinations, the stored choice wins both ways and without one the device decides", () => {
  for (const one of combinations) {
    assert.equal(startOn(one.device, one.stored).reduced(), shouldBeStill(one), JSON.stringify(one));
    page = openPage();
  }
});

test("script: a device that changes is followed without a choice, and ignored with one", () => {
  const none = startOn("moving", "none");
  page.prefersReduced(true);
  assert.deepEqual([none.reduced(), none.heard], [true, [true]]);
  page.prefersReduced(false);
  assert.deepEqual([none.reduced(), none.heard], [false, [true, false]]);

  for (const stored of ["still", "moving"] as const) {
    page = openPage();
    const chosen = startOn("moving", stored);
    page.prefersReduced(true);
    page.prefersReduced(false);
    assert.deepEqual([chosen.reduced(), chosen.heard], [stored === "still", []], stored);
  }
});

test("script: a choice made on the page is heard at once, both ways", () => {
  const one = startOn("still", "none");
  assert.equal(one.reduced(), true);
  page.html.classList.toggle("moving", true);
  assert.deepEqual([one.reduced(), one.heard], [false, [false]]);
  page.html.classList.toggle("moving", false);
  assert.deepEqual([one.reduced(), one.heard], [true, [false, true]]);
  page.html.classList.toggle("still", true);
  assert.equal(one.reduced(), true);
  assert.deepEqual(one.heard, [false, true], "already still: nothing to tell");
});

const sheet = readCss(tokensCss());
const REDUCE = /^@media \(prefers-reduced-motion: reduce\)$/;

/** Does one selector from the sheet match the html element with these classes? The sheet's own few shapes, and nothing else. */
function matchesHtml(selector: string, classes: readonly string[]): boolean {
  const has = (name: string): boolean => classes.includes(name);
  switch (selector) {
    case ":root":
      return true;
    case ":root:where(:not(.moving))":
    case ":where(:root:not(.moving))":
      return !has("moving");
    case "html.still":
      return has("still");
    case `[data-xpui-motion="reduced"]`:
      return false; // nothing on the page asks
    default:
      throw new Error(`the test does not know the selector ${selector}`);
  }
}

/** The last declaration of `property` that applies, as the cascade takes it when every selector weighs the same. */
function lastValue(property: string, applies: (selector: string, underReduce: boolean) => boolean, device: Device, only: (selector: string) => boolean): string | undefined {
  let value: string | undefined;
  for (const declaration of sheet.declarations) {
    if (declaration.property !== property || !only(declaration.rule.prelude)) continue;
    const underReduce = isInside(declaration.rule, REDUCE);
    if (isInside(declaration.rule, /^@media/) && !(underReduce && device === "still")) continue;
    if (splitOutside(declaration.rule.prelude, /,/).some((selector) => applies(selector, underReduce))) value = declaration.value;
  }
  return value;
}

test("tokens: all six combinations, the sheet's motion token is 0 exactly where the visitor is held still", () => {
  for (const one of combinations) {
    const classes = classesOf(one.stored);
    const token = lastValue("--xpui-motion", (selector) => matchesHtml(selector, classes), one.device, () => true);
    assert.equal(token, shouldBeStill(one) ? "0" : "1", JSON.stringify(one));
  }
});

test("light: all six combinations, its own rule lands the light exactly where the visitor is held still", () => {
  const landed = (selector: string): boolean => /\.xpui-light$/.test(selector);
  for (const one of combinations) {
    const classes = classesOf(one.stored);
    const held = lastValue(
      "scale",
      (selector) => matchesHtml(selector.replace(/ \.xpui-light$/, ""), classes),
      one.device,
      (prelude) => landed(prelude) && /(?:^|, )(?::where\(:root:not\(\.moving\)\)|html\.still) \.xpui-light/.test(prelude),
    );
    assert.equal(held === "1", shouldBeStill(one), JSON.stringify(one));
  }
});
