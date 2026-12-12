import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { asRoot, openPage, type FakePage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { piece } from "./piece.ts";
import { mount } from "./text-link.ts";

let page: FakePage;
beforeEach(() => {
  page = openPage();
});

const markup = (leads: "here" | "away"): string => render(piece, { leads }, "html");
const arrow = (text: string): string => text.match(/<path d="([^"]+)"/)![1]!;
/** What a screen reader gets: all the text that is not inside the hidden drawing. */
const name = (text: string): string => text.match(/<a [\s\S]*<\/a>/)![0].replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "");

test("staying and leaving have another arrow and another name", () => {
  assert.notEqual(arrow(markup("here")), arrow(markup("away")));
  assert.match(name(markup("away")), /leaves this site$/);
  assert.match(name(markup("here")), /on this site$/);
});

test("the drawing is hidden from a screen reader, and the arrow cannot fall to the next line alone", () => {
  assert.match(markup("here"), /<\/span>\u2060<svg[^>]*aria-hidden="true"/);
});

test("the quiet arrow and the lit one are the same stroke", () => {
  const [quiet, lit] = [...markup("away").matchAll(/<path d="([^"]+)"/g)].map(([, d]) => d);
  assert.equal(quiet, lit);
});

test("it is a link with a place to go, without any script", () => {
  assert.match(markup("here"), /<a class="xpui-text-link"[^>]* href="#/);
  assert.match(markup("away"), /<a class="xpui-text-link"[^>]* href="https:/);
});

test("mounting twice is mounting once, and destroy ends it", () => {
  const root = page.add();
  const copy = mount(asRoot(root));
  assert.equal(mount(asRoot(root)), copy);
  copy.destroy();
  assert.notEqual(mount(asRoot(root)), copy);
  assert.equal(page.waiting(), 0);
});
