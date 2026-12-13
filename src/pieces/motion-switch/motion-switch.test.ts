import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { attributes, normalizeValues, render } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { CHOICE_ATTRIBUTE, MOTION_SWITCH_EVENT, mount, type Choice } from "./motion-switch.ts";
import { HEAD, piece } from "./piece.ts";
import { place } from "./place.ts";
import { WORDS } from "./words.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

type Device = "still" | "moving";
type Stored = "still" | "moving" | "none";

/** A browser's storage that says what was asked of it. */
class Storage {
  value: string | null;
  /** Every call, as `get xpui.motion`. */
  readonly asked: string[] = [];
  blocked = false;
  constructor(value: string | null) {
    this.value = value;
  }
  getItem(key: string): string | null {
    this.asked.push(`get ${key}`);
    if (this.blocked) throw new DOMException("denied", "SecurityError");
    return this.value;
  }
  setItem(key: string, value: string): void {
    this.asked.push(`set ${key}`);
    if (this.blocked) throw new DOMException("denied", "SecurityError");
    this.value = value;
  }
  removeItem(key: string): void {
    this.asked.push(`remove ${key}`);
    if (this.blocked) throw new DOMException("denied", "SecurityError");
    this.value = null;
  }
}

/** The page's html element. The fake page's own `html` is another one than the one its document holds. */
const htmlOf = (page: Page): Item => (page.document as unknown as { documentElement: Item }).documentElement;

/** A CSS transition under way, as far as the piece asks of it. */
class FakeTransition {
  finished = 0;
  finish(): void {
    this.finished++;
  }
}
class FakeAnimation {
  finished = 0;
  finish(): void {
    this.finished++;
  }
}

interface Options {
  readonly device?: Device;
  readonly stored?: Stored;
  /** The head line has run, as it does on a page that has the piece's head. */
  readonly head?: boolean;
  /** How many copies of the piece the page has. */
  readonly copies?: number;
  /** What the store holds, whatever it is: instead of `stored`. */
  readonly raw?: string;
}

function open({ device = "moving", stored = "none", head = true, copies = 1, raw }: Options = {}) {
  const page: Page = fakePage();
  const storage = new Storage(raw ?? (stored === "none" ? null : stored));
  const transitions = [new FakeTransition(), new FakeTransition()];
  const other = new FakeAnimation();
  Object.assign(page.window, { localStorage: storage, CSSTransition: FakeTransition });
  Object.assign(page.document, { getAnimations: () => [transitions[0], other, transitions[1]] });
  page.prefersReduced(device === "still");
  if (head) runHead(page, storage);

  const heard: { still: boolean; choice: Choice }[] = [];
  page.document.addEventListener(MOTION_SWITCH_EVENT, ((event: CustomEvent) => heard.push(event.detail)) as never);

  const values = normalizeValues(piece, {});
  const roots = Array.from({ length: copies }, () => {
    const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
    page.body.append(root);
    return root;
  });
  const copy = roots.map((root) => mount(asRoot(root)));
  const [root] = roots as [Item];
  const input = (at = root): Item => at.querySelector(".xpui-switch__input")!;
  return {
    page, storage, heard, copy, root, roots, transitions, other, input,
    html: htmlOf(page),
    lines: (at = root): string[] => [".xpui-switch__is-off", ".xpui-switch__is-on"].map((selector) => at.querySelector(selector)!.textContent),
    /** What the page does when the visitor presses the switch: the box turns, `input` goes out, and the browser follows with `change`. */
    press(at = root): void {
      const box = input(at);
      Object.assign(box, { checked: !(box as unknown as HTMLInputElement).checked });
      for (const type of ["input", "change"]) box.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), {}));
    },
    still: (): boolean => (copy[0] as unknown as { still: boolean }).still,
    checked: (at = root): boolean => (input(at) as unknown as HTMLInputElement).checked,
    classes: (): string[] => ["still", "moving"].filter((name) => htmlOf(page).classList.contains(name)),
  };
}

/** Runs the piece's head line on the page, as a browser does before it reads a stylesheet. */
function runHead(page: Page, storage: Storage): void {
  const html = htmlOf(page);
  // the fake element's class list only toggles: this is `add` for it
  const documentElement = { setAttribute: (name: string, value: string) => html.setAttribute(name, value), classList: { add: (name: string) => html.classList.toggle(name, true) } };
  new Function("localStorage", "document", HEAD)(storage, { documentElement });
}

test("the head line is under 320 bytes and one line, and it is the first thing in the HTML", () => {
  assert.equal(Buffer.byteLength(HEAD), 217);
  assert.doesNotMatch(HEAD, /[<\n]/);
  const page = render(piece, {}, "html", { base: "/x/" });
  assert.ok(page.startsWith(`<script>${HEAD}</script>\n<link rel="stylesheet" href="/x/fonts/xpui-fonts.css">`), page.slice(0, 120));
  assert.ok(page.indexOf("xpui-switch.css") < page.indexOf("xpui-motion-switch.css"), "the switch's sheet comes before the piece's own");
});

