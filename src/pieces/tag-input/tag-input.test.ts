import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { demo } from "./demo.ts";
import { tagInputInside } from "./markup.ts";
import { mount, TAGS_EVENT } from "./tag-input.ts";

/** What a browser's text field has and the fake page's element does not. */
type Field = Item & { readOnly: boolean; selectionStart: number; selectionEnd: number; hidden: boolean };

/** What a test has put on the fake page's elements and has to give back. */
const restores: (() => void)[] = [];
beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => {
  mock.timers.reset();
  for (const restore of restores.splice(0)) restore();
});

/** The piece in a form, with collage, paper and ink as its tags. `reduced`: they come and go at once. `line`: the one-line kind. */
function open(reduced = true, line = false) {
  const page = fakePage();
  page.prefersReduced(reduced);
  // three tags, so that removing one has a neighbour on both sides
  const inside = tagInputInside({ id: "topics", name: "topics", label: "Topics", help: "End a word with a comma.", tags: ["collage", "paper", "ink"] });
  const [root] = page.read(`<div class="xpui-tag-input">${inside}</div>`) as [Item];
  const [form] = page.read("<form></form>") as [Item];
  if (line) root.setAttribute("data-xpui-line", "");
  form.append(root);
  page.body.append(form);
  const input = root.querySelector(".xpui-tag-input__input")! as Field;
  // a browser has these; the fake page has none of them
  Object.assign(input, {
    form,
    selectionStart: 0,
    selectionEnd: 0,
    setSelectionRange(from: number, to: number) {
      Object.assign(this, { selectionStart: from, selectionEnd: to });
    },
  });
  const copy = mount(asRoot(root));
  const list = root.querySelector(".xpui-tag-input__tags")!;
  const words = (): string[] => list.querySelectorAll(".xpui-tag-input__tag:not([data-xpui-leaving])").map((tag) => tag.querySelector(".xpui-tag-input__word")!.textContent);
  const sent = (): string[] => root.querySelectorAll(".xpui-tag-input__value").map((one) => one.value);
  const buttons = (): Item[] => list.querySelectorAll(".xpui-tag-input__remove");
  /** Typed or pasted: the field has this now, and its caret is at the end. */
  function type(text: string, inputType = "insertText"): void {
    Object.assign(input, { value: text, selectionStart: text.length, selectionEnd: text.length });
    input.dispatchEvent(Object.assign(new Event("input", { bubbles: true }), { inputType }));
  }
  const says = (): string => (input.hasAttribute("aria-invalid") ? root.querySelector(".xpui-form-field__says")!.textContent : "");
  return { page, root, form, input, copy, words, sent, buttons, type, says };
}

test("a form sends every tag under one name, also the one still being typed, and a reset brings back the first ones", () => {
  const { form, input, words, sent, type, page } = open();
  assert.deepEqual([words(), sent()], [["collage", "paper", "ink"], ["collage", "paper", "ink"]]);
  assert.equal(input.getAttribute("name"), null, "the text field itself sends nothing");
  input.focus();
  type("print");
  page.press("Enter");
  assert.deepEqual([words(), sent(), input.value], [["collage", "paper", "ink", "print"], ["collage", "paper", "ink", "print"], ""]);
  type("zine");
  form.dispatchEvent(new Event("submit")); // what is still typed when the form is sent counts
  assert.deepEqual(sent(), ["collage", "paper", "ink", "print", "zine"]);
  form.dispatchEvent(new Event("reset", { bubbles: true }));
  mock.timers.tick(1);
  assert.deepEqual([words(), sent(), input.value], [["collage", "paper", "ink"], ["collage", "paper", "ink"], ""]);
});

test("keyboard: comma and Enter make tags, a double entry is refused in words, Backspace edits the last tag, removing moves the focus to the neighbour", async () => {
  const { page, input, copy, words, sent, buttons, type, says } = open();
  input.focus();
  type("print");
  assert.equal(page.press(",").defaultPrevented, true, "a comma is the cut and never a letter");
  assert.deepEqual([words().at(-1), input.value], ["print", ""]);
  assert.equal(page.press("Enter").defaultPrevented, false, "Enter with nothing typed is the form's own");

  type("Paper");
  page.press("Enter");
  assert.deepEqual([words().length, input.value, says()], [4, "Paper", '"paper" is already there.']);
  type("Pape"); // the next letter takes the sentence back
  assert.equal(says(), "");
  Object.assign(input, { value: "", selectionStart: 0, selectionEnd: 0 });

  page.press("Backspace"); // the last tag is text again, where it stood
  assert.deepEqual([words(), sent(), input.value, input.selectionStart], [["collage", "paper", "ink"], ["collage", "paper", "ink"], "print", 5]);
  Object.assign(input, { value: "", selectionStart: 0, selectionEnd: 0 });

  page.press("ArrowLeft"); // from the start of the text to the last tag's button
  assert.ok(page.active === buttons().at(-1));
  page.press("ArrowLeft");
  assert.ok(page.active === buttons()[1]);
  page.press("Enter"); // removes "paper"; the focus goes to "ink", the one after it
  await new Promise(setImmediate);
  assert.deepEqual(words(), ["collage", "ink"]);
  assert.ok(page.active === buttons()[1], "the neighbour has the focus");
  page.press("Backspace");
  page.press("Backspace");
  assert.deepEqual([words(), sent(), page.active === input], [[], [], true], "the last one gives the focus back to the text");
  assert.deepEqual(copy.tags(), []);
});

