/** An item in the row: where it begins, counted in pixels from the start of the first one, and how wide it is. */
export interface Spot {
  readonly start: number;
  readonly width: number;
}

const middleOf = ({ start, width }: Spot): number => start + width / 2;
const between = (from: number, to: number, at: number): number => from + (to - from) * at;
const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/** The items one after the other, with the same room between any two. */
export function rowOf(widths: readonly number[], gap: number): Spot[] {
  let start = 0;
  return widths.map((width) => {
    const spot = { start, width };
    start += width + gap;
    return spot;
  });
}

/** How far the row has to be scrolled for that item to stand in the middle. At 0 the first one does. */
export const restOf = (row: readonly Spot[], i: number): number => middleOf(row[i]!) - middleOf(row[0]!);

/** Between which two items the middle is, and how far it has come from the one to the other. */
export function shareOf(row: readonly Spot[], at: number): { readonly i: number; readonly share: number } {
  const last = row.length - 1;
  const after = row.findIndex((_, i) => restOf(row, i) > at);
  const i = after < 0 ? last : Math.max(0, after - 1);
  return { i, share: i === last ? 0 : within((at - restOf(row, i)) / (restOf(row, i + 1) - restOf(row, i)), 0, 1) };
}

/** The item that is nearest to the middle. */
export function nearestOf(row: readonly Spot[], at: number): number {
  const { i, share } = shareOf(row, at);
  return share > 0.5 ? i + 1 : i;
}

/** What is drawn small of an item on one side: from where to where, in the item's own pixels, and where its start stands. */
export interface Small {
  readonly i: number;
  readonly x: number;
  readonly from: number;
  readonly to: number;
}

export interface Picture {
  /** The opening in which the row is large. At rest it is the item in the middle, and between two it shows as much of both as it can. */
  readonly from: number;
  readonly to: number;
  /** Where that begins and ends in the row. */
  readonly start: number;
  readonly end: number;
  readonly small: readonly Small[];
}

export interface Room {
  readonly width: number;
  /** How large the small ones are: 0.2 is a fifth. */
  readonly scale: number;
  /** The open cut between the large part and the small one. */
  readonly cut: number;
  /** On whole pixels of the screen. */
  readonly snap: (value: number) => number;
}

/** So much of the room is always left to the small ones on each side. */
const BESIDE = 32;
/** A part that is thinner than this isn't drawn. */
const THREAD = 3;
const outward = (share: number): number => 1 - (1 - within(share, 0, 1)) ** 2;

/**
 * The whole row at once, in one room. In the opening in the middle it is large and moves with the hand. What goes over one of
 * the opening's two edges isn't cut off: it goes on behind that edge, small. So one item can be large in part and small in part, and no
 * part of it is there twice.
 */
export function pictureOf(row: readonly Spot[], at: number, { width, scale, cut, snap }: Room): Picture {
  const { i, share } = shareOf(row, at);
  const next = row[i + 1] ?? row[i]!;
  const middle = at + middleOf(row[0]!);
  const [one, other] = [row[i]!, next];
  // at rest it is one item. On the way it opens as far as the two go, so that each stays a picture and doesn't become a strip: at
  // first the edge ahead goes out to the second one, and in the end the edge behind comes in after the first
  const most = Math.max(width / 2 - BESIDE, Math.max(one.width, other.width) / 2);
  const behind = between(Math.max(one.start, middle - most), other.start, 1 - outward(2 - 2 * share));
  const ahead = between(one.start + one.width, Math.min(other.start + other.width, middle + most), outward(2 * share));
  // the last thread of a picture is no picture any more
  const first = one !== other && behind > one.start + one.width - THREAD ? Math.max(behind, one.start + one.width) : behind;
  const last = one !== other && ahead < other.start + THREAD ? Math.min(ahead, other.start) : ahead;
  // where the row is, seen from the room's start
  const shift = width / 2 - middle;
  const [from, to] = [snap(first + shift), snap(last + shift)];
  const [start, end] = [from - shift, to - shift];
  const small: Small[] = [];
  row.forEach((item, k) => {
    const before = within(start - item.start, 0, item.width);
    const after = within(end - item.start, 0, item.width);
    const left = from - cut - (start - item.start) * scale;
    const right = to + cut + (item.start - end) * scale;
    if (before * scale > 1 && left + before * scale > 0) small.push({ i: k, x: left, from: 0, to: before });
    if ((item.width - after) * scale > 1 && right + after * scale < width) small.push({ i: k, x: right, from: after, to: item.width });
  });
  return { from, to, start, end, small };
}

/** The item under a point of the room: the large one, or the small one that is nearest. */
export function itemAt(row: readonly Spot[], x: number, { from, to, start, end }: Picture, { scale, cut }: Room): number {
  const at = x < from ? start - Math.max(0, from - cut - x) / scale : x > to ? end + Math.max(0, x - to - cut) / scale : start + x - from;
  let found = 0;
  let least = Infinity;
  row.forEach(({ start, width }, i) => {
    const away = Math.max(start - at, at - start - width, 0);
    if (away < least) [found, least] = [i, away];
  });
  return found;
}

/** A hand that is slower than this, in pixels a second, has put the row down and not thrown it. */
const THROW = 120;
/** So many seconds a thrown row would go on at the speed it has. */
const CARRIES = 0.12;
/** A row that still goes faster than this, in pixels a second, is moving: it comes to rest ahead and never turns back. */
const MOVING = 40;

/**
 * Where the row comes to rest when it is let go at `at`. Thrown, it goes on to an item that lies ahead, the further the faster. Put
 * down, it goes to the next one once it has come more than `enough` of the way there from where it was, and else back. Still moving, as
 * the browser's own glide dies out, it goes on to the next one ahead.
 */
export function landingOf(row: readonly Spot[], at: number, speed: number, began: number, enough = 0.35): number {
  const last = row.length - 1;
  if (Math.abs(speed) > THROW) {
    const aim = nearestOf(row, at + speed * CARRIES);
    const { i, share } = shareOf(row, at);
    return speed > 0 ? Math.max(aim, Math.min(last, i + 1)) : Math.min(aim, share > 0 ? i : Math.max(0, i - 1));
  }
  const { i, share } = shareOf(row, at);
  if (Math.abs(speed) > MOVING && share > 0) return speed > 0 ? i + 1 : i;
  if (at > began) return share > enough ? i + 1 : i;
  if (at < began) return share < 1 - enough ? i : i + 1;
  return nearestOf(row, at);
}

/**
 * How stiff the spring is that brings it there: never so slack that the row, at the speed it has, would go past the item and have
 * to come back. A critical spring stays on its side as long as its frequency is at least speed over way.
 */
export function glideOf(way: number, speed: number, { min, max }: { readonly min: number; readonly max: number }): { readonly stiffness: number; readonly speed: number } {
  const towards = way * speed > 0 ? Math.abs(speed) : 0;
  const stiffness = within(way === 0 ? min : (towards / way) ** 2, min, max);
  const most = Math.sqrt(stiffness) * Math.abs(way);
  return { stiffness, speed: Math.sign(way) * Math.min(towards, most) };
}
