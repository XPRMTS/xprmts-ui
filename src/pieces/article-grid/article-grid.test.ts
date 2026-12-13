import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues, rootAttributes } from "../../core/index.ts";
import { mount } from "./article-grid.ts";
import { demo } from "./demo.ts";
import { articlesMarkup, samples } from "./markup.ts";
import { piece } from "./piece.ts";

function example(settings: Record<string, unknown> = {}) {
  const page = fakePage();
  const values = normalizeValues(piece, settings);
  const markup = piece.markup(attributes(rootAttributes(piece, values)), values);
  const [root] = page.read(String(markup)) as [Item];
  page.body.append(root);
  return { page, root };
}

test("newest first, with one picture, two seconds on the page and only briefs after the lead on a card", () => {
  const page = fakePage();
  const shuffled = [4, 2, 0, 5, 1, 3].map(i => ({ ...samples[i]!, picture: samples[0]!.picture! }));
  const list = page.read(String(articlesMarkup(shuffled, { level: 4 })))[0]!;
  const steps = (inList: Item) => inList.querySelectorAll(".xpui-article-grid__item").map(item => item.getAttribute("data-step"));
  assert.deepEqual(steps(list), ["1", "2", "2", "3", "3", "3"]);
  assert.deepEqual(list.querySelectorAll("time").map(time => time.getAttribute("datetime")), samples.map(article => article.date));
  assert.equal(list.querySelector("time")!.textContent, "Dec 10, 2026");
  assert.equal(list.querySelectorAll("h4").length, 6);
  assert.equal(list.querySelectorAll(".xpui-card__plate").length, 1);
  assert.ok(list.children[0]!.querySelector(".xpui-card__plate"));
  const { root } = example(piece.presets!.find(p => p.id === "card")!.values);
  assert.equal(root.getAttribute("data-xpui-form"), "card");
  assert.deepEqual(steps(root), ["1", "3", "3"]);
  const tied = page.read(String(articlesMarkup([samples[1]!, { ...samples[0]!, date: samples[1]!.date }])))[0]!;
  assert.deepEqual(tied.querySelectorAll("a").map(link => link.textContent), [samples[1]!.title, samples[0]!.title]);
});

test("compact: the lead shows its picture and title only, the briefs are date rows, one stop each, newest first", () => {
  const page = fakePage();
  const shuffled = [2, 0, 1].map(i => ({ ...samples[i]!, picture: samples[0]!.picture! }));
  const list = page.read(String(articlesMarkup(shuffled, { compact: true, level: 4 })))[0]!;
  const items = list.querySelectorAll(".xpui-article-grid__item");
  assert.deepEqual(items.map(item => item.getAttribute("data-step")), ["1", "3", "3"]);
  assert.deepEqual(list.querySelectorAll("time").map(time => time.getAttribute("datetime")), [0, 1, 2].map(i => samples[i]!.date));
  // the lead: a Card with its picture and its headline, and none of the body text
  const [lead, ...briefs] = items as [Item, ...Item[]];
  assert.ok(lead.querySelector(".xpui-card"));
  assert.ok(lead.querySelector(".xpui-card__plate"));
  assert.equal(lead.querySelector(".xpui-card__title")!.textContent, samples[0]!.title);
  assert.equal(list.querySelectorAll(".xpui-card__text").length, 0);
  for (const { text } of samples.slice(0, 3)) assert.ok(!String(list.outer).includes(text));
  // the briefs: the dateline and one linked title, not Cards
  for (const [i, brief] of briefs.entries()) {
    const article = samples[i + 1]!;
    assert.equal(brief.querySelectorAll(".xpui-card").length, 0);
    assert.equal(brief.querySelectorAll(".xpui-card__plate").length, 0);
    assert.equal(brief.querySelectorAll("time").length, 1);
    const heading = brief.querySelector("h4")!;
    assert.equal(heading.querySelectorAll("a").length, 1);
    assert.equal(heading.querySelector("a")!.textContent, article.title);
    assert.equal(heading.querySelector("a")!.getAttribute("href"), article.href);
    assert.ok(heading.getAttribute("class")!.includes("xpui-card__title"));
  }
  // one stop per article, newest first: every link in the list is a title
  assert.deepEqual(list.querySelectorAll("a").map(link => link.textContent), [0, 1, 2].map(i => samples[i]!.title));
  assert.equal(list.querySelectorAll("button").length, 0);
});

test("a brief's title may shrink to its column, so a long word or address wraps inside it", () => {
  // no layout in these tests: a grid item has min-width auto, and a brief that keeps it pushes the page sideways
  const css = readFileSync(new URL("./article-grid.css", import.meta.url), "utf8");
  const rule = /\.xpui-article-grid__brief\s*\{([^}]*)\}/.exec(css);
  assert.ok(rule, "the brief has a rule");
  assert.match(rule[1]!, /min-inline-size:\s*0\b/);
});

test("the page form still gives every article its Card with its text", () => {
  const page = fakePage();
  const list = page.read(String(articlesMarkup(samples.slice(0, 4))))[0]!;
  assert.equal(list.querySelectorAll(".xpui-card").length, 4);
  assert.equal(list.querySelectorAll(".xpui-card__text").length, 4);
});

test("page words stay text, impossible dates throw and an empty list leaves no markup", () => {
  const article = { ...samples[1]!, title: "<b>Paper</b>", text: "Black & white" };
  const markup = String(articlesMarkup([article]));
  assert.match(markup, /&lt;b&gt;Paper&lt;\/b&gt;/);
  assert.match(markup, /Black &amp; white/);
  for (const date of ["2026-02-29", "2026-13-01", "12/03/2026"]) {
    assert.throws(() => articlesMarkup([{ ...article, date }]), RangeError);
  }
  assert.equal(String(articlesMarkup([])), "");
});

test("every card responds until the grid is destroyed and the grid does no work at rest", t => {
  const { page, root } = example();
  const cards = root.querySelectorAll(".xpui-card");
  assert.equal(cards.length, 6);
  const written = root.outer;
  const timers = t.mock.method(globalThis, "setTimeout");
  const copy = mount(asRoot(root));
  assert.deepEqual([page.waiting(), page.watching.size, timers.mock.callCount()], [0, 0, 0]);
  const point = () => {
    for (const card of cards) page.pointer("pointerenter", card, { buttons: 0 });
    return cards.filter(card => card.hasAttribute("data-xpui-near")).length;
  };
  assert.equal(point(), 6);
  copy.destroy();
  page.frames(2);
  assert.equal(root.outer, written);
  assert.equal(point(), 0);
  assert.equal(page.waiting(), 0);
  const next = mount(asRoot(root));
  assert.equal(point(), 6);
  next.destroy();
});

test("the sample articles need no demo actions", async () => {
  await checkDemo(demo, () => {
    const { page, root } = example();
    const copy = mount(asRoot(root));
    return { page, copy, look: () => root.outer };
  });
});
