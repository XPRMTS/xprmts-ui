import assert from "node:assert/strict";
import { mock } from "node:test";
import { showDemo, type Demo } from "../../src/core/demo.ts";
import { tokensCss } from "../../src/tokens/index.ts";
import type { FakePage } from "./page.ts";

interface Opened<Copy> {
  readonly page: FakePage;
  readonly copy: Copy;
  /** Uses the piece as a visitor would, so that the event comes for which the shown lines listen. */
  use?(): void;
  /** Everything a visitor could see of the piece: what it says, and where its parts stand. */
  look(): unknown;
  /** For a piece that has a status line of its own: what it says there. Then the shown lines need not say how it went. */
  speaks?(): string;
}

async function passOn(page: FakePage, ms: number): Promise<void> {
  for (let at = 0; at < ms; at += 20) {
    mock.timers.tick(20);
    page.frames(1, 20);
    await new Promise(setImmediate); // what was promised is carried on
  }
}

/**
 * A look in plain values. An element is only its name here: each one knows its parent, its children and the page, and a test
 * that fails on two of them would print all of that, until the computer has no memory left.
 */
function plain(seen: unknown): unknown {
  if (typeof seen !== "object" || seen === null) return seen;
  if (Array.isArray(seen) || seen instanceof Map || seen instanceof Set) return [...(seen as Iterable<unknown>)].map(plain);
  if (Object.getPrototypeOf(seen) !== Object.prototype) return `one ${seen.constructor?.name}`;
  return Object.fromEntries(Object.entries(seen).map(([name, value]) => [name, plain(value)]));
}

/**
 * Runs a piece's demo in that piece's own test file, with that file's fake page: each scene to its end, and stopped at
 * several moments. After that nothing runs, and the piece looks as it did when it was mounted. Once someone has used it, `play`
 * leaves it as they left it: what it still does by itself after that has to be over within 3 seconds. `open` makes a fresh page
 * each time it is called, with `setTimeout` mocked.
 */
