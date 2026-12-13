import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { readCss } from "./css.ts";
import { cssRules, declaredWeights, setNames } from "./css-rules.ts";
import type { IsSet, Rule } from "./rule.ts";
import { readScript } from "./script.ts";
import { scriptRules } from "./script-rules.ts";

export interface Failure {
  readonly file: string;
  readonly line: number;
  readonly rule: string;
  readonly says: string;
  readonly detail: string;
}

const ROOT = join(import.meta.dirname, "../..");
const FONTS = join(ROOT, "src/fonts/fonts.css");

export const rules: readonly Rule[] = [...cssRules(declaredWeights(readCss(readFileSync(FONTS, "utf8")))), ...scriptRules];

/** Checks one .css or .ts file against every rule that reads its language. */
export function lintFile(file: string): Failure[] {
  const source = readFileSync(file, "utf8");
  const find = extname(file) === ".css" ? checkCss(source, isSetIn(dirname(file)), basename(dirname(resolve(file)))) : checkScript(source, basename(file) === "piece.ts", relative(ROOT, resolve(file)).split(sep).join("/"));
  return rules
    .flatMap((rule) => [...find(rule)].map(({ line, detail }) => ({ file, line, rule: rule.id, says: rule.says, detail })))
    .sort((a, b) => a.line - b.line);
}

const SHARED = setNames(join(import.meta.dirname, "../../src/behaviours"));
const folders = new Map<string, IsSet>();

function isSetIn(folder: string): IsSet {
  const own = folders.get(folder) ?? setNames(folder);
  folders.set(folder, own);
  return (name) => own(name) || SHARED(name);
}

function checkCss(source: string, isSet: IsSet, folder: string): (rule: Rule) => Iterable<{ line: number; detail: string }> {
  const sheet = readCss(source, folder);
  return (rule) => rule.css?.(sheet, isSet) ?? [];
}

function checkScript(source: string, isDefinition: boolean, path: string): (rule: Rule) => Iterable<{ line: number; detail: string }> {
  const script = readScript(source, isDefinition, path);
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
