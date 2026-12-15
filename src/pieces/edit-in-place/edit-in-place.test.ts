import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { CHANGE, mount, SAVE } from "./edit-in-place.ts";
import { piece } from "./piece.ts";
import { clean, gapAt, verdict } from "./words.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

test("words are kept on one line, judged by what changed, and a press finds the nearest gap", () => {
  assert.equal(clean("  Layered \n  paper   studies "), "Layered paper studies");
  assert.deepEqual([verdict("", "A b"), verdict("  ", "A b"), verdict("A  b", "A b"), verdict("A c", "A b")], ["empty", "empty", "same", "new"]);
  // the first 0, 1, 2 and 3 letters are 0, 10, 21 and 30 wide
  assert.deepEqual([-5, 4, 6, 15, 17, 26, 99].map((x) => gapAt([0, 10, 21, 30], x)), [0, 0, 1, 1, 2, 3, 3]);
  assert.equal(gapAt([], 5), 0);
});

function open(values: object = {}) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const input = root.querySelector(".xpui-edit-in-place__field")!;
  const words = root.querySelector(".xpui-edit-in-place__words")!;
  Object.assign(input, { setSelectionRange() {}, select() {} });
  const copy = mount(asRoot(root));
  const saves: string[] = [];
  const changes: string[] = [];
  let answer: ((value: string) => Promise<unknown> | undefined) | undefined;
  root.addEventListener(SAVE, ((event: CustomEvent) => {
    saves.push(event.detail.value);
    const waits = answer?.(event.detail.value);
    if (waits) event.detail.until(waits);
  }) as never);
  root.addEventListener(CHANGE, ((event: CustomEvent) => void changes.push(event.detail.value)) as never);
  const type = (text: string): void => {
    Object.assign(input, { value: text });
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const key = (name: string): void => void page.press(name);
  return { page, root, input, words, copy, saves, changes, type, key, answers: (f: typeof answer): void => void (answer = f), says: (): string => root.querySelector(".xpui-edit-in-place__words-says")!.textContent as string };
}

test("Enter saves and the words change, Escape brings the old ones back, leaving saves, and nothing written is not saved", async () => {
  const { page, root, input, words, copy, saves, changes, type, key, says } = open();
  assert.equal(words.textContent, "Layered paper studies");
  words.dispatchEvent(Object.assign(new Event("click", { bubbles: true }), { detail: 0 })); // the keyboard presses a button as a click without a place
  assert.deepEqual([input.hasAttribute("hidden"), input.value, root.hasAttribute("data-xpui-open"), page.active === input], [false, "Layered paper studies", true, true]);
  type("Layered paper studies, framed");
  key("Enter");
  assert.deepEqual([saves, changes, copy.value(), words.textContent, root.hasAttribute("data-xpui-open")], [["Layered paper studies, framed"], ["Layered paper studies, framed"], "Layered paper studies, framed", "Layered paper studies, framed", false]);
  page.frames(2000);
  assert.equal(input.hasAttribute("hidden"), true, "the surface has closed back into the words");
  // Escape
  copy.edit();
  type("something else");
  key("Escape");
  page.frames(2000);
  assert.deepEqual([words.textContent, saves.length, input.hasAttribute("hidden")], ["Layered paper studies, framed", 1, true]);
  // nothing written: Enter says so and stays, leaving puts the old words back
  copy.edit();
  type("   ");
  key("Enter");
  assert.deepEqual([says(), root.hasAttribute("data-xpui-open"), saves.length], ["Write something first.", true, 1]);
  input.dispatchEvent(new Event("blur"));
  page.frames(2000);
  assert.deepEqual([words.textContent, root.hasAttribute("data-xpui-open"), saves.length], ["Layered paper studies, framed", false, 1]);
  // leaving saves
  copy.edit();
  type("Left alone");
  input.dispatchEvent(new Event("blur"));
  assert.deepEqual([copy.value(), saves.at(-1)], ["Left alone", "Left alone"]);
});

