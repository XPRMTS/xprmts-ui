import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { mount } from "./changing-label.ts";
import { demo, inText } from "./demo.ts";
import { lettersOf, sharedLetters } from "./letters.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

test("only the letters that differ go and come", () => {
  const stay = (was: string, next: string): string => sharedLetters([...was], [...next]).map(([from]) => was[from]).join("");
  assert.equal(stay("Saving changes", "Saved changes"), "Sav changes");
  assert.equal(stay("2 files chosen", "12 files chosen"), "2 files chosen");
  assert.equal(stay("Open", "Shut"), "");
  assert.deepEqual(lettersOf("Ça 👩‍🎨"), ["Ç", "a", " ", "👩‍🎨"]);
  assert.deepEqual(lettersOf("تم الحفظ"), ["تم", " ", "الحفظ"], "joined letters stay together");
});

function open(values: object = {}) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  let end = 0;
  Object.assign(page.document, { createRange: () => ({ setStart: () => {}, setEnd: (_: unknown, at: number) => void (end = at), getBoundingClientRect: () => ({ left: end * 8 }) }) });
  Object.defineProperty(root.querySelector(".xpui-changing-label__word")!, "firstChild", { value: {} });
  const { createElement } = page.document as unknown as { createElement(name: string): Item };
  // as long as a letter takes
  Object.assign(page.document, { createElement: (name: string) => Object.assign(createElement(name), { getAnimations: () => [{ finished: new Promise<void>((resolve) => setTimeout(resolve, 360)) }] }) });
  const copy = mount(asRoot(root));
  return { page, root, copy, said: () => root.querySelector('[role="status"]')!.textContent };
}

test("changed again on the way it keeps the letters it has, and ends as plain text", async () => {
  const { root, copy, said } = open();
  const letters = (): number => root.querySelectorAll(".xpui-changing-label__letter:not([data-xpui-gone])").length;
  copy.set("Saving changes");
  assert.deepEqual([said(), letters()], ["Saving changes", 14]);
  const first = root.querySelector(".xpui-changing-label__letter");
  copy.set("Saved changes");
  assert.deepEqual([said(), letters()], ["Saved changes", 13]);
  assert.ok(root.querySelector(".xpui-changing-label__letter") === first);
  mock.timers.tick(400);
  await new Promise(setImmediate);
  assert.deepEqual([letters(), root.hasAttribute("data-xpui-moves"), copy.text()], [0, false, "Saved changes"]);
});

test("each letter ends exactly where the plain text has it, also in a line that stands in the middle", () => {
  const { page, root, copy } = open();
  const word = root.querySelector(".xpui-changing-label__word")!;
  const line = root.querySelector(".xpui-changing-label__line")!;
  const wide = 14 * 8; // "Saving changes", at 8px a letter, somewhere on the page
  const left = (): number => 30 + (wide - word.textContent.length * 8) / 2;
  line.getBoundingClientRect = () => ({ left: 30, width: wide }) as never;
  Object.defineProperty(word, "box", { get: () => ({ left: left(), top: 0, width: word.textContent.length * 8, height: 18 }) });
  let from = 0;
  Object.assign(page.document, { createRange: () => ({ setStart: (_: unknown, at: number) => void (from = at), setEnd: () => {}, getBoundingClientRect: () => ({ left: left() + from * 8 }) }) });
  const number = (element: Item, name: string): number => parseFloat((element.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-changing-label-${name}`));
  for (const text of ["Saving changes", "Saved changes", "Save changes"]) {
    copy.set(text);
    const letters = root.querySelectorAll(".xpui-changing-label__letter:not([data-xpui-gone])");
    const shift = number(root.querySelector(".xpui-changing-label__over")!, "shift");
    const ends = letters.map((letter) => 30 + shift + number(letter, "x")).sort((a, b) => a - b);
    assert.deepEqual(ends, [...text].map((_, i) => left() + i * 8), text);
  }
});

test("its demos can be stopped anywhere, and leave the first line", async () => {
  for (const [one, values] of [[demo, {}], [inText, { in: "text" }]] as const) {
    await checkDemo(one, () => {
      const { page, root, copy, said } = open(values);
      // the words it shows, letter by letter or not. That a letter arrives is for a real browser to show
      return { page, copy, look: () => [copy.text(), root.querySelectorAll(".xpui-changing-label__letter").length], use: () => void root.dispatchEvent(new Event("click", { bubbles: true })), speaks: said };
    });
  }
});
