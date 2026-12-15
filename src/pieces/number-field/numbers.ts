/** The numbers of the field, and nothing that looks at a page: a test can try every case. */

export interface Range {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** How many decimals the longest of these numbers has: 1 for 0.5, 2 for 12.25. */
export const decimalsOf = (...numbers: readonly number[]): number => Math.max(0, ...numbers.filter(Number.isFinite).map((number) => String(number).split(".")[1]?.length ?? 0));

/** The nearest number on the grid of steps, counted from the lowest value (or from 0 where there is none), inside the limits. */
export function snap(value: number, { min, max, step }: Range): number {
  const base = Number.isFinite(min) ? min : 0;
  const steps = Math.round((clamp(value, min, max) - base) / step);
  return clamp(Number((base + steps * step).toFixed(decimalsOf(step, base))), min, max);
}

/** The number as a page in this language writes it: no grouping, so that what is typed back is never ambiguous. Latin digits, which roll. */
export function format(value: number, decimals: number, lang?: string): string {
  try {
    return new Intl.NumberFormat(lang || undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false, numberingSystem: "latn" }).format(value);
  } catch {
    return value.toFixed(decimals); // a language the browser doesn't know
  }
}

/**
 * What someone typed, as a number: "12,5" and "12.5" are the same whatever the page's language, a real minus or a short dash is
 * a minus, and spaces are nothing. A separator is a decimal point, unless it stands before exactly three digits in a field that
 * has no decimals: then it is the thousands. Anything else is no number.
 */
export function parse(text: string, decimals: number): number | undefined {
  const typed = text.replace(/[\s  ']/g, "").replace(/[−–‒]/g, "-");
  const body = typed.replace(/^[+-]/, "");
  if (!/^[\d.,]*\d[\d.,]*$/.test(body)) return undefined;
  const last = Math.max(body.lastIndexOf("."), body.lastIndexOf(","));
  let whole = body;
  let part = "";
  if (last >= 0) {
    whole = body.slice(0, last);
    part = body.slice(last + 1);
    if (decimals === 0 && part.length === 3) [whole, part] = [whole + part, ""];
  }
  const number = Number(`${whole.replace(/[.,]/g, "") || "0"}${part ? `.${part}` : ""}`);
  return Number.isFinite(number) ? (typed.startsWith("-") ? -number : number) : undefined;
}

/** Pixels of the hand for one step, and how much a step counts with Shift. */
export const PX_PER_STEP = 7;
export const FAST = 10;

/** Where the hand has wound the number to: from `start`, `dx` pixels along. It may be past a limit: `snap` brings it back. */
export const wound = (start: number, dx: number, step: number, fast: boolean): number => start + Math.trunc(dx / PX_PER_STEP) * step * (fast ? FAST : 1);

/** How far the digits give in the hand's direction while it pulls past a limit, at most. */
export const MAX_PULL_PX = 10;

/** Pixels, with the sign of `over` (how far past a limit the hand has wound it, in the number's own units): more of it gives less and less. */
export const pull = (over: number, step: number): number => (over === 0 ? 0 : Math.sign(over) * MAX_PULL_PX * (1 - Math.exp(-Math.abs(over) / (step * 5))));

/** What it says when what was typed can't be taken, in words. */
export function trouble(value: number | undefined, { min, max }: Range, example: string, unit: string): string | undefined {
  if (value === undefined) return `Write a number, like ${example}.`;
  const space = unit ? ` ${unit}` : "";
  if (Number.isFinite(min) && Number.isFinite(max) && (value < min || value > max)) return `It can be ${min} to ${max}${space}.`;
  if (value < min) return `It must be at least ${min}${space}.`;
  if (value > max) return `It must be at most ${max}${space}.`;
  return undefined;
}
