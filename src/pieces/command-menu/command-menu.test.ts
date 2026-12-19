import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, type Item } from "../dialog/fake-page.ts";
import { mount, POINT, RUN } from "./command-menu.ts";
import { demo, demoStanding } from "./demo.ts";
import { ariaKeys, hasModifier, isPressed, keyOf, readChord, shownKeys } from "./keys.ts";
import { piece } from "./piece.ts";
import { findIn } from "./search.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** Everything a reader of the page could tell apart: the tags in order, their attributes and style values, and the text. */
function dump(item: Item): string {
  const given = [...item.given].sort(([a], [b]) => a.localeCompare(b)).map(([name, value]) => `${name}="${value}"`);
  const style = [...(item.style as unknown as { properties: Map<string, string> }).properties].sort(([a], [b]) => a.localeCompare(b)).map(([name, value]) => `${name}:${value}`);
  const inside = item.nodes.map((node) => (typeof node === "string" ? node : dump(node))).join("");
  return `\n<${item.localName} ${given.join(" ")} style=${style.join(";")}${item.localName === "input" ? ` value=${item.value}` : ""}>${inside}</${item.localName}>`;
}

function open(values: object = { stands: true }, more: Record<string, string> = {}, edit: (root: Item) => void = () => {}) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  for (const [name, value] of Object.entries(more)) root.setAttribute(name, value);
  page.body.append(root);
  edit(root);
  const before = dump(root);
  const copy = mount(asRoot(root));
  const find = (part: string): Item => root.querySelector(`.xpui-command-menu__${part}`)!;
  const field = find("field");
  const rows = find("rows");
  const options = (): Item[] => rows.querySelectorAll(".xpui-command-menu__option");
  const label = (option: Item): string => option.querySelector(".xpui-command-menu__label")!.textContent;
  const ran: string[][] = [];
  const pointed: (string | undefined)[] = [];
  root.addEventListener(RUN, ((event: CustomEvent) => {
    ran.push([event.detail.value, event.detail.step ?? ""]);
    event.preventDefault(); // it stays open
  }) as never);
  root.addEventListener(POINT, ((event: CustomEvent) => void pointed.push(event.detail.value)) as never);
  return {
    page, root, copy, field, ran, pointed, before,
    chip: find("chip"),
    rows: options,
    texts: (): string[] => options().map(label),
    at: (): string | undefined => options().filter((option) => option.getAttribute("aria-selected") === "true").map(label)[0],
    type(text: string): void {
      field.value = text;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    },
    look(): unknown {
      return [copy.isOpen, copy.recent(), options().map(label), options().map((option) => option.getAttribute("aria-selected")), field.value, field.getAttribute("placeholder")];
    },
  };
}

test("words are found in any order and by their own letters, and keys are read as written", () => {
  assert.deepEqual(findIn("hf", "Hide finished")?.hits, [0, 5]);
  assert.deepEqual(findIn("hide fin", "Hide finished tasks")?.hits, [0, 1, 2, 3, 5, 6, 7]);
  assert.deepEqual(findIn("cafe", "Café au lait")?.hits, [0, 1, 2, 3], "without marks");
  assert.deepEqual([findIn("ligh", "Theme", "dark light")?.hits, findIn("ligh", "Theme", "dark light")?.also], [[], ["light"]], "found by what it means, and it says by which word");
  assert.ok(findIn("ne co", "Anemone by the corner of a street")!.score > findIn("ne co", "New", "complete")!.score, "what has every word in its name is better");
  assert.equal(findIn("xyz", "Hide finished"), undefined);
  assert.ok(findIn("fin", "Hide finished")!.score > findIn("fin", "Define")!.score, "the start of a word is better");

  const chord = readChord("Mod+Shift+L")!;
  const press = (more: object): KeyboardEvent => ({ key: "l", code: "KeyL", ctrlKey: false, metaKey: false, altKey: false, shiftKey: true, ...more }) as KeyboardEvent;
  assert.deepEqual([isPressed(chord, press({ ctrlKey: true })), isPressed(chord, press({ metaKey: true })), isPressed(chord, press({}))], [true, true, false]);
  assert.equal(keyOf({ key: "˜", code: "KeyN" }), "n", "Alt changes the letter on a Mac");
  assert.deepEqual([hasModifier(readChord("N")!), hasModifier(readChord("Alt+N")!)], [false, true]);
  assert.deepEqual([shownKeys("Mod+K"), shownKeys("Mod+K", true), ariaKeys("Mod+K")], [["Ctrl", "K"], ["Cmd", "K"], "Control+K Meta+K"]);
});