test("the head line puts what is stored on the page before anything else, and reads the module's key", () => {
  const run = (value: string | null | "blocked"): { attribute: string | null; classes: string[]; asked: string[] } => {
    const page = fakePage();
    const storage = new Storage(value === "blocked" ? null : value);
    storage.blocked = value === "blocked";
    runHead(page, storage);
    const html = htmlOf(page);
    return { attribute: html.getAttribute(CHOICE_ATTRIBUTE), classes: ["still", "moving"].filter((name) => html.classList.contains(name)), asked: storage.asked };
  };
  assert.deepEqual(run("still"), { attribute: "still", classes: ["still"], asked: ["get xpui.motion"] });
  assert.deepEqual(run("moving"), { attribute: "moving", classes: ["moving"], asked: ["get xpui.motion"] });
  for (const other of [null, "", "STILL", "reduce", "still ", "device"]) assert.deepEqual(run(other), { attribute: "device", classes: [], asked: ["get xpui.motion"] }, String(other));
  assert.deepEqual(run("blocked"), { attribute: "device", classes: [], asked: ["get xpui.motion"] }, "storage that refuses is no choice, and no error");

  const module = open({ head: false });
  module.press();
  assert.deepEqual(module.storage.asked.filter((call) => !call.startsWith("get")), ["set xpui.motion"], "the module keeps what the head line reads, under the same key");
});

test("it is the library's switch named Reduce motion, off, and sends nothing in a form", () => {
  const { root, input, lines } = open();
  assert.equal(root.querySelector(".xpui-switch__name")!.textContent, "Reduce motion");
  assert.equal(input().getAttribute("role"), "switch");
  assert.equal(input().hasAttribute("name"), false);
  assert.deepEqual(lines(), ["Moving, as set on your device", "Held still, as your device asks"]);
  assert.equal(readFileSync(new URL("./markup.ts", import.meta.url), "utf8").includes("Reduce motion"), false, "the words are written once");
  assert.equal(WORDS.name, "Reduce motion");
});

test("at rest it holds still: no listener runs, nothing is kept and nothing is sent", () => {
  const { storage, heard, page } = open();
  page.frames(60);
  assert.deepEqual([storage.asked, heard, page.waiting()], [["get xpui.motion", "get xpui.motion"], [], 0], "the head line and the module read the key once each, and wrote nothing");
});

const combinations = (["still", "moving"] as const).flatMap((device) => (["still", "moving", "none"] as const).map((stored) => ({ device, stored })));

test("six combinations: the stored choice wins both ways, and without one the device decides, in the switch, its line and the page", () => {
  for (const { device, stored } of combinations) {
    const it = open({ device, stored });
    const held = stored === "none" ? device === "still" : stored === "still";
    const own = stored !== "none";
    const where = `${device} device, ${stored} stored`;
    assert.equal(it.checked(), held, `${where}: the switch`);
    assert.equal(it.still(), held, `${where}: the handle`);
    assert.deepEqual(it.lines(), [own ? WORDS.off.saved : WORDS.off.device, own ? WORDS.on.saved : WORDS.on.device], `${where}: the lines`);
    assert.deepEqual(it.classes(), stored === "none" ? [] : [stored], `${where}: the page`);
    assert.equal(it.html.getAttribute(CHOICE_ATTRIBUTE), stored === "none" ? "device" : stored, where);
    assert.deepEqual(it.heard, [], `${where}: the head line had done it all already, so nothing is told`);
  }
});

test("a stored value that is neither still nor moving is no choice, and is taken out of the store", () => {
  for (const value of ["", "STILL", "reduce", "still ", "device", "1", "{}"]) {
    const it = open({ head: false });
    it.storage.value = value;
    it.page.window.dispatchEvent(Object.assign(new Event("storage"), { key: "xpui.motion" }));
    assert.deepEqual([it.storage.value, it.classes(), it.checked(), it.html.getAttribute(CHOICE_ATTRIBUTE)], [null, [], false, "device"], JSON.stringify(value));
  }
  for (const raw of ["reduce", "STILL", ""]) {
    const early = open({ head: false, raw });
    assert.deepEqual([early.storage.value, early.classes(), early.checked()], [null, [], false], `${JSON.stringify(raw)} found when it begins`);
  }
  const kept = open({ stored: "moving" });
  kept.page.window.dispatchEvent(Object.assign(new Event("storage"), { key: "xpui.motion" }));
  assert.equal(kept.storage.value, "moving", "a real choice stays");
});

