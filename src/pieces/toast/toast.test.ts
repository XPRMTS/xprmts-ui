import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { readFileSync } from "node:fs";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { demo, demoFor } from "./demo.ts";
import { mountToast } from "./inside.ts";
import { toastMarkup } from "./markup.ts";
import { piece } from "./piece.ts";
import { events, mount, type ToastOptions } from "./toast.ts";
import { isSameButNumber } from "./turn.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (values: object): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};

/** A button, the toast with its own markup, and another button after it. */
function open(values: object = {}, { page = fakePage(), dir = "ltr" }: { page?: Page; dir?: string } = {}) {
  const [root] = page.read(markup(values)) as [Item];
  const [before, after] = page.read("<button>Before</button><button>After</button>") as [Item, Item];
  page.body.setAttribute("dir", dir);
  page.body.append(before, root, after);
  const place = root.querySelector(".xpui-toast__place")!;
  const surface = root.querySelector(".xpui-toast__surface")!;
  surface.box = { left: 600, top: 724, width: 384, height: 52 };
  place.box = { ...surface.box };
  const copy = mount(asRoot(root));
  const told: string[] = [];
  root.addEventListener(events.close, (({ detail }: CustomEvent) => told.push(`${detail.words}: ${detail.reason}`)) as never);
  root.addEventListener(events.act, (({ detail }: CustomEvent) => told.push(`act on ${detail.value}`)) as never);
  const read = (of: Item, name: string): number => Number((of.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-toast-${name}`));
  const number = (name: string): number => read(place, name);
  const sheets = (): { of: string; x: number; y: number; w: number; h: number; isToast: boolean }[] =>
    root.querySelectorAll(".xpui-toast__sheet").map((one) => ({ of: one.querySelector(".xpui-toast__was")?.textContent ?? "", x: read(one, "x"), y: read(one, "y"), w: read(one, "w"), h: read(one, "h"), isToast: one.hasAttribute("data-xpui-base") }));
  const item = (): Item => surface.nodes.at(-1) as Item;
  return {
    page, root, place, surface, before, after, copy, told, item, number, sheets,
    opener: root.querySelector(".xpui-toast__opener")!,
    part: (name: string): Item | null => item().querySelector(`.xpui-toast__${name}`),
    show: (words: string, options?: ToastOptions) => copy.show(words, options),
    /** All that stand there, also one on its way out. */
    words: (): string[] => surface.querySelectorAll(".xpui-toast__words").map((words) => words.textContent),
    settle: () => page.frames(200),
    pass(ms: number) {
      for (let at = 0; at < ms; at += 20) {
        mock.timers.tick(20); // a timer that sets the next one needs small steps
        page.frames(1, 20);
      }
      page.frames(200);
    },
    isShown: () => place.matches(":popover-open"),
    region: (): string[] => [...page.document.inside()].find((at) => at.hasAttribute("data-xpui-region"))?.nodes.map((line) => (line as Item).textContent) ?? [],
    look: () => [place.matches(":popover-open"), surface.querySelectorAll(".xpui-toast__message").map((one) => [one.querySelector(".xpui-toast__words")!.textContent, one.hasAttribute("inert")]), sheets(), number("sunk"), number("aside"), place.hasAttribute("data-xpui-turns")],
  };
}

test("it says what happened without taking the focus, and is read out once", () => {
  const { page, opener, words, isShown, region, settle, number, show, pass } = open();
  page.click(opener);
  assert.deepEqual([words(), isShown()], [["3 files archived"], true]);
  assert.equal(page.active, opener);
  settle();
  assert.deepEqual([number("sunk"), number("ink")], [0, 1]);
  pass(300);
  assert.deepEqual(region(), ["3 files archived"]);
  show("Link copied");
  pass(300);
  assert.deepEqual(region(), ["3 files archived", "Link copied"]);
});

test("its time is 6 s, a third longer with an answer, twice as long in trouble, no end when trouble asks for an answer, and any other that is asked for", () => {
  for (const [options, ms] of [[{}, 6000], [{ act: "Undo" }, 8000], [{ trouble: true }, 12000], [{ seconds: 3 }, 3000]] as const) {
    const { show, pass, words, told, isShown } = open();
    show("Saved", options);
    pass(ms - 100);
    assert.deepEqual([words(), told], [["Saved"], []]);
    pass(200);
    assert.deepEqual([words(), told, isShown()], [[], ["Saved: time"], false]);
  }
  const { show, pass, words } = open({ seconds: 10 });
  show("Saved");
  pass(9900);
  assert.deepEqual(words(), ["Saved"]);
  show("Stays", { seconds: Infinity });
  pass(90_000);
  assert.deepEqual(words(), ["Stays"]);
  show("Asks", { act: "Try again", trouble: true });
  pass(90_000);
  assert.deepEqual(words(), ["Asks"]);
  const calm = open();
  calm.page.prefersReduced(true);
  calm.show("Stays", { seconds: Infinity });
  calm.pass(90_000);
  assert.deepEqual(calm.words(), ["Stays"]);
});

test("its time stands still while the pointer or the focus is on it, in a hidden page, and behind a dialog it is not in", () => {
  const holds: Record<string, (its: ReturnType<typeof open>) => () => void> = {
    pointer: ({ page, surface }) => (page.pointer("pointerenter", surface), () => page.pointer("pointerleave", surface)),
    focus: ({ page, part, after }) => ((page.byKey = true), part("close")!.focus(), () => after.focus()),
    hidden({ page }) {
      const turn = (on: boolean): void => {
        Object.defineProperty(page.document, "hidden", { value: on, configurable: true });
        page.document.dispatchEvent(new Event("visibilitychange"));
      };
      turn(true);
      return () => turn(false);
    },
    dialog({ page }) {
      const [dialog] = page.read("<dialog data-modal><button>Yes</button></dialog>") as [Item];
      page.body.append(dialog);
      dialog.querySelector("button")!.focus();
      return () => (dialog.removeAttribute("data-modal"), dialog.dispatchEvent(new Event("close")));
    },
  };
  for (const [name, hold] of Object.entries(holds)) {
    const its = open();
    its.show("Saved");
    its.pass(5000);
    const goOn = hold(its);
    its.pass(60_000);
    assert.deepEqual(its.words(), ["Saved"], `${name}: it waits`);
    goOn();
    its.pass(800);
    assert.deepEqual(its.words(), ["Saved"], `${name}: it has the time left that it had`);
    its.pass(400);
    assert.deepEqual(its.words(), [], `${name}: and goes`);
  }
});

test("after a press with the mouse that moves away its time runs, though the pressed button keeps the focus", () => {
  const { page, opener, pass, words } = open();
  page.click(opener);
  assert.equal(page.active, opener);
  pass(7900);
  assert.deepEqual(words(), ["3 files archived"]);
  pass(300);
  assert.deepEqual([words(), page.active], [[], opener]);
});

test("a newer message takes its place in the same surface: the old words go first, the buttons stay, the height changes once", () => {
  const { page, opener, show, words, item, surface, sheets, settle, told, isShown, pass } = open();
  page.click(opener);
  settle();
  surface.box.height = 66; // as it is as soon as the next words are in it
  show("Link copied");
  const [old] = surface.querySelectorAll(".xpui-toast__message");
  assert.deepEqual([words(), item().getAttribute("data-xpui-is"), old!.getAttribute("data-xpui-is"), old!.hasAttribute("inert"), item().hasAttribute("data-xpui-keeps")], [["3 files archived", "Link copied"], "next", "leaving", true, false]);
  assert.deepEqual([told, isShown()], [["3 files archived: newer"], true]);
  mock.timers.tick(100);
  settle();
  assert.deepEqual([words(), sheets()], [["Link copied"], [{ of: "", x: 0, y: 0, w: 384, h: 66, isToast: true }]]);
  show("Photo copied");
  assert.ok(item().hasAttribute("data-xpui-keeps"), "the same cross stays where it is");
  pass(6100);
  assert.deepEqual([words(), told.at(-1)], [[], "Photo copied: time"], "it has its own time");
});

test("the same press again is seen again, with all its time", () => {
  for (const holds of ["undo", "trouble"]) {
    const { page, opener, item, pass, words } = open({ holds });
    page.click(opener);
    pass(5000);
    const first = item();
    page.click(opener);
    assert.ok(item() !== first && item().getAttribute("data-xpui-is") === "next");
    pass(5000);
    assert.equal(words().length, 1);
  }
});

test("what went wrong is not pushed away: newer ones wait until it has gone, and of the good news only the newest", () => {
  const { page, show, words, part, pass, told } = open();
  show("Invoice is open", { act: "Try again", trouble: true });
  show("Link copied");
  show("Draft saved");
  show("Disk is full", { trouble: true });
  pass(200);
  assert.deepEqual(words(), ["Invoice is open"]);
  page.click(part("act")!);
  pass(200);
  assert.deepEqual([words(), told], [["Disk is full"], ["Invoice is open: act", "act on null"]]);
  show("Draft saved again")();
  page.click(part("close")!);
  pass(200);
  assert.deepEqual(words(), []);
  show("Disk is full", { trouble: true });
  show("Draft saved");
  page.click(part("close")!);
  pass(200);
  assert.deepEqual(words(), ["Draft saved"]);
});

test("one with the focus in it stays until the focus leaves", () => {
  const { page, show, words, part, after, pass } = open();
  show("First");
  part("close")!.focus();
  show("Second");
  pass(20_000);
  assert.deepEqual(words(), ["First"]);
  after.focus();
  pass(200);
  assert.deepEqual([words(), page.active], [["Second"], after]);
});

test("a dialog that holds the toast doesn't stop it", () => {
  const its = open();
  const [dialog] = its.page.read("<dialog data-modal></dialog>") as [Item];
  its.page.body.append(dialog);
  dialog.append(its.root);
  its.show("Saved");
  its.pass(6100);
  assert.deepEqual(its.words(), []);
});

test("the answer tells the page, after the focus is back where it came from", () => {
  const { page, root, opener, told, words, part, settle } = open();
  const focused: (Item | undefined)[] = [];
  root.addEventListener(events.act, (() => focused.push(page.active)) as never);
  page.click(opener);
  page.byKey = true;
  part("act")!.focus();
  page.press("Enter");
  assert.deepEqual(told, ["3 files archived: act", "act on 3 files"]);
  assert.equal(focused[0], opener);
  settle();
  assert.deepEqual(words(), []);
});

test("the cross is named after its message, and after it or Escape the focus is back where it was", () => {
  for (const key of ["Enter", "Escape"]) {
    const { page, before, show, part, told, settle, words } = open();
    before.focus();
    show("Saved");
    page.press("F8");
    assert.equal(part("close")!.getAttribute("aria-label"), "Close: Saved");
    assert.equal(page.active, part("close"));
    page.press(key);
    assert.equal(page.active, before);
    settle();
    assert.deepEqual([words(), told], [[], ["Saved: close"]]);
  }
});

test("F8 goes to the answer, and only while there is a message", () => {
  const { page, opener, part } = open();
  assert.equal(page.press("F8").defaultPrevented, false);
  page.click(opener);
  assert.equal(page.press("F8").defaultPrevented, true);
  assert.equal(page.active, part("act"));
});

test("the focus goes back to what had it last, not to what the page named", () => {
  const { page, before, after, show } = open();
  show("Row deleted", { from: asRoot(after) });
  before.focus();
  page.press("F8");
  page.press("Escape");
  assert.equal(page.active, before);
});

test("if what had the focus is gone, it goes to what the page named, else to the piece's own button", () => {
  for (const named of [true, false]) {
    const { page, before, after, opener, show } = open();
    before.focus();
    show("Row deleted", named ? { from: asRoot(after) } : {});
    page.press("F8");
    before.remove();
    page.press("Escape");
    assert.equal(page.active, named ? after : opener);
  }
});

test("it comes from below its edge and goes back there softly: never from one frame to the next, and whole", () => {
  for (const stands of [false, true]) {
    const { page, show, number, settle, words, place } = open({ stands });
    if (stands) page.press("F8"), page.press("Escape"), settle();
    const takeAway = show("Saved");
    for (let i = 0, last = Infinity; i < 6; i++, last = number("sunk")) {
      page.frames(1);
      assert.ok(number("sunk") < last && number("sunk") > 0 && number("ink") === 1);
    }
    settle();
    assert.deepEqual([number("sunk"), place.hasAttribute("data-xpui-sinks")], [0, false]);
    takeAway();
    for (let i = 0, last = 0; words().length > 0; i++, last = number("sunk")) {
      page.frames(1);
      assert.ok(number("sunk") - last < 20 && i < 100);
      assert.equal(place.hasAttribute("data-xpui-sinks"), stands && words().length > 0, "in the page there is an edge for it to go into");
    }
    assert.equal(page.waiting(), 0);
  }
});

/** A list of three rows above the toast, and what takes them out of it and puts them back. */
function list(values: object = {}) {
  const its = open(values);
  const { page } = its;
  const [ul] = page.read("<ul><li>One</li><li>Two</li><li>Three</li></ul>") as [Item];
  page.body.append(ul);
  const rows = ul.querySelectorAll("li");
  rows.forEach((row, i) => (row.box = { left: 600, top: 100 + 44 * i, width: 300, height: 44 }));
  const takes: HTMLElement[] = [];
  const archive = (...which: number[]): void => {
    const gone = which.map((i) => rows[i]!);
    takes.push(...gone.map(asRoot));
    its.show(`${takes.length} ${takes.length === 1 ? "file" : "files"} archived`, { act: "Undo", takes: [...takes] });
    for (const row of gone) row.remove();
  };
  its.root.addEventListener(events.act, (() => {
    ul.replaceChildren(...rows);
    takes.length = 0;
  }) as never);
  return { ...its, rows, archive };
}

test("the rows it is about push together, travel as one, and that one turns into the message; the answer sends them back the same way", () => {
  const { page, archive, sheets, number, settle, part, words, told, rows } = list();
  archive(0, 1, 2);
  assert.deepEqual(sheets().map(({ of, isToast }) => [of, isToast]), [["Three", false], ["Two", false], ["One", true]], "the first lies on the others");
  assert.deepEqual([sheets().map(({ y }) => y), number("ink"), number("sunk")], [[-544, -588, -632], 0, 0], "each begins where its row stood");
  let turned = 0;
  for (let i = 0, last = number("ink"); i < 200; i++, last = number("ink")) {
    page.frames(1);
    if (last === 0 && number("ink") > 0) turned = sheets().find(({ isToast }) => isToast)!.y;
    assert.ok(number("ink") >= last && number("ink") - last < 0.5);
  }
  assert.ok(turned < 0 && turned > -60, "it turns near its place");
  assert.deepEqual([sheets(), number("ink"), page.waiting()], [[{ of: "One", x: 0, y: 0, w: 384, h: 52, isToast: true }], 1, 0]);
  page.click(part("act")!);
  assert.deepEqual(told, ["3 files archived: act", "act on null"]);
  assert.deepEqual(sheets().map(({ of }) => of).sort(), ["One", "Three", "Two"]);
  page.frames(1);
  assert.ok(number("ink") < 1 && number("ink") > 0.8, "back the same way, from where it is");
  settle();
  assert.deepEqual([sheets(), words(), page.waiting(), rows.every((row) => row.isConnected)], [[], [], 0, true]);
});

test("one after another they gather in one message: the number turns when the row is there, and the answer brings back all", () => {
  const { archive, sheets, part, page, settle, item, told, pass, region } = list();
  const number = (): string | undefined => part("words")!.querySelector(".xpui-rolling-number__said")?.textContent;
  archive(1);
  settle();
  const first = item();
  archive(2);
  assert.deepEqual([item() === first, part("words")!.textContent, sheets().length], [true, "1 file archived", 2], "the same message, and the second row on its way");
  pass(1600);
  assert.deepEqual([number(), part("words")!.querySelector(".xpui-toast__noun")!.textContent, part("words")!.querySelector(".xpui-toast__rest")!.textContent, sheets().length], ["2", " files", " archived", 1]);
  archive(0);
  pass(1600);
  assert.deepEqual([number(), item() === first, region().at(-1)], ["3", true, "3 files archived"]);
  page.click(part("act")!);
  settle();
  assert.deepEqual([sheets(), told.at(-2)], [[], "3 files archived: act"]);
});

test("quickly one after another each is counted as it gets there, not only once the last one is there", () => {
  const { archive, part, page, item, sheets, pass } = list();
  archive(0);
  page.frames(12);
  const first = item();
  archive(1);
  page.frames(12);
  archive(2);
  const third = (): number => sheets().find(({ of }) => of === "Three")!.y;
  for (let i = 0; i < 100 && !part("noun"); i++) page.frames(1);
  assert.equal(part("noun")!.textContent, " files");
  assert.ok(third() < -100, "the third is still on its way");
  pass(1600);
  assert.deepEqual([part("words")!.querySelector(".xpui-rolling-number__said")!.textContent, item() === first, sheets().length, page.waiting()], ["3", true, 1, 0]);
});

test("at rest the surface is as large as its words need, also after another row has joined it", () => {
  const { archive, root, pass } = list();
  const moves = (): boolean => root.querySelector(".xpui-toast__sheets")!.hasAttribute("data-xpui-moves");
  archive(0);
  assert.equal(moves(), true);
  pass(700);
  assert.equal(moves(), false);
  archive(1);
  pass(700);
  assert.equal(moves(), false);
});

test("coming back from below its edge it brings its new words along, and nothing of the old ones", () => {
  const { archive, part, page, item, settle, words } = list({ stands: true });
  archive(0);
  settle();
  item().querySelector(".xpui-toast__close")!.click();
  page.frames(8);
  archive(1);
  assert.deepEqual([words(), part("words")!.parentNode!.getAttribute("data-xpui-is")], [["2 files archived"], null]);
});

test("pressed at any moment it goes on from there, and nothing is left over", () => {
  for (const frames of [0, 2, 8, 14, 25]) {
    const { page, archive, sheets, pass, part, words, item } = list({ stands: true });
    archive(0, 1, 2);
    page.frames(frames);
    page.click(part("act")!);
    page.frames(frames);
    archive(0, 2);
    pass(700);
    assert.deepEqual([words(), sheets().length], [["2 files archived"], 1], `${frames} frames`);
    page.frames(frames);
    item().querySelector(".xpui-toast__close")!.click();
    page.frames(frames / 2);
    archive(1);
    pass(700);
    assert.deepEqual([words().length, sheets().length, page.waiting()], [1, 1, 0], `${frames} frames`);
  }
});

test("pushed out it goes, a short way or a slow one brings it back, and the other way it hardly moves", () => {
  const push = (far: number, ms: number, { type = "pointerup", values = {}, dir = "ltr" } = {}) => {
    const its = open(values, { dir });
    its.show("Saved");
    its.settle();
    const words = its.part("words")!;
    its.page.pointer("pointerdown", words, { pointerType: "touch", at: 0 });
    its.page.pointer("pointermove", words, { pointerType: "touch", clientX: far, at: ms });
    const during = its.number("aside");
    its.page.pointer(type, words, { pointerType: "touch", clientX: far, at: ms });
    its.settle();
    return { ...its, during, aside: its.number("aside") };
  };
  for (const [far, ms, more] of [[100, 900, {}], [30, 100, {}], [-30, 100, { dir: "rtl" }], [-100, 900, { values: { align: "start" } }], [100, 900, { values: { align: "start" }, dir: "rtl" }]] as const) {
    const { told, words, during } = push(far, ms, more);
    assert.deepEqual([told, words(), during], [["Saved: swipe"], [], far], `${far} px in ${ms} ms`);
  }
  const next = open();
  next.show("First", { trouble: true });
  next.show("Second");
  next.settle();
  next.page.pointer("pointerdown", next.part("words")!, { at: 0 });
  next.page.pointer("pointermove", next.page.body, { clientX: 100, at: 900 });
  next.page.pointer("pointerup", next.page.body, { clientX: 100, at: 900 });
  next.settle();
  assert.deepEqual([next.words(), next.number("aside"), next.number("sunk")], [["Second"], 0, 0], "the next one comes up after it");
  for (const [far, ms, more] of [[60, 900, {}], [10, 50, {}], [-200, 100, {}], [100, 900, { type: "pointercancel" }]] as const) {
    const { told, words, during, aside } = push(far, ms, more);
    assert.deepEqual([told, words(), during, aside], [[], ["Saved"], far < 0 ? far * 0.18 : far, 0], `${far} px in ${ms} ms`);
  }
});

test("a count that arrives while it is pushed aside brings its words and its answer along, and nothing is lost", () => {
  for (const [far, ms, at, closed] of [[40, 900, "while it comes back", "newer"], [100, 900, "while it flies", "swipe"]] as const) {
    const { show, part, page, place, words, settle, isShown, number, item, surface, told } = open();
    show("1 file archived", { act: "Undo" });
    settle();
    const touched = part("words")!;
    page.pointer("pointerdown", touched, { pointerType: "touch", at: 0 });
    page.pointer("pointermove", touched, { pointerType: "touch", clientX: far, at: ms });
    page.pointer("pointerup", touched, { pointerType: "touch", clientX: far, at: ms });
    page.frames(2);
    assert.notEqual(number("aside"), 0, `it is pushed aside ${at}`);
    show("2 files archived", { act: "Undo" });
    settle();
    const messages = surface.querySelectorAll(".xpui-toast__message");
    assert.deepEqual([words(), messages.length, isShown(), part("act")?.textContent, number("aside"), item().hasAttribute("inert")], [["2 files archived"], 1, true, "Undo", 0, false], at);
    assert.ok(place.matches(":popover-open"));
    assert.deepEqual(told, [`1 file archived: ${closed}`], `the page is told once why the first one is over, ${at}`);
  }
});

test("a message that has closed leaves no line of its time behind, and the next one draws its own", (t) => {
  const its = open();
  const made: { cancelled: boolean }[] = [];
  const proto = Object.getPrototypeOf(its.surface) as { animate: (this: unknown, keys: unknown, timing: { duration: number; fill?: string }) => { cancel(): void } };
  const animate = proto.animate;
  proto.animate = function (this: unknown, keys, timing) {
    const one = animate.call(this, keys, timing);
    if (timing.fill === "both" && timing.duration > 0) {
      const seen = { cancelled: false };
      const cancel = one.cancel.bind(one);
      one.cancel = () => { seen.cancelled = true; cancel(); };
      made.push(seen);
    }
    return one;
  };
  t.after(() => void (proto.animate = animate));
  for (const words of ["One", "Two", "Three"]) {
    its.show(words);
    its.settle();
    its.page.click(its.part("close")!);
    its.pass(1600);
  }
  assert.deepEqual(its.words(), []);
  assert.ok(made.length >= 3, "each message drew its time");
  assert.deepEqual(made.filter(({ cancelled }) => !cancelled).length, 0, "none stays behind, paused");
});

test("only a count rolls: a number inside a name, a file ending, a decimal or a code is another message", () => {
  for (const [was, is] of [["1 file archived", "2 files archived"], ["Archived 1 file", "Archived 12 files"], ["3 of 10 sent", "4 of 10 sent"], ["Saved 9 items.", "Saved 10 items."]]) assert.equal(isSameButNumber(was!, is!), true, `${was} / ${is}`);
  for (const [was, is] of [["Invoice 0142.pdf archived", "Invoice 0143.pdf archived"], ["Version 1.2 saved", "Version 1.3 saved"], ["Order #4821 sent", "Order #4822 sent"], ["Saved as draft-7", "Saved as draft-8"], ["Back at 10:15", "Back at 10:16"], ["Sent to a2b", "Sent to a3b"]]) assert.equal(isSameButNumber(was!, is!), false, `${was} / ${is}`);
});

test("its note is in American spelling", () => {
  const note = readFileSync(new URL("./note.md", import.meta.url), "utf8");
  assert.deepEqual(note.match(/\b(colours?|greys?|centres?|neighbours?|cancelled|labelled|harbours?)\b/gi) ?? [], []);
});

test("a count that goes on and on hangs no listener on the mount for each number, and destroy lets the number go", (t) => {
  const added: string[] = [];
  const add = AbortSignal.prototype.addEventListener;
  AbortSignal.prototype.addEventListener = function (this: AbortSignal, ...more: Parameters<AbortSignal["addEventListener"]>) {
    if (more[0] === "abort" && typeof more[1] === "function") added.push(more[1].name);
    return add.apply(this, more);
  };
  t.after(() => void (AbortSignal.prototype.addEventListener = add));
  const { show, pass, part, copy } = open();
  show("1 file archived", { act: "Undo" });
  pass(100);
  const before = added.length;
  for (let n = 2; n <= 7; n++) {
    show(`${n} files archived`, { act: "Undo" });
    pass(100);
  }
  pass(1600);
  assert.equal(part("words")!.querySelector(".xpui-rolling-number__said")?.textContent, "7");
  assert.equal(added.slice(before).filter((name) => name === "destroy").length, 0, "no number hangs a listener of its own on the mount");
  const number = part("words")!.querySelector(".xpui-rolling-number")!;
  assert.equal(number.hasAttribute("data-xpui-rolls"), true);
  copy.destroy();
  assert.equal(number.hasAttribute("data-xpui-rolls"), false, "destroy lets the number go");
});

test("after many counted series, only the number that is still on show is alive", () => {
  const { show, pass, item, words } = open();
  const numbers: { hasAttribute(name: string): boolean }[] = [];
  for (let series = 0; series < 20; series++) {
    show(`Set ${series}: 1 file`, { act: "Undo" });
    pass(100);
    show(`Set ${series}: 2 files`, { act: "Undo" });
    pass(1600);
    numbers.push(item().querySelector(".xpui-rolling-number")!);
  }
  assert.deepEqual([words().length, item().querySelector(".xpui-rolling-number__said")!.textContent], [1, "2"]);
  assert.deepEqual(numbers.map((one) => one.hasAttribute("data-xpui-rolls")), [...Array(19).fill(false), true], "the numbers of the parts that have gone are let go of");
});

test("after reset the standing message is back with its own words, and a count starts again from there", () => {
  const { show, pass, copy, words, item } = open({ stands: true });
  const said = (): string | undefined => item().querySelector(".xpui-rolling-number__said")?.textContent;
  assert.deepEqual(words(), ["3 files archived"]);
  show("4 files archived");
  pass(1600);
  assert.equal(said(), "4");
  copy.reset();
  pass(200);
  assert.deepEqual(words(), ["3 files archived"], "the words of the markup, not the last count");
  show("5 files archived");
  pass(1600);
  assert.equal(said(), "5", "the count turns again");
  copy.reset();
  pass(200);
  show("6 files archived");
  pass(1600);
  assert.deepEqual([said(), words().length], ["6", 1]);
  copy.destroy();
  assert.equal(item().querySelector(".xpui-toast__words")!.textContent, "3 files archived", "destroy puts the markup back");
});

test("what a count writes into the standing message is put back by reset and by destroy: every attribute, the cross's name and the words", () => {
  /** Everything the page can read of every element in the toast: its attributes, and for the words and the cross what they say. */
  const snapshot = (root: Item): Map<Item, string> =>
    new Map([...root.inside()].map((one) => [one, JSON.stringify([...(one as unknown as { given: Map<string, string> }).given].sort(([a], [b]) => a.localeCompare(b)))] as const));
  /** What was there and is still there. The layer of sheets is the piece's own machinery and is made again, so a sheet is only counted. */
  const differences = (now: Map<Item, string>, then: Map<Item, string>): string[] =>
    [...then.keys()].filter((one) => now.has(one) && now.get(one) !== then.get(one)).map((one) => `${one.is}: ${then.get(one)} became ${now.get(one)}`);
  for (const counts of [["4 files archived", "5 files archived"], ["4 files archived", "Link copied", "5 files archived"]]) {
    const page = fakePage();
    const [root] = page.read(markup({ stands: true })) as [Item];
    page.body.append(root);
    const [place, surface] = [root.querySelector(".xpui-toast__place")!, root.querySelector(".xpui-toast__surface")!];
    surface.box = { left: 600, top: 724, width: 384, height: 52 };
    place.box = { ...surface.box };
    const standing = root.querySelector(".xpui-toast__message")!;
    const cross = standing.querySelector(".xpui-toast__close")!;
    const [first, firstName, firstWords] = [snapshot(root), cross.getAttribute("aria-label"), standing.querySelector(".xpui-toast__words")!.textContent];
    const its = mount(asRoot(root));
    const mounted = snapshot(root);
    const pass = (ms: number): void => {
      for (let at = 0; at < ms; at += 20) {
        mock.timers.tick(20);
        page.frames(1, 20);
      }
      page.frames(200);
    };
    for (const words of counts) {
      its.show(words);
      pass(1600);
    }
    assert.notEqual(cross.getAttribute("aria-label"), firstName, "the count has named the cross");
    its.reset();
    pass(200);
    assert.deepEqual([cross.getAttribute("aria-label"), standing.querySelector(".xpui-toast__words")!.textContent], [firstName, firstWords], `after reset: the cross and the words, ${counts.length} messages`);
    assert.deepEqual(differences(snapshot(root), mounted), [], `after reset every attribute is as at mount, ${counts.length} messages`);
    assert.deepEqual([surface.querySelectorAll(".xpui-toast__sheet").length, surface.querySelectorAll(".xpui-toast__message").length], [1, 1], "one sheet and one message");
    its.show("7 files archived");
    pass(1600);
    its.destroy();
    assert.deepEqual([cross.getAttribute("aria-label"), standing.querySelector(".xpui-toast__words")!.textContent], [firstName, firstWords], `after destroy: the cross and the words, ${counts.length} messages`);
    assert.deepEqual(differences(snapshot(root), first), [], `after destroy every attribute is as it came, ${counts.length} messages`);
  }
});

test("only the first finger and the first button push, never from a button, and nobody else's pointer", () => {
  for (const more of [{ isPrimary: false }, { button: 2 }, { on: "close" }, { pointerId: 2 }]) {
    const { page, show, part, told, number } = open();
    show("Saved");
    const { on = "words", pointerId = 1, ...its } = more as { on?: string; pointerId?: number };
    page.pointer("pointerdown", part(on)!, its);
    page.pointer("pointermove", page.body, { ...its, pointerId, clientX: 200 });
    assert.equal(number("aside"), 0, JSON.stringify(more));
    page.pointer("pointerup", page.body, { ...its, pointerId, clientX: 200 });
    assert.deepEqual(told, []);
  }
});

test("taken away while it is dragged, it leaves nothing behind", () => {
  const { page, show, part, pass, words, told } = open();
  const takeAway = show("First");
  page.pointer("pointerdown", part("words")!);
  takeAway();
  takeAway();
  assert.deepEqual(told, ["First: call"]);
  page.frames(200);
  assert.deepEqual(words(), []);
  show("Second");
  page.pointer("pointermove", page.body, { clientX: 300 });
  page.pointer("pointerup", page.body, { clientX: 300 });
  pass(6100);
  assert.deepEqual(words(), []);
});

test("a message has only the parts it needs", () => {
  const { show, part, item } = open();
  show("Plain");
  assert.deepEqual([part("act"), item().querySelector(".xpui-sign"), item().hasAttribute("data-xpui-trouble")], [null, null, false]);
  show("Wrong", { act: "Try again", trouble: true });
  assert.deepEqual(part("act")!.nodes, ["Try again"]);
  assert.ok(item().querySelector(".xpui-sign"));
  const other = open({ holds: "trouble" });
  other.page.click(other.opener);
  assert.ok(other.item().querySelector(".xpui-sign"));
  assert.equal(other.part("act")!.textContent, "Try again");
});

test("the place and every button have a name before any script runs, and nothing drawn is read", () => {
  for (const stands of [false, true]) {
    const page = fakePage();
    const [root] = page.read(markup({ stands })) as [Item];
    const place = root.querySelector(".xpui-toast__place")!;
    assert.deepEqual(["role", "aria-label", "aria-keyshortcuts"].map((name) => place.getAttribute(name)), ["region", "Messages", "F8"]);
    const names = place.querySelectorAll("button").map((button) => button.getAttribute("aria-label") ?? button.textContent);
    assert.deepEqual(names, stands ? ["Close: 3 files archived", "Undo"] : []);
    for (const drawn of place.querySelectorAll("svg")) assert.ok(drawn.closest('[aria-hidden="true"]'));
    page.body.append(root);
    mount(asRoot(root)).show("Saved");
    for (const drawn of place.querySelectorAll("svg")) assert.ok(drawn.closest('[aria-hidden="true"]'));
  }
});

test("the region for its words and the button are ready as soon as it is mounted", () => {
  const { page, opener } = open();
  assert.ok(page.body.querySelector("[data-xpui-region]"));
  assert.equal(opener.getAttribute("data-xpui-held"), "false");
});

test("standing in its place it takes no focus, says nothing, has all its time, and is no layer", () => {
  const { page, number, words, pass, region, isShown, place, part, opener, told } = open({ stands: true });
  assert.deepEqual([number("sunk"), page.active, isShown(), place.hasAttribute("popover")], [0, undefined, false, false]);
  pass(60_000);
  assert.deepEqual([words().length, region()], [1, []]);
  page.click(part("act")!);
  pass(100);
  assert.deepEqual([words(), told], [[], ["3 files archived: act", "act on 3 files"]]);
  page.click(opener);
  pass(100);
  assert.deepEqual(words(), ["3 files archived"]);
});

test("with less movement each is there at once and gone at once", () => {
  const { page, show, number, words } = open();
  page.prefersReduced(true);
  const takeAway = show("Saved");
  assert.deepEqual([number("sunk"), number("ink")], [0, 1]);
  takeAway();
  assert.deepEqual([words(), page.waiting()], [[], 0]);
});

test("destroy leaves the page as it was, at any moment, and calls after it do nothing", () => {
  for (const [stands, drags] of [[false, true], [true, true], [true, false]] as const) {
    const its = open({ stands });
    const clean = fakePage().read(markup({ stands }))[0]!;
    const all = (root: Item): unknown[] => [root, ...root.inside()].map((item) => [item.localName, [...item.given], [...(item.style as unknown as { properties: Map<string, string> }).properties]]);
    its.page.click(its.opener);
    its.show("Second");
    its.page.frames(3);
    if (drags) its.page.pointer("pointerdown", its.part("words")!);
    its.copy.destroy();
    assert.deepEqual(all(its.place), all(clean.querySelector(".xpui-toast__place")!));
    its.show("Late")();
    its.copy.reset();
    its.pass(20_000);
    assert.deepEqual([its.words().length, its.page.waiting(), its.page.watching.size, its.told.length, its.isShown()], [stands ? 1 : 0, 0, 0, stands ? 2 : 1, false]);
  }
});

test("two copies on a page keep to themselves", () => {
  const one = open();
  const two = open({ holds: "plain" }, { page: one.page });
  two.page.click(two.opener);
  assert.deepEqual([one.words(), two.words()], [[], ["Draft saved"]]);
  one.show("First");
  one.page.press("Escape");
  one.page.press("F8");
  assert.ok(one.root.contains(one.page.active!));
});

test("inside another piece it lives as long as that piece", () => {
  const page = fakePage();
  const [around] = page.read(`<div>${toastMarkup({ className: "theirs", align: "center" })}</div>`) as [Item];
  page.body.append(around);
  const life = new AbortController();
  const toast = mountToast(asRoot(around), life.signal)!;
  toast.show("Saved");
  assert.equal(around.querySelector(".theirs")!.getAttribute("data-xpui-align"), "center");
  assert.equal(around.querySelector(".xpui-toast__surface")!.querySelectorAll(".xpui-toast__message").length, 1);
  life.abort();
  assert.equal(around.querySelector(".xpui-toast__surface")!.nodes.length, 0);
  assert.equal(mountToast(asRoot(page.body.querySelector("button, [aria-live]")!), life.signal), undefined);
});

test("its demo ends as it began", async () => {
  for (const holds of ["undo", "plain", "trouble"]) {
    await checkDemo(demoFor({ holds } as never) ?? demo, () => {
      const { page, copy, look, opener, part, words } = open({ holds });
      return {
        page, copy, look, speaks: () => words().at(-1) ?? "",
        use: () => (page.click(opener), page.click(part("act") ?? part("close")!)),
      };
    });
  }
});