test("the keyboard: arrows go round, typing finds, Enter runs, a second step opens in the same panel and Backspace goes back", () => {
  const { page, field, copy, ran, pointed, chip, rows, texts, at, type } = open();
  field.focus();
  assert.deepEqual(texts(), ["New task", "Theme", "Hide finished tasks", "Mark all as done", "Spacing", "Start over"], "the ones used last come first");
  assert.equal(at(), "New task");
  page.press("ArrowDown");
  assert.equal(at(), "Theme");
  page.press("ArrowUp");
  page.press("ArrowUp");
  assert.equal(at(), "Start over", "round the end");
  assert.equal(page.active, field, "the focus never leaves the search line");
  assert.equal(pointed.at(-1), "reset");

  type("hid");
  assert.deepEqual([texts(), at()], [["Hide finished tasks"], "Hide finished tasks"]);
  page.press("Enter");
  assert.deepEqual(ran, [["hide-finished", ""]]);
  assert.deepEqual(copy.recent(), ["hide-finished", "new-task", "theme"]);
  const also = (): string[] => rows().map((row) => row.querySelector(".xpui-command-menu__also")?.textContent ?? "");
  type("co");
  assert.deepEqual([texts(), also()], [["Hide finished tasks", "Theme", "Spacing", "Mark all as done"], ["complete", "color", "compact", "complete"]], "the word that found it stands beside it, and the one used last comes first");
  type("done");
  assert.deepEqual([texts(), also()], [["Mark all as done", "Hide finished tasks"], ["", "done"]], "its own words come first, also before the one used last");
  type("zzz");
  assert.deepEqual(texts(), []);
  type("");
  assert.deepEqual(also().filter(Boolean), [], "and goes with the search");

  type("spacing");
  page.press("Enter");
  assert.deepEqual([texts(), field.value, field.getAttribute("placeholder"), chip.textContent, chip.hasAttribute("hidden")], [["Compact", "Roomy"], "", "Choose a spacing", "Spacing", false]);
  page.press("ArrowDown");
  page.press("Enter");
  assert.deepEqual(ran.at(-1), ["spacing-roomy", "spacing"]);
  page.press("Backspace");
  assert.deepEqual([texts().length, at()], [6, "Spacing"], "back in the first list, on the command it came from");

  page.press("L", { ctrlKey: true, shiftKey: true, code: "KeyL" }); // the keys on its rows work
  assert.deepEqual(ran.at(-1), ["theme-light", "theme"]);
});

/** A page whose commands answer to Alt chords, as a page of someone else may have written them. */
const alt = (root: Item): void => {
  for (const option of root.querySelectorAll(".xpui-command-menu__option")) {
    const value = option.getAttribute("data-xpui-value");
    if (value === "new-task") option.setAttribute("data-xpui-keys", "Alt+N");
    if (value === "theme-light") option.setAttribute("data-xpui-keys", "Alt+L");
  }
};

test("running an action in place keeps its row until the next opening", () => {
  const { copy, page, at, texts, field } = open();
  field.focus();
  const order = texts();
  copy.point("hide-finished");
  page.press("Enter");
  assert.equal(at(), "Hide finished tasks");
  assert.deepEqual(texts(), order);
  copy.into("spacing");
  page.press("ArrowDown");
  page.press("Enter");
  assert.equal(at(), "Spacing");
  assert.deepEqual(texts(), order);
  copy.close();
  page.frames(60, 20);
  copy.open();
  assert.equal(texts()[0], "Spacing");
});

