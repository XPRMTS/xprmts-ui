import assert from "node:assert/strict";
import { mock } from "node:test";
import { showDemo, type Demo } from "../../src/core/demo.ts";
import type { FakePage } from "./page.ts";

interface Opened<Copy> {
  readonly page: FakePage;
  readonly copy: Copy;
  /** Everything a visitor could see of the piece: what it says, and where its parts stand. */
  look(): unknown;
}

/**
 * Runs a piece's demo in that piece's own test file, with that file's fake page: each scene to its end, and stopped at
 * several moments. After that nothing runs, and the piece looks as it did. `open` makes a fresh page each time it is called,
 * with `setTimeout` mocked.
 */
export async function checkDemo<Copy extends { readonly root: HTMLElement }>(demo: Demo<Copy>, open: () => Opened<Copy>): Promise<void> {
  const endings = "none" in demo.answer ? [] : Object.keys(demo.answer.endings);
  const scenes = [...endings.map((name) => ({ name, plays: false })), ...(typeof demo.play === "function" ? [{ name: "play", plays: true }] : [])];

  for (const { name, plays } of scenes) {
    for (const stopped of [0, 100, 300, 1000, 2000, undefined]) {
      const { page, copy, look } = open();
      const pass = async (ms: number): Promise<void> => {
        for (let at = 0; at < ms; at += 20) {
          mock.timers.tick(20);
          page.frames(1, 20);
          await new Promise(setImmediate); // what was promised is carried on
        }
      };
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
