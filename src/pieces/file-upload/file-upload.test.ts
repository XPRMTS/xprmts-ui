import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, type Item } from "../dialog/fake-page.ts";
import { cutFor, developed } from "./develop.ts";
import { demo } from "./demo.ts";
import { events, mount, type Sender } from "./file-upload.ts";
import { extensionOf, nameParts, shortName, sizeWords, takes } from "./files.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const file = (name: string, size: number, type: string): File => new File([new Uint8Array(size)], name, { type, lastModified: size });

function open(values: object = {}) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(`<form>${piece.markup(attributes(rootAttributes(piece, all)), all as never)}</form>`) as [Item];
  page.body.append(root);
  const upload = root.querySelector(".xpui-file-upload")!;
  const copy = mount(asRoot(upload));
  const told: string[][] = [];
  upload.addEventListener(events.change, ((event: CustomEvent) => void told.push(event.detail.files.map((one: { name: string; state: string }) => `${one.name}:${one.state}`))) as never);
  return {
    page, upload, copy, told,
    input: upload.querySelector("input")!,
    form: upload.closest("form")!,
    names: (): string[] => upload.querySelectorAll(".xpui-file-upload__row").filter((row) => !row.hasAttribute("hidden")).map((row) => `${row.querySelector(".xpui-file-upload__name")!.textContent}|${row.getAttribute("data-xpui-state")}`),
    wrong: (): string => (upload.hasAttribute("data-xpui-wrong") ? upload.querySelector(".xpui-file-upload__wrong")!.textContent : ""),
    line: (nth: number): string => upload.querySelectorAll(".xpui-file-upload__is")[nth]!.textContent,
    act: (nth: number, what: string): Item => upload.querySelectorAll(".xpui-file-upload__row")[nth]!.querySelector(`.xpui-file-upload__${what}`)!,
  };
}

test("a picture develops strip by strip, a long name keeps its ending, and what does not fit is said in a line of its own", () => {
  assert.deepEqual([takes("image/*,.pdf", { name: "a.PDF", type: "" }), takes("image/*", { name: "a.png", type: "image/png" }), takes("image/*", { name: "a.txt", type: "text/plain" }), takes("", { name: "any", type: "" })], [true, true, false, true]);
  assert.deepEqual([sizeWords(830), sizeWords(12_400), sizeWords(2_450_000), extensionOf("report.final.pdf"), extensionOf("README")], ["830 B", "12 KB", "2.5 MB", "PDF", ""]);
  assert.deepEqual([nameParts("short.png"), nameParts("a-very-long-name-from-camera-04.png")], [["short.png", ""], ["a-very-long-name-from-camer", "a-04.png"]]);
  assert.deepEqual([developed(0), developed(0.5), developed(0.5625), developed(1), developed(7)], [{ strips: 0, reach: 0 }, { strips: 4, reach: 0 }, { strips: 4, reach: 0.5 }, { strips: 8, reach: 0 }, { strips: 8, reach: 0 }]);
  for (const ratio of [1, 1.25, 1.5, 2]) {
    const { dot, seam } = cutFor(ratio);
    assert.ok(Math.abs(seam / dot - Math.round(seam / dot)) < 1e-9 && Math.abs(seam - 3) <= 0.34, `a cut of about 3px, in whole pixels at ${ratio}`);
  }

  const { copy, names, line, told, page } = open({ maxMb: 2 });
  const taken = copy.add([file("a.png", 1000, "image/png"), file("big.png", 3_000_000, "image/png"), file("notes.txt", 10, "text/plain"), file("b.pdf", 2000, "application/pdf")]);
  assert.deepEqual(taken.map(({ name }) => name), ["a.png", "b.pdf"]);
  assert.deepEqual(names(), ["a.png|ready", "big.png|refused", "notes.txt|refused", "b.pdf|ready"]);
  assert.deepEqual([line(1), line(2)], ["Over 2 MB, not added", "Not a kind this takes"]);
  assert.deepEqual(copy.files().map(({ name }) => name), ["a.png", "b.pdf"], "what was refused is none of the page's files");
  copy.add([file("a.png", 1000, "image/png")]);
  assert.equal(copy.files().length, 2, "the same file twice is one");
  assert.deepEqual(told.at(-1), ["a.png:ready", "b.pdf:ready"]);
  copy.add([file("c.png", 1001, "image/png")]);
  page.frames(200);
  assert.deepEqual(names(), ["a.png|ready", "b.pdf|ready", "c.png|ready"], "what was refused is put away by the next file");
});

