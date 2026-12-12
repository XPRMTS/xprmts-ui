import assert from "node:assert/strict";
import { test } from "node:test";
import { needsAttention } from "../src/core/signs.ts";

test("the sign is hidden from a screen reader, takes the colour of the words, and brings its own size and corner", () => {
  const sign = needsAttention().toString();
  assert.match(sign, /^<svg class="xpui-sign" [^>]*fill="currentColor" aria-hidden="true"/);
  assert.match(sign, /fill-rule="evenodd"/);
  assert.match(sign, /var\(--xpui-radius\) \/ 3/);
  assert.doesNotMatch(sign, /#[0-9a-f]{3}|\bid=/i, "no colour of its own, and nothing that clashes when it is there twice");
});
