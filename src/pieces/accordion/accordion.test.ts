import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage } from "../../../test/support/panels.ts";
import { attributes, normalizeValues, rootAttributes } from "../../core/index.ts";
import { mount } from "./accordion.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(single = false, initiallyOpen = false) {
  const page = fakePage();
  const values = normalizeValues(piece, { single });
  const root = page.read(piece.markup(attributes(rootAttributes(piece, values)), values).toString())[0]!;
  page.body.append(root);
  const rows = root.querySelectorAll("details");
  const first = rows[0]!;
  if (initiallyOpen) first.setAttribute("open", "");
  const copy = mount(asRoot(root));
  const use = () => first.toggleAttribute("open", true);
  const look = () => rows.map((row) => [
    row.hasAttribute("open"), row.querySelector("summary")!.getAttribute("aria-expanded"),
    asRoot(row).style.getPropertyValue("--xpui-opener-open"),
  ]);
  return { page, copy, rows, first, use, look };
}

test("the demo gives the questions back at any point", () => checkDemo(demo, open));

test("only the single preset groups the questions, and an answer can reopen mid-fold", () => {
  const grouped = open(true);
  assert.equal(grouped.rows.length, 3);
  assert.ok(grouped.rows.every(row => row.getAttribute("name") === "xpui-print-day"));
  grouped.copy.destroy();
  const { rows, first, page, use, look } = open(false, true);
  assert.ok(rows.every(row => !row.hasAttribute("name")));
  page.frames(60);
  assert.ok(first.hasAttribute("open"));
  assert.equal(look()[0]![2], "1");
  first.removeAttribute("open");
  page.frames(4);
  const part = Number(look()[0]![2]);
  assert.ok(part > 0 && part < 1);
  use();
  rows[1]!.setAttribute("open", "");
  page.frames(60);
  assert.deepEqual(look().slice(0, 2), [[true, "true", "1"], [true, "true", "1"]]);
});

test("held keys cannot toggle a new summary, Escape closes it and destroy leaves native details", () => {
  const { first, page, copy, use } = open();
  const summary = first.querySelector("summary")!;
  summary.tabIndex = 0; // the fake page only gives buttons and fields their native tab stop
  summary.focus();
  for (const key of ["Enter", " "]) assert.ok(page.press(key, { repeat: true }).defaultPrevented);
  use();
  page.press("Escape");
  assert.ok(!first.hasAttribute("open"));
  copy.destroy();
  use();
  page.frames(60);
  assert.equal(summary.getAttribute("aria-expanded"), null);
  assert.equal(summary.getAttribute("aria-controls"), null);
  assert.equal(page.waiting(), 0);
  assert.ok(mount(copy.root) !== copy);
});