test("paste: a list makes many tags, two of them at once make two rings that end, and a phone's comma is a cut too", () => {
  const { page, root, input, words, type, says, copy } = open(false);
  const heard: string[][] = [];
  root.addEventListener(TAGS_EVENT, ((event: CustomEvent<{ tags: string[] }>) => void heard.push(event.detail.tags)) as never);
  type("print, collage, music,\nmusic", "insertFromPaste");
  assert.deepEqual([words(), input.value], [["collage", "paper", "ink", "print", "music"], ""]);
  assert.equal(says(), "2 were there already.");
  assert.deepEqual(heard.at(-1), ["collage", "paper", "ink", "print", "music"]);
  const rings = (): number => root.querySelectorAll(".xpui-tag-input__ring").length;
  assert.equal(rings(), 2, "each new tag has its edge running round it");
  page.frames(120);
  assert.deepEqual([rings(), page.waiting()], [0, 0], "they end, and nothing asks for another frame");

  type("zine,po", "insertText"); // a keyboard that sends the comma as a letter
  assert.deepEqual([words().at(-1), input.value], ["zine", "po"]);
  copy.setWrong("That word is not allowed.");
  assert.equal(says(), "That word is not allowed.");
  type("pos");
  assert.equal(says(), "");
});

test("its demo can be stopped anywhere, and leaves the tags it began with", async () => {
  await checkDemo(demo, () => {
    const { page, root, copy, input, words, sent, type } = open(false);
    const list = root.querySelector(".xpui-tag-input__tags")!;
    return {
      page,
      copy,
      look: () => [words(), sent(), list.querySelectorAll(".xpui-tag-input__tag").length, root.querySelectorAll(".xpui-tag-input__ring").map((ring) => (ring.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-tag-input-front")), input.value],
      use() {
        input.focus();
        type("poster");
        page.press(",");
      },
    };
  });
});

test("removing tags tells the marker in every frame while the tags move: one loop for all of them, and it ends by itself", async () => {
  const { page, root, buttons } = open(false);
  const box = root.querySelector(".xpui-tag-input__box")!;
  // what the browser says about the tags' own movement: running for six frames, then nothing
  let moving = 6;
  let polled = 0;
  Object.assign(box, { getAnimations: () => (polled++, moving-- > 0 ? [{ playState: "running" }] : []) });
  buttons()[0]!.click();
  buttons()[1]!.click(); // a second one, before the first has stopped
  page.frames(3);
  assert.equal(polled, 3, "one look at the movement in each frame, not one for each tag");
  page.frames(30);
  assert.equal(polled, 8, "the six frames of movement and two more at rest: then the loop is over");
  page.frames(10);
  assert.equal(polled, 8, "nothing runs at rest");
  moving = 0;
  await new Promise(setImmediate); // the two that closed up are gone now
  assert.equal(buttons().length, 1, "one tag is left");
  buttons()[0]!.click();
  page.frames(10);
  assert.equal(polled, 10, "the next removal starts the loop again, and it ends after the two quiet frames");
});

test("on one line nothing moves between the frames, so the marker is told once for each change and no loop runs", () => {
  const { page, root, input, buttons, type } = open(false, true);
  const box = root.querySelector(".xpui-tag-input__box")!;
  let polled = 0;
  // the browser would say that something is running: on one line that is not to be followed, it has come and gone at once
  Object.assign(box, { getAnimations: () => (polled++, [{ playState: "running" }]) });
  input.focus();
  type("print");
  page.press(",");
  buttons()[0]!.click();
  page.press("Backspace");
  page.frames(20);
  assert.equal(polled, 0, "no look at the movement in any frame");
});

/**
 * The one-line kind in a box with this much room, where every tag is 60 px wide, the way a browser would tell it. `measured` has
 * the words that were measured, in order: each measuring is a forced layout in a browser.
 */
function onLine(room: number, rtl = false) {
  const kit = open(true, true);
  if (rtl) kit.root.setAttribute("dir", "rtl");
  const row = kit.root.querySelector(".xpui-tag-input__row")!;
  const measured: string[] = [];
  /** How many copies of a tag stood in the box when the first width was read after `seen.first` was set to -1. */
  const seen = { first: -1 };
  const box = kit.root.querySelector(".xpui-tag-input__box") as unknown as Item;
  Object.assign(row, { clientWidth: room });
  // a browser says how wide a tag is: the copies of it that are measured together as well as the one that is read alone
  const proto = Object.getPrototypeOf(row) as { getBoundingClientRect: () => object };
  const read = proto.getBoundingClientRect;
  proto.getBoundingClientRect = function (this: Item) {
    if (this.localName !== "li") return read.call(this);
    if (seen.first < 0) seen.first = box.nodes.filter((node) => typeof node !== "string" && node.localName === "li").length;
    measured.push(this.querySelector(".xpui-tag-input__word")!.textContent);
    return { width: 60 };
  };
  restores.push(() => void (proto.getBoundingClientRect = read));
  for (const { told } of kit.page.watching as Set<{ told: (entries: object[]) => void }>) told([]); // the page has given it its width: everything stands where it belongs
  measured.length = 0;
  const [before, after] = kit.root.querySelectorAll(".xpui-tag-input__count");
  /** What the two counts say, empty or not. */
  const counts = (): string[] => [before!, after!].map((one) => (one.hasAttribute("data-xpui-empty") ? "" : one.textContent));
  const counted = (): string[] => kit.root.querySelectorAll(".xpui-tag-input__tag[data-xpui-counted]").map((tag) => tag.querySelector(".xpui-tag-input__word")!.textContent);
  return { ...kit, row, measured, seen, counts, counted };
}

for (const rtl of [false, true]) {
  test(`one line, ${rtl ? "right to left" : "left to right"}: tags put there by the page are fitted at once, and the count says how many there is no room for`, () => {
    const { copy, counts, counted, words, measured } = onLine(300, rtl);
    assert.deepEqual([counts(), counted()], [["", ""], []], "three tags of 60 px have room");
    copy.add(["zine", "print"], true);
    assert.deepEqual([words().length, counts(), counted()], [5, ["+2", ""], ["collage", "paper"]], "the oldest are in the count now, and nothing stands past the edge");
    copy.add(["linocut"], true);
    assert.deepEqual([counts(), counted()], [["+3", ""], ["collage", "paper", "ink"]]);
    copy.remove("print", true);
    assert.deepEqual(counts(), ["+2", ""], "a tag that goes is counted out too");
    assert.deepEqual(measured, ["zine", "print", "linocut"], "each new word is measured once, and the ones there are not again");
  });
}

test("a pasted list is not cut at any length: every word of it is a tag, and no letter limit is written on the field", () => {
  const { input, words, type, says, copy } = open();
  copy.clear();
  assert.equal(input.hasAttribute("maxlength"), false, "the browser would cut the whole list in silence");
  type("print, collage, music, zine, risograph, letterpress, linocut, cyanotype", "insertFromPaste");
  assert.deepEqual(words(), ["print", "collage", "music", "zine", "risograph", "letterpress", "linocut", "cyanotype"]);
  assert.equal(says(), "");
});

test("a word over 40 letters is refused with a sentence and never cut: typed it stays in the field, in a list the others come", () => {
  const { page, input, words, sent, type, says, copy } = open();
  const long = "x".repeat(41);
  input.focus();
  type(long);
  page.press("Enter");
  assert.deepEqual([words().length, input.value, says()], [3, long, "That word is over 40 letters."]);
  type("x".repeat(40)); // the next letter takes the sentence back, and exactly 40 is allowed
  assert.equal(says(), "");
  page.press("Enter");
  assert.deepEqual([words().at(-1), input.value], ["x".repeat(40), ""]);
  type(`print, ${long}, zine, ${long}y`, "insertFromPaste");
  assert.deepEqual([words().slice(4), sent().slice(4), says()], [["print", "zine"], ["print", "zine"], "2 words are over 40 letters."]);
  copy.add([long, "music"], true);
  assert.deepEqual([words().at(-1), says()], ["music", "That word is over 40 letters."], "the handle's words are held to it too");
});

test("each word is measured once, however often the line is fitted, and the cache gives the oldest up first and keeps the tags' own words", () => {
  const { copy, input, type, measured } = onLine(400);
  input.focus();
  type("print");
  type("print");
  type("prin");
  assert.deepEqual(measured, ["print", "prin"], "a change that fits the same words measures none of them again");
  measured.length = 0;
  for (let at = 0; at < 450; at++) type(`word${at}`); // every letter typed is a word of its own
  assert.equal(measured.length, 450, "one measuring for each");
  assert.equal(measured.includes("collage"), false, "a cache that is emptied whole when it is full measures the three tags again");
  copy.add(["zine"], true);
  assert.deepEqual(measured.slice(450), ["zine"]);
});

test("a phone's comma after a word that is refused leaves the word in the field, as the keyboard's comma does", () => {
  const { input, words, type, says } = open();
  const long = "x".repeat(45);
  type(`${long},`, "insertText"); // no keydown for it: only the input event
  assert.deepEqual([words().length, input.value, says()], [3, long, "That word is over 40 letters."]);
  type("Paper,", "insertText");
  assert.deepEqual([words().length, input.value, says()], [3, "Paper", '"paper" is already there.'], "a word that is there already stays too");
  type("zine,po", "insertText");
  assert.deepEqual([words().at(-1), input.value], ["zine", "po"], "a word that is taken still leaves what follows its comma");
});

test("a form is not sent while a word that is too long is still in the field: the sentence is seen and the focus is on the field", () => {
  const { page, form, input, sent, type, says } = open();
  const submit = (): Event => {
    const event = new Event("submit", { cancelable: true });
    form.dispatchEvent(event);
    return event;
  };
  type("x".repeat(45));
  const refused = submit();
  assert.deepEqual([refused.defaultPrevented, page.active === input, says(), sent()], [true, true, "That word is over 40 letters.", ["collage", "paper", "ink"]]);
  type("zine");
  assert.deepEqual([submit().defaultPrevented, sent()], [false, ["collage", "paper", "ink", "zine"]], "a word that fits is a tag first, and the form goes");
  type("Paper");
  assert.equal(submit().defaultPrevented, false, "a word that is there already loses nothing: the form goes");
});

test("one line: a comma, a phone's comma and a pasted list fit the line once each, and the field's own letters once", () => {
  const { row, input, type, page } = onLine(300);
  let reads = 0;
  Object.defineProperty(row, "clientWidth", { get: () => (reads++, 300), configurable: true });
  input.focus();
  type("zine");
  assert.equal(reads, 1, "a letter");
  reads = 0;
  page.press(",");
  assert.equal(reads, 1, "a comma");
  reads = 0;
  type("print,", "insertText");
  assert.equal(reads, 1, "a phone's comma");
  reads = 0;
  type("music, glue, paper2", "insertFromPaste");
  assert.equal(reads, 1, "a pasted list");
});

test("many tags at once have no rings, and a few have theirs: every size is read before the first ring is put there", () => {
  const { copy, root, page } = open(false);
  const list = root.querySelector(".xpui-tag-input__tags")!;
  const rings = (): number => root.querySelectorAll(".xpui-tag-input__ring").length;
  copy.add(Array.from({ length: 40 }, (_, at) => `word${at}`), true);
  assert.equal(rings(), 0, "a list of forty is not watched word by word");
  copy.clear();
  page.frames(5);
  const proto = Object.getPrototypeOf(list) as { append: (...nodes: Item[]) => void };
  const size = Object.getOwnPropertyDescriptor(proto, "offsetWidth")!;
  const append = proto.append;
  const log: string[] = [];
  Object.defineProperty(proto, "offsetWidth", { get() { log.push("read"); return size.get!.call(this); }, configurable: true });
  proto.append = function (this: Item, ...nodes: Item[]) {
    if (nodes.some((node) => String(node.className).includes("__ring"))) log.push("ring");
    return append.apply(this, nodes);
  };
  try {
    copy.add(["a1", "b2", "c3", "d4"], true);
  } finally {
    Object.defineProperty(proto, "offsetWidth", size);
    proto.append = append;
  }
  assert.equal(rings(), 4);
  assert.ok(log.indexOf("ring") > log.lastIndexOf("read"), `reads and writes alternate: ${log.join(" ")}`);
});

test("many new words are measured together: every copy of the tag stands in the box before the first width is read", () => {
  const { copy, measured, seen } = onLine(300);
  const words = Array.from({ length: 12 }, (_, at) => `word${at}`);
  seen.first = -1;
  copy.add(words, true);
  assert.deepEqual(measured, words, "each word is measured once");
  assert.ok(seen.first >= words.length, `one layout for all of them: ${seen.first} copies stood there at the first reading`);
  measured.length = 0;
  copy.add(["word0", "single"], true);
  assert.deepEqual(measured, ["single"], "a word that is known is not measured again");
});
