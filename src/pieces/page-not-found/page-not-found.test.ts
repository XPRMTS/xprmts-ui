import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, html, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { findPage, shorten, steps } from "./address.ts";
import { demo } from "./demo.ts";
import { prefix } from "./markup.ts";
import { mount } from "./page-not-found.ts";
import { pageNotFoundInside, piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const bad = "/orders/invioces/march";
const good = "/orders/invoices/march";

function open({ example = false, still = false, address = bad } = {}) {
  const page = fakePage();
  const values = normalizeValues(piece, {});
  const attrs = attributes(rootAttributes(piece, values));
  const markup = example ? piece.markup(attrs, values as never) : html`<section ${attrs}>${pageNotFoundInside(address, [good])}</section>`;
  const [root] = page.read(String(markup)) as [Item];
  page.body.append(root);
  const visits: string[] = [];
  Object.assign(page.window, { location: { assign: (path: string) => visits.push(path) } });
  if (still) root.setAttribute("data-xpui-motion", "reduced");
  const copy = mount(asRoot(root));
  const link = root.querySelector(`.${prefix}suggest`)!;
  const faces = () => [...root.querySelectorAll(`.${prefix}glyph`)].filter((one) => ["first", "second"].includes(one.getAttribute("data-xpui-kind")!)).slice(0, 2);
  const angles = () => faces().map((one) => parseFloat(/rotate\((.+)deg/.exec((one.style as CSSStyleDeclaration).transform)?.[1] ?? "NaN"));
  const click = (more = {}) => link.dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), more));
  const part = (name: string) => root.querySelector(`.${prefix}${name}`)!;
  return { part, look: () => [...angles(), link.getAttribute("href")], page, root, copy, visits, link, angles, click };
}

test("only a real sibling can repair the first broken part, with the fewest steps, and the address is always text", () => {
  const found = findPage(bad + "?id=1#top", ["/other/invioces/march", "/orders/invoices/april", good]);
  assert.deepEqual([found.loose, found.correction, found.href], [1, "invoices", good]);
  const far = findPage("/orders/elsewhere/march", [good]);
  assert.deepEqual([far.correction, far.href, far.label], ["", "/", "Go to the start page"]);
  assert.equal(findPage("/searh", ["//search", "javascript:search"]).href, "/");
  assert.equal(findPage("/caf%C3%A9/%ZZ", ["/café/tea"]).loose, 1);
  const way = (a: string, b: string) => steps(a, b)?.all.filter(([kind]) => kind !== "stay").flat().join(" ");
  assert.equal(way("invioces", "invoices"), "trade i trade o");
  assert.equal(way("aprl", "april"), "in i");
  assert.equal(way("marsh", "march"), "out s in c");
  assert.equal(way("orderss", "orders"), "out s");
  assert.equal(way("orders", "invoices"), undefined);
  assert.equal(shorten("abcdef" + "x".repeat(500) + "uvwxyz"), "abcdef…uvwxyz");
  const output = String(pageNotFoundInside("/%3Cimg%3E/%E2%98%83", []));
  assert.ok(output.includes("&lt;img&gt;") && output.includes("☃") && !output.includes("<img"));
});

test("the two wrong letters swing and come to rest, lift half way, and one visit follows when the word is whole", () => {
  const { page, visits, link, angles, click } = open();
  page.frames(6);
  assert.ok(angles()[0]! > 8 && angles()[1]! > 10);
  page.frames(240);
  assert.deepEqual([...angles(), page.waiting()], [8, 10, 0]);
  page.pointer("pointerenter", link);
  page.frames(120);
  assert.deepEqual([...angles(), page.waiting()], [4, 5, 0]);
  assert.ok(click({ ctrlKey: true }) && click({ metaKey: true }));
  assert.equal(page.waiting(), 0);
  assert.equal(click(), false);
  page.frames(6);
  assert.equal(visits.length, 0);
  click();
  page.frames(60);
  assert.deepEqual([...angles().map(Math.abs), ...visits, page.waiting()], [0, 0, good, 0]);

  const still = open({ still: true });
  assert.deepEqual([...still.angles(), still.click(), still.page.waiting()], [8, 10, true, 0]);
  assert.equal(open({ address: "/orders/elsewhere/march" }).click(), true); // the start page opens as any link does
  const gone = open();
  gone.click();
  gone.copy.destroy();
  gone.page.frames(60);
  assert.equal(gone.visits.length, 0);
});

test("the example never navigates, stays right under the keyboard and comes loose again", async () => {
  const { page, link, visits, angles, click, copy, root, part } = open({ example: true });
  page.press("Tab");
  assert.ok(page.active === link);
  page.press("Enter");
  page.frames(90);
  assert.deepEqual([...angles().map(Math.abs), visits.length, page.waiting()], [0, 0, 0, 0]);
  assert.deepEqual([link.getAttribute("aria-label"), part("before").getAttribute("aria-hidden"), part("after").getAttribute("aria-hidden")], ["Open invoices", "true", "false"]);
  mock.timers.tick(9000); // as long as the keyboard is on it
  page.frames(120);
  assert.deepEqual([...angles().map(Math.abs), page.waiting()], [0, 0, 0]);
  page.press("Tab");
  mock.timers.tick(2500);
  page.frames(240);
  assert.deepEqual([...angles(), page.waiting(), link.getAttribute("aria-label")], [8, 10, 0, "Did you mean invoices?"]);
  click();
  page.frames(90);
  click(); // it only pretends to open, so the next press begins again
  page.frames(240);
  assert.deepEqual([...angles(), visits.length, link.getAttribute("aria-label")], [8, 10, 0, "Did you mean invoices?"]);
  const still = open({ example: true, still: true });
  still.click();
  assert.deepEqual([...still.angles().map(Math.abs), still.link.getAttribute("aria-label")], [0, 0, "Open invoices"]);
  still.click();
  assert.deepEqual([...still.angles(), still.link.getAttribute("aria-label"), still.page.waiting()], [8, 10, "Did you mean invoices?", 0]);
  copy.set("/orders/%3Csvg%3E/march", [good]);
  assert.ok(root.textContent!.includes("<svg>") && link.getAttribute("href") === "/");
  await checkDemo(demo, () => open({ example: true }));
});
