/** Where everything stands, in px from the top of the rows. They touch each other, so their heights say where each one is. */
export interface Standing {
  readonly talls: readonly number[];
  /** The highlight: the row that is chosen. Nothing is, without a choice. */
  readonly from: number;
  readonly to: number;
}

export interface Heights {
  /** The row as it stands for the taking, and what it adds when it is chosen. */
  readonly head: number;
  readonly more: number;
}

/** The top of each row, and at the end where the last one ends. */
export function topsOf(talls: readonly number[]): number[] {
  const tops = [0];
  for (const tall of talls) tops.push(tops.at(-1)! + tall);
  return tops;
}

export function standing(rows: readonly Heights[], chosen: number): Standing {
  const talls = rows.map(({ head, more }, i) => head + (i === chosen ? more : 0));
  const tops = topsOf(talls);
  return { talls, from: tops[chosen] ?? 0, to: tops[chosen + 1] ?? 0 };
}

/** What a chosen one adds comes with the last fifth of its room, so nothing ever lies over its letters, and goes with the first. */
export const shownAt = (open: number): number => Math.min(1, Math.max(0, open * 5 - 4));

/** The rows as plain numbers with names, so that each can move on a spring. */
export const tallsOf = ({ talls }: Standing): Record<string, number> => Object.fromEntries(talls.map((tall, i) => [`tall${i}`, tall]));
/** All of it. `own` is how tall the highlight is by itself: what it is taller than that, it is drawn out. */
export const numbersOf = (its: Standing): Record<string, number> => ({ from: its.from, to: its.to, own: its.to - its.from, ...tallsOf(its) });

/** How much narrower it gets on either side when it is drawn out, at most, and how many px of that take one. */
const THIN = 4;
const DRAWN_OUT = 18;
/** The browser lays out in 64ths of a pixel. On one of those, the words in the highlight stand exactly over the ones below it. */
const fine = (px: number): number => Math.round(px * 64) / 64;

export interface Drawing {
  /** The highlight, and how much is taken off its two sides. */
  readonly from: number;
  readonly to: number;
  readonly thin: number;
  /** For each row: how much of what it adds has room, in px, and how much of that is seen, from 0 to 1. */
  readonly rows: readonly { readonly open: number; readonly seen: number }[];
}

/** What is drawn while the numbers are on their way. The highlight never leaves the surface. */
export function drawingOf(heights: readonly Heights[], now: Readonly<Record<string, number>>): Drawing {
  const tops = topsOf(heights.map(({ head }, i) => Math.max(head, now[`tall${i}`] ?? head)));
  const [one, other, own] = [now["from"] ?? 0, now["to"] ?? 0, now["own"] ?? 0];
  const from = fine(Math.max(0, Math.min(one, other)));
  const to = fine(Math.max(from, Math.min(tops.at(-1)!, Math.max(one, other))));
  return {
    from,
    to,
    thin: fine(Math.min(THIN, Math.max(0, to - from - own) / DRAWN_OUT)),
    rows: heights.map(({ head, more }, i) => {
      const top = tops[i]! + head;
      return { open: fine(tops[i + 1]! - top), seen: more > 0 ? shownAt((Math.min(to, tops[i + 1]!) - Math.max(from, top)) / more) : 0 };
    }),
  };
}
