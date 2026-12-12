import assert from "node:assert/strict";
import { mock } from "node:test";
import { showDemo, type Demo } from "../../src/core/demo.ts";
import type { FakePage } from "./page.ts";

interface Opened<Copy> {
  readonly page: FakePage;
  readonly copy: Copy;
  /** Uses the piece as a visitor would, so that the event comes for which the shown lines listen. */
  use?(): void;
  /** Everything a visitor could see of the piece: what it says, and where its parts stand. */
  look(): unknown;
}

async function passOn(page: FakePage, ms: number): Promise<void> {
  for (let at = 0; at < ms; at += 20) {
    mock.timers.tick(20);
    page.frames(1, 20);
    await new Promise(setImmediate); // what was promised is carried on
  }
}

/**
 * Runs a piece's demo in that piece's own test file, with that file's fake page: each scene to its end, and stopped at
 * several moments. After that nothing runs, and the piece looks as it did. `open` makes a fresh page each time it is called,
 * with `setTimeout` mocked.
 */
export async function checkDemo<Copy extends { readonly root: HTMLElement }>(demo: Demo<Copy>, open: () => Opened<Copy>): Promise<void> {
  await checkConnect(demo, open, callingPiece());
  const endings = "none" in demo.answer ? [] : Object.keys(demo.answer.endings);
  const scenes = [...endings.map((name) => ({ name, plays: false })), ...(typeof demo.play === "function" ? [{ name: "play", plays: true }] : [])];

  for (const { name, plays } of scenes) {
    for (const stopped of [0, 100, 300, 1000, 2000, undefined]) {
      const { page, copy, look } = open();
      const pass = (ms: number): Promise<void> => passOn(page, ms);
      const show = showDemo(demo, copy);
      const where = `${name}, stopped ${stopped === undefined ? "at the end" : `after ${stopped}ms`}`;
      show.stop();
      await pass(1000);
      const atRest = look();

      let over = false;
      const scene = (plays ? show.play() : show.answer(name)).then(() => (over = true));
      if (stopped === undefined) {
        const seen = new Set<string>();
        for (let i = 0; i < 500 && !over; i++) {
          await pass(20);
          seen.add(JSON.stringify(look()));
        }
        assert.ok(over, `${name} comes to an end`);
        assert.ok(seen.size > 3, `${name} shows something`);
      } else await pass(stopped);
      if (!plays || stopped !== undefined) show.stop();
      await scene;
      await pass(1500);
      assert.deepEqual(look(), atRest, `${where}: the piece is at rest`);
      assert.equal(page.waiting(), 0, `${where}: no frame is asked for`);
      await pass(5000);
      assert.deepEqual(look(), atRest, `${where}: and it stays there`);
    }
  }
  if (typeof demo.play !== "function") return;

  for (const theirs of ["pointerdown", "keydown", "focusin"]) {
    const { copy } = open();
    const show = showDemo(demo, copy);
    let over = false;
    const scene = show.play().then(() => (over = true));
    copy.root.dispatchEvent(new Event(theirs));
    await new Promise(setImmediate);
    assert.ok(over, `${theirs} ends play`);
    await scene;
  }
  const { page, copy, look } = open();
  page.prefersReduced(true);
  const before = [look(), page.waiting()];
  const still = showDemo(demo, copy);
  let over = false;
  const scene = still.play().then(() => (over = true));
  await new Promise(setImmediate);
  assert.deepEqual([over, look(), page.waiting()], [true, ...before], "no play where less movement is asked for");
  await scene;
}

/** The piece whose test file is asking: the folder it is in. */
function callingPiece(): string {
  const name = new Error().stack?.match(/\/pieces\/([\w-]+)\/[\w-]+\.test\.ts/)?.[1];
  assert.ok(name, "checkDemo is called from a piece's own test file");
  return name;
}

/**
 * Runs the lines a developer is shown, word for word, on a page where the piece is mounted already. The page knows this one
 * piece and nothing else: an `import` is a syntax error here, and so is any name it doesn't have. What the lines call beside
 * that is marked as the developer's own work, and goes well once and wrong once. After that the piece has to look as after the
 * demo's own ending of that kind, the first for good work and the second for bad, and every call of the piece has to be a real
 * one: a wrong one throws inside the developer's `try`, where nobody would see it.
 */
