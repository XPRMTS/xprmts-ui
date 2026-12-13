import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { isInside, readCss, splitOutside } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakePage } from "../../../test/support/page.ts";
import { showDemo } from "../../core/demo.ts";
import { render } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";
import { mount } from "./badge.ts";
import { demo, demoFor, still } from "./demo.ts";
import { badgeMarkup, badgeStates, type BadgeState } from "./markup.ts";
import { piece } from "./piece.ts";

let page: FakePage;
beforeEach(() => {
  page = openPage();
});
afterEach(() => mock.timers.reset());

const { past: _, ...states } = badgeStates;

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
function badge(state: keyof typeof states, has: Readonly<Partial<Record<keyof typeof states, BadgeState>>> = states): { root: Part; one: Part; words: Part[]; blades(): number; shown(): string[]; css(name: string): number } {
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
  const text = badgeMarkup(state, has as typeof states).toString();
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

const sheet = readCss(readFileSync(new URL("badge.css", import.meta.url), "utf8")).declarations;
/** What the stylesheet says for exactly this selector, or inside this at-rule. */
const styled = (selector: string, property: string, within?: RegExp): string | undefined =>
  sheet.findLast((one) => one.property === property && one.rule.prelude.replace(/\s+/g, " ") === selector && (within ? isInside(one.rule, within) : !isInside(one.rule, /./)))?.value;

test("without a script every badge says its state in words, and one word only", () => {
  const read = render(piece, {}, "html").replace(/<span[^>]*aria-hidden="true"[^>]*>[^<]*(?:<span[^>]*><\/span>)*<\/span>/g, "");
  assert.deepEqual([...read.matchAll(/__word"[^>]*>([^<]+)</g)].map(([, word]) => word), ["Queued", "Building", "Live", "Needs attention"]);
});

test("the four states are four shapes, not only four colours", () => {
  const shapes = Object.values(states).map((state) => ("share" in state ? state.share : "sign"));
  assert.equal(new Set(shapes).size, shapes.length);
});

test("a badge has every word it can show in it from the start, so it never has to grow", () => {
  for (const state of ["waiting", "done"] as const) {
    const words = [...badgeMarkup(state, states).toString().matchAll(/__word"[^>]*>([^<]+)</g)].map(([, word]) => word);
    assert.deepEqual(words, Object.values(states).map(({ word }) => word));
  }
  assert.equal(styled(".xpui-badge__word", "grid-area"), "1 / 1", "all of them in one place");
  assert.equal(styled('.xpui-badge__word[aria-hidden="true"]', "visibility"), "hidden", "they keep their room");
  assert.equal(styled('.xpui-badge__word[aria-hidden="true"]', "display"), undefined);
});

test("the block is one colour up to its edge: the cut's own image stays under the slice, in the slice's colour", () => {
  assert.equal(styled(".xpui-badge__block", "--xpui-cut-color"), "var(--xpui-badge-color)");
  const parts = sheet.filter(({ rule }) => /__rest/.test(rule.prelude) && !/data-xpui-is="closing"/.test(rule.prelude));
  assert.ok(parts.some(({ property }) => property === "background-color"));
  assert.deepEqual(parts.filter(({ property }) => /^background(-image)?$/.test(property)), [], "the shorthand takes the image away");
});

test("the sign is there where its state is, as large as the blocks beside it and with their corner", () => {
  const signed = ".xpui-badge__one[data-xpui-sign]";
  assert.equal(styled(".xpui-badge__sign", "display"), "none");
  assert.equal(styled(`${signed} .xpui-badge__sign`, "display"), "flex");
  assert.equal(styled(`${signed} :is(.xpui-badge__rest, .xpui-badge__share)`, "display"), "none");
  assert.equal(styled(".xpui-badge__sign", "color"), "var(--xpui-badge-color)");

  assert.deepEqual([styled(".xpui-badge", "--xpui-sign"), styled('.xpui-badge[data-xpui-size="large"]', "--xpui-sign")], ["16", "24"]);
  const tall = "var(--xpui-badge-tall)";
  assert.equal(styled(".xpui-badge__block", "--xpui-badge-tall"), "calc(var(--xpui-sign) * 1px)");
  assert.deepEqual(["width", "height"].map((side) => styled(".xpui-badge__block", side)), [tall, tall]);
  assert.equal(styled(".xpui-badge__sign", "inset"), "0");
  assert.equal(styled(".xpui-badge__sign", "line-height"), tall, "or the sign would look for the middle of a taller line");
  // 5 of 16 is as far as the corner of the sign goes
  assert.match(needsAttention().toString(), /clamp\(0px, var\(--xpui-radius\) \/ 3, 5px\) \* var\(--xpui-sign, 16\) \/ 16/);
  assert.equal(styled(".xpui-badge__rest, .xpui-badge__share", "border-radius"), `min(calc(var(--xpui-radius) / 3 * var(--xpui-sign) / 16), ${(5 / 16) * 100}%)`);
});

test("the cut closes until the mark of the sign is what is left of it", () => {
  const closing = '.xpui-badge__one[data-xpui-is="closing"]';
  assert.equal(styled(`${closing} :is(.xpui-badge__rest, .xpui-badge__share)`, "display"), "block");
  const share = (name: string): number => parseFloat(styled(`${closing} .xpui-badge__sign`, `--xpui-badge-${name}`)!.match(/([\d.]+)%/)![1]!);
  /** How far down each edge of the closed parts is, in the 16 steps of the drawing. */
  const edges = (mark: number): number[] => {
    const points = styled(`${closing} .xpui-badge__sign`, "clip-path")!.replace(/\s+/g, " ").replace(/^polygon\( ?| ?\)$/g, "");
    const downs = splitOutside(points, /,/).map((point) => point.trim().replace(/^\S+ /, ""));
    return downs.map((down) => {
      const sum = down.replaceAll("var(--xpui-badge-ends)", String(share("ends") * mark)).replaceAll("var(--xpui-badge-between)", String(share("between") * mark)).replace(/calc|[()%]/g, "");
      const [first, sign, second] = sum.trim().split(/ ([+-]) /);
      return ((Number(first) + (second ? Number(`${sign}${second}`) : 0)) / 100) * 16;
    });
  };
  assert.deepEqual(edges(0).slice(2, -2), [0, 0, 10, 10, 10, 10, 16, 16], "at first nothing of it is closed");
  // the sign is cut open from 3 to 9, and from 11 to 13
  assert.match(needsAttention().toString(), /M7 3v6h2V3zM7 11v2h2v-2z/);
  const [above, , barEnds, , dotBegins, , below] = edges(1).slice(2);
  assert.ok(above! > 3 && barEnds! < 9 && dotBegins! > 11 && below! < 13, "closed, only the drawing is left to see");
  assert.equal(styled(".xpui-badge__block", "--xpui-cut-gap"), "calc(var(--xpui-badge-gap, 0) * var(--xpui-badge-tall) / 8)", "2 of 16 wide");
  assert.match(badgeMarkup("attention", states).toString(), /--xpui-badge-share: 0\.4375/, "and 7 from the end");
});

test("the system's colours take the place of ours in every part of it", () => {
  const forced = /forced-colors/;
  assert.equal(styled(".xpui-badge__one.xpui-badge__one", "--xpui-badge-color", forced), "CanvasText");
  assert.match(styled(".xpui-badge__one:not([data-xpui-sign]) .xpui-badge__rest", "background-color", forced)!, /CanvasText 32%, transparent/);
  assert.equal(styled(".xpui-badge__rest, .xpui-badge__share, .xpui-badge__sign, .xpui-badge__blade", "forced-color-adjust", forced), "none");
});

test("on a page that runs to the left the words are wiped the other way", () => {
  for (const is of ["leaving", "coming"]) {
    const word = `.xpui-badge__word[data-xpui-is="${is}"]`;
    /** Top, right, bottom, left. */
    const sides = (selector: string): string[] => splitOutside(styled(selector, "clip-path")!.replace(/^inset\(|\)$/g, ""), / /);
    const [top, right, bottom, left = right] = sides(word);
    assert.notEqual(left, right);
    assert.deepEqual(sides(`${word}:dir(rtl)`), [top, left, bottom, right]);
  }
  assert.equal(styled(".xpui-badge__blade", "translate"), "calc(var(--xpui-badge-swept) - 1px)");
  assert.equal(styled(".xpui-badge__blade:dir(rtl)", "translate"), "calc(1px - var(--xpui-badge-swept))");
});

test("it can stand in a line, be broken where it is narrow, and be printed", () => {
  assert.equal(styled("span.xpui-badge", "display"), "inline-flex");
  assert.equal(styled(".xpui-badge__words", "overflow-wrap"), "anywhere");
  // "anywhere" alone counts one letter as its narrowest width, and a full list row or table would press it down to that
  assert.deepEqual(["width", "max-width"].map((side) => styled(".xpui-badge__one", side)), ["max-content", "100%"]);
  assert.equal(styled(".xpui-badge__rest, .xpui-badge__share", "print-color-adjust"), "exact");
});

test("a fact has no state, so it gets no mark", () => {
  assert.doesNotMatch(badgeMarkup("version", { version: { word: "Version 2" } }).toString(), /__block|aria-hidden/);
});

test("the sign is in the markup from the start where a badge can come to it, and nowhere else", () => {
  const { waiting, done } = badgeStates;
  assert.match(badgeMarkup("waiting", states).toString(), /__sign"><svg class="xpui-sign"/);
  assert.doesNotMatch(badgeMarkup("waiting", { waiting, done }).toString(), /xpui-sign/);
  assert.match(badgeMarkup("attention", states).toString(), /^<span class="xpui-badge__one" data-xpui-tone="trouble" data-xpui-sign="true"/);
});

test("a change goes to the new share and tone, and one word is there at every moment", () => {
  const it = badge("waiting");
  const copy = mount(asRoot(it.root));
  assert.equal(page.waiting(), 0, "nothing moves when the page loads");
  copy.to("done");
  assert.deepEqual(it.shown(), ["done"]);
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
  const it = badge("waiting");
  mount(asRoot(it.root)).to("working");
  for (let i = 0; i < 12; i++) {
    page.frames(1);
    const old = it.words[0]!.style.properties.get("opacity");
    if (it.css("swept") > 63 / 4) assert.equal(old, "0");
  }
  assert.ok(it.css("swept") > 50);
});

test("the cut runs to the middle and closes into the mark, and opens again when it is dealt with", () => {
  const it = badge("working");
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
  copy.to("done");
  assert.deepEqual([it.css("gap"), it.css("mark")], [1, 0], "the mark is the cut again");
  assert.ok(!it.one.hasAttribute("data-xpui-is"));
  page.frames(80);
  assert.deepEqual([it.css("share"), it.css("gap"), it.css("mark")], [1, 0, 0]);
  assert.ok(!it.one.hasAttribute("data-xpui-sign"));
});

test("changed again halfway, the block goes on from where it is and only the last word stays", () => {
  const it = badge("waiting");
  const copy = mount(asRoot(it.root));
  copy.to("done");
  page.frames(4);
  const share = it.css("share");
  const come = it.css("swept");
  copy.to("working");
  const left = it.words[2]!;
  assert.equal(left.getAttribute("data-xpui-state"), "done");
  assert.equal(parseFloat(left.style.properties.get("--xpui-badge-had")!), come, "the word that was arriving leaves as far as it had come");
  assert.ok(Math.abs(it.css("share") - share) < 0.01);
  assert.equal(it.words.filter((word) => word.hasAttribute("data-xpui-is")).length, 2);
  page.frames(80);
  assert.deepEqual(it.shown(), ["working"]);
  assert.equal(it.blades(), 0);
  assert.ok(it.words.every((word) => !word.style.properties.has("--xpui-badge-had")));
  assert.ok(it.words.every((word) => !word.hasAttribute("data-xpui-is")));
});

test("the slice comes up, and is gone before it is taken away", () => {
  const it = badge("waiting");
  mount(asRoot(it.root)).to("done");
  const seen: number[] = [];
  for (let i = 0; i < 60; i++) {
    page.frames(1);
    const [blade] = it.root.querySelectorAll(".xpui-badge__blade");
    if (blade) seen.push(Number((blade.style as unknown as Record<string, string>)["opacity"]));
  }
  assert.equal(Math.max(...seen), 1);
  assert.ok(seen.at(-1)! < 0.2, `${seen.at(-1)}`);
});

test("changed where it cannot be seen, the word is there when it is shown", () => {
  const it = badge("waiting");
  for (const word of it.words) Object.assign(word, { offsetWidth: 0 });
  mount(asRoot(it.root)).to("done");
  assert.equal(it.blades(), 0);
  assert.deepEqual(it.shown(), ["done"]);
  assert.ok(it.words.every((word) => !word.hasAttribute("data-xpui-is")));
  page.frames(80);
  assert.deepEqual([it.css("share"), it.css("gap")], [1, 0]);
});

test("less movement: the block and the word change at once", () => {
  const it = badge("waiting");
  page.prefersReduced(true);
  mount(asRoot(it.root)).to("attention");
  assert.deepEqual([it.css("share"), it.css("gap"), it.css("mark")], [7 / 16, 1, 1]);
  assert.ok(!it.one.hasAttribute("data-xpui-is"), "the sign is there");
  assert.equal(it.blades(), 0);
  assert.equal(page.waiting(), 0);
});

test("a state it does not have is refused with the ones it has", () => {
  const it = badge("waiting");
  const copy = mount(asRoot(it.root));
  assert.throws(() => copy.to("sold"), /no state "sold". It has: waiting, working, done, attention/);
  assert.throws(() => copy.to("done", 3), /no badge 3/);
});

test("destroyed halfway it stands finished, late calls do nothing, and it can be mounted again", () => {
  const it = badge("waiting");
  const copy = mount(asRoot(it.root));
  copy.to("done");
  page.frames(3);
  copy.destroy();
  assert.equal(it.blades(), 0);
  assert.equal(it.css("share"), 1, "it stands where it was going");
  page.frames(1);
  copy.to("waiting");
  assert.deepEqual(it.shown(), ["done"], "and a late call does nothing");
  assert.equal(page.waiting(), 0);
  mount(asRoot(it.root)).to("waiting");
  page.frames(80);
  assert.deepEqual([it.shown()[0], it.css("share")], ["waiting", 0.34]);
});

test("destroyed on the way to the sign, the sign is there", () => {
  const it = badge("done");
  const copy = mount(asRoot(it.root));
  copy.to("attention");
  page.frames(6);
  copy.destroy();
  assert.ok(it.one.hasAttribute("data-xpui-sign") && !it.one.hasAttribute("data-xpui-is"));
  assert.deepEqual([it.css("gap"), it.css("mark")], [1, 1]);
});

test("it goes back to the states it was mounted in", () => {
  const it = badge("working");
  const copy = mount(asRoot(it.root));
  copy.to("done");
  page.frames(80);
  assert.equal(copy.state(), "done");
  copy.reset();
  page.frames(80);
  assert.deepEqual([copy.state(), it.css("share"), it.css("gap")], ["working", 0.67, 0]);
});

test("copied as one that never changes it has its one word, no room for another, and nothing to connect", async () => {
  for (const [name, { word }] of Object.entries(states)) {
    const copied = render(piece, { shows: name, changes: false }, "html");
    assert.deepEqual([...copied.matchAll(/data-xpui-state="(\w+)"[^>]*>([^<]+)</g)].map(([, state, text]) => [state, text]), [[name, word]]);
    assert.equal(copied.includes("xpui-sign"), name === "attention");
  }
  const all = render(piece, { changes: false }, "html");
  assert.equal([...all.matchAll(/xpui-badge__word"/g)].length, 4, "one word each");
  assert.doesNotMatch(all, /data-xpui-pairs/, "and no columns");
  assert.match(render(piece, {}, "html"), /data-xpui-pairs/);

  // its script may be on the page all the same
  const it = badge("working", { working: states.working });
  const copy = mount(asRoot(it.root));
  assert.equal(copy.state(), "working");
  assert.throws(() => copy.to("done"), /no state "done". It has: working/);
  copy.reset();
  assert.equal(page.waiting(), 0);

  // and the site may play the usual demo on it: nothing happens, and nothing breaks
  const show = showDemo(demo, copy);
  await show.play();
  show.stop();
  assert.deepEqual([it.shown(), it.blades(), page.waiting()], [["working"], 0, 0]);
  assert.deepEqual([typeof still.connect, typeof still.play], ["object", "object"], "both are left out, with a reason");
});

test("its demo goes with the settings: one that can change plays, and one that cannot stays as it is", async () => {
  for (const [changes, its] of [[true, demo], [false, still]] as const) {
    const values = { shows: "working", changes, size: "normal", working: "accent" } as const;
    assert.ok(demoFor(values) === its);
    const copied = render(piece, values, "html");
    const has = Object.fromEntries(Object.entries(states).filter(([name]) => copied.includes(`data-xpui-state="${name}"`)));
    assert.equal(Object.keys(has).length, changes ? 4 : 1, "the badge below has the words that are copied with these settings");
    await checkDemo(demoFor(values), () => {
      mock.timers.reset();
      mock.timers.enable({ apis: ["setTimeout"] });
      page = openPage();
      const it = badge("working", has);
      return { page, copy: mount(asRoot(it.root)), look: () => [it.shown(), it.blades(), it.css("share").toFixed(3)] };
    });
  }
  assert.ok(demoFor({}) === demo, "nothing is set");
});

test("its demo can be stopped anywhere, and leaves the badge as it was", async () => {
  await checkDemo(demo, () => {
    mock.timers.reset();
    mock.timers.enable({ apis: ["setTimeout"] });
    page = openPage();
    const it = badge("waiting");
    return { page, copy: mount(asRoot(it.root)), look: () => [it.shown(), it.blades(), ...["share", "gap", "mark"].map((name) => it.css(name).toFixed(3))] };
  });
});
