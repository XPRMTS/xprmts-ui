/** The sheet as it was measured, in pixels. */
export interface Sheet {
  readonly width: number;
  /** One third of its height: the creases stand on the screen's own pixels. */
  readonly third: number;
  /** How far the edge of a third leans while the letter lies open. */
  readonly lean: number;
  readonly radius: number;
}

export interface Third {
  /** Its outline in its own box, for `path()`. The middle's box is higher by `UNDER` at both its creases. */
  readonly path: string;
  /** How far it is turned over its crease: 0 lies open, 180 lies on the middle. */
  readonly turn: number;
  /** One even shade over all of it, from 0 to 1. */
  readonly shade: number;
}

const share = (value: number): number => Math.min(1, Math.max(0, value));
const soft = (value: number): number => value * value * (3 - 2 * value);

/** The foot goes first, and the head begins before it has landed. */
const FOOT = 0.6;
const HEAD = 0.4;

/** The middle goes on under its neighbours by this much, so the ground never shows in a crease, wherever a page puts the sheet. */
export const UNDER = 2;

/** Shut, what lies inside the envelope is this much smaller, so it does not show round the edge: the envelope ends this far above the foot's crease. */
export const INSIDE = 1;

type Corner = readonly [x: number, y: number, radius: number];

/** A straight outline whose corners are rounded a little. */
export function outline(corners: readonly Corner[]): string {
  const to = ([x, y]: readonly number[], [a, b]: readonly number[], way: number): string => {
    const length = Math.hypot(a! - x!, b! - y!) || 1;
    const part = Math.min(way / length, 0.5);
    return `${(x! + (a! - x!) * part).toFixed(2)} ${(y! + (b! - y!) * part).toFixed(2)}`;
  };
  return `${corners.map((corner, i) => {
    const [before, after] = [corners.at(i - 1)!, corners[(i + 1) % corners.length]!];
    const [x, y, radius] = corner;
    if (radius < 0.05) return `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
    return `${i ? "L" : "M"}${to(corner, before, radius)}Q${x.toFixed(2)} ${y.toFixed(2)} ${to(corner, after, radius)}`;
  }).join("")}Z`;
}

/**
 * The foot of the sheet, as one background: the accent up to a straight edge, the paper above it. The edge stands at one height
 * on the left and at another on the right. Level, it lies on a pixel and is hard. Slanted, it runs over one pixel, as any edge does.
 */
export function twoFills(width: number, height: number, left: number, right: number): string {
  const turn = Math.atan2(right - left, width || 1);
  const long = Math.abs(width * Math.sin(turn)) + Math.abs(height * Math.cos(turn));
  const at = long / 2 - Math.cos(turn) * ((left + right) / 2 - height / 2);
  const soft = Math.min(0.5, Math.abs(right - left));
  return `linear-gradient(${turn.toFixed(5)}rad, var(--xpui-accent) ${(at - soft).toFixed(2)}px, var(--xpui-contact-face) ${(at + soft).toFixed(2)}px)`;
}

/** The whole open sheet: both its sides go in and out again at the creases. */
export function sheetPath({ width, third, lean, radius }: Sheet): string {
  return outline([
    [0, 0, radius], [width, 0, radius], [width - lean, third, 0], [width, third * 2, 0],
    [width - lean, third * 3, radius], [lean, third * 3, radius], [0, third * 2, 0], [lean, third, 0],
  ]);
}

/** How far foot and head are turned over their creases, in degrees. */
function turnsAt(at: number): { foot: number; head: number } {
  return { foot: 180 * soft(share(at / FOOT)), head: 180 * soft(share((at - HEAD) / (1 - HEAD))) };
}

/**
 * The whole picture from one value: 0 is the open letter, 1 the envelope. The foot turns up over the middle, the head comes
 * down over both. Nothing here knows the time, so a movement that turns round halfway goes back the way it came.
 */
export function foldAt(at: number, sheet: Sheet): readonly [head: Third, middle: Third, foot: Third] {
  const { width, third, lean, radius } = sheet;
  const flat = soft(share(at / HEAD)); // the sides are straight before the first crease has closed
  const { foot, head } = turnsAt(at);
  const inner = soft(share(at / HEAD));
  const within = share((at - 0.85) / 0.15) * INSIDE; // what lies inside is a pixel smaller in the end, so it does not show round the edge
  const path = (top: number, bottom: number, tops: number, bottoms: number, by: number, from = by, to = third - by): string => outline([
    [top * (1 - flat) + by, from, tops], [width - top * (1 - flat) - by, from, tops],
    [width - bottom * (1 - flat) - by, to, bottoms], [bottom * (1 - flat) + by, to, bottoms],
  ]);
  const hidden = within + share((at - 0.85) / 0.15) * UNDER;
  // light comes from above and from the front: upright it is darkest, and what lies flat has none
  const dark = (turn: number): number => Math.sin((turn / 180) * Math.PI);
  return [
    { path: path(0, lean, radius, radius * inner, 0), turn: -head, shade: 0.34 * dark(head) },
    { path: path(lean, 0, radius * inner, radius * inner, within, hidden, third + UNDER * 2 - hidden), turn: 0, shade: 0.22 * soft(share(at * 2)) },
    { path: path(0, lean, radius * inner, radius, within), turn: foot, shade: 0.34 * dark(foot) },
  ];
}

/** How far away the eye is, in thirds of the sheet. */
export const EYE = 14;

/**
 * How large the whole sheet is drawn. A third that stands upright comes towards the eye and would be drawn wider than the sheet,
 * and over the edge of a narrow page. So the sheet goes back while it folds, once and not for each third, and never less far than
 * its nearest edge needs: that edge is at most as wide as the letter lying open. At both ends it is 1.
 */
export function awayAt(at: number): number {
  const { foot, head } = turnsAt(at);
  const near = Math.max(Math.sin((foot / 180) * Math.PI), Math.sin((head / 180) * Math.PI)); // in thirds, towards the eye
  return Math.min(1 - (soft(share(at / 0.3)) * soft(share((1 - at) / 0.3))) / EYE, (EYE - near) / EYE);
}

/** A stamp: along each side the paper is torn at a row of small holes. `x` moves it to the right, inside its own box. */
export function stampPath(width: number, height: number, x = 0): string {
  const hole = 2.5;
  const side = (length: number, across: number, down: number): string => {
    const count = Math.max(1, Math.round(length / 9));
    const apart = length / count;
    const gap = (apart - hole * 2) / 2;
    const by = (px: number): string => `l${(across * px).toFixed(2)} ${(down * px).toFixed(2)}`;
    return Array.from({ length: count }, () => `${by(gap)}a${hole} ${hole} 0 0 0 ${across * hole * 2} ${down * hole * 2}${by(gap)}`).join("");
  };
  return `M${x} 0${side(width, 1, 0)}${side(height, 0, 1)}${side(width, -1, 0)}${side(height, 0, -1)}Z`;
}

export interface Written {
  /** Nothing is written anywhere. */
  y: number | undefined;
  /** Where the caret stands. */
  x: number;
  /** How far the line has been drawn, from the left. */
  edge: number;
}

/** The lit lines, the oldest first. Each one is there from the edge of the next to its own, and a little thicker under the caret. */
export function linesPath(lines: readonly Written[]): string {
  const box = (from: number, to: number, y: number, high: number): string => (to > from ? `M${from} ${y}h${to - from}v${high}h${from - to}z` : "");
  return lines.map(({ y, x, edge }, i) => {
    const from = Math.max(0, ...lines.slice(i + 1).map((next) => next.edge));
    return y === undefined ? "" : box(from, edge, y, 2) + box(Math.max(from, x - 8), Math.min(edge, x + 8), y, 5);
  }).join("") || "M0 0";
}
