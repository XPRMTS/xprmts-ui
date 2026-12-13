import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { attributes, normalizeValues, type Piece } from "../src/core/index.ts";
import { rootAttributes } from "../src/core/root.ts";

const pieces = join(import.meta.dirname, "../src/pieces");
const caret = resolve(import.meta.dirname, "../src/behaviours/caret.ts");

/** Fields that nobody types in. Whatever else there is has a caret, or says in place.ts why not. */
const PRESSED = /^(?:button|checkbox|color|file|hidden|image|radio|range|reset|submit)$/;

/** The fields in a piece of HTML that someone types in. */
const typedIn = (markup: string): string[] =>
  [...markup.matchAll(/<(?:input|textarea)\b[^>]*>|<[^>]+\scontenteditable(?!="false")[^>]*>/g)]
    .map(([tag]) => tag)
    .filter((tag) => !/\s(?:readonly|disabled)(?=[\s=>])/.test(tag) && !PRESSED.test(/\stype="([^"]*)"/.exec(tag)?.[1] ?? "text"));

/** A script and everything of ours that it imports. Types are not there when it runs. */
function scripts(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file) || !existsSync(file)) return seen;
  seen.add(file);
  for (const [, from] of readFileSync(file, "utf8").matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+"(\.[^"]+)";/gm)) scripts(resolve(dirname(file), from!), seen);
  return seen;
}

/** Where a script makes such a field itself. */
const made = (file: string): boolean => /createElement\(\s*"(?:input|textarea)"|\bmake\(\s*"(?:input|textarea)"/.test(readFileSync(file, "utf8"));

/** What is wrong, or nothing. `without` is the reason that place.ts gives. */
function problem(hasField: boolean, hasCaret: boolean, without: unknown): string | undefined {
  if (hasField && !hasCaret && without === undefined) return "someone types in it, and its edge does not go with the caret: call attachCaret (docs/pieces.md), or say why not in place.ts with `noCaret`";
  if (!hasField && without !== undefined) return "place.ts gives a reason for a field that is not there";
  return undefined;
}

test("every field that someone types in has the caret on its edge, or its piece says why not", async () => {
  const problems: string[] = [];
  const found: string[] = [];
  for (const name of readdirSync(pieces).filter((name) => existsSync(join(pieces, name, "piece.ts")))) {
    const { piece } = (await import(join(pieces, name, "piece.ts"))) as { piece: Piece };
    const place = existsSync(join(pieces, name, "place.ts")) ? ((await import(join(pieces, name, "place.ts"))) as { place: { noCaret?: unknown } }).place : {};
    const markups = [{}, ...(piece.presets ?? []).map(({ values }) => values)].map((given) => {
      const values = normalizeValues(piece, given);
      return String(piece.markup(attributes(rootAttributes(piece, values)), values));
    });
    const used = [...scripts(join(pieces, name, `${name}.ts`))];
    const own = used.filter((file) => file.startsWith(join(pieces, name)));
    const hasField = markups.some((markup) => typedIn(markup).length > 0) || own.some(made);
    if (hasField) found.push(name);
    const wrong = problem(hasField, used.includes(caret), place.noCaret);
    if (wrong) problems.push(`${name}: ${wrong}`);
  }
  assert.deepEqual(problems, []);
  for (const name of ["form-field", "sign-in-form", "dialog", "pagination"]) assert.ok(found.includes(name), `${name} has a field, and this test no longer sees it`);
});

test("it knows a field that someone types in from one that is only pressed or read", () => {
  for (const tag of ["<input>", '<input type="text" required>', '<input name="a" type="email">', "<textarea rows=4></textarea>", '<div contenteditable="true">', "<p contenteditable>"]) assert.equal(typedIn(tag).length, 1, tag);
  for (const tag of ['<input type="checkbox">', '<input type="range" min="0">', '<input value="a" readonly>', "<input disabled>", '<div contenteditable="false">', "<select>", "<button>"]) assert.equal(typedIn(tag).length, 0, tag);
  assert.match(problem(true, false, undefined)!, /attachCaret/);
  assert.equal(problem(true, true, undefined), undefined);
  assert.equal(problem(true, false, "The browser's own."), undefined);
  assert.match(problem(false, false, "The browser's own.")!, /not there/);
});