test("the page's function sends each file, and only what really went is shown; a lost one is tried again, and the drop area gives the room the first file takes", async () => {
  const { copy, names, line, act, told, upload, page, wrong } = open();
  const full = (): number => Number((upload.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-file-upload-full"));
  const settle = async (): Promise<void> => { for (let i = 0; i < 4; i++) await Promise.resolve(); };
  const sent: { progress: (share: number) => void; fail: (error: Error) => void; done: () => void }[] = [];
  const sender: Sender = (_, { progress, signal }) =>
    new Promise<void>((done, fail) => {
      sent.push({ progress, done, fail });
      signal.addEventListener("abort", () => fail(new DOMException("Stopped", "AbortError")));
    });
  copy.send(sender);
  copy.add([file("one.png", 1000, "image/png"), file("two.pdf", 2000, "application/pdf")]);
  page.frames(200);
  assert.deepEqual([names(), full()], [["one.png|sending", "two.pdf|sending"], 1]);
  sent[0]!.progress(0.5);
  sent[0]!.progress(0.3); // what has gone does not come back
  page.frames(200);
  assert.equal(line(0), "50%");
  sent[0]!.done();
  await settle();
  page.frames(200);
  assert.deepEqual([names()[0], line(0)], ["one.png|done", "1 KB"]);

  sent[1]!.progress(0.56);
  sent[1]!.fail(new Error("Lost at 56%"));
  await settle();
  assert.equal(names()[1], "two.pdf|sending", "the words don't run ahead of the picture");
  page.frames(200);
  assert.deepEqual([names()[1], line(1), act(1, "again").hasAttribute("hidden"), act(0, "again").hasAttribute("hidden")], ["two.pdf|failed", "Lost at 56%", false, true]);
  act(1, "again").focus();
  act(1, "again").click(); // by keyboard or mouse it is one press
  assert.equal(names()[1], "two.pdf|sending");
  assert.ok(page.active === act(1, "remove"), "the focus stays in the line, so a keyboard user keeps their place");
  sent[2]!.progress(0.4);
  copy.stop("two.pdf");
  await settle();
  page.frames(200);
  assert.deepEqual([names()[1], line(1)], ["two.pdf|stopped", "Stopped at 40%"]);

  act(1, "remove").click();
  assert.deepEqual(told.at(-1), ["one.png:done"]);
  copy.clear();
  page.frames(200);
  assert.deepEqual([names(), full()], [[], 0], "the last one is gone, and the drop area has its room again");
  copy.add(Array.from({ length: 10 }, (_, i) => file(`${i}.png`, 10 + i, "image/png")));
  assert.deepEqual([copy.files().length, wrong()], [8, "8 files at most, 2 left out"]);
});

/**
 * Small pictures as Safari's engine makes them in a worker: one it hands over stays in the worker's memory, which the next one is drawn
 * into and which is empty once the worker has ended. Only a copy is the page's own. Large files take longer to read than small ones.
 */
function likeSafari(window: Item): { readonly running: () => number } {
  interface Bitmap { memory: { shows: string }; readonly width: number; readonly height: number; close(): void }
  const bitmap = (memory: Bitmap["memory"]): Bitmap => ({ memory, width: 288, height: 192, close() {} });
  let running = 0;
  class Worker {
    onmessage: ((event: { data: unknown }) => void) | null = null;
    readonly #own = { shows: "" };
    #work: Promise<(event: { data: unknown }) => void>;
    #ended = false;
    constructor(address: string) {
      running++;
      const create = async (of: File | Bitmap): Promise<Bitmap> => {
        if (!(of instanceof File)) return (this.#own.shows = of.memory.shows), bitmap(this.#own);
        for (let i = 0; i < of.size; i++) await Promise.resolve();
        if (of.name.startsWith("broken")) throw new DOMException("No picture", "InvalidStateError");
        return bitmap({ shows: of.name });
      };
      const post = ([id, made]: [number, Bitmap?], handedOver: Bitmap[] = []): void => {
        const data = [id, made && (handedOver.includes(made) ? made : bitmap({ ...made.memory }))];
        setImmediate(() => this.#ended || this.onmessage?.({ data }));
      };
      this.#work = fetch(address).then((it) => it.text()).then((code) => new Function("createImageBitmap", "postMessage", "onmessage", `${code}\nreturn onmessage;`)(create, post));
    }
    postMessage(data: unknown): void { void this.#work.then((hear) => hear({ data })); }
    terminate(): void { running--; this.#ended = true; this.#own.shows = "nothing"; }
  }
  for (const [name, value] of Object.entries({ Worker, Blob, URL, createImageBitmap: async () => assert.fail("a page that allows a worker reads nothing itself") })) Object.defineProperty(window, name, { value });
  return { running: () => running };
}

test("every line shows its own file's picture, also when many come at once and some take longer", async () => {
  const { copy, upload, page } = open();
  const engine = likeSafari(page.window);
  const files = [40, 3, 25, 1, 60, 8, 2].map((size, i) => file(`${i}.png`, size, "image/png"));
  copy.add([...files.slice(0, 4), file("broken.png", 9, "image/png"), ...files.slice(4)]);
  const lines = upload.querySelectorAll(".xpui-file-upload__row");
  // a canvas may draw later than it is told to, so what counts is what the picture shows at the end
  const drawn = new Map<Item, { memory: { shows: string } }>();
  for (const line of lines) for (const canvas of line.querySelectorAll(".xpui-file-upload__canvas")) Object.defineProperty(canvas, "getContext", { value: () => ({ drawImage: (image: { memory: { shows: string } }) => void drawn.set(canvas, image) }) });
  while (lines.some((line) => line.getAttribute("data-xpui-kind") === "reading")) await new Promise(setImmediate);

  assert.deepEqual(
    lines.map((line) => [line.querySelector(".xpui-file-upload__name")!.textContent, ...line.querySelectorAll(".xpui-file-upload__canvas").map((canvas) => drawn.get(canvas)?.memory.shows)]),
    [...files.slice(0, 4), { name: "broken.png" }, ...files.slice(4)].map(({ name }) => (name === "broken.png" ? [name, undefined, undefined] : [name, name, name])),
  );
  assert.equal(engine.running(), 0, "the worker ends with its work");
});

/** The field as a browser keeps it: a script may fill it with a DataTransfer, and a reset empties it. */
function fieldOf(page: ReturnType<typeof fakePage>, input: Item): { readonly held: () => string[]; readonly put: (...files: File[]) => void } {
  class Transfer {
    readonly files: File[] = [];
    readonly items = { add: (one: File): void => void this.files.push(one) };
  }
  Object.defineProperty(page.window, "DataTransfer", { value: Transfer, configurable: true });
  const field = input as unknown as { files: File[] };
  field.files = [];
  return { held: () => field.files.map(({ name }) => name), put: (...files) => void (field.files = files) };
}
const settle = async (): Promise<void> => { for (let i = 0; i < 4; i++) await Promise.resolve(); };

test("a form's reset takes every line out, and the page that is shown again follows the field (review 1)", () => {
  const { copy, names, told, page, input, form } = open();
  const field = fieldOf(page, input);
  copy.add([file("a.png", 10, "image/png"), file("b.png", 20, "image/png")]);
  page.frames(200);
  assert.deepEqual([names().length, field.held(), copy.files().length], [2, ["a.png", "b.png"], 2]);

  (form as unknown as { reset(): void }).reset();
  field.put(); // the browser empties the field once the form has said so
  mock.timers.tick(0);
  page.frames(200);
  assert.deepEqual([names(), copy.files(), field.held(), told.at(-1)], [[], [], [], []], "the list agrees with the empty field, and the page was told once");
  assert.equal(told.filter((one) => one.length === 0).length, 1, "one change for the whole reset");

  // a file refused earlier has its line too, and goes with the reset
  copy.add([file("notes.txt", 10, "text/plain")]);
  assert.deepEqual(names(), ["notes.txt|refused"]);
  (form as unknown as { reset(): void }).reset();
  mock.timers.tick(0);
  page.frames(200);
  assert.deepEqual(names(), []);

  // coming back to the page: the browser has filled the field in again, and the list shows what the form will send
  field.put(file("c.png", 30, "image/png"));
  page.window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
  page.frames(200);
  assert.deepEqual([names(), copy.files().map(({ name }) => name), field.held()], [["c.png|ready"], ["c.png"], ["c.png"]]);
  field.put();
  page.window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
  page.frames(200);
  assert.deepEqual([names(), copy.files()], [[], []], "and an emptied field empties the list");
});

test("destroy puts the markup back, so it mounts again with no files and with files (review 2)", () => {
  const { page, upload, copy, input } = open();
  const field = fieldOf(page, input);
  const kept = (): { items: number; role: string | null; styles: string[] } => ({
    items: upload.querySelectorAll(".xpui-file-upload__item").length,
    role: upload.querySelector(".xpui-file-upload__files")!.getAttribute("role"),
    styles: [...(upload.style as unknown as { properties: Map<string, string> }).properties.keys()],
  });
  copy.destroy();
  assert.deepEqual(kept(), { items: 1, role: null, styles: [] }, "the copy of a line is back, and nothing of the work is left");
  assert.equal(upload.querySelector(".xpui-file-upload__item")!.hasAttribute("hidden"), true);
  const again = mount(asRoot(upload));
  assert.deepEqual([kept().items, again.files()], [0, []], "mounted again with no file ever added");
  again.destroy();

  const second = mount(asRoot(upload));
  second.add([file("a.png", 10, "image/png"), file("b.png", 20, "image/png")]);
  page.frames(200);
  second.destroy();
  assert.equal(kept().items, 1, "no line of a file is left standing with nothing behind it");
  const third = mount(asRoot(upload));
  page.frames(200);
  const lines = upload.querySelectorAll(".xpui-file-upload__row").filter((row) => !row.closest("[hidden]"));
  assert.deepEqual([lines.map((row) => row.querySelector(".xpui-file-upload__name")!.textContent), third.files().map(({ name }) => name), field.held()], [["a.png", "b.png"], ["a.png", "b.png"], ["a.png", "b.png"]], "what the form will send is what is shown, and the buttons work");
  upload.querySelectorAll(".xpui-file-upload__remove")[1]!.click();
  assert.deepEqual([third.files().map(({ name }) => name), field.held()], [["a.png"], ["a.png"]]);
});

test("the refusal sentence is not in the field's description once it is put away (review 3)", () => {
  const { copy, page, upload, wrong, input } = open();
  const [turn, describes] = [upload.querySelector(".xpui-file-upload__wrong .xpui-file-upload__turn")!, () => input.getAttribute("aria-describedby")!.split(" ")];
  assert.equal(describes().some((one) => one.endsWith("-wrong")), false, "nothing to describe at first");
  copy.add(Array.from({ length: 10 }, (_, i) => file(`${i}.png`, 10 + i, "image/png")));
  assert.deepEqual([wrong(), describes().some((one) => one.endsWith("-wrong")), input.getAttribute("aria-invalid")], ["8 files at most, 2 left out", true, "true"]);
  copy.remove("0.png"); // no movement in this page: the sentence is gone at once
  assert.deepEqual([wrong(), turn.textContent, describes().some((one) => one.endsWith("-wrong")), input.hasAttribute("aria-invalid")], ["", "", false, false]);

  // with a movement, the words stay until the sentence has gone out of sight
  page.computed.set("transition-duration", "0.4s");
  (turn as unknown as { getAnimations: () => object[] }).getAnimations = () => [{}]; // a move is running
  copy.add([file("x.png", 99, "image/png"), file("y.png", 98, "image/png")]);
  copy.add([file("z.png", 97, "image/png")]);
  assert.equal(turn.textContent, "8 files at most, 1 left out");
  copy.remove("1.png");
  assert.deepEqual([turn.textContent, describes().some((one) => one.endsWith("-wrong"))], ["8 files at most, 1 left out", false], "still drawn going out, but not described");
  turn.dispatchEvent(new Event("transitionend", { bubbles: true }));
  assert.equal(turn.textContent, "", "gone once it has left");
  // a sentence that comes back before the old one has left is not emptied
  copy.add([file("p.png", 11, "image/png"), file("q.png", 12, "image/png")]);
  copy.add([file("r.png", 13, "image/png")]);
  copy.remove("2.png");
  copy.add([file("s.png", 14, "image/png"), file("t.png", 15, "image/png")]);
  turn.dispatchEvent(new Event("transitionend", { bubbles: true }));
  assert.notEqual(turn.textContent, "");
  assert.equal(describes().some((one) => one.endsWith("-wrong")), true);
});

test("several files at once are told in one sentence (review 4)", () => {
  const { copy, upload } = open({ maxMb: 2 });
  const said = upload.querySelector(".xpui-file-upload__said")!;
  copy.send(() => new Promise(() => {}));
  copy.add([file("big.png", 3_000_000, "image/png"), file("good.png", 10, "image/png"), file("two.png", 11, "image/png")]);
  assert.equal(said.textContent, "big.png: Over 2 MB, not added. Sending: good.png. Sending: two.png");
  copy.add([file("x.png", 5, "image/png")]);
  assert.equal(said.textContent, "Sending: x.png", "the next one starts again");
});

test("each file has its own id, and a name that is on two lines acts on neither (review 5)", async () => {
  const { copy, page, upload, names } = open();
  const [one, two] = [file("image.png", 10, "image/png"), file("image.png", 20, "image/png")];
  copy.add([one, two, file("other.png", 30, "image/png")]);
  page.frames(200);
  const listed = copy.files();
  assert.equal(new Set(listed.map(({ id }) => id)).size, 3, "three different ids");
  assert.deepEqual(upload.querySelectorAll(".xpui-file-upload__remove").map((button) => button.getAttribute("aria-label")), [": image.png (1 of 2)", ": image.png (2 of 2)", ": other.png"], "a repeated name says which one (this page's copy of a line has lost the word before the colon)");

  assert.equal(copy.remove("image.png"), false, "ambiguous: nothing is taken out");
  assert.equal(copy.files().length, 3);
  assert.equal(copy.remove("other.png"), true, "a name that is on one line still works");
  assert.equal(copy.remove(listed[1]!.id), true, "the id takes exactly one");
  page.frames(200);
  assert.deepEqual(copy.files().map(({ size }) => size), [10]);
  assert.deepEqual(upload.querySelectorAll(".xpui-file-upload__remove").map((button) => button.getAttribute("aria-label")), [": image.png"], "the position goes when the name is alone again");

  // stop and retry by the File itself, and by name where only one line can be asked
  const sent: AbortSignal[] = [];
  copy.send((_, { signal }) => new Promise<void>((_done, fail) => { sent.push(signal); signal.addEventListener("abort", () => fail(new DOMException("Stopped", "AbortError"))); }));
  copy.add([two]);
  await settle();
  page.frames(200);
  assert.equal(copy.files().filter(({ state }) => state === "sending").length, 2);
  assert.equal(copy.stop("image.png"), false, "two are being sent under that name");
  assert.equal(copy.stop(two), true);
  await settle();
  assert.deepEqual(copy.files().map(({ state }) => state), ["sending", "stopped"]);
  assert.equal(copy.retry("image.png"), true, "only one of them can be tried again, so the name is clear");
  assert.deepEqual(copy.files().map(({ state }) => state), ["sending", "sending"]);
  assert.deepEqual(names().length, 2);
});

test("mounting does not change the piece's size: the browser's own field shows only where there is no script (re-review 1)", () => {
  const css = readFileSync(new URL("./file-upload.css", import.meta.url), "utf8");
  assert.equal(/data-xpui-ready/.test(css) || /data-xpui-ready/.test(readFileSync(new URL("./file-upload.ts", import.meta.url), "utf8")), false, "nothing is drawn differently before and after the script has run");
  const plain = /@media \(scripting: none\) \{([^]*?)\n\}/.exec(css)?.[1] ?? "";
  assert.ok(/__input/.test(plain) && /opacity: 1/.test(plain) && /position: static/.test(plain), "the field is shown in the no-script block");
  const outside = css.replace(/@media \(scripting: none\) \{[^]*?\n\}/, "");
  assert.ok(/__input \{[^}]*opacity: 0/.test(outside), "and lies invisible over the drop area for everyone else, from the first paint");
});

test("an add() from the page's change listener is part of the same one (re-review low 1)", () => {
  const { copy, upload, page } = open();
  let once = true;
  upload.addEventListener(events.change, (() => { if (once) { once = false; copy.add([file("extra.png", 7, "image/png")]); } }) as never);
  const taken = copy.add([file("a.png", 10, "image/png")]);
  page.frames(200);
  assert.deepEqual([taken.length, copy.files().map(({ name }) => name)], [1, ["a.png", "extra.png"]]);
  assert.match(upload.querySelector(".xpui-file-upload__said")!.textContent, /a\.png/, "what the outer add had to say is not lost");
});

test("an id is never a name a file could have (re-review low 2)", () => {
  const { copy, page } = open();
  copy.add([file("x.png", 10, "image/png"), file("f1", 20, "application/pdf")]);
  page.frames(200);
  assert.equal(copy.remove("f1"), true);
  assert.deepEqual(copy.files().map(({ name }) => name), ["x.png"], "the file called f1 went, not the first line");
  assert.ok(copy.files().every(({ id }) => id.startsWith("xpui-f")));
});

test("the refusal words are emptied also when the move out is cancelled (re-review low 3)", () => {
  const { copy, page, upload } = open();
  const turn = upload.querySelector(".xpui-file-upload__wrong .xpui-file-upload__turn")!;
  page.computed.set("transition-duration", "0.4s");
  (turn as unknown as { getAnimations: () => object[] }).getAnimations = () => [{}]; // a move is running
  copy.add(Array.from({ length: 10 }, (_, i) => file(`${i}.png`, 10 + i, "image/png")));
  copy.remove("0.png");
  assert.equal(turn.textContent, "8 files at most, 2 left out");
  turn.dispatchEvent(new Event("transitioncancel", { bubbles: true }));
  assert.equal(turn.textContent, "");
});

test("the refusal words are emptied at once when nothing is moving: the piece is hidden, or no move began (re-review 2, low 1)", () => {
  const { copy, page, upload, input } = open();
  const turn = upload.querySelector(".xpui-file-upload__wrong .xpui-file-upload__turn")! as unknown as { getClientRects?: () => unknown[]; getAnimations?: () => unknown[]; textContent: string; listeners: unknown[] };
  page.computed.set("transition-duration", "0.4s"); // still reads so, hidden or not
  const refuseAndPutAway = (): string => {
    copy.add(Array.from({ length: 10 }, (_, i) => file(`${i}.png`, 10 + i, "image/png")));
    copy.clear();
    return turn.textContent;
  };
  turn.getClientRects = () => [];
  const before = turn.listeners.length;
  assert.equal(refuseAndPutAway(), "", "not rendered: no transition event will come");
  assert.equal(turn.listeners.length, before, "and nothing waits for one");
  delete turn.getClientRects;
  turn.getAnimations = () => [];
  assert.equal(refuseAndPutAway(), "", "rendered but no move running");
  assert.equal(input.getAttribute("aria-describedby")!.includes("-wrong"), false);
  turn.getAnimations = () => [{}];
  assert.notEqual(refuseAndPutAway(), "", "a move is running: it stays until the move is over");
});

test("an add() from the page's listener adds to the outer one and undoes nothing of it (re-review 2, low 2)", () => {
  const nested = (outer: File[], extra: File): ReturnType<typeof open> => {
    const one = open();
    let once = true;
    one.upload.addEventListener(events.change, (() => { if (once) { once = false; one.copy.add([extra]); } }) as never);
    one.copy.add(outer);
    one.page.frames(400);
    return one;
  };
  const full = nested(Array.from({ length: 10 }, (_, i) => file(`${i}.png`, 10 + i, "image/png")), file("extra.png", 999, "image/png"));
  assert.deepEqual([full.copy.files().length, full.wrong()], [8, "8 files at most, 3 left out"], "two left out by the outer, one by the inner");
  const mixed = nested([file("bad.exe", 5, "application/x-msdownload"), file("a.png", 10, "image/png")], file("extra.png", 7, "image/png"));
  assert.deepEqual(mixed.names(), ["bad.exe|refused", "a.png|ready", "extra.png|ready"], "the refused line is not closed by the nested one");
});

test("one file at a time: a refused file takes no second line, so the piece keeps its size (card)", () => {
  const { copy, page, names, wrong, upload } = open({ multiple: false });
  copy.add([file("bad.exe", 5, "application/x-msdownload")]);
  assert.deepEqual([names(), wrong()], [["bad.exe|refused"], ""], "nothing kept: its refusal is the one line, as the card shows it");
  copy.add([file("a.png", 10, "image/png")]);
  page.frames(200);
  assert.deepEqual(names(), ["a.png|ready"]);
  copy.add([file("bad.exe", 5, "application/x-msdownload")]);
  page.frames(200);
  assert.deepEqual([names(), wrong(), copy.files().map(({ name }) => name)], [["a.png|ready"], "bad.exe: Not a kind this takes", ["a.png"]], "the old file stays, alone in the list, and the refusal with its name is said in the place of the drop words");
  assert.doesNotMatch(upload.querySelector(".xpui-file-upload__said")!.textContent, /bad\.exe/, "it is the alert that says it, so it is said once");
  upload.querySelector(".xpui-file-upload__remove")!.click();
  page.frames(200);
  assert.deepEqual([names(), wrong()], [[], ""], "putting the file away takes the sentence with it");
  copy.add([file("a.png", 10, "image/png")]);
  copy.add([file("big.png", 9_000_000, "image/png")]);
  page.frames(200);
  assert.deepEqual([names().length, wrong()], [1, "big.png: Over 5 MB, not added"]);
  copy.add([file("b.png", 11, "image/png")]);
  page.frames(200);
  assert.deepEqual([names(), wrong()], [["b.png|ready"], ""], "the next good file replaces the old one and clears the sentence");
});

test("a long name in the refusal that stands in place is shortened in its middle and keeps its ending (re-review 4)", () => {
  assert.equal(shortName("bad.exe"), "bad.exe");
  const long = shortName("shapes-with-a-very-long-name-from-the-second-camera-04.exe");
  assert.ok(long.includes("…") && long.endsWith("-04.exe") && long.length <= 12, long);
  const { copy, wrong } = open({ multiple: false });
  copy.add([file("a.png", 10, "image/png")]);
  copy.add([file("shapes-with-a-very-long-name-from-the-second-camera-04.exe", 5, "application/x-msdownload")]);
  assert.equal(wrong(), `${long}: Not a kind this takes`);
});

test("refused lines stay at most three also when the page's listener adds more inside the add (re-review 4, low 1)", () => {
  const { copy, upload, page, names } = open();
  let once = true;
  upload.addEventListener(events.change, (() => { if (once) { once = false; copy.add([file("d.exe", 4, "text/plain"), file("e.exe", 5, "text/plain")]); } }) as never);
  copy.add([file("a.exe", 1, "text/plain"), file("b.exe", 2, "text/plain"), file("c.exe", 3, "text/plain"), file("ok.png", 10, "image/png")]);
  page.frames(200);
  assert.equal(names().filter((line) => line.endsWith("|refused")).length, 3);
  assert.ok(names().includes("ok.png|ready"));
});

test("clear and the removal of many are one change for the page (low)", () => {
  const { copy, told, page } = open();
  copy.add([file("a.png", 1, "image/png"), file("b.png", 2, "image/png"), file("c.png", 3, "image/png")]);
  const before = told.length;
  copy.clear();
  page.frames(200);
  assert.deepEqual([told.length - before, told.at(-1)], [1, []]);
});

test("it never plays by itself", async () => {
  await checkDemo(demo, () => {
    const { page, copy, upload } = open();
    return { page, copy, look: () => [copy.files(), upload.querySelector(".xpui-file-upload__wrong")!.textContent], use: () => void copy.add([file("x.png", 10, "image/png")]) };
  });
});
