import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "../../../test/support/page.ts";
import { mountButtons } from "./inside.ts";
import { buttonMarkup } from "./markup.ts";

test("a button inside another piece has no hook in its markup, and lives as long as the signal", () => {
  assert.doesNotMatch(buttonMarkup({ label: "Cancel" }).toString(), /data-xpui="/);
  const page = openPage();
  const button = Object.assign(page.add({ "aria-busy": "true" }), { querySelectorAll: () => [] });
  const around = { querySelectorAll: () => [button] } as unknown as ParentNode;
  const life = new AbortController();
  const refused = (): boolean => {
    const press = new Event("click", { cancelable: true });
    button.dispatchEvent(press);
    return press.defaultPrevented;
  };
  mountButtons(around, life.signal);
  assert.ok(refused(), "a mounted button that is working refuses the press");
  life.abort();
  assert.ok(!refused());
});
