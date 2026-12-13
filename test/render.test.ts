import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { addTarget, attributes, decode, html, listTargets, normalizeValues, render, rootAttributes, type Piece } from "../src/core/index.ts";
import { piece as lamp } from "./fixtures/pieces/lamp/piece.ts";

const tuned = { look: "studio", accent: "teal", display: "credits", size: 300, side: "above", marks: true, brightness: 0.5, spring: { stiffness: 200, zeta: 1 }, press: "cine" } as const;

test("css: every CSS value of the piece, with the link that made it", () => {
  assert.equal(
    render(lamp, { size: 300, glow: "#ff5a1f" }, "css"),
    `/* lamp 1.0.0 | v=1&size=300&glow=ff5a1f */
.xpui-lamp {
  --xpui-lamp-size: 300px;
  --xpui-lamp-glow: #ff5a1f;
  --xpui-lamp-press: var(--xpui-ease-out);
}
`,
  );
});

test("html: the links, and a root that says only what was changed", () => {
  assert.equal(
    render(lamp, tuned, "html", { base: "/assets/ui/1.0.0/" }),
    `<link rel="stylesheet" href="/assets/ui/1.0.0/fonts/xpui-fonts.css">
<link rel="stylesheet" href="/assets/ui/1.0.0/tokens/xpui-tokens.css">
<link rel="stylesheet" href="/assets/ui/1.0.0/lamp/xpui-lamp.css">
<script src="/assets/ui/1.0.0/lamp/xpui-lamp-classic.js" defer></script>

<section class="xpui-lamp" data-xpui="lamp" data-xpui-look="studio" data-xpui-accent="teal" data-xpui-display="credits" data-xpui-side="above" data-xpui-marks="true" data-xpui-brightness="0.5" data-xpui-spring="200/1" style="--xpui-lamp-size: 300px; --xpui-lamp-press: var(--xpui-ease-cine)">
  <h2 class="xpui-lamp__title">Leave a light on.</h2>
  <button class="xpui-lamp__button" type="button" aria-pressed="false">Light it</button>
</section>
`,
  );
});

test("html: a head line goes first, before any stylesheet, as it was written; a piece without one has none", () => {
  const head = `(function(h){var c;if(c!=="a"&&c!=="b")c="x";h.setAttribute("data-x",c)})(document.documentElement)`;
  const withHead = { ...lamp, head } as Piece;
  const page = render(withHead, {}, "html");
  assert.ok(page.startsWith(`<script>${head}</script>\n<link rel="stylesheet"`), page.slice(0, 160));
  assert.equal(page.indexOf("<script>"), 0);
  assert.ok(page.indexOf("</script>") < page.indexOf("<link"));
  assert.equal(page.split("<script>").length, 2, "one inline script, not one more");
  assert.equal(page.slice(`<script>${head}</script>\n`.length), render(lamp, {}, "html"), "after it the page is the page it was");
  assert.equal(render(lamp, {}, "html").includes("<script>"), false);
  assert.ok(render(lamp, {}, "html").startsWith(`<link rel="stylesheet"`));
  assert.equal(render(withHead, {}, "css"), render(lamp, {}, "css"), "the other targets do not carry it");
});

test("html: a piece made without definePiece cannot put markup in front of the page through its head line", () => {
  for (const head of [`a()</script><img src=x onerror=alert(1)>`, `a()\nb()`, "", "x".repeat(321)]) {
    assert.throws(() => render({ ...lamp, head } as Piece, {}, "html"), /head: /, JSON.stringify(head).slice(0, 40));
  }
});

/** The names of the pieces whose head line an outer piece does not carry, as `outer needs inner`. */
function lostHeads(pieces: readonly Piece[]): string[] {
  const byName = new Map(pieces.map((piece) => [piece.name, piece]));
  return pieces.flatMap((outer) =>
    (outer.uses ?? []).flatMap((name) => {
      const line = byName.get(name)?.head;
      return line === undefined || outer.head?.includes(line) ? [] : [`${outer.name} needs ${name}`];
    }),
  );
}

test("an outer piece carries the head line of every piece it uses, so that nesting one can't lose it", async () => {
  const folder = join(import.meta.dirname, "../src/pieces");
  const all = await Promise.all(
    readdirSync(folder)
      .filter((name) => existsSync(join(folder, name, "piece.ts")))
      .map(async (name) => ((await import(join(folder, name, "piece.ts"))) as { piece: Piece }).piece),
  );
  assert.ok(all.some(({ head }) => head !== undefined), "the motion switch has one");
  assert.deepEqual(lostHeads(all), []);

  const inner = { ...lamp, name: "inner", head: "a()" } as Piece;
  assert.deepEqual(lostHeads([inner, { ...lamp, name: "outer", uses: ["inner"] } as Piece]), ["outer needs inner"]);
  assert.deepEqual(lostHeads([inner, { ...lamp, name: "outer", uses: ["inner"], head: "b();a()" } as Piece]), []);
  assert.deepEqual(lostHeads([{ ...lamp, name: "outer", uses: ["inner"] } as Piece, { ...lamp, name: "inner" } as Piece]), [], "an inner piece with no line asks for none");
});

test("a piece on its defaults names no look, so it takes on the one around it", () => {
  assert.deepEqual(rootAttributes(lamp, normalizeValues(lamp, {})), { class: "xpui-lamp", "data-xpui": "lamp" });
  // and one that asks for the library's own look keeps it, wherever it lands
  assert.equal(rootAttributes(lamp, normalizeValues(lamp, { look: "library" }))["data-xpui-look"], "library");
});

