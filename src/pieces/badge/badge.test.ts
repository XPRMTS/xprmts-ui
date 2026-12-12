import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { readCss } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakePage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { mount } from "./badge.ts";
import { demo } from "./demo.ts";
import { badgeMarkup, badgeStates } from "./markup.ts";
import { piece } from "./piece.ts";

let page: FakePage;
beforeEach(() => {
  page = openPage();
});
afterEach(() => mock.timers.reset());

const { archived: _, ...states } = badgeStates;

/** The little of a page that a badge asks for: spans that can be added and found, and have a width. */
class Part extends FakeElement {
  className = "";
  readonly parts: Part[] = [];
  readonly offsetWidth = 60;

  get ariaHidden(): string | null {
    return this.getAttribute("aria-hidden");
  }
  set ariaHidden(value: string | null) {
    if (value !== null) this.setAttribute("aria-hidden", value);
  }
  querySelectorAll(selector: string): Part[] {
    return this.parts.flatMap((part) => [...(`.${part.className}` === selector ? [part] : []), ...part.querySelectorAll(selector)]);
  }
  override querySelector(selector: string): Part | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  append(part: Part): void {
    this.parts.push(part);
    part.remove = () => void this.parts.splice(this.parts.indexOf(part), 1);
  }
  remove(): void {}
  matches(): boolean {
    return false;
  }
}

/** The badge as its markup makes it, in that state. */
function badge(state: keyof typeof states): { root: Part; one: Part; words: Part[]; blades(): number; shown(): string[]; css(name: string): number } {
  const part = (className: string, into?: Part): Part => {
    const made = Object.assign(new Part(page.html.ownerDocument), { className, parent: into ?? page.html });
    const style = made.style as unknown as Record<string, unknown>;
    style["getPropertyValue"] = (name: string) => made.style.properties.get(name) ?? "";
    into?.append(made);
    return made;
  };
  Object.assign(page.html.ownerDocument, { createElement: () => part("") });
  const root = part("xpui-badge");
  const one = part("xpui-badge__one", root);
  const room = part("xpui-badge__words", one);
  const text = badgeMarkup(state, states).toString();
  const read = (tag: string, into: Part): void => {
    for (const [, name, value] of tag.matchAll(/([\w-]+)="([^"]*)"/g)) if (name !== "class" && name !== "style") into.setAttribute(name!, value!);
  };
  read(text.match(/^<span [^>]*>/)![0], one);
  one.style.setProperty("--xpui-badge-share", text.match(/--xpui-badge-share: ([\d.]+)/)![1]!);
  const words = [...text.matchAll(/<span class="xpui-badge__word"[^>]*>/g)].map(([tag]) => {
    const word = part("xpui-badge__word", room);
    read(tag, word);
    return word;
  });
  return {
    root, one, words,
    blades: () => room.querySelectorAll(".xpui-badge__blade").length,
    shown: () => words.filter((word) => !word.ariaHidden).map((word) => word.getAttribute("data-xpui-state")!),
    css: (name) => parseFloat(one.style.properties.get(`--xpui-badge-${name}`) ?? "0"),
  };
}