async function checkConnect<Copy extends { readonly root: HTMLElement }>(demo: Demo<Copy>, open: () => Opened<Copy>, name: string): Promise<void> {
  const { connect, answer } = demo;
  if (typeof connect !== "string") return;
  const own = [...connect.matchAll(/([\w$]+)\([^\n]*\/\/ your own work/g)].map(([, name]) => name!);
  const [well, badly] = "none" in answer ? [] : Object.keys(answer.endings);

  const heard: string[][] = [];
  for (const goesWell of /\bcatch\b/.test(connect) ? [true, false] : [true]) {
    const { page, copy, use, look } = open();
    const did: string[] = [];
    const wrong: string[] = [];
    const strict = <Thing extends object>(thing: Thing, what: string): Thing =>
      new Proxy(thing, {
        get(target, key) {
          if (!(key in target) && typeof key === "string" && key !== "then") {
            wrong.push(`${what}.${key}`);
            throw new TypeError(`${what} has no "${key}"`);
          }
          const value = Reflect.get(target, key) as unknown;
          return key !== "root" && typeof value === "function" ? (value as (...given: unknown[]) => unknown).bind(target) : value;
        },
        set(target, key, value) {
          if (!(key in target)) wrong.push(`${what}.${String(key)} = `);
          return Reflect.set(target, key, value);
        },
      });
    const status = strict({ get textContent() { return did.at(-1) ?? ""; }, set textContent(text: string) { if (text) did.push(text); } }, "the status line");
    const mount = (root: unknown): Copy => {
      if (root !== copy.root) wrong.push("mount() of something that is not the piece");
      return strict(copy, "the piece");
    };
    const find = (selector: string): unknown => {
      if (selector === `.xpui-${name}`) return copy.root;
      const id = selector.match(/^#([\w-]+)$/)?.[1]; // what else has to be on the page is shown in a comment
      const tags = connect.match(/<\w[^>]* role="status"[^>]*>/g) ?? []; // without the role a screen reader hears nothing
      if (id ? tags.some((tag) => tag.includes(` id="${id}"`)) : tags.length > 0 && /^\[role="?status"?\]$/.test(selector)) return status;
      wrong.push(`querySelector("${selector}")`);
      return null;
    };
    const given = {
      XPUI: strict({ [name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())]: { mount } }, "XPUI"),
      document: strict({ documentElement: { setAttribute: (key: string, value: string) => did.push(`${key} ${value}`) }, querySelector: find }, "document"),
      ...Object.fromEntries(own.map((work) => [work, async () => {
        did.push(work);
        looks.push(look());
        if (!goesWell) throw new Error("it did not work");
      }])),
    };
    const looks: unknown[] = [];
    const rest = look();
    const AsyncFunction = (async () => {}).constructor as new (...text: string[]) => (...given: unknown[]) => Promise<void>;
    await new AsyncFunction(...Object.keys(given), `"use strict";${connect}`)(...Object.values(given));
    if (connect.includes("addEventListener")) {
      assert.deepEqual(did, [], "nothing happens before someone uses it");
      assert.ok(use, "the shown lines listen for something: give checkDemo a `use`");
      use();
    }
    await passOn(page, 800);
    assert.deepEqual(wrong, [], "the shown lines use only what there is");
    for (const work of own) assert.ok(did.includes(work), `${work}() is called`);
    const said = did.filter((what) => !own.includes(what));
    assert.ok(did.length > 0, "the shown lines do something");
    heard.push(said);

    const ending = goesWell ? well : badly;
    if (ending === undefined) continue;
    assert.notDeepEqual(looks[0], rest, "the piece says that the work is under way before it begins");
    const after = look();
    const model = open();
    let over = false;
    const scene = showDemo(demo, model.copy).answer(ending).then(() => (over = true));
    for (let i = 0; i < 500 && !over; i++) await passOn(model.page, 20);
    await scene;
    await passOn(model.page, 800);
    assert.deepEqual(after, model.look(), `after ${goesWell ? "good" : "bad"} work the piece looks as after "${ending}"`);
  }
  if (heard.length === 2) assert.notDeepEqual(heard[0], heard[1], "good and bad work are not told in the same words");
}
