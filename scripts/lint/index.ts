import { readdirSync, readFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { readCss } from "./css.ts";
import { cssRules, declaredWeights } from "./css-rules.ts";
import type { Rule } from "./rule.ts";
import { readScript } from "./script.ts";
import { scriptRules } from "./script-rules.ts";

export interface Failure {
  readonly file: string;
  readonly line: number;
  readonly rule: string;
  readonly says: string;
  readonly detail: string;
}

const FONTS = join(import.meta.dirname, "../../src/fonts/fonts.css");

export const rules: readonly Rule[] = [...cssRules(declaredWeights(readCss(readFileSync(FONTS, "utf8")))), ...scriptRules];

/** Checks one .css or .ts file against every rule that reads its language. */
export function lintFile(file: string): Failure[] {
  const source = readFileSync(file, "utf8");
  const find = extname(file) === ".css" ? checkCss(source) : checkScript(source, basename(file) === "piece.ts");
  return rules
    .flatMap((rule) => [...find(rule)].map(({ line, detail }) => ({ file, line, rule: rule.id, says: rule.says, detail })))
    .sort((a, b) => a.line - b.line);
}

function checkCss(source: string): (rule: Rule) => Iterable<{ line: number; detail: string }> {
  const sheet = readCss(source);
  return (rule) => rule.css?.(sheet) ?? [];
}

function checkScript(source: string, isDefinition: boolean): (rule: Rule) => Iterable<{ line: number; detail: string }> {
  const script = readScript(source, isDefinition);
  return (rule) => rule.script?.(script) ?? [];
}

/**
 * Every stylesheet and module under a folder. Tests are left out: they plant bad values on purpose. So is place.ts: it is
 * read by the page a piece stands on, and no visitor gets it.
 */
export const lintable = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(?:css|ts)$/.test(file) && !/\.(?:test|d)\.ts$|(?:^|[\\/])place\.ts$/.test(file))
    .sort()
    .map((file) => join(folder, file));