test("rendering is pure, and unsafe values never reach it", () => {
  const before = structuredClone(tuned);
  assert.equal(render(lamp, tuned, "html"), render(lamp, tuned, "html"));
  assert.deepEqual(tuned, before);

  const hostile = { glow: `red"><script>alert(1)</script>`, side: `"><img src=x onerror=alert(1)>`, size: "1px;}*{display:none", look: "</style>" };
  for (const { id } of listTargets()) assert.equal(render(lamp, hostile, id), render(lamp, {}, id));
  const link = `?glow=${encodeURIComponent(hostile.glow)}&side=${encodeURIComponent(hostile.side)}`;
  assert.equal(render(lamp, decode(lamp, link), "html"), render(lamp, {}, "html"));
});

test("a spring that drives CSS writes its curve and its time, and the time answers to stillness", () => {
  const sprung = { ...lamp, params: lamp.params.map((param) => (param.id === "spring" ? { ...param, drives: { css: "--xpui-lamp-rise" } } : param)) } as Piece;
  const css = render(sprung, {}, "css");
  assert.match(css, /--xpui-lamp-rise: linear\(0, [^;]+, 1\);/);
  assert.match(css, /--xpui-lamp-rise-duration: max\(0\.01ms, 433ms \* var\(--xpui-motion\)\);/);
});

test("targets can be added from outside, once", () => {
  const target = { id: "name", title: "Name", language: "text", render: (piece: Piece): string => piece.title };
  addTarget(target);
  assert.equal(render(lamp, {}, "name"), "Lamp");
  assert.throws(() => addTarget(target), /already exists/);
  assert.throws(() => render(lamp, {}, "pdf"), /no target "pdf"/);
});

test("html escapes what is put into it, and trusts only its own kind", () => {
  const unsafe = `"><b>'&`;
  assert.equal(html`<p title="${unsafe}">${unsafe}</p>`.toString(), `<p title="&quot;&gt;&lt;b&gt;&#39;&amp;">&quot;&gt;&lt;b&gt;&#39;&amp;</p>`);
  assert.equal(html`<ul>${[1, 2].map((n) => html`<li>${n}</li>`)}</ul>`.toString(), "<ul><li>1</li><li>2</li></ul>");
  assert.equal(attributes({ title: unsafe }).toString(), `title="&quot;&gt;&lt;b&gt;&#39;&amp;"`);
  assert.equal(html`<p data-x="a>b" title="${"a b"}" ${attributes({ lang: "en" })}>${"x"}</p>`.toString(), `<p data-x="a>b" title="a b" lang="en">x</p>`);
  assert.equal(html`<p>2 + 2 = ${4}, 1 < ${2}</p>`.toString(), "<p>2 + 2 = 4, 1 < 2</p>");
});

test("html escapes the plain strings of a list, however deep", () => {
  const unsafe = "<img onerror>";
  assert.equal(html`<p>${[unsafe, html`<b>${1}</b>`, 2, [unsafe]]}</p>`.toString(), "<p>&lt;img onerror&gt;<b>1</b>2&lt;img onerror&gt;</p>");
  assert.equal(html`<p title="${['"', "a"]}"></p>`.toString(), '<p title="&quot;a"></p>');
});

test("html takes a tag's name in parts, and an attribute that is there or not", () => {
  assert.equal(html`<h${2} class="${"x"}">${"a"}</h${2}>`.toString(), '<h2 class="x">a</h2>');
  assert.equal(html`<${"ol"}><li>${1}</li></${"ol"}>`.toString(), "<ol><li>1</li></ol>");
  const details = (open: boolean): string => html`<details ${open ? html`open` : ""}>${"x"}</details>`.toString();
  assert.equal(details(true), "<details open>x</details>");
  assert.equal(details(false), "<details >x</details>");
  assert.equal(html`<a ${[attributes({ href: "/a" }), html`download`, ""]}>${"x"}</a>`.toString(), '<a href="/a" download >x</a>');
});

test("html refuses a value that stands loose inside a tag, and says what to write instead", () => {
  const unsafe = "x onclick=alert(1)";
  const refused = [
    () => html`<p title=${unsafe}>x</p>`,
    () => html`<p title=${html`a`}>x</p>`,
    () => html`<p title=${""} class="x">x</p>`, // the next attribute would become its value
    () => html`<p ${unsafe}>x</p>`,
    () => html`<p ${"hidden"}>x</p>`,
    () => html`<p ${[attributes({ lang: "en" }), unsafe]}>x</p>`,
    () => html`<p data-x="a>b" title=${unsafe}>x</p>`,
    () => html`<h${unsafe}>x</h1>`,
    () => html`<${unsafe}>x</p>`,
    // quotes and tags in a comment are only words, and a value in it changes nothing
    () => html`<!-- a <b title=" --><p ${unsafe}>x</p>`,
    () => html`<!-- ${"it's"} <b title=" --><p ${unsafe}>x</p>`,
    () => html`<!--><p ${unsafe}>x</p>`,
    // a browser reads "<y" as the start of a tag, so what follows would be its attributes
    () => html`<p>x<y, ${unsafe}</p>`,
  ];
  for (const write of refused) assert.throws(write, /Put it in quotes, or make it with html or attributes\(\)\. .+ &lt;$/, String(write));
  assert.equal(html`<!-- <b title=" ${"-->"} --><p title="${"a"}">${"b"}</p>`.toString(), '<!-- <b title=" --&gt; --><p title="a">b</p>');
  assert.equal(html`<p>x &lt; y, ${"x<y"}, 1 < ${2}</p>`.toString(), "<p>x &lt; y, x&lt;y, 1 < 2</p>");
});
