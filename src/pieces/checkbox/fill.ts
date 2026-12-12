/**
 * How full the box for all stands, from 0 to 1. Some are never drawn as none or as all: one of forty still shows, and so does
 * the last one missing.
 */
export const fillOf = (on: number, all: number): number => (on === 0 ? 0 : on === all ? 1 : Math.min(0.8, Math.max(0.2, on / all)));

/** "3 of 4", in the words of the page: `{on}` and `{all}` become the numbers. */
export const countWords = (pattern: string, on: number, all: number): string => pattern.replaceAll("{on}", String(on)).replaceAll("{all}", String(all));
