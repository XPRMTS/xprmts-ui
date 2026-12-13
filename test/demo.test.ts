import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { build } from "../scripts/lib/build.ts";
import type { Demo, DemoFor } from "../src/core/demo.ts";
import { render, type Piece } from "../src/core/index.ts";

const pieces = join(import.meta.dirname, "../src/pieces");
const landed = Object.keys(JSON.parse(readFileSync(join(pieces, "landed.json"), "utf8")) as object);
const withDemo = readdirSync(pieces).filter((name) => existsSync(join(pieces, name, "piece.ts")) && existsSync(join(pieces, name, "demo.ts")));
/** The demo of a piece, and the others it gives with one of its settings changed. */
async function demosOf(name: string): Promise<readonly Demo<unknown>[]> {
  const { demo, demoFor } = (await import(join(pieces, name, "demo.ts"))) as { demo: Demo<unknown>; demoFor?: DemoFor<unknown> };
  if (!demoFor) return [demo];
  const { params } = ((await import(join(pieces, name, "piece.ts"))) as { piece: Piece }).piece;
  const defaults = Object.fromEntries(params.map(({ id, default: its }) => [id, its]));
  for (const values of [{}, defaults]) assert.ok(demoFor(values) === demo, `${name}: demoFor gives demo where nothing is set`);
  const choices = params.flatMap((param) => (param.kind === "bool" ? [true, false] : param.kind === "enum" ? param.options.map(({ value }) => value) : []).map((value) => ({ ...defaults, [param.id]: value })));
  return [...new Set([demo, ...choices.map(demoFor)])];
}

const out = mkdtempSync(join(tmpdir(), "xpui-demo-"));
after(() => rmSync(out, { recursive: true }));

/** What is wrong with a demo, beyond what its type can see. */
function demoProblems({ answer, play, connect }: Demo<unknown>): string[] {
  const problems: string[] = [];
  const says = (text: string): boolean => text.trim().split(/\s+/).length >= 4;
  for (const [name, part] of Object.entries({ answer, play, connect })) {
    if (typeof part === "object" && "none" in part && !says(part.none)) problems.push(`${name} is left out: say why in a short sentence`);
  }
  if ("endings" in answer) {
    if (answer.on === "") problems.push("answer.on must name the event it waits for");
    if (typeof answer.fails === "object" && !says(answer.fails.none)) problems.push("answer.fails is left out: say why in a short sentence");
    if (Object.keys(answer.endings).length === 0) problems.push("answer has no ending: leave it out and say why");
  }
  if (typeof connect === "string" && connect.trim() === "") problems.push("connect is empty: leave it out and say why");
  return problems;
}

/** A demo with every part left out has nothing that `checkDemo` could run: no scene, and no line that people copy. */
const hasNothingToRun = ({ answer, play, connect }: Demo<unknown>): boolean => [answer, play, connect].every((part) => typeof part === "object" && "none" in part);

test("every piece that has landed has a demo.ts, and every demo.ts is whole", async () => {
  const problems = landed.filter((name) => !withDemo.includes(name)).map((name) => `${name} has landed and has no demo.ts`);
  for (const name of withDemo) {
    const demos = await demosOf(name);
    for (const demo of demos) problems.push(...demoProblems(demo).map((problem) => `${name}/demo.ts: ${problem}`));
    if (demos.every(hasNothingToRun)) continue;
    const file = join(pieces, name, `${name}.test.ts`);
    const own = existsSync(file) ? readFileSync(file, "utf8") : "";
    if (!own.includes("checkDemo(")) problems.push(`${name}.test.ts must run checkDemo from test/support/demo.ts`);
  }
  assert.deepEqual(problems, []);
});

test("a part left out without a reason is named, and one with a reason is fine", () => {
  const rest = (): void => {};
  assert.deepEqual(demoProblems({ answer: { none: "Nothing in it can be used." }, play: { none: "A divider has nothing to play." }, connect: { none: "It needs no work of yours." }, rest }), []);
  assert.equal(demoProblems({ answer: { none: "" }, play: { none: "no" }, connect: " ", rest }).length, 3);
  assert.equal(demoProblems({ answer: { on: "", endings: {} }, play: { none: "A divider has nothing to play." }, connect: "x", rest }).length, 2);
  assert.equal(demoProblems({ answer: { on: "click", endings: { Saved: async () => {} }, fails: { none: "no" } }, play: { none: "A divider has nothing to play." }, connect: "x", rest }).length, 1);
});

test("nothing of a demo is in what is built or copied", async () => {
  await build({ out });
  for (const name of withDemo) {
    const lines = (await demosOf(name)).map(({ connect }) => connect);
    const { piece } = (await import(join(pieces, name, "piece.ts"))) as { piece: Piece };
    const files = readdirSync(join(out, name)).map((file) => readFileSync(join(out, name, file), "utf8"));
    assert.ok(files.length > 2);
    for (const text of [...files, render(piece, {}, "html")]) {
      assert.doesNotMatch(text, /showDemo|demo\.ts|There is no ending/);
      for (const connect of lines) if (typeof connect === "string") assert.ok(!text.includes(connect), name);
    }
  }
});

test("only a demo with every part left out needs no test of its own", () => {
  const none = { none: "There is nothing to do here." };
  const rest = (): void => {};
  assert.ok(hasNothingToRun({ answer: none, play: none, connect: none, rest }));
  for (const part of [{ answer: { on: "click", endings: {} } }, { play: async () => {} }, { connect: "x" }]) assert.ok(!hasNothingToRun({ answer: none, play: none, connect: none, rest, ...part }));
});
