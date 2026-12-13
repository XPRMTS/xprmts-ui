/** What can be told about a file without opening it: the kinds it may be, its size in words, its extension. Pure. */

/** Whether a file is one of the kinds `accept` lists, as the browser's own `accept` is written: `image/*,.pdf,text/plain`. Nothing listed takes everything. */
export function takes(accept: string, { name, type }: { readonly name: string; readonly type: string }): boolean {
  const kinds = accept.split(",").map((kind) => kind.trim().toLowerCase()).filter(Boolean);
  if (kinds.length === 0) return true;
  const [file, own] = [name.toLowerCase(), type.toLowerCase()];
  return kinds.some((kind) => (kind.startsWith(".") ? file.endsWith(kind) : kind.endsWith("/*") ? own.startsWith(kind.slice(0, -1)) : own === kind));
}

/** A picture the page can draw by itself. */
export const isPicture = ({ type }: { readonly type: string }): boolean => /^image\/(?:png|jpe?g|gif|webp|avif|bmp)$/i.test(type);

/** The letters after the last dot, as a short word for a tile: `report.final.pdf` is `PDF`. */
export function extensionOf(name: string): string {
  const at = name.lastIndexOf(".");
  const word = at > 0 && at < name.length - 1 ? name.slice(at + 1) : "";
  return word.length > 0 && word.length <= 4 ? word.toUpperCase() : "";
}

/** 1000 to the unit, as a computer's own file list has it: `830 B`, `12 KB`, `2.4 MB`. */
export function sizeWords(bytes: number, locale = "en"): string {
  const units = ["B", "KB", "MB", "GB"] as const;
  let value = Math.max(0, bytes);
  let at = 0;
  while (value >= 1000 && at < units.length - 1) {
    value /= 1000;
    at++;
  }
  const digits = at === 0 || value >= 10 ? 0 : 1;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(Number(value.toFixed(digits)))} ${units[at]}`;
}

/** The sentence at a refusal, from the words of the page: `{name}`, `{max}`, `{n}`. */
export const said = (words: string, parts: Readonly<Record<string, string>>): string => words.replace(/\{(\w+)\}/g, (all, key: string) => parts[key] ?? all);

/** The same file added twice: by name, size and the day it was changed. */
export const sameFile = (a: File, b: File): boolean => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/** A name in two parts, so that a long one is shortened in its middle: the second part, its last letters and its ending, always stays. */
export function nameParts(name: string): readonly [head: string, tail: string] {
  if (name.length <= 14) return [name, ""];
  const dot = name.lastIndexOf(".");
  const ending = dot > 0 && name.length - dot <= 6 ? name.length - dot : 0;
  const letters = Array.from(name); // a sign of two units is not cut in two
  const tail = letters.slice(-(ending + 4)).join("");
  return [name.slice(0, name.length - tail.length), tail];
}

/** A name for a sentence that has little room: shortened in its middle to `most` letters, and its last seven, with its ending, always stay. */
export function shortName(name: string, most = 12): string {
  const letters = Array.from(name);
  return letters.length <= most ? name : `${letters.slice(0, most - 8).join("")}…${letters.slice(-7).join("")}`;
}
