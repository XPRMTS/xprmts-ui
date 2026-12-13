import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, Item } from "../../../test/support/panels.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { attributes } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { piece } from "./piece.ts";
import { mount } from "./toast.ts";

/**
 * The travel of a word that grew: "1 file" becomes "2 files", what follows the word starts where it stood and comes home along the
 * shared turn, and the new end is cut in behind its straight edge, never faded. The fake page has no layout, so the test says where what follows stands:
 * 8 px further on once the word is longer.
 */
beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});

const BY = "--xpui-toast-by";
const CUT = "--xpui-toast-cut";
/** The style of a fake element, read directly. */
const written = (of: Item): Map<string, string> => (of.style as unknown as { properties: Map<string, string> }).properties;

function open() {
  const page = fakePage();
  const all = normalizeValues(piece, { stands: true } as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const [place, surface] = [root.querySelector(".xpui-toast__place")!, root.querySelector(".xpui-toast__surface")!];
  surface.box = { left: 600, top: 724, width: 384, height: 52 };
  place.box = { ...surface.box };
  const words = root.querySelector(".xpui-toast__words")!;
  const copy = mount(asRoot(root));
  const pass = (ms: number): void => {
    for (let at = 0; at < ms; at += 20) {
      mock.timers.tick(20);
      page.frames(1, 20);
    }
    page.frames(200);
  };
  const noun = (): string => words.querySelector(".xpui-toast__noun")!.textContent;
  /** What the page has: the word's way and the edge, read from the style itself (the fake page keeps it apart from the attributes). */
  const way = (): string | undefined => written(words).get(BY);
  const cut = (): number => Number(written(place).get(CUT) ?? 0);
  const clean = (): boolean => !written(words).has(BY) && !words.hasAttribute("style");
  /** "1 file archived" stands: what follows the word is there. From now on it is 8 px further on while the word is " files". */
  const arrive = (): void => {
    copy.show("1 file archived");
    pass(1600);
    const rest = words.querySelector(".xpui-toast__rest")!;
    rest.getBoundingClientRect = () => ({ left: noun() === " files" ? 108 : 100, top: 0, width: 80, height: 20, right: 0, bottom: 0 });
  };
  return { page, copy, words, place, pass, noun, way, cut, clean, arrive, ends: (): Item[] => words.querySelectorAll(".xpui-toast__end") };
}

test("1 file becomes 2 files: what follows starts 8 px back where it stood and comes home, and the new end is cut in behind the edge, never faded", () => {
  const { page, copy, place, noun, way, cut, arrive, ends } = open();
  arrive();
  assert.deepEqual([noun(), cut()], [" file", 0], "the one file, and nothing is moving");
  const faded: Item[] = [];
  const real = Item.prototype.animate;
  mock.method(Item.prototype, "animate", function (this: Item, keyframes: object, options: object) {
    if (this.className === "xpui-toast__end") faded.push(this);
    return real.call(this, keyframes as never, options as never);
  });
  copy.show("2 files archived");
  assert.deepEqual([noun(), way(), cut()], [" files", "-8px", 1], "begins across in the same draw, 8 px back");
  assert.deepEqual(ends().map((one) => one.textContent), ["s"], "only the letters that are new come in");
  assert.equal(faded.length, 0, "nothing animates the new end: no opacity, no keyframes");
  assert.equal(place.getAttribute("data-xpui-turning"), "edge", "the place says it is cut in along the edge, which the stylesheet draws");
  const seen: number[] = [];
  while (page.waiting() > 0 && seen.length < 300) (page.frames(1), seen.push(cut()));
  assert.ok(seen.some((now) => now > 0 && now < 1), "it is on its way for a while");
  assert.ok(seen.every((now, i) => now <= (seen[i - 1] ?? 1)), "home in one direction");
  assert.deepEqual([seen.at(-1), page.waiting()], [0, 0], "and home: what follows stands where it belongs");
});

test("after the travel nothing of it is left to move, and a reset takes the words off the way they went", () => {
  const { copy, pass, words, way, clean, arrive, cut } = open();
  arrive();
  copy.show("2 files archived");
  pass(1600);
  assert.equal(cut(), 0, "home");
  assert.equal(way(), "-8px", "the way stays on the words only until they are brought back");
  copy.reset();
  pass(200);
  assert.deepEqual([words.textContent, clean()], ["3 files archived", true]);
});

test("a count that turns, then reset: the standing words carry no way and no style", () => {
  const { copy, pass, words, clean, arrive } = open();
  arrive();
  copy.show("2 files archived");
  pass(100);
  assert.equal(written(words).has(BY), true, "in the middle of the travel");
  copy.reset();
  assert.deepEqual([words.textContent, clean()], ["3 files archived", true], "also while it travels");
  pass(1600);
  assert.equal(clean(), true);
});

test("a count that turns, then destroy: the words are as they came, in the middle of the travel and after it", () => {
  for (const wait of [100, 1600]) {
    const { copy, pass, words, clean, arrive, place } = open();
    arrive();
    copy.show("2 files archived");
    pass(wait);
    copy.destroy();
    pass(200);
    assert.deepEqual([words.textContent, clean(), written(place).has(CUT)], ["3 files archived", true, false], `${wait} ms`);
  }
});

test("a count that turns on another message takes the way off the words that had it", () => {
  const { copy, pass, words, way, arrive } = open();
  arrive();
  copy.show("2 files archived");
  pass(100);
  assert.equal(way(), "-8px");
  copy.show("Saved 1 file");
  pass(60);
  copy.show("Saved 2 files");
  pass(1600);
  assert.equal(written(words).has(BY), false, "the old words, leaving or gone, do not hold on to it");
});
