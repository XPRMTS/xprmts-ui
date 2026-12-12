import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { runInNewContext } from "node:vm";
import { build } from "../scripts/lib/build.ts";
import { checkUses } from "../scripts/lib/uses.ts";
import { definePiece, html, render, type Piece } from "../src/core/index.ts";
import { mountButtons } from "../src/pieces/button/inside.ts";
import { buttonMarkup } from "../src/pieces/button/markup.ts";
import { mount as mountPanel } from "./fixtures/uses/panel/panel.ts";
import { piece as shelf } from "./fixtures/uses/shelf/piece.ts";
import { asRoot, FakeElement, openPage, type FakePage } from "./support/page.ts";

const out = join(mkdtempSync(join(tmpdir(), "xpui-uses-")), "dist");
before(() => build({ pieces: join(import.meta.dirname, "fixtures/uses"), out }));
after(() => rmSync(join(out, ".."), { recursive: true }));

let page: FakePage;
beforeEach(() => {
  page = openPage();
});

const piece = (name: string, uses?: readonly string[]): Piece =>
  definePiece({ name, title: name, version: "1.0.0", linkVersion: 1, files: { css: "", module: "" }, params: [], ...(uses && { uses }), markup: (root) => html`<i ${root}></i>` }) as Piece;

/** A panel with a knob in it, as their markup makes them: the knob has no mount hook. */
function panelWithKnob(): { panel: FakeElement; knob: FakeElement; presses: () => number } {
  const panel = page.add({ "data-xpui": "panel" });
  const knob = page.add({}, panel);
  panel.children[".xpui-knob"] = knob;
  return { panel, knob, presses: () => Number(knob.getAttribute("data-xpui-presses")) };
}
const click = (on: FakeElement): void => void on.dispatchEvent(new Event("click"));

test("a page gets the stylesheet of everything inside a piece once, in front of its own, and one script", () => {
  const paths = [...render(shelf, {}, "html", { base: "" }).matchAll(/(?:href|src)="([^"]+)"/g)].map(([, path]) => path!);
  assert.deepEqual(paths.slice(2), ["knob/xpui-knob.css", "panel/xpui-panel.css", "shelf/xpui-shelf.css", "shelf/xpui-shelf-classic.js"]);
  for (const path of paths) assert.ok(existsSync(join(out, path)), path);
});

test("one press is answered once, with the scripts of both pieces on the page", () => {
  const { panel, knob, presses } = panelWithKnob();
  const alone = page.add({ "data-xpui": "knob" });
  const all = [panel, knob, alone];
  const querySelectorAll = (selector: string): FakeElement[] => all.filter((element) => `[data-xpui="${element.getAttribute("data-xpui")}"]` === selector);
  const window = { document: { ...document, documentElement: page.html, readyState: "complete", querySelectorAll }, AbortController, MutationObserver, reportError: (error: unknown) => assert.fail(String(error)) };
  for (const name of ["knob", "panel", "knob"]) runInNewContext(readFileSync(join(out, name, `xpui-${name}-classic.js`), "utf8"), window);
  click(knob);
  click(alone);
  assert.deepEqual([presses(), alone.getAttribute("data-xpui-presses")], [1, "1"]);
});

test("what is inside ends with the piece around it, and comes back with it", () => {
  const { panel, knob, presses } = panelWithKnob();
  mountPanel(asRoot(panel)).destroy();
  click(knob);
  assert.equal(presses(), 0);
  mountPanel(asRoot(panel));
  click(knob);
  assert.equal(presses(), 1);
});

test("the library's own button goes the same way: no hook in its markup, and it lives as long as the signal", () => {
  assert.doesNotMatch(buttonMarkup({ label: "Cancel" }).toString(), /data-xpui="/);
  const layer = Object.assign(page.add(), { querySelectorAll: () => [], querySelector: () => null, cloneNode: () => undefined, append: () => {}, replaceChildren: () => {} });
  const children = { ".xpui-button__block": layer, ".xpui-button__slice": layer, ".xpui-button__words": layer };
  const button = Object.assign(page.add({ "data-xpui-state": "working" }), { ownerDocument: Object.assign(new EventTarget(), page.html.ownerDocument), matches: () => false });
  Object.assign(button.children, children);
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

test("a name that does not exist, a circle and a list that leaves one out fail with a plain message", () => {
  assert.throws(() => checkUses([piece("dialog", ["buton"])]), /"dialog" uses "buton", and there is no piece with that name/);
  assert.throws(() => checkUses([piece("a", ["b"]), piece("b", ["c"]), piece("c", ["a"])]), /a uses b uses c uses a: a piece cannot end up inside itself/);
  assert.throws(() => checkUses([piece("button"), piece("dialog", ["button"]), piece("sheet", ["dialog"])]), /"sheet" uses "dialog", and that uses "button": name "button" in front of "dialog"/);
  assert.doesNotThrow(() => checkUses([piece("button"), piece("dialog", ["button"]), piece("sheet", ["button", "dialog"])]));
  assert.throws(() => piece("a", ["a"]), /cannot contain itself/);
  assert.throws(() => piece("a", ["b", "b"]), /stands there twice/);
});
