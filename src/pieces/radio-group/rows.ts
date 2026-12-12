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

/** What a chosen one adds eases in with how much of it lies in the highlight. Where an edge reaches its letters it is faint. */
export const shownAt = (covered: number): number => Math.min(1, Math.max(0, (covered - 0.5) / 0.5)) ** 2;

/** The same as plain numbers with names, so that each can move on a spring. */
export const numbersOf = ({ talls, from, to }: Standing): Record<string, number> => ({ from, to, ...Object.fromEntries(talls.map((tall, i) => [`tall${i}`, tall])) });