test("without a script every badge says its state in words, and one word only", () => {
  const read = render(piece, {}, "html").replace(/<span[^>]*aria-hidden="true"[^>]*>[^<]*(?:<span[^>]*><\/span>)*<\/span>/g, "");
  assert.deepEqual([...read.matchAll(/__word"[^>]*>([^<]+)</g)].map(([, word]) => word), ["Draft", "In review", "Ready", "Needs attention"]);
});

test("the four states are four shapes, not only four colours", () => {
  const shapes = Object.values(states).map((state) => ("share" in state ? state.share : "sign"));
  assert.equal(new Set(shapes).size, shapes.length);
});

test("a badge has every word it can show in it from the start, so it never has to grow", () => {
  for (const state of ["draft", "ready"] as const) {
    const words = [...badgeMarkup(state, states).toString().matchAll(/__word"[^>]*>([^<]+)</g)].map(([, word]) => word);
    assert.deepEqual(words, Object.values(states).map(({ word }) => word));
  }
  const { declarations } = readCss(readFileSync(new URL("badge.css", import.meta.url), "utf8"));
  const unseen = declarations.filter(({ rule }) => rule.prelude === '.xpui-badge__word[aria-hidden="true"]');
  assert.deepEqual(unseen.map(({ property, value }) => `${property}: ${value}`), ["visibility: hidden"], "they keep their room");
});

test("a fact has no state, so it gets no mark", () => {
  assert.doesNotMatch(badgeMarkup("version", { version: { word: "Version 2" } }).toString(), /__block|aria-hidden/);
});

test("the sign is in the markup from the start where a badge can come to it, and nowhere else", () => {
  const { draft, ready } = badgeStates;
  assert.match(badgeMarkup("draft", states).toString(), /__sign"><svg class="xpui-sign"/);
  assert.doesNotMatch(badgeMarkup("draft", { draft, ready }).toString(), /xpui-sign/);
  assert.match(badgeMarkup("attention", states).toString(), /^<span class="xpui-badge__one" data-xpui-tone="trouble" data-xpui-sign="true"/);
});

test("a change goes to the new share and tone, and one word is there at every moment", () => {
  const it = badge("draft");
  const copy = mount(asRoot(it.root));
  assert.equal(page.waiting(), 0, "nothing moves when the page loads");
  copy.to("ready");
  assert.deepEqual(it.shown(), ["ready"]);
  assert.equal(it.one.getAttribute("data-xpui-tone"), "done");
  page.frames(4);
  assert.ok(it.css("share") > 0.34 && it.css("share") < 1);
  assert.equal(it.blades(), 1);
  page.frames(80);
  assert.equal(it.css("share"), 1);
  assert.equal(it.css("gap"), 0, "one thing is whole again");
  assert.equal(it.blades(), 0);
  assert.equal(page.waiting(), 0);
});

test("the old word is gone before the slice has come a quarter of the way", () => {
  const it = badge("draft");
  mount(asRoot(it.root)).to("review");
  for (let i = 0; i < 12; i++) {
    page.frames(1);
    const old = it.words[0]!.style.properties.get("opacity");
    if (it.css("swept") > 63 / 4) assert.equal(old, "0");
  }
  assert.ok(it.css("swept") > 50);
});

test("the cut runs to the middle and closes into the mark, and opens again when it is dealt with", () => {
  const it = badge("review");
  const copy = mount(asRoot(it.root));
  copy.to("attention");
  assert.equal(it.one.getAttribute("data-xpui-is"), "closing");
  const marks: number[] = [];
  for (let i = 0; i < 80; i++) {
    page.frames(1);
    marks.push(it.css("mark"));
  }
  assert.ok(marks.every((mark, i) => i === 0 || mark >= marks[i - 1]!), "it only closes");
  assert.deepEqual([it.css("share"), it.css("gap"), it.css("mark")], [7 / 16, 1, 1], "as wide as the mark and in its place");
  assert.ok(it.one.hasAttribute("data-xpui-sign"));
  assert.ok(!it.one.hasAttribute("data-xpui-is"), "now it is the one drawing");
  copy.to("ready");
  assert.deepEqual([it.css("gap"), it.css("mark")], [1, 0], "the mark is the cut again");
  assert.ok(!it.one.hasAttribute("data-xpui-is"));
  page.frames(80);
  assert.deepEqual([it.css("share"), it.css("gap"), it.css("mark")], [1, 0, 0]);
  assert.ok(!it.one.hasAttribute("data-xpui-sign"));
});

test("changed again halfway, the block goes on from where it is and only the last word stays", () => {
  const it = badge("draft");
  const copy = mount(asRoot(it.root));
  copy.to("ready");
  page.frames(4);
  const share = it.css("share");
  copy.to("review");
  assert.ok(Math.abs(it.css("share") - share) < 0.01);
  assert.equal(it.words.filter((word) => word.hasAttribute("data-xpui-is")).length, 2);
  page.frames(80);
  assert.deepEqual(it.shown(), ["review"]);
  assert.equal(it.blades(), 0);
  assert.ok(it.words.every((word) => !word.hasAttribute("data-xpui-is")));
});

test("less movement: the block and the word change at once", () => {
  const it = badge("draft");
  page.prefersReduced(true);
  mount(asRoot(it.root)).to("attention");
  assert.deepEqual([it.css("share"), it.css("gap"), it.css("mark")], [7 / 16, 1, 1]);
  assert.ok(!it.one.hasAttribute("data-xpui-is"), "the sign is there");
  assert.equal(it.blades(), 0);
  assert.equal(page.waiting(), 0);
});

test("a state it does not have is refused with the ones it has", () => {
  const it = badge("draft");
  const copy = mount(asRoot(it.root));
  assert.throws(() => copy.to("sold"), /no state "sold". It has: draft, review, ready, attention/);
  assert.throws(() => copy.to("ready", 3), /no badge 3/);
});

test("destroyed halfway it stands finished, late calls do nothing, and it can be mounted again", () => {
  const it = badge("draft");
  const copy = mount(asRoot(it.root));
  copy.to("ready");
  page.frames(3);
  copy.destroy();
  assert.equal(it.blades(), 0);
  assert.equal(it.css("share"), 1, "it stands where it was going");
  page.frames(1);
  copy.to("draft");
  assert.deepEqual(it.shown(), ["ready"], "and a late call does nothing");
  assert.equal(page.waiting(), 0);
  mount(asRoot(it.root)).to("draft");
  page.frames(80);
  assert.deepEqual([it.shown()[0], it.css("share")], ["draft", 0.34]);
});

test("destroyed on the way to the sign, the sign is there", () => {
  const it = badge("ready");
  const copy = mount(asRoot(it.root));
  copy.to("attention");
  page.frames(6);
  copy.destroy();
  assert.ok(it.one.hasAttribute("data-xpui-sign") && !it.one.hasAttribute("data-xpui-is"));
  assert.deepEqual([it.css("gap"), it.css("mark")], [1, 1]);
});

test("it goes back to the states it was mounted in", () => {
  const it = badge("review");
  const copy = mount(asRoot(it.root));
  copy.to("ready");
  page.frames(80);
  assert.equal(copy.state(), "ready");
  copy.reset();
  page.frames(80);
  assert.deepEqual([copy.state(), it.css("share"), it.css("gap")], ["review", 0.67, 0]);
});

test("its demo can be stopped anywhere, and leaves the badge as it was", async () => {
  await checkDemo(demo, () => {
    mock.timers.reset();
    mock.timers.enable({ apis: ["setTimeout"] });
    page = openPage();
    const it = badge("draft");
    return { page, copy: mount(asRoot(it.root)), look: () => [it.shown(), it.blades(), ...["share", "gap", "mark"].map((name) => it.css(name).toFixed(3))] };
  });
});