test("a save that fails says so and keeps what was typed; pressing again while it closes opens it again", async () => {
  const { page, root, input, words, copy, saves, changes, type, key, says, answers } = open({ kind: "text" });
  answers(() => Promise.reject(new Error("no answer")));
  copy.edit();
  type("Eight sheets, scanned twice");
  key("Enter");
  assert.equal((input as unknown as { readOnly: boolean }).readOnly, true, "while it waits it cannot be written in");
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual([says(), input.value, (input as unknown as { readOnly: boolean }).readOnly, root.hasAttribute("data-xpui-wrong"), input.getAttribute("aria-invalid"), words.textContent, changes.length], ["That did not save. What you wrote is still here.", "Eight sheets, scanned twice", false, true, "true", "Eight sheets of torn paper, scanned at 1200 dpi", 0]);
  input.dispatchEvent(new Event("blur")); // leaving while it is wrong does not try again by itself
  assert.equal(saves.length, 1);
  answers(() => Promise.resolve());
  key("Enter");
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual([saves.length, changes, root.hasAttribute("data-xpui-wrong")], [2, ["Eight sheets, scanned twice"], false]);
  // let go halfway: pressed again while it is still closing
  assert.equal(root.hasAttribute("data-xpui-closing"), true);
  copy.edit();
  assert.deepEqual([root.hasAttribute("data-xpui-open"), root.hasAttribute("data-xpui-closing"), input.value], [true, false, "Eight sheets, scanned twice"]);
  page.frames(2000);
  assert.equal(input.hasAttribute("hidden"), false, "and stays open");
});

test("its demo can be stopped anywhere, and leaves the words as they were", async () => {
  await checkDemo(demo, () => {
    const { page, root, copy, words, input, says, type, key } = open();
    return {
      page,
      copy,
      look: () => [words.textContent, input.hasAttribute("hidden"), root.getAttribute("data-xpui-saving"), root.getAttribute("data-xpui-wrong"), says(), (root.style as unknown as { getPropertyValue(name: string): string }).getPropertyValue("--xpui-edit-in-place-grow")],
      // as somebody does: opens it, writes, presses Enter
      use: () => {
        copy.edit();
        type(`${copy.value().replace(/ and framed$/, "")} and framed`); // what the demo writes
        key("Enter");
      },
    };
  });
});

test("the marker is over with the field, by every way out, and stays hidden until it is opened again", async () => {
  const sheet = readFileSync(new URL("./edit-in-place.css", import.meta.url), "utf8");
  assert.match(sheet, /\.xpui-edit-in-place:not\(\[data-xpui-open\]\) \.xpui-caret \{ display: none; \}/, "no marker without the field open, not only while it closes");
  const ways: Array<[string, (it: ReturnType<typeof open>) => void]> = [
    ["Enter with a change", ({ type, key }) => (type("Other words"), key("Enter"))],
    ["Enter without", ({ key }) => key("Enter")],
    ["Escape", ({ type, key }) => (type("Other words"), key("Escape"))],
    ["leaving", ({ type, input }) => (type("Other words"), input.dispatchEvent(new Event("blur")))],
    ["leaving without a change", ({ input }) => void input.dispatchEvent(new Event("blur"))],
    ["Enter on a save that waits", ({ type, key, answers }) => (answers(() => Promise.resolve()), type("Other words"), key("Enter"))],
  ];
  for (const [name, out] of ways) {
    const it = open();
    it.words.dispatchEvent(Object.assign(new Event("click", { bubbles: true }), { detail: 0 }));
    assert.equal(it.root.hasAttribute("data-xpui-open"), true, name);
    out(it);
    for (let frame = 0; frame < 60; frame++) {
      await Promise.resolve();
      it.page.frames(1, 20);
      assert.equal(it.root.hasAttribute("data-xpui-open"), false, `${name}: the field is closed or closing, so the marker stays away (frame ${frame})`);
    }
    it.words.dispatchEvent(Object.assign(new Event("click", { bubbles: true }), { detail: 0 }));
    assert.equal(it.root.hasAttribute("data-xpui-open"), true, `${name}: opened again, the marker may come`);
  }
});
