import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { showDemo } from "../../core/demo.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { mount, percentOf, START } from "./progress.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(values: object = {}) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  const part = (name: string): Item => root.querySelector(`.xpui-progress__${name}`)!;
  const mode = (): string | null => part("field").getAttribute("data-xpui-mode");
  const vars = (): string[] => ["body", "front"].map((name) => (part("drawing").style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-progress-${name}`));
  return { page, root, copy, part, mode, vars };
}

test("it shows the share it is told: known, done, or not known", () => {
  const { page, copy, part, mode } = open();
  assert.deepEqual([copy.now().share, mode(), part("percent").textContent], [0.45, "known", "45%"]);
  copy.set(0.5);
  assert.deepEqual([copy.now().share, part("native").value], [0.5, 50]);
  page.frames(200, 16);
  assert.equal(part("percent").textContent, "50%");
  copy.set(1);
  assert.deepEqual([mode(), copy.now().done], ["known", true], "the words don't say Done while the fill is on its way");
  page.frames(200, 16);
  assert.equal(mode(), "done");
  copy.set(null);
  assert.deepEqual([copy.now().share, mode(), part("native").hasAttribute("value")], [null, "unknown", false]);
  copy.set(7);
  assert.equal(copy.now().share, 1, "more than all is all");
  copy.set(-1);
  assert.equal(copy.now().share, 0);
  copy.set(Number.NaN);
  assert.equal(mode(), "unknown", "a share that is no number is not known");
});

test("the front runs ahead of the body, and both are there at the end, with nothing left over", () => {
  const { page, copy, vars } = open({ share: 10 });
  copy.set(0.8);
  page.frames(6, 20);
  const [body, front] = vars().map(Number);
  assert.ok(front! > body! && front! <= 0.8, `the front (${front}) is ahead of the body (${body})`);
  page.frames(400, 20);
  assert.deepEqual([vars(), page.waiting()], [["", ""], 0]);
});

test("the number says what the bar shows in every frame, up and down, and a share that falls takes body and front back together", () => {
  const { page, copy, part, vars } = open({ share: 45 });
  const said = new Set<string>();
  for (const share of [0.83, 0.2, 0.6]) {
    const falls = share < copy.now().share!;
    copy.set(share);
    for (let i = 0; i < 300; i++) {
      const [body, front] = vars().map(Number);
      const number = part("percent").textContent!;
      said.add(number);
      assert.equal(number, percentOf(vars()[1] === "" ? share : front!));
      if (falls && vars()[0] !== "") assert.ok(Math.abs(body! - front!) < 0.002, `body ${body}, front ${front}`);
      page.frames(1, 16);
    }
    assert.deepEqual([vars(), part("percent").textContent], [["", ""], percentOf(share)]);
  }
  assert.ok(said.size > 12, `it passes ${said.size} numbers on its way`);
});

test("a screen reader hears the first change at once and then the newest, and the end at once", () => {
  const { copy, part } = open({button: false});
  copy.set(0.5);
  assert.equal(part("said").textContent, "Uploading photos: 50%");
  copy.set(0.6);
  copy.set(0.7);
  assert.equal(part("said").textContent, "Uploading photos: 50%");
  copy.set(1);
  assert.equal(part("said").textContent, "Uploading photos: Done");
  copy.set(null);
  assert.equal(part("said").textContent, "Uploading photos: Working");
  copy.set(0.3);
  mock.timers.tick(10_000);
  assert.equal(part("said").textContent, "Uploading photos: 30%");
});

test("with less movement it is there at once", () => {
  const { page, copy, vars } = open({ share: 10 });
  page.prefersReduced(true);
  copy.set(0.8);
  assert.deepEqual([vars(), page.waiting()], [["", ""], 0]);
});

test("the photo upload resumes from the supplied share, holds its place, finishes and replays", async () => {
  const { page, root, copy } = open();
  const show = showDemo(demo, copy);
  const word = (): string => root.querySelector(".xpui-progress__button .xpui-button__label")!.textContent;
  const pass = async (ms: number): Promise<void> => {
    for (let at = 0; at < ms; at += 20) {
      mock.timers.tick(20);
      page.frames(1, 20);
      await new Promise(setImmediate);
    }
  };
  assert.equal(word(), "Resume");
  void show.answer("Done");
  await pass(3000);
  assert.deepEqual([word(), copy.now().share === null], ["Pause", false], "while it runs, a press would stop it");
  const where = copy.now().share!;
  void show.answer("Done");
  await pass(3000);
  assert.deepEqual([word(), copy.now().share], ["Resume", where], "stopped where it was");
  void show.answer("Done");
  await pass(500);
  assert.equal(word(), "Pause");
  assert.ok(copy.now().share! > where, "it goes on from where it stopped, not from the start");
  await pass(9000);
  assert.deepEqual([word(), copy.now().share, copy.now().done], ["Replay", 1, true]);
  void show.answer("Done");
  await pass(500);
  assert.deepEqual([word(), copy.now().share], ["Pause", null], "and a fresh run begins at not known");
  show.stop();
  assert.deepEqual([word(), copy.now().share], ["Resume", 0.45]);
});

test("pause during preparation keeps the elapsed part and prevents stale completion", async () => {
  const { root, copy, mode, part } = open({ share: 0 });
  const answer = demo.answer;
  if (!("endings" in answer)) throw Error("Expected a demo");
  const run = answer.endings.Done!;
  const times: number[] = [];
  let finish!: () => void;
  const play = () => run(copy, { wait: (ms, tell) => new Promise<void>((done) => {
    times.push(ms);
    tell?.(0.5);
    finish = done;
  }) });
  const first = play();
  const stale = finish;
  await play();
  assert.equal(mode(), "unknown");
  assert.ok(root.hasAttribute("data-xpui-paused"));
  assert.equal(part("working").textContent, "Paused");
  assert.equal(part("said").textContent, "Photo upload: Paused");
  const resumed = play();
  assert.deepEqual(times, [900, 450]);
  stale();
  await first;
  assert.equal(copy.now().share, null);
  finish();
  await new Promise(setImmediate);
  assert.equal(copy.now().share, 0.5);
  await play();
  assert.equal(part("said").textContent, "Photo upload: Paused, 50%");
  assert.equal(part("count").textContent, "Paused · 2/4");
  finish();
  await resumed;
  assert.equal(copy.now().share, 0.5);
  demo.rest(copy);
  assert.equal(copy.now().share, 0);
  assert.equal(root.hasAttribute("data-xpui-paused"), false);
});

test("only the button starts the example: the label does not, and the button says so once", () => {
  const { root, part } = open();
  let told = 0;
  root.addEventListener(START, (() => told++) as never);
  part("label").dispatchEvent(new Event("click", { bubbles: true }));
  part("native").dispatchEvent(new Event("click", { bubbles: true }));
  assert.equal(told, 0);
  root.querySelector(".xpui-progress__button")!.dispatchEvent(new Event("click", { bubbles: true }));
  assert.equal(told, 1);
});

test("the two smaller examples have no button", () => {
  for (const values of [{ unknown: true, button: false }, { share: 100, button: false }]) {
    const { root } = open(values);
    assert.equal(root.querySelector(".xpui-progress__button"), null);
  }
  assert.ok(open({}).root.querySelector(".xpui-progress__button"));
  assert.ok(piece.presets!.filter(({ id }) => id === "unknown" || id === "done").every(({ values }) => values.button === false));
});

test("the working and the done example do not play", async () => {
  for (const values of [{ unknown: true, button: false }, { share: 100, button: false }]) {
    const { copy } = open(values);
    const before = copy.now();
    if (typeof demo.play === "function") void demo.play(copy, { wait: () => Promise.resolve() });
    await new Promise(setImmediate);
    assert.deepEqual(copy.now(), before);
  }
});

test("a movement runs to its end: the last step before it lands is under a pixel, and nothing is set in one frame", () => {
  const { page, copy, vars } = open({ share: 10 });
  copy.set(0.8);
  const seen: number[] = [];
  for (let i = 0; i < 600 && vars()[0] !== "" || i === 0; i++) {
    page.frames(1, 8);
    if (vars()[0] !== "") seen.push(Number(vars()[0]));
  }
  const last = seen.at(-1)!;
  assert.ok(Math.abs(0.8 - last) * 300 < 1, `the last drawn step is ${(0.8 - last) * 300}px from the end`);
  assert.ok(Math.abs(seen.at(-1)! - seen.at(-2)!) * 300 < 1, "and the step before it is small too");
});

test("its demo can be stopped anywhere, and leaves it as it was", () =>
  checkDemo(demo, () => {
    const { page, root, copy, part, mode } = open();
    // the example's button words are tested above: the lines a developer copies have no such button
    return { page, copy, look: () => [copy.now(), mode(), part("percent").textContent], use: () => void root.dispatchEvent(new Event(START, { bubbles: true })) };
  }));