test("an Alt chord is left alone when the press typed a character, as '@' is Option+L on a German Mac and a dead tilde is Option+N on a US one", () => {
  const { page, ran, copy } = open({ stands: true }, {}, alt);
  const [email] = page.read('<input type="email">') as [Item];
  page.body.append(email);
  email.focus();
  for (const [key, code] of [["@", "KeyL"], ["Dead", "KeyN"], ["~", "KeyN"], ["˜", "KeyN"]] as const) {
    const down = page.press(key, { code, altKey: true });
    assert.deepEqual([ran, down.defaultPrevented], [[], false], `${key} on ${code} is typed`);
  }
  const agrees = page.press("l", { code: "KeyL", altKey: true });
  assert.deepEqual([ran, agrees.defaultPrevented], [[["theme-light", "theme"]], true], "where Alt leaves the letter as it is, it is the command");
  page.press("n", { code: "KeyN", altKey: true });
  assert.deepEqual(ran.at(-1), ["new-task", ""]);
  const found = page.press("k", { code: "KeyK", ctrlKey: true, altKey: true });
  assert.equal(found.defaultPrevented, false, "and a key that is no command of its own is left to the page");
  copy.destroy();
});

test("destroyed, it leaves the markup as it was before it was mounted, and the same markup can be mounted again", () => {
  for (const stands of [true, false]) {
    const { page, root, copy, before } = open({ stands }, {}, alt);
    if (!stands) page.press("k", { ctrlKey: true });
    copy.destroy();
    page.frames(60, 20);
    assert.equal(dump(root), before, `stands ${stands}: nothing of it is left`);

    const again = mount(asRoot(root));
    assert.deepEqual(again.values(), ["new-task", "hide-finished", "finish-all", "theme", "spacing", "reset"]);
    again.open();
    again.into("theme");
    assert.deepEqual(root.querySelectorAll(".xpui-command-menu__rows .xpui-command-menu__option").map((option) => option.querySelector(".xpui-command-menu__label")!.textContent), ["Light", "Dark"], "its second step has its rows");
    again.destroy();
    assert.equal(dump(root), before, `stands ${stands}: and after the second time`);
  }
});

test("destroyed in the middle of a second step, with a search typed, nothing of the step is left", () => {
  for (const stands of [true, false]) {
    const { page, root, copy, before, type } = open({ stands }, {}, alt);
    if (!stands) page.press("k", { ctrlKey: true });
    copy.into("theme");
    type("li");
    page.press("ArrowDown");
    page.frames(20, 20);
    assert.ok(root.querySelector(".xpui-command-menu__hit"), "a letter that matched is lit");
    copy.destroy();
    page.frames(60, 20);
    assert.equal(dump(root), before);
    assert.equal(root.querySelector("[data-xpui-step]"), null);
    assert.deepEqual(root.querySelectorAll(".xpui-command-menu__also, .xpui-command-menu__hit"), []);
    assert.deepEqual(root.querySelectorAll('[aria-selected="true"]'), []);
  }
});

test("Ctrl K brings it over the page and back, also out of its own place, and can be switched off", async () => {
  const { page, root, copy, field } = open();
  const html = page.document.querySelector("html")!;
  const panel = root.querySelector(".xpui-command-menu__window")!;
  const state = (): boolean[] => [copy.isOpen, panel.matches(":modal"), html.hasAttribute("data-xpui-behind"), page.active === field];
  field.focus();
  for (const closes of ["Escape", "k"]) {
    page.press("k", { ctrlKey: true });
    assert.deepEqual(state(), [true, true, true, true], "over the page");
    page.press(closes, closes === "k" ? { metaKey: true } : {});
    assert.equal(html.hasAttribute("data-xpui-behind"), false, "the page is free at once");
    page.frames(60, 20);
    assert.deepEqual(state(), [true, false, false, true], "in its place again, and so is the focus");
  }
  for (const stands of [true, false]) {
    const lone = open({ stands });
    lone.page.active = undefined;
    lone.page.press("k", { ctrlKey: true });
    assert.equal(lone.page.active, lone.field);
    await Promise.resolve(); // it has been told that the panel left its place, as it has before anyone can press again
    lone.page.press("Escape");
    await Promise.resolve(); // the dialog tells that it has closed
    lone.page.frames(60, 20);
    assert.ok(!lone.page.active || lone.page.active === lone.page.body, "nothing had the focus, and nothing has it now");
  }
  const quiet = open({ stands: false }, { "data-xpui-shortcut": "false" });
  quiet.page.press("k", { ctrlKey: true });
  assert.equal(quiet.copy.isOpen, false);
  const opener = quiet.root.querySelector(".xpui-command-menu__opener")!;
  assert.deepEqual([opener.hasAttribute("aria-keyshortcuts"), opener.querySelector(".xpui-command-menu__shown")!.hasAttribute("hidden")], [false, true]);
});