test("the four lines say where the state comes from", () => {
  assert.deepEqual(
    [open({ device: "moving" }).lines()[0], open({ device: "still" }).lines()[1], open({ stored: "still" }).lines()[1], open({ device: "still", stored: "moving" }).lines()[0]],
    ["Moving, as set on your device", "Held still, as your device asks", "Held still. Saved in this browser", "Moving. Saved in this browser"],
  );
});

test("pressed on, it keeps still, stills the page before the switch's own handler runs, and tells the page", () => {
  const it = open();
  const order: string[] = [];
  it.input().addEventListener("input", (() => order.push(`its own handler: ${it.classes().join()} ${it.storage.value}`)) as never);
  it.press();
  assert.deepEqual(order, ["its own handler: still still"]);
  assert.deepEqual([it.classes(), it.storage.value, it.html.getAttribute(CHOICE_ATTRIBUTE)], [["still"], "still", "still"]);
  assert.deepEqual(it.heard, [{ still: true, choice: "still" }]);
  assert.deepEqual(it.lines(), [WORDS.off.saved, WORDS.on.saved]);
  assert.equal(it.checked(), true);
});

test("set back to what the device says, it forgets the choice and follows the device again", () => {
  const it = open({ device: "moving" });
  it.press();
  it.press();
  assert.equal(it.storage.value, null, "the key is gone");
  assert.deepEqual([it.classes(), it.html.getAttribute(CHOICE_ATTRIBUTE), it.lines()], [[], "device", [WORDS.off.device, WORDS.on.device]]);
  assert.deepEqual(it.heard, [{ still: true, choice: "still" }, { still: false, choice: "device" }]);
  it.page.prefersReduced(true);
  assert.equal(it.checked(), true, "and it follows the device again");

  const still = open({ device: "still" });
  still.press(); // off, where the device says on
  assert.deepEqual([still.storage.value, still.classes(), still.lines(), still.heard], ["moving", ["moving"], [WORDS.off.saved, WORDS.on.saved], [{ still: false, choice: "moving" }]]);
  still.press();
  assert.deepEqual([still.storage.value, still.classes(), still.heard.at(-1)], [null, [], { still: true, choice: "device" }]);
});

test("a transition under way is finished when stillness begins, and only then", () => {
  const it = open({ device: "moving" });
  it.press();
  assert.deepEqual([it.transitions.map(({ finished }) => finished), it.other.finished], [[1, 1], 0], "its own kind only");
  it.press();
  assert.deepEqual(it.transitions.map(({ finished }) => finished), [1, 1], "motion coming back finishes nothing");

  const device = open({ device: "moving" });
  device.page.prefersReduced(true);
  assert.deepEqual([device.transitions.map(({ finished }) => finished), device.heard], [[1, 1], [{ still: true, choice: "device" }]], "also when the device is what asks");

  const kept = open({ device: "moving", stored: "moving" });
  kept.page.prefersReduced(true);
  assert.deepEqual([kept.transitions.map(({ finished }) => finished), kept.heard], [[0, 0], []], "a chosen motion is not stilled by the device");
});

test("a page that cannot finish a transition is not stopped by it", () => {
  const it = open();
  Object.assign(it.page.document, { getAnimations: () => [Object.assign(new FakeTransition(), { finish: () => { throw new DOMException("paused", "InvalidStateError"); } })] });
  assert.doesNotThrow(() => it.press());
  assert.deepEqual(it.classes(), ["still"]);
});

test("the device changing is followed without a choice, and ignored with one", () => {
  const free = open({ device: "moving" });
  free.page.prefersReduced(true);
  assert.deepEqual([free.checked(), free.lines(), free.classes(), free.storage.value], [true, [WORDS.off.device, WORDS.on.device], [], null]);
  free.page.prefersReduced(false);
  assert.deepEqual([free.checked(), free.heard], [false, [{ still: true, choice: "device" }, { still: false, choice: "device" }]]);

  for (const stored of ["still", "moving"] as const) {
    const it = open({ device: "moving", stored });
    it.page.prefersReduced(true);
    it.page.prefersReduced(false);
    assert.deepEqual([it.checked(), it.heard, it.storage.value], [stored === "still", [], stored], stored);
  }
});

test("copies on one page agree, and the page is told once", () => {
  const it = open({ copies: 3 });
  const [a, b, c] = it.roots as [Item, Item, Item];
  it.press(b);
  assert.deepEqual([a, b, c].map((at) => it.checked(at)), [true, true, true]);
  assert.deepEqual([a, b, c].map((at) => it.lines(at)), Array(3).fill([WORDS.off.saved, WORDS.on.saved]));
  assert.deepEqual(it.heard, [{ still: true, choice: "still" }]);
  it.page.prefersReduced(true);
  it.press(c); // device says still, now off: a choice to move
  assert.deepEqual([a, b, c].map((at) => it.checked(at)), [false, false, false]);
  assert.deepEqual(it.heard.length, 2);
  assert.deepEqual([it.storage.value, it.classes()], ["moving", ["moving"]]);
  it.page.prefersReduced(false);
  assert.deepEqual([a, b, c].map((at) => it.checked(at)), [false, false, false], "the chosen motion needs no change");
  assert.deepEqual(it.heard.length, 2);
});

