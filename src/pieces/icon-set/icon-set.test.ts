import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { everyIcon } from "../../icons/all.ts";
import { CARD, titleOf } from "./markup.ts";
import { piece } from "./piece.ts";

const markup = (values: object = {}): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};
const svgs = (text: string): string[] => text.match(/<svg [^>]*>/g) ?? [];
const css = readFileSync(join(import.meta.dirname, "icon-set.css"), "utf8");

test("the start page's card is twelve icons, each named for a screen reader", () => {
  const card = markup();
  assert.match(card, /^<div class="xpui-icon-set" data-xpui="icon-set"/);
  assert.equal(CARD.length, 12);
  assert.equal(new Set(CARD).size, 12);
  const tags = svgs(card);
  assert.equal(tags.length, 12);
  assert.deepEqual(tags.map((tag) => /aria-label="([^"]*)"/.exec(tag)?.[1]), CARD.map(({ name }) => titleOf(name)));
  for (const tag of tags) {
    assert.match(tag, /role="img"/);
    assert.doesNotMatch(tag, /aria-hidden/);
  }
  assert.equal(card.match(/<li /g)?.length, 12);
  assert.equal(titleOf("arrow-right"), "Arrow right");
  assert.equal(titleOf("eye-off"), "Eye off");
});

test("Twelve includes the requested icon exactly once at the selected size", () => {
  for (const { name } of everyIcon) {
    const tags = svgs(markup({ icon: name, size: 32 }));
    assert.equal(tags.length, 12);
    assert.equal(tags.filter((tag) => tag.includes(`data-xpui-icon="${name}"`)).length, 1);
    assert.ok(tags.every((tag) => tag.includes('width="32" height="32"')));
  }
});

test("all of them stand with the names a page imports them by, and the icons beside the names are hidden", () => {
  const all = markup({ shows: "all" });
  const tags = svgs(all);
  assert.equal(tags.length, everyIcon.length);
  assert.ok(tags.every((tag) => tag.includes('aria-hidden="true"') && !tag.includes("role=")));
  assert.deepEqual([...all.matchAll(/<code class="xpui-icon-set__name">([^<]*)<\/code>/g)].map(([, name]) => name), everyIcon.map(({ name }) => name));
});

test("one icon is the one asked for, decorative, at the size asked for, and a name that is not in the set is not shown", () => {
  for (const { name } of everyIcon) {
    const one = markup({ shows: "one", icon: name, size: 20 });
    assert.match(one, /^<span class="xpui-icon-set" data-xpui="icon-set"/);
    const tags = svgs(one);
    assert.equal(tags.length, 1);
    assert.match(tags[0]!, new RegExp(`data-xpui-icon="${name}"`));
    assert.match(tags[0]!, /width="20" height="20"/);
    assert.match(tags[0]!, /aria-hidden="true"/);
  }
  assert.match(markup({ shows: "one", icon: "sparkles" }), /data-xpui-icon="arrow-right"/, "the default stands in for a name it does not know");
});

test("the size reaches the stylesheet and the icons' own width", () => {
  assert.match(markup({ size: 32 }), /--xpui-icon-set-size: ?32px/);
  assert.ok(svgs(markup({ size: 32 })).every((tag) => tag.includes('width="32" height="32"')));
  assert.ok(svgs(markup()).every((tag) => tag.includes('width="24" height="24"')));
  assert.match(css, /\.xpui-icon-set \.xpui-icon \{ width: var\(--xpui-icon-set-size\); height: var\(--xpui-icon-set-size\); \}/);
});

test("the stylesheet mirrors the arrows on a page written from the right, and leaves line, colour and stillness to the icons", () => {
  assert.match(css, /\.xpui-icon\[data-xpui-mirrors\]:dir\(rtl\) \{ scale: -1 1; \}/);
  assert.doesNotMatch(css, /\b(?:stroke|fill)\s*:/, "the line and its colour are the icon's own: currentColor, also in forced colors");
  assert.doesNotMatch(css, /\b(?:animation|transition)\b/, "nothing moves and nothing loops");
});
