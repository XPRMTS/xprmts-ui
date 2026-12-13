/**
 * The sums of a stretch of days. A day is a whole number (`dayNumber` in our date picker), counted over all months, with no hour
 * and no time zone: a week in which the clocks change has seven days like any other.
 */

/** Where a stretch ends that is pulled from one day towards another, and the closed day that stopped it. */
export interface Reach {
  readonly end: number;
  readonly wall?: number;
}

/** Further than this a page's own rule is not asked day by day: ten years. */
export const FARTHEST = 3653;

/** It goes from day to day, forwards or backwards, and never over a closed one. Past `most` days it takes the rest as open. */
export function reach(from: number, to: number, isOpen: (day: number) => boolean, most = FARTHEST): Reach {
  const step = Math.sign(to - from);
  for (let end = from; end !== to; end += step) {
    if (Math.abs(end - from) >= most) return { end: to };
    if (!isOpen(end + step)) return { end, wall: end + step };
  }
  return { end: to };
}

const COLUMNS = 7;
export const ROWS = 6;

/** A corner of the stretch, in days across and weeks down. `held`: it is on the edge under the hand. */
export interface Corner {
  readonly across: number;
  readonly down: number;
  readonly held?: boolean;
}

/**
 * The outline of a stretch on a sheet of six weeks: it runs to the end of a week and goes on in the next. Weeks that lie under
 * each other are one piece, and two that don't are one each. `from` and `to` are counted from the first day of the sheet, and may
 * lie within a day. `held` says which of the two is under the hand.
 */
export function outlineOf(from: number, to: number, held?: "from" | "to"): Corner[][] {
  const [start, end] = [Math.max(0, from), Math.min(COLUMNS * ROWS, to)];
  if (!(end > start)) return [];
  const top = Math.floor(start / COLUMNS);
  const bottom = Math.ceil(end / COLUMNS) - 1;
  const [left, right] = [start - top * COLUMNS, end - bottom * COLUMNS];
  const at = (across: number, down: number, edge?: "from" | "to"): Corner => ({ across, down, ...(edge !== undefined && edge === held && { held: true }) });
  if (top === bottom) return [[at(left, top, "from"), at(right, top, "to"), at(right, top + 1, "to"), at(left, top + 1, "from")]];
  if (bottom === top + 1 && right <= left) {
    return [
      [at(left, top, "from"), at(COLUMNS, top), at(COLUMNS, top + 1), at(left, top + 1, "from")],
      [at(0, bottom), at(right, bottom, "to"), at(right, bottom + 1, "to"), at(0, bottom + 1)],
    ];
  }
  return [[at(left, top, "from"), at(COLUMNS, top), at(COLUMNS, bottom), at(right, bottom, "to"), at(right, bottom + 1, "to"), at(0, bottom + 1), at(0, top + 1), at(left, top + 1, "from")]];
}

/** How far a curve's handles reach, for a quarter of a circle. */
const ROUND = 0.4477;

/** The outline as it is drawn: every corner round, as far as the edges beside it have room, and the ones on the held edge as far as asked. */
export function pathOf(outline: readonly Corner[], place: (corner: Corner) => readonly [x: number, y: number], radius: number, heldRadius = radius): string {
  const points = outline.map((corner) => ({ at: place(corner), radius: corner.held ? heldRadius : radius }));
  const kept = points.filter(({ at: [x, y] }, i) => {
    const [nx, ny] = points[(i + 1) % points.length]!.at;
    return Math.abs(nx - x) + Math.abs(ny - y) > 0.01;
  });
  const n = (value: number): string => String(Math.round(value * 1000) / 1000);
  const steps = kept.map(({ at: [x, y], radius: asked }, i) => {
    const [bx, by] = kept[(i + kept.length - 1) % kept.length]!.at;
    const [nx, ny] = kept[(i + 1) % kept.length]!.at;
    const [back, on] = [Math.hypot(bx - x, by - y), Math.hypot(nx - x, ny - y)];
    const r = Math.min(asked, back / 2, on / 2);
    const [ux, uy, vx, vy] = [(bx - x) / back, (by - y) / back, (nx - x) / on, (ny - y) / on];
    const into = `${i === 0 ? "M" : "L"}${n(x + ux * r)} ${n(y + uy * r)}`;
    if (r < 0.05) return into;
    return `${into}C${n(x + ux * r * ROUND)} ${n(y + uy * r * ROUND)} ${n(x + vx * r * ROUND)} ${n(y + vy * r * ROUND)} ${n(x + vx * r)} ${n(y + vy * r)}`;
  });
  return steps.length > 2 ? `${steps.join("")}Z` : "";
}

/** The place on a sheet: which of its 42 days, and how far across that day. Beside the sheet it is the day at its edge. */
export function placeAt(across: number, down: number): { readonly index: number; readonly share: number } {
  const column = Math.min(COLUMNS - 1, Math.max(0, Math.floor(across)));
  const row = Math.min(ROWS - 1, Math.max(0, Math.floor(down)));
  return { index: row * COLUMNS + column, share: Math.min(1, Math.max(0, across - column)) };
}

export interface Pulled {
  readonly from: number;
  readonly to: number;
}

/**
 * The stretch under a hand. `day` is the last one it may reach and `share` how far across it the hand is: the edge stands there,
 * and the day itself counts as soon as the edge is in it. The first day is whole from the start. `slack` is how far the edge was
 * from the hand when it took hold, in days: it never leaves the hand's own day.
 */
export function pulled(anchor: number, day: number, share: number, slack = 0): Pulled {
  if (day > anchor) return { from: anchor, to: Math.min(day + 1, day + share + slack) };
  if (day < anchor) return { from: Math.max(day, day + share - slack), to: anchor + 1 };
  return { from: anchor, to: anchor + 1 };
}

/** Two days in one go: `12/17/2026 - 12/24/2026`, `12/17/2026 to 12/24/2026`. One alone gives nothing. */
export function twoIn(text: string): readonly [string, string] | undefined {
  const parts = text.split(/\s*[–—]\s*|\s+(?:-|\p{L}{1,4})\s+/u).map((part) => part.trim()).filter((part) => /\p{Nd}/u.test(part));
  return parts.length === 2 ? [parts[0]!, parts[1]!] : undefined;
}
