import assert from "node:assert/strict";
import { test } from "node:test";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { shareOf } from "./back-to-top.ts";
import { backInside } from "./markup.ts";
import { piece } from "./piece.ts";

test("the share is the real share of the way down, in whole percent, and a page with no room is at its start", () => {
  assert.deepEqual([shareOf(0, 3000), shareOf(1500, 3000), shareOf(1, 3000), shareOf(3000, 3000), shareOf(3100, 3000), shareOf(-5, 3000), shareOf(10, 0)], [0, 50, 0, 100, 100, 0, 0]);
  assert.equal(shareOf(1999, 3000), 67);
});

test("without a script it is a plain link to the top, and the button waits behind it", () => {
  const values = normalizeValues(piece, {});
  const page = piece.markup(attributes(rootAttributes(piece, values)), values as never).toString();
  assert.match(page, /<a class="xpui-back-to-top__link" href="#top">Back to top<\/a>/);
  assert.match(page, /<button[^>]*xpui-back-to-top__button/);
  assert.match(page, /xpui-back-to-top__share" aria-hidden="true"/);
  assert.match(backInside({ target: "page-top", label: "Up" }).toString(), /href="#page-top">Up</);
});
