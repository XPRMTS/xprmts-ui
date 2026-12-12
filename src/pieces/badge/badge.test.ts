import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import { readCss } from "../../../scripts/lint/css.ts";
import { asRoot, openPage, type FakePage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { mount } from "./badge.ts";
import { tagMarkup } from "./markup.ts";
import { piece } from "./piece.ts";

let page: FakePage;
beforeEach(() => {
  page = openPage();
});

const shown = render(piece, {}, "html");

test("every tag says what it is in words", () => {
  const tags = [...shown.matchAll(/xpui-badge__tag"[^>]*>([^<]*)</g)].map(([, word]) => word!.trim());
  assert.equal(tags.length, 5);
  assert.ok(tags.every((word) => word.length > 1));
  assert.equal(new Set(tags).size, tags.length);
});

test("every kind is drawn differently, not only coloured differently", () => {
  const { declarations } = readCss(readFileSync(new URL("badge.css", import.meta.url), "utf8"));
  const kinds = [...shown.matchAll(/data-xpui-kind="(\w+)"/g)].map(([, kind]) => kind!);
  assert.equal(kinds.length, 4);
  for (const kind of kinds) {
    const own = declarations.filter(({ rule }) => rule.prelude.includes(`"${kind}"`)).map(({ property }) => property);
    assert.ok(own.some((property) => /^(?:background|width|border-style|border-.*-style|text-decoration)/.test(property)), `${kind}: ${own.join(", ")}`);
  }
});

test("a word is text, whatever is in it, and plain is written without a kind", () => {
  assert.equal(tagMarkup("a < b").toString(), '<span class="xpui-badge__tag">a &lt; b</span>');
  assert.match(tagMarkup("New", "solid").toString(), /data-xpui-kind="solid"/);
});

test("it mounts and goes away without touching its element or leaving anything running", () => {
  const root = page.add();
  const copy = mount(asRoot(root));
  assert.equal(mount(asRoot(root)), copy);
  copy.destroy();
  assert.equal(page.waiting(), 0);
  assert.notEqual(mount(asRoot(root)), copy);
});
