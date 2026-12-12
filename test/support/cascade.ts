import { isInside, readCss } from "../../scripts/lint/css.ts";
import { tokensCss } from "../../src/tokens/index.ts";

export interface Attributes {
  readonly look?: string;
  readonly accent?: string;
  readonly display?: string;
  readonly motion?: string;
}

const sheet = readCss(tokensCss());

/**
 * The tokens an element ends up with, read from the stylesheet that ships: `path` is its ancestors and then itself.
 * Every selector in that sheet weighs the same, so the cascade is simply the last match wins.
 */
export function resolve(path: readonly Attributes[], screen?: "phone" | "wide"): Readonly<Record<string, string>> {
  const query = { phone: /max-width/, wide: /min-width/ };
  const tokens: Record<string, string> = {};
  for (const [depth, element] of path.entries()) {
    const matches = (selector: string): boolean => {
      if (selector === ":root") return depth === 0;
      const attribute = selector.match(/^\[data-xpui-(\w+)(?:="([\w-]+)")?\]$/);
      if (!attribute) return false;
      const value = element[attribute[1] as keyof Attributes];
      return value !== undefined && (attribute[2] === undefined || attribute[2] === value);
    };
    for (const { property, value, rule } of sheet.declarations) {
      const conditional = isInside(rule, /^@media/);
      if (conditional && !(screen && isInside(rule, query[screen]))) continue;
      if (rule.prelude.split(", ").some(matches)) tokens[property.replace("--xpui-", "")] = value;
    }
  }
  return tokens;
}
