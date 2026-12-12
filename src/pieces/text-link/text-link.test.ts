import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { asRoot, openPage, type FakePage } from "../../../test/support/page.ts";
import { html, render } from "../../core/index.ts";
import { linesOf, nearestLine } from "./lines.ts";
import { textLinkMarkup } from "./markup.ts";
import { createMovement, type Cut, type Movement } from "./movement.ts";
import { piece } from "./piece.ts";
import { mount } from "./text-link.ts";

let page: FakePage;
beforeEach(() => {
  page = openPage();
  // the pointer helper listens on the page itself
  Object.assign(page.html.ownerDocument, { addEventListener: () => {} });
});

const markup = (values: Record<string, string>): string => render(piece, values, "html");
/** What a screen reader gets: all the text that is not inside the hidden drawing. */
const name = (text: string): string => text.match(/<a [\s\S]*<\/a>/)![0].replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "").replace("&NoBreak;", "");

const TALL = 24;
const BESIDE = 4;

interface Watched extends Movement {
  readonly cuts: readonly (Cut | undefined)[];
  /** How often it was told that every line is whole. */
  readonly rests: number;
}

/** A link over lines of these widths, with nothing but numbers behind it. */
function link(widths: readonly number[], { reduced = false, toLeft = false } = {}): Watched {
  const told = { cuts: [] as readonly (Cut | undefined)[], rests: 0 };
  const movement = createMovement(
    { root: asRoot(page.add()), motion: { reduced, onChange: () => {} }, signal: new AbortController().signal },
    () => ({ widths, tall: TALL, beside: BESIDE, toLeft }),
    (cuts) => void (told.cuts = cuts),
    () => void told.rests++,
  );
  return Object.assign(Object.create(told) as typeof told, movement);
}

const near = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 0.1, `${a} is not ${b}`);
function isBlock(cut: Cut | undefined, width: number): void {
  assert.ok(cut);
  near(cut.tall, TALL);
  near(cut.from, -BESIDE);
  near(cut.to, width + BESIDE);
}

