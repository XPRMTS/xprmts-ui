/** Which tags a single line shows: the ones from `from` up to `to`, and the others are counted in front of them and behind. */
export interface Shown {
  readonly from: number;
  readonly to: number;
}

/**
 * Works out what has room on one line, in pixels. `widths` are the tags with the space after each, `count` is what a count
 * takes, and the place to type has been taken off `room`. With no `first` the newest tags stay and the oldest are counted.
 * With one the line starts there, and shows at least that one.
 */
export function fitLine(widths: readonly number[], room: number, count: number, first?: number): Shown {
  const all = widths.length;
  if (first === undefined) {
    let from = all, left = room;
    while (from > 0 && widths[from - 1]! + (from > 1 ? count : 0) <= left) left -= widths[--from]!;
    return { from, to: all };
  }
  const from = Math.min(Math.max(0, first), Math.max(0, all - 1));
  let to = Math.min(all, from + 1), left = room - (from > 0 ? count : 0) - (widths[from] ?? 0);
  while (to < all && widths[to]! + (to + 1 < all ? count : 0) <= left) left -= widths[to++]!;
  return { from, to };
}
