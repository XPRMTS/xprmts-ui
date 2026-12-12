import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeElement, openPage, type FakeDocument } from "../../../test/support/page.ts";
import { mountButtons } from "./inside.ts";
import { buttonMarkup } from "./markup.ts";

test("a button inside another piece has no hook in its markup, and lives as long as the signal", () => {
  assert.doesNotMatch(buttonMarkup({ label: "Cancel" }).toString(), /data-xpui="/);
  const page = openPage();
  // as much of a button as it needs to mount: a document that listens, two layers, and the words
  const own: FakeDocument = Object.assign(new EventTarget(), page.html.ownerDocument);
  const part = (): object => Object.assign(new FakeElement(own), { querySelectorAll: () => [], append() {}, replaceChildren() {}, cloneNode: () => undefined });
  const button = Object.assign(new FakeElement(own, { "data-xpui-state": "working" }, page.html), { matches: () => false });
  Object.assign(button.children, { ".xpui-button__block": part(), ".xpui-button__slice": part(), ".xpui-button__words": part() });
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
  assert.ok(!refused(), "and one that was taken down leaves the press to the browser");
});