test("it is a link with a place to go, without any script, and only leaving the site is said", () => {
  assert.match(markup({}), /<a class="xpui-text-link"[^>]* href="#/);
  assert.equal(name(markup({})), "change the address");
  assert.match(markup({ leads: "away" }), /<a [^>]* href="https:/);
  assert.match(name(markup({ leads: "away" })), /, leaves this site$/);
});

test("the arrow is hidden from a screen reader and cannot fall to a line of its own", () => {
  assert.match(markup({ place: "alone" }), /<\/span>&NoBreak;<svg[^>]*aria-hidden="true"/);
});

test("the words may hold other elements", () => {
  const words = html`read <code>a &lt; b</code>`;
  assert.match(textLinkMarkup(html`class="xpui-text-link"`, { words, href: "#", leads: "here" }).toString(), /__words">read <code>a &lt; b<\/code><\/span>/);
});

test("one box for each line, also where the words run both ways or are broken early", () => {
  const box = (left: number, right: number, top: number) => ({ left, right, top, bottom: top + 20 });
  const lines = linesOf([box(90, 90, 0), box(60, 100, 0), box(10, 60, 1), box(0, 80, 27)]);
  assert.deepEqual(lines.map(({ left, right }) => [left, right]), [[10, 100], [0, 80]]);
  assert.equal(nearestLine(lines, 5), 0);
  assert.equal(nearestLine(lines, 24.5), 1);
  assert.equal(nearestLine(lines, 400), 1);
});

test("a pointer parts the line it is on and no other, and a piece stands up there", () => {
  const it = link([200, 150, 60]);
  it.near({ line: 1, x: 80 });
  page.frames(60);
  assert.deepEqual([it.cuts[0], it.cuts[2]], [undefined, undefined]);
  assert.deepEqual(it.cuts[1], { from: 71, to: 89, tall: 5, gap: 3 });
  it.near({ line: 1, x: 2 }); // and it never goes past the end of the words
  page.frames(60);
  assert.equal(it.cuts[1]!.from, 0);
});

test("going to another line, it lies down on the first and stands up on the next: there are never two", () => {
  const it = link([200, 150]);
  it.near({ line: 0, x: 80 });
  page.frames(60);
  it.near({ line: 1, x: 80 });
  for (let i = 0; i < 60; i++) {
    page.frames(1);
    assert.ok(it.cuts.filter(Boolean).length <= 1);
  }
  assert.equal(it.cuts[0], undefined);
  near(it.cuts[1]!.tall, 5);
});

test("a press opens from the finger on its line, and the others rise over their whole width with it", () => {
  const it = link([200, 150, 60]);
  it.press({ line: 1, x: 80 });
  page.frames(3);
  const [first, pressed, last] = it.cuts;
  assert.ok(pressed!.from > 10 && pressed!.to < 140, "it is still opening");
  assert.deepEqual([first!.from, first!.to, last!.to], [-BESIDE, 200 + BESIDE, 60 + BESIDE]);
  page.frames(60);
  [200, 150, 60].forEach((width, line) => isBlock(it.cuts[line], width));
  assert.equal(page.waiting(), 0, "nothing runs while it is held");
});

test("let go, all run off at the end of their own line, and are gone in a quarter of a second", () => {
  for (const toLeft of [false, true]) {
    const it = link([200, 150], { toLeft });
    it.press({ line: 0, x: 80 });
    page.frames(60);
    it.release(true);
    page.frames(6);
    for (const [line, width] of [200, 150].entries()) {
      const { from, to } = it.cuts[line]!;
      if (toLeft) assert.ok(to < width && from === -BESIDE);
      else assert.ok(from > 0 && Math.abs(to - width - BESIDE) < 0.01);
    }
    page.frames(11);
    assert.deepEqual(it.cuts, [undefined, undefined]);
    page.frames(60);
    assert.ok(it.rests > 0);
    assert.equal(page.waiting(), 0);
  }
});

test("a short tap is seen to land: the block stands before it runs off, and only then", () => {
  const it = link([200, 150]);
  it.press({ line: 0, x: 80 });
  page.frames(1);
  it.release(true);
  let widest = 0;
  let frames = 0;
  for (; it.cuts.some(Boolean) && frames < 60; frames++) {
    page.frames(1);
    widest = Math.max(widest, (it.cuts[0]?.tall ?? 0) > 0.9 * TALL ? it.cuts[0]!.to - it.cuts[0]!.from : 0);
  }
  assert.ok(widest > 0.9 * 200);
  assert.ok(frames * 16 < 480);
});

test("a short touch that turns into a scroll shows no more than it already did", () => {
  const it = link([200]);
  it.press({ line: 0, x: 80 });
  page.frames(2);
  const { tall } = it.cuts[0]!;
  it.release(false);
  page.frames(4);
  assert.ok((it.cuts[0]?.tall ?? 0) < tall + 4);
});

test("slid off or scrolled away, they sink where they stand and nothing runs to the end", () => {
  const it = link([200, 150]);
  it.press({ line: 0, x: 80 });
  page.frames(60);
  it.release(false);
  page.frames(4);
  for (const [line, width] of [200, 150].entries()) {
    const { from, to, tall } = it.cuts[line]!;
    assert.ok(tall > 1 && tall < TALL);
    near(from, -BESIDE);
    near(to, width + BESIDE);
  }
  page.frames(80);
  assert.deepEqual(it.cuts, [undefined, undefined]);
  assert.ok(it.rests > 0);
});

test("pressed again while it runs off, it turns round from where it is", () => {
  const it = link([200]);
  it.press({ line: 0, x: 80 });
  page.frames(60);
  it.release(true);
  page.frames(5);
  const before = it.cuts[0]!;
  it.press({ line: 0, x: 80 });
  page.frames(1);
  assert.ok(Math.abs(it.cuts[0]!.from - before.from) < 30, "no jump");
  page.frames(60);
  isBlock(it.cuts[0], 200);
});

test("let go with the pointer still on it, the piece stands up again under it", () => {
  const it = link([200]);
  it.near({ line: 0, x: 80 });
  it.press({ line: 0, x: 80 });
  page.frames(60);
  it.release(true);
  page.frames(80);
  near(it.cuts[0]!.tall, 5);
  near(it.cuts[0]!.from, 71);
});

test("less movement: the blocks are there at once and gone at once", () => {
  const it = link([200, 150], { reduced: true });
  it.press({ line: 1, x: 80 });
  isBlock(it.cuts[0], 200);
  isBlock(it.cuts[1], 150);
  it.release(true);
  assert.deepEqual(it.cuts, [undefined, undefined]);
  assert.equal(page.waiting(), 0);
});

test("mounting twice is mounting once, and destroy ends it", () => {
  const root = page.add();
  const copy = mount(asRoot(root));
  assert.equal(mount(asRoot(root)), copy);
  assert.equal(root.getAttribute("data-xpui-state"), "rest");
  copy.destroy();
  assert.equal(root.getAttribute("data-xpui-state"), null);
  assert.notEqual(mount(asRoot(root)), copy);
  assert.equal(page.waiting(), 0);
});
