import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { build } from "../scripts/lib/build.ts";
import type { Demo } from "../src/core/demo.ts";
import { render, type Piece } from "../src/core/index.ts";

const pieces = join(import.meta.dirname, "../src/pieces");
const landed = Object.keys(JSON.parse(readFileSync(join(pieces, "landed.json"), "utf8")) as object);
const withDemo = readdirSync(pieces).filter((name) => existsSync(join(pieces, name, "piece.ts")) && existsSync(join(pieces, name, "demo.ts")));
const demoOf = async (name: string): Promise<Demo<unknown>> => ((await import(join(pieces, name, "demo.ts"))) as { demo: Demo<unknown> }).demo;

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
    if (Object.keys(answer.endings).length === 0) problems.push("answer has no ending: leave it out and say why");
  }
  if (typeof connect === "string" && connect.trim() === "") problems.push("connect is empty: leave it out and say why");
  return problems;
}

test("every piece that has landed has a demo.ts, and every demo.ts is whole", async () => {
  const problems = landed.filter((name) => !withDemo.includes(name)).map((name) => `${name} has landed and has no demo.ts`);
  for (const name of withDemo) {
    problems.push(...demoProblems(await demoOf(name)).map((problem) => `${name}/demo.ts: ${problem}`));
    const own = readFileSync(join(pieces, name, `${name}.test.ts`), "utf8");
    if (!own.includes("checkDemo(")) problems.push(`${name}.test.ts must run checkDemo from test/support/demo.ts`);
  }
  assert.deepEqual(problems, []);
});

test("a part left out without a reason is named, and one with a reason is fine", () => {
  const rest = (): void => {};
  assert.deepEqual(demoProblems({ answer: { none: "Nothing in it can be used." }, play: { none: "A divider has nothing to play." }, connect: { none: "It needs no work of yours." }, rest }), []);
  assert.equal(demoProblems({ answer: { none: "" }, play: { none: "no" }, connect: " ", rest }).length, 3);
  assert.equal(demoProblems({ answer: { on: "", endings: {} }, play: { none: "A divider has nothing to play." }, connect: "x", rest }).length, 2);
});

test("nothing of a demo is in what is built or copied", async () => {
  await build({ out });
  for (const name of withDemo) {
    const { connect } = await demoOf(name);
    const { piece } = (await import(join(pieces, name, "piece.ts"))) as { piece: Piece };
    const files = readdirSync(join(out, name)).map((file) => readFileSync(join(out, name, file), "utf8"));
    assert.ok(files.length > 2);
    for (const text of [...files, render(piece, {}, "html")]) {
      assert.doesNotMatch(text, /showDemo|demo\.ts|There is no ending/);
      if (typeof connect === "string") assert.ok(!text.includes(connect), name);
    }
  }
});