export async function checkDemo<Copy extends { readonly root: HTMLElement }>(demo: Demo<Copy>, openOne: () => Opened<Copy>): Promise<void> {
  const open = (): Opened<Copy> => {
    const one = openOne();
    return { ...one, look: () => plain(one.look()) };
  };
  checkFails(demo);
  await checkConnect(demo, open, callingPiece());
  const endings = "none" in demo.answer ? [] : Object.keys(demo.answer.endings);
  const scenes = [...endings.map((name) => ({ name, plays: false })), ...(typeof demo.play === "function" ? [{ name: "play", plays: true }] : [])];

  for (const { name, plays } of scenes) {
    for (const stopped of [0, 100, 300, 1000, 2000, undefined]) {
      const { page, copy, look } = open();
      const pass = (ms: number): Promise<void> => passOn(page, ms);
      const show = showDemo(demo, copy);
      const where = `${name}, stopped ${stopped === undefined ? "at the end" : `after ${stopped}ms`}`;
      await pass(1000); // what it does as it is mounted
      const atRest = look();
      show.stop();
      await pass(1000);
      assert.deepEqual(look(), atRest, `${where}: nothing was shown yet, so nothing changes`);

      // the site plays it again and again, as long as nobody has used it
      for (const time of plays && stopped === undefined ? ["the first time", "the second time"] : ["once"]) {
        let over = false;
        const scene = (plays ? show.play() : show.answer(name)).then(() => (over = true));
        if (stopped === undefined) {
          const seen = new Set<string>();
          for (let i = 0; i < 500 && !over; i++) {
            await pass(20);
            seen.add(JSON.stringify(look()));
          }
          assert.ok(over, `${name} comes to an end`);
          assert.ok(seen.size > 3, `${name} shows something ${time}`);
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
  }
  if (typeof demo.play !== "function") return;

  for (const theirs of ["pointerdown", "keydown", "focusin"]) {
    const { copy } = open();
    const show = showDemo(demo, copy);
    let over = false;
    const scene = show.play().then(() => (over = true));
    // Node tells only the first listener the event's path, a browser tells every one
    copy.root.dispatchEvent(Object.assign(new Event(theirs), { composedPath: () => [copy.root] }));
    await new Promise(setImmediate);
    assert.ok(over, `${theirs} ends play`);
    await scene;
  }
  for (const theirs of ["pointerdown", "keydown", "input", "change", ...endings.slice(-1)]) {
    const { page, copy, use, look } = open();
    const show = showDemo(demo, copy);
    if (endings.includes(theirs)) {
      let over = false;
      const answer = show.answer(theirs).then(() => (over = true));
      for (let i = 0; i < 500 && !over; i++) await passOn(page, 20);
      await answer;
    } else {
      copy.root.dispatchEvent(new Event(theirs));
      use?.();
    }
    await passOn(page, 3000);
    const asTheyLeftIt = look();
    let over = false;
    const scene = show.play().then(() => (over = true));
    await passOn(page, 1000);
    assert.ok(over, `after ${theirs} it does not play`);
    await scene;
    assert.deepEqual(look(), asTheyLeftIt, `after ${theirs} play takes nothing away`);
    if (endings.includes(theirs)) continue; // that one is ours to put back
    show.stop();
    await passOn(page, 1000);
    assert.deepEqual(look(), asTheyLeftIt, `after ${theirs} stop takes nothing away`);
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

const OWN_WORK = /([\w$]+)\([^\n]*\/\/ your own work/g;

/** The ending for bad work has to be one there is. Where work can go wrong and there are several endings, it has to be named. */
function checkFails({ answer, connect }: Demo<never>): void {
  if ("none" in answer) return;
  const { endings, fails } = answer;
  const [usual, ...others] = Object.keys(endings);
  if (typeof fails === "string") {
    assert.notEqual(fails, usual, `answer.fails is "${fails}", and the first ending is the one for good work`);
    assert.ok(others.includes(fails), `answer.fails is "${fails}", and there is no such ending: there are ${Object.keys(endings).join(", ")}`);
  } else if (fails === undefined && typeof connect === "string") {
    const canFail = /\bcatch\b/.test(connect) || (others.length > 0 && connect.match(OWN_WORK) !== null);
    assert.ok(!canFail, 'work can go wrong: name the ending for that in answer.fails, or say there why none is: { none: "..." }');
  }
}

/** The piece whose test file is asking: the folder it is in. */
function callingPiece(): string {
  const name = new Error().stack?.match(/\/pieces\/([\w-]+)\/[\w-]+\.test\.ts/)?.[1];
  assert.ok(name, "checkDemo is called from a piece's own test file");
  return name;
}

/** What a page can say about itself on its html element: look, ground, accent and the others the tokens listen for. */
const SETTINGS = new Set([...tokensCss().matchAll(/\[(data-xpui-[\w-]+)="/g)].map(([, name]) => name!));
/** Node has these and a browser does not. */
const ONLY_HERE = ["process", "Buffer", "global", "setImmediate", "clearImmediate"];

/** The lines are read as what they are, a module: there a `return` outside a function is a mistake. Nothing of them runs. */
async function checkModule(lines: string): Promise<void> {
  const read: unknown = await import(`data:text/javascript,${encodeURIComponent(`throw "read";${lines}`)}`).catch((error: unknown) => error);
  assert.equal(read, "read", "the shown lines are a module");
}

/**
 * Runs the lines a developer is shown, word for word, on a page where the piece is mounted already. The page knows this one
 * piece and nothing else: an `import` is a mistake here, and so is any name it doesn't have, also in an event. What the lines
 * call beside that is marked as the developer's own work. It is given something that is there, and it goes well once and, where
 * the piece has an ending for that, wrong once. After that the piece has to look as after the demo's own ending of that kind,
 * the first for good work and the one named in `fails` for bad, and every call of the piece has to be a real one: a wrong one
 * throws inside the developer's `try`, where nobody would see it.
 */
async function checkConnect<Copy extends { readonly root: HTMLElement }>(demo: Demo<Copy>, open: () => Opened<Copy>, name: string): Promise<void> {
  const { connect, answer } = demo;
  if (typeof connect !== "string") return;
  await checkModule(connect);
  const own = [...connect.matchAll(OWN_WORK)].map(([, name]) => name!);
  const [well, badly] = "none" in answer ? [] : [Object.keys(answer.endings)[0], typeof answer.fails === "string" ? answer.fails : undefined];

  const heard: string[][] = [];
  for (const goesWell of badly !== undefined || /\bcatch\b/.test(connect) ? [true, false] : [true]) {
    const { page, copy, use, look, speaks } = open();
    const did: string[] = [];
    const wrong: string[] = [];
    // in front of an empty object: a test may have fixed an event's target, and a proxy of that could not answer with another
    const strict = <Thing extends object>(target: Thing, what: string): Thing =>
      new Proxy({} as Thing, {
        has: (_, key) => key in target,
        get(_, key) {
          if (!(key in target) && typeof key === "string" && key !== "then") {
            wrong.push(`${what}.${key}`);
            throw new TypeError(`${what} has no "${key}"`);
          }
          const value = Reflect.get(target, key) as unknown;
          if (value instanceof EventTarget) return listened(value as HTMLElement);
          if (key === "detail" && typeof value === "object" && value !== null) return strict(value, `${what}.detail`);
          return typeof value === "function" ? (value as (...given: unknown[]) => unknown).bind(target) : value;
        },
        set(_, key, value) {
          if (!(key in target)) wrong.push(`${what}.${String(key)} = `);
          return Reflect.set(target, key, value);
        },
      });
    /** An element of the piece. Who listens to it hears only what an event really says, and is heard when they throw. */
    const listeners = new WeakMap<HTMLElement, HTMLElement>();
    const listened = (element: HTMLElement): HTMLElement => {
      const known = listeners.get(element);
      if (known) return known;
      const made = new Proxy(element, {
        get(target, key) {
          const value = Reflect.get(target, key) as unknown;
          if (typeof value !== "function") return value;
          if (key === "querySelector") {
            return (selector: string) => {
              const part = target.querySelector<HTMLElement>(selector);
              return part && listened(part);
            };
          }
          if (key !== "addEventListener") return (value as (...given: unknown[]) => unknown).bind(target);
          return (type: string, tell: (event: Event) => unknown, options?: AddEventListenerOptions) => {
            if (options?.once) wrong.push("once: a piece is used more than once");
            const hear = async (event: Event): Promise<unknown> => tell(strict(event, "the event"));
            target.addEventListener(type, (event) => void hear(event).catch((error: unknown) => wrong.push(`nobody catches: ${error}`)), options);
          };
        },
        set: (target, key, value) => Reflect.set(target, key, value),
      });
      listeners.set(element, made);
      return made;
    };
    const root = listened(copy.root);
    const asHeard = (found: unknown): unknown => (found === copy.root ? root : found);
    const status = strict({ get textContent() { return did.at(-1) ?? ""; }, set textContent(text: string) { if (text) did.push(text); } }, "the status line");
    const mount = (on: unknown): Copy => {
      if (on !== root) wrong.push("mount() of something that is not the piece");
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
    const set = (setting: string, value: unknown): void => {
      if (!SETTINGS.has(setting) || value === undefined) wrong.push(`setAttribute("${setting}", ${value})`);
      did.push(`${setting} ${value}`);
    };
    const given = {
      XPUI: strict({ [name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())]: { mount } }, "XPUI"),
      document: strict({ documentElement: strict({ setAttribute: set }, "the html element"), querySelector: (selector: string) => asHeard(find(selector)) }, "document"),
      ...Object.fromEntries(ONLY_HERE.map((name) => [name, undefined])),
      ...Object.fromEntries(own.map((work) => [work, async (...about: unknown[]) => {
        if (about.includes(undefined)) wrong.push(`${work}(undefined)`);
        did.push(work);
        looks.push(look());
        await new Promise((resolve) => setTimeout(resolve, 1000)); // it takes a while, as in the demo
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
    await passOn(page, 1800);
    assert.deepEqual(wrong, [], "the shown lines use only what there is");
    for (const work of own) assert.ok(did.includes(work), `${work}() is called`);
    const said = did.filter((what) => !own.includes(what));
    assert.ok(did.length > 0, "the shown lines do something");
    heard.push([...said, ...(speaks ? [speaks()] : [])].filter(Boolean));

    const ending = goesWell ? well : badly;
    if (ending === undefined) continue;
    assert.notDeepEqual(looks[0], rest, "the piece says that the work is under way before it begins");
    const after = look();
    const model = open();
    let over = false;
    const show = showDemo(demo, model.copy);
    model.use?.(); // an ending answers someone, also in a piece that has changed by itself when it was pressed
    const scene = show.answer(ending).then(() => (over = true));
    for (let i = 0; i < 500 && !over; i++) await passOn(model.page, 20);
    await scene;
    await passOn(model.page, 800);
    assert.deepEqual(after, model.look(), `after ${goesWell ? "good" : "bad"} work the piece looks as after "${ending}"`);
  }
  if (heard.length < 2) return;
  const where = "The lines write it in a status line, or the piece has one of its own: then checkDemo gets its words with `speaks`";
  for (const [i, kind] of ["good", "bad"].entries()) assert.ok(heard[i]!.length > 0, `after ${kind} work nothing is said to someone who can't see it. ${where}`);
  assert.notDeepEqual(heard[0], heard[1], `good and bad work are not told in the same words. ${where}`);
}
