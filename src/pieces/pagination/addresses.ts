/** Where the pages are: from a pattern, or from the links that were there. */

/** `{page}` in a pattern becomes the number. */
export const fill = (pattern: string, page: number, pages: number): string =>
  pattern.replaceAll("{page}", String(page)).replaceAll("{pages}", String(pages));

/**
 * The pattern behind some addresses, found by the page each leads to: `/2026/list/3` and `/2026/list/20` give
 * `/2026/list/{page}`. The number that stands last counts first. Page 1 often has an address without one, so it is asked last.
 */
export function patternOf(addresses: ReadonlyMap<number, string>): string | undefined {
  const known = [...addresses].sort(([a], [b]) => b - a);
  for (const [page, address] of known) {
    const others = known.filter(([other]) => other !== page && other !== 1);
    const places = [...address.matchAll(new RegExp(`(?<!\\d)${page}(?!\\d)`, "g"))].reverse();
    for (const { index } of places) {
      const pattern = `${address.slice(0, index)}{page}${address.slice(index + String(page).length)}`;
      if (others.every(([other, its]) => fill(pattern, other, 0) === its)) return pattern;
    }
  }
  return undefined;
}