test("another tab: its change is followed on every copy, and is not written again", () => {
  const it = open({ copies: 2 });
  const [a, b] = it.roots as [Item, Item];
  it.storage.value = "still"; // what the other tab wrote
  const before = it.storage.asked.length;
  it.page.window.dispatchEvent(Object.assign(new Event("storage"), { key: "xpui.motion" }));
  assert.deepEqual([[a, b].map((at) => it.checked(at)), it.classes(), it.heard], [[true, true], ["still"], [{ still: true, choice: "still" }]]);
  assert.deepEqual(it.storage.asked.slice(before), ["get xpui.motion", "get xpui.motion"], "each copy reads it, and nobody writes what another tab wrote");
  it.storage.value = null;
  it.page.window.dispatchEvent(Object.assign(new Event("storage"), { key: "xpui.motion" }));
  assert.deepEqual([[a, b].map((at) => it.checked(at)), it.classes()], [[false, false], []], "removed there, device here");
  it.storage.value = "still";
  it.page.window.dispatchEvent(Object.assign(new Event("storage"), { key: "other" }));
  assert.deepEqual(it.classes(), [], "another key is not ours");
  it.page.window.dispatchEvent(Object.assign(new Event("storage"), { key: null }));
  assert.deepEqual(it.classes(), ["still"], "a cleared store is read again");
});

test("storage that refuses: the choice holds for this page, and nothing throws", () => {
  const it = open({ stored: "none" });
  it.storage.blocked = true;
  assert.doesNotThrow(() => it.press());
  assert.deepEqual([it.classes(), it.checked(), it.lines()], [["still"], true, [WORDS.off.saved, WORDS.on.saved]]);
  assert.doesNotThrow(() => it.press());
  assert.deepEqual([it.classes(), it.checked()], [[], false]);
});

test("without the head line the page is set when the module begins, once, and told", () => {
  const device = open({ head: false });
  assert.deepEqual([device.html.getAttribute(CHOICE_ATTRIBUTE), device.classes(), device.heard], ["device", [], [{ still: false, choice: "device" }]]);
  const kept = open({ head: false, stored: "still", copies: 2 });
  assert.deepEqual([kept.html.getAttribute(CHOICE_ATTRIBUTE), kept.classes(), kept.checked(), kept.heard], ["still", ["still"], true, [{ still: true, choice: "still" }]]);
  assert.equal(kept.transitions[0]!.finished, 0, "nothing moved yet that needs landing");
});

test("the switch is unseen until the module has set it, and gone without scripts", () => {
  const css = readFileSync(new URL("./motion-switch.css", import.meta.url), "utf8");
  assert.match(css, /^\.xpui-motion-switch \{ display: none; \}$/m);
  assert.match(css, /:root\[data-xpui-motion-switch\] \.xpui-motion-switch,\n\.xpui-motion-switch\[data-xpui-set\] \{ display: block; \}/);
  assert.match(css, /^\.xpui-motion-switch:not\(\[data-xpui-set\]\) \{ visibility: hidden; \}$/m);
  const it = open();
  assert.equal(it.root.hasAttribute("data-xpui-set"), true);
});

test("destroyed, it hears nothing more and leaves the page as it stands", () => {
  const it = open({ stored: "still" });
  it.copy[0]!.destroy();
  assert.equal(it.root.hasAttribute("data-xpui-set"), false);
  it.page.prefersReduced(true);
  it.page.prefersReduced(false);
  it.page.window.dispatchEvent(Object.assign(new Event("storage"), { key: "xpui.motion" }));
  assert.deepEqual([it.classes(), it.heard], [["still"], []]);
  assert.equal(it.page.window.listeners.filter(({ type }) => type === "storage").length, 0);
});

test("it fits where the library's switch fits, and has its own words and no settings", () => {
  assert.deepEqual(place, { width: { least: 240, best: 340 }, shows: "itself", ignores: [] });
  assert.deepEqual(piece.params.map(({ id }) => id), ["look", "accent", "display"]);
  assert.deepEqual(piece.uses, ["switch"]);
});

test("the demo", async () => {
  await checkDemo(demo, () => {
    const it = open();
    return { page: it.page, copy: it.copy[0]!, look: () => [it.checked(), it.lines(), it.classes()] };
  });
});