test("in its own place nothing is lit while nobody is in it, also after it was over the page", async () => {
  const { page, root, field, pointed } = open();
  const list = root.querySelector(".xpui-command-menu__list")!;
  const lit = (): number => Math.round(Number((list.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-command-menu-on")));
  assert.equal(lit(), 0, "as it stands there at first");
  field.focus();
  page.frames(60, 20);
  assert.equal(lit(), 1);
  page.press("ArrowDown");
  field.blur();
  page.frames(60, 20);
  assert.deepEqual([lit(), pointed.at(-1)], [0, undefined]);
  for (const closes of ["Escape", "k"]) {
    page.press("k", { ctrlKey: true });
    await Promise.resolve();
    page.frames(60, 20);
    assert.equal(lit(), 1, "over the page");
    page.press(closes, { ctrlKey: closes === "k" });
    await Promise.resolve();
    page.frames(60, 20);
    assert.equal(lit(), 0, `${closes}: in its place again`);
  }
});

test("only a list with more rows than room keeps the wheel to itself, and only over the page", () => {
  for (const [high, over] of [[600, true], [200, false]] as const) {
    const { page, root } = open();
    const style = (page.window as unknown as { getComputedStyle(of: Item): object }).getComputedStyle;
    Object.assign(page.window, { getComputedStyle: (of: Item) => ({ ...style(of), maxHeight: "384px" }) });
    root.querySelector(".xpui-command-menu__content")!.box = { left: 0, top: 0, width: 300, height: high };
    const keeps = (): boolean => root.querySelector(".xpui-command-menu__list")!.hasAttribute("data-xpui-keeps");
    assert.equal(keeps(), false, "standing in its place the page has the wheel");
    page.press("k", { ctrlKey: true });
    assert.equal(keeps(), over, `${high}px of rows in 384, over the page`);
    page.press("Escape");
    page.frames(60, 20);
    assert.equal(keeps(), false, "in its place again");
  }
});

test("the surface keeps the height it opened with, in a second step and while something is typed, and measures again when it opens anew", () => {
  const { page, root, copy, type } = open();
  const content = root.querySelector(".xpui-command-menu__content")!;
  const list = root.querySelector(".xpui-command-menu__list")!.style as unknown as CSSStyleDeclaration;
  const px = (name: string): number => parseFloat(list.getPropertyValue(`--xpui-command-menu-${name}`));
  const high = (tall: number, change: () => void): number[] => {
    content.box = { left: 0, top: 0, width: 300, height: tall };
    change();
    const seen = new Set<number>();
    for (let i = 0; i < 60; i++) {
      page.frames(1, 16);
      seen.add(Math.round(px("height") + px("left")));
    }
    assert.ok(Math.abs(px("height") - tall) < 1, "the list itself is as high as its rows");
    return [...seen];
  };
  copy.close();
  page.frames(60, 20);
  high(240, () => copy.open());
  assert.deepEqual(high(80, () => copy.into("theme")), [240], "a second step");
  assert.deepEqual(high(240, () => copy.back()), [240], "and back");
  assert.deepEqual(high(40, () => type("task")), [240], "something typed");
  copy.close();
  page.frames(60, 20);
  assert.equal(high(120, () => copy.open()).at(-1), 120, "opened anew");
});

test("its demos can be stopped anywhere, and leave the first look", async () => {
  for (const [one, values] of [[demo, {}], [demoStanding, { stands: true }]] as const) {
    await checkDemo(one, () => {
      const { page, root, copy, look } = open(values);
      return { page, copy, look, use: () => void root.dispatchEvent(new CustomEvent(RUN, { bubbles: true, detail: { value: "new-task", label: "New task" } })) };
    });
  }
});
