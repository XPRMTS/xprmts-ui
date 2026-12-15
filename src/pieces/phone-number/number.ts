import type { Country } from "./countries.ts";

/** Only the digits, also the Arabic, Persian and full-width ones that some keyboards give. */
export const digitsOf = (text: string): string => text.replace(/[٠-٩۰-۹０-９]/g, (one) => String(one.charCodeAt(0) & 15)).replace(/\D/g, "");

/** How many digits in front stand only at home: the 0 of 07700 900123. They go with the first group. */
export const trunkOf = ({ trunk }: Country, digits: string): number => (trunk !== "" && digits.startsWith(trunk) ? 1 : 0);

/** The digits as they are written in that country. What is too much stands behind. */
export function group(digits: string, country: Country): string {
  const parts: string[] = [];
  let from = 0;
  let to = trunkOf(country, digits);
  for (const size of country.groups) {
    to += size;
    parts.push(digits.slice(from, to));
    from = to;
  }
  return [...parts, digits.slice(from)].filter(Boolean).join(" ");
}

/** The places that are still empty, as they will stand behind what is there. */
export function empty(digits: string, country: Country): string {
  const all = trunkOf(country, digits) + country.groups.reduce((sum, size) => sum + size, 0);
  return group(digits.padEnd(all, "\0"), country).slice(group(digits, country).length).replaceAll("\0", "0");
}

/** The caret behind so many digits. Never behind a space: there the next digit would stand. */
export function caretAfter(count: number, text: string): number {
  let at = 0;
  for (let left = count; at < text.length && left > 0; at++) if (/\d/.test(text[at]!)) left--;
  return at;
}

/** Of the countries with one code, the one whose area it is. Until that is certain, the one that was chosen. */
export function countryOf(all: readonly Country[], digits: string, chosen: Country): Country {
  const same = all.filter(({ code }) => code === chosen.code);
  if (same.length < 2) return chosen;
  const local = digits.slice(trunkOf(chosen, digits));
  const at = same.find(({ areas }) => areas.some((area) => local.startsWith(area)));
  const longest = Math.max(...same.flatMap(({ areas }) => areas.map(({ length }) => length)));
  return at ?? (local.length < longest ? chosen : (same.find(({ areas }) => areas.length === 0) ?? chosen));
}

export interface Reading {
  readonly country: Country;
  /** The number as it is written at home. */
  readonly digits: string;
  /** "+4": a code that is not whole yet, or that no country here has. */
  readonly code: string;
  /** How many digits stand in front of the caret. */
  readonly before: number;
}

/**
 * What stands in the field, with the caret at `at`. A whole code in front of it chooses its country and leaves the field.
 * `whole`: it came in one piece, pasted or filled in by the browser.
 */
export function read(raw: string, at: number, whole: boolean, all: readonly Country[], now: Country): Reading {
  if (whole) {
    const text = raw.replace(/\s*(?:ext|x|#|;).*$/i, "");
    const plus = Math.max(text.lastIndexOf("+"), text.lastIndexOf("＋"));
    raw = plus >= 0 ? text.slice(plus) : text.replace(/^\s*00\s*(?=[1-9])/, "+");
    at = Math.min(at, raw.length);
    if (plus >= 0 || raw.startsWith("+")) at = raw.length;
  }
  const isCoded = /^\s*[+＋]/.test(raw);
  const front = digitsOf(raw.slice(0, at));
  const digits = digitsOf(raw);
  if (!isCoded) {
    // "1 415 555 0132" is whole without its plus
    const bare = now.code.slice(1);
    const isLong = whole && digits.startsWith(bare) && digits.length - bare.length >= now.least && digits.length > now.most;
    const rest = isLong ? digits.slice(bare.length) : digits;
    return { country: countryOf(all, rest, now), digits: rest, code: "", before: isLong ? rest.length : front.length };
  }
  // typed in front of a number that is there already: only what is before the caret is the code
  const key = whole ? digits : front;
  const same = all.filter(({ code }) => key.startsWith(code.slice(1)));
  if (same.length === 0) return { country: now, digits: digits.slice(key.length), code: `+${key}`, before: key.length };
  const first = same.find(({ code }) => code === now.code) ?? same.find(({ areas }) => areas.length === 0) ?? same[0]!;
  const start = same.includes(now) ? now : first;
  const rest = digits.slice(first.code.length - 1);
  return { country: countryOf(all, rest, start), digits: rest, code: "", before: Math.max(0, (whole ? digits : front).length - first.code.length + 1) };
}
