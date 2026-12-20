/** Where the edge stands, and how it bends to the hand. Pure, so that it can be tested. */

export const clamp = (value: number, least = 0, most = 1): number => Math.min(most, Math.max(least, Number.isFinite(value) ? value : least));

/** The range's own value: whole percents of the width that the first version has. */
export const percentOf = (share: number): number => Math.round(clamp(share) * 100);

/** A screen reader reads this beside the number. */
export const wordsFor = (percent: number, first: string, second: string): string => `${first} ${percent} percent, ${second} ${100 - percent} percent`;

/** A pixel of the screen: the edge stands on whole ones, so that it is a clean line and not two grey rows. The box may begin on half of one. */
export const onPixel = (x: number, density: number, left = 0): number => Math.round((left + x) * density) / density - left;

/** Up to here the edge reaches the hand and stays at it, px. */
export const CATCH = 22;
/** From here on it feels nothing. */
const REACH = 84;
/** While it is carried, this much of it at most stays behind the hand. */
const TRAIL = 64;
/** How far the bend goes up and down along the edge, and how thick the colour is where the hand holds it, px. */
const HALF = 104;
const THICK = 7;

/** How near the hand is: 1 as long as the edge can reach it, 0 where the edge feels nothing. */
export function nearness(distance: number): number {
  const way = clamp((Math.abs(distance) - CATCH) / (REACH - CATCH));
  return 1 - way * way * (3 - 2 * way);
}

/** How far the edge bends to a hand that is `distance` px beside it: all the way while it can reach, then less and less. */
export const lean = (distance: number): number => distance * nearness(distance);

/** How far the hand is ahead of an edge it carries. The same as `lean` while it's near, and never more than TRAIL. */
export function trail(distance: number): number {
  const far = Math.abs(distance) - CATCH;
  return far <= 0 ? distance : Math.sign(distance) * (CATCH + (TRAIL - CATCH) * Math.tanh(far / (TRAIL - CATCH)));
}

const round = (value: number): number => Math.round(value * 1000) / 1000;

/** One line from far above the box to far below it, straight but for the bend at `y`. `up` draws it from below. */
function course(x: number, y: number, bend: number, height: number, half: number, up = false): string {
  const points = [[x, Math.min(0, y - half) - 9], [x, y - half], [x, y - half / 2], [x + bend, y - half / 2], [x + bend, y], [x + bend, y + half / 2], [x, y + half / 2], [x, y + half], [x, Math.max(height, y + half) + 9]];
  const [a, b, c, d, e, f, g, h, i] = (up ? points.reverse() : points).map((point) => point.map(round).join(" "));
  return `${a}L${b}C${c} ${d} ${e}C${f} ${g} ${h}L${i}`;
}

/** What the second version shows: everything right of the bent edge. */
export const beyond = (x: number, y: number, bend: number, width: number, height: number): string =>
  `M${course(x, y, bend, height, HALF)}L${width + 9} ${height + HALF + 9}L${width + 9} ${-HALF - 9}Z`;

/**
 * The edge itself, one filled shape: 1px on whole pixels at rest, and thicker towards the hand. `held` is 0 to 1. It lies over the
 * border of the two versions and goes along every bend, so that the border is always this shape's own clean side.
 */
export function blade(x: number, y: number, bend: number, held: number, height: number): string {
  const more = ((THICK - 1) / 2) * held;
  return `M${course(x, y, bend - more, height, HALF)}L${course(x + 1, y, bend + more, height, HALF, true)}Z`;
}

/** Horizontal displacement of the cubic edge at the grip's height. */
export function offsetAt(distance: number, bend: number): number {
  if (!bend || Math.abs(distance) >= HALF) return 0;
  const t = 0.5 + Math.sinh(Math.asinh(2 - 4 * Math.abs(distance) / HALF) / 3);
  return bend * t * t * (3 - 2 * t);
}
