import { colorNames } from "./color-names.ts";

/** Stands in a template for what its expressions put there. */
export const GAP = "\uFFFC";

const withoutStrings = (value: string): string => value.replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"[^"]*"|'[^']*'/g, '""');

/** Arguments that all come from expressions, such as `${r}, ${g}, ${b}`: the values were read somewhere else. */
const WORKED_OUT = `\\s*${GAP}(?:[\\s,]+${GAP})*\\s*`;

/**
 * A colour built out of a token is not a literal: `rgb(from var(--xpui-lit) r g b / 0.5)`, or in a script
 * `rgb(${r} ${g} ${b} / 0.5)`.
 */
const COLOR = new RegExp(
  String.raw`#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|` +
    String.raw`\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\((?!$|\s*from\s+var\(|${WORKED_OUT}(?:[/,]\s*(?:${GAP}|[\d.]+%?)\s*)?\))`,
  "i",
);

/** A written-out curve, unless its points come from an expression: `cubic-bezier(${curves.cine.join(", ")})`. */
const CURVE = new RegExp(String.raw`\b(?:cubic-bezier|linear)\((?!${WORKED_OUT}\))`);

export const colorIn = (value: string): string | undefined => withoutStrings(value).match(COLOR)?.[0];

/** Custom properties are left out of the words, so `--xpui-flame-red` does not read as "red". */
export const namedColorIn = (value: string): string | undefined =>
  withoutStrings(value).replace(/--[\w-]+/g, "").toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g)?.find((word) => colorNames.has(word));

/** An amount other than zero, in one of the units. */
const amountIn = (value: string, units: string): string | undefined =>
  [...withoutStrings(value).matchAll(new RegExp(String.raw`(?<![\w.-])-?(\d*\.?\d+)(?:${units})\b`, "g"))].find(([, amount]) => Number(amount) !== 0)?.[0];

export const timeIn = (value: string): string | undefined => amountIn(value, "ms|s");

export const lengthIn = (value: string): string | undefined => amountIn(value, "[a-z]+");

/** `linear` and `steps()` stay: a crossfade and a film rate are not curves. */
export const curveIn = (value: string): string | undefined => curveCallIn(value) ?? value.match(/(?<![\w-])ease(?:-in|-out|-in-out)?(?![\w-])/)?.[0];

export const curveCallIn = (value: string): string | undefined => withoutStrings(value).match(CURVE)?.[0];

/** The colours in a tag's own attributes, such as `fill="#f00"`. */
export const colorInTags = (markup: string): string | undefined => {
  for (const [, value] of markup.matchAll(/\s(?:fill|stroke|color|stop-color|flood-color)="([^"]*)"/g)) {
    const color = colorIn(value!) ?? namedColorIn(value!);
    if (color) return color;
  }
  return undefined;
};

/** The high-contrast serifs that every generated page has. The looks of the three sites may name their own. */
export const REJECTED_FACE = /Instrument Serif|Redaction|Gloock|Bodoni|Playfair|Fraunces|Cormorant|DM Serif/i;
export const REJECTED = "a face from the list the library never uses: headlines are set in --xpui-font-display";
