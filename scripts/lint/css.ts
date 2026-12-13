/** Just enough of a CSS reader for the style check: it knows where every declaration sits, and nothing about meaning. */
import { declaredIn } from "./rule.ts";

export interface Declaration {
  readonly property: string;
  /** Without its `!important`, which changes nothing about what it says. */
  readonly value: string;
  readonly line: number;
  readonly rule: Rule;
}

export interface Rule {
  /** A selector, or an at-rule such as `@media (hover: hover)`. */
  readonly prelude: string;
  readonly line: number;
  readonly parents: readonly Rule[];
}

export interface Sheet {
  readonly rules: readonly Rule[];
  readonly declarations: readonly Declaration[];
  /** What the file's opening comment asks for with `xpui-lint:`. */
  readonly declared: readonly string[];
  /** The name of the folder that holds the file, or empty for a source with no file. */
  readonly folder: string;
}

/** Comments become spaces, so every character keeps its line. */
const blankComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));

/** Strings, url() and the characters that give a sheet its shape. Everything else is text. */
const TOKEN = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\([^)"']*\)|[{};]|[^{};"'u]+|[\s\S]/g;

/** The `xpui-lint:` lines of the comments that open the file, and nothing a rule or a string could hold. */
const openingDeclarations = (source: string): string[] => declaredIn(/^(?:\s*\/\*[\s\S]*?\*\/)+/.exec(source)?.[0] ?? "");

/** `folder` is the name of the folder that holds the file: an exception a file asks for has to be its own folder's. */
export function readCss(source: string, folder = ""): Sheet {
  const rules: Rule[] = [];
  const declarations: Declaration[] = [];
  const open: Rule[] = [];
  let text = "";
  let line = 1;
  let startedAt = 1;

  const endDeclaration = (): void => {
    const colon = text.indexOf(":");
    const rule = open.at(-1);
    if (rule && colon > 0) {
      declarations.push({ property: text.slice(0, colon).trim(), value: text.slice(colon + 1).replace(/!\s*important\s*$/, "").trim(), line: startedAt, rule });
    }
    text = "";
  };

  for (const [token] of blankComments(source).matchAll(TOKEN)) {
    if (token === "{") {
      const rule: Rule = { prelude: text.trim(), line: startedAt, parents: [...open] };
      rules.push(rule);
      open.push(rule);
      text = "";
    } else if (token === "}") {
      endDeclaration();
      open.pop();
    } else if (token === ";") {
      endDeclaration();
    } else {
      if (text.trim() === "") startedAt = line + (token.match(/^\s*/)![0].split("\n").length - 1);
      text += token;
    }
    line += token.split("\n").length - 1;
  }
  return { rules, declarations, declared: openingDeclarations(source), folder };
}

/** Splits on a separator, but not inside brackets: `1px solid rgb(0 0 0)` has three words, `:is(a, b), c` two selectors. */
export function splitOutside(text: string, separator: RegExp): string[] {
  const parts = [""];
  let depth = 0;
  for (const character of text) {
    if (character === "(") depth++;
    if (character === ")") depth--;
    if (depth === 0 && separator.test(character)) parts.push("");
    else parts[parts.length - 1] += character;
  }
  return parts.map((part) => part.trim()).filter((part) => part !== "");
}

export const isSelector = (rule: Rule): boolean => !rule.prelude.startsWith("@") && !rule.parents.some(({ prelude }) => prelude.startsWith("@keyframes"));

/** True when the rule, or anything around it, is an at-rule that matches. */
export const isInside = (rule: Rule, atRule: RegExp): boolean => [...rule.parents, rule].some(({ prelude }) => prelude.startsWith("@") && atRule.test(prelude));
