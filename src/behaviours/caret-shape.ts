/**
 * How the edge of a field looks where it is thicker (caret.ts), worked out pixel by pixel. A browser cuts `clip-path` with
 * hardly any half-tones, and a second shape laid over a round edge makes the half-tones on its outer side too strong. So the
 * edge itself is never drawn again: this says only what is missing between the edge as the browser shows it and a thicker one.
 *
 * Everything here counts in pixels of the screen. `drop` and `coverage` come from the text link's drop.ts.
 */

/** One half of a field's edge, from the middle of its left side over the top to the middle of its right side. The other is its mirror image. */
export interface Edge {
  readonly width: number;
  readonly height: number;
  readonly radius: number;
}

/** How thick the edge is by itself, on the box and around it. */
export interface Rim {
  readonly inside: number;
  readonly outside: number;
}

export interface Swelling {
  /** The caret has `WIDE` of room around it: from here to there, along the edge. Further apart, it reaches over all of that. */
  readonly from: number;
  readonly to: number;
  /** 0 is nothing but the edge, 1 is all of it. */
  readonly up: number;
}

/** A piece of a picture: how much colour each of its pixels still needs, row after row, 0 to 1. */
export interface Patch {
  readonly left: number;
  readonly width: number;
  readonly height: number;
  readonly shares: Float32Array;
}

/** How much thicker the edge gets at the caret. */
export const DEEP = 4;
export const WIDE = 12;
/** How long it takes to run out into the edge on either side: shorter while it stands, long while it comes out of the edge or goes back. */
const SIDE = 24;
export const FLAT_SIDE = 56;
/** The ring outside the edge. */
export const RING = 3;
/** From this corner on it follows the curve. In a tighter one there is no room for it, and it runs out before that. */
const ROUND = 6;
/** How much longer a side gets at most, to take a corner in one sweep instead of with a dent before it. */
const SWEEP = 12;

export const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

const sideOf = ({ height, radius }: Edge): number => height / 2 - radius;
const cornerOf = ({ radius }: Edge): number => (Math.PI / 2) * radius;
export const lengthOf = (edge: Edge): number => 2 * (sideOf(edge) + cornerOf(edge) - edge.radius) + edge.width;

/** How far along the edge the place above `x` is. */
export function along(edge: Edge, x: number): number {
  const { width, radius } = edge;
  if (x > width / 2) return lengthOf(edge) - along(edge, width - x);
  if (x >= radius) return sideOf(edge) + cornerOf(edge) + x - radius;
  return sideOf(edge) + radius * Math.acos(clamp((radius - x) / radius, -1, 1));
}

/** The point `way` along the edge, `deep` inside it. Less than nothing is outside. */
export function pointAt(edge: Edge, way: number, deep: number): readonly [x: number, y: number] {
  const { width, height, radius } = edge;
  const all = lengthOf(edge);
  if (way > all / 2) {
    const [x, y] = pointAt(edge, all - way, deep);
    return [width - x, y];
  }
  const side = sideOf(edge);
  if (way <= side) return [deep, height / 2 - way];
  if (way >= side + cornerOf(edge)) return [radius + way - side - cornerOf(edge), deep];
  const turn = (way - side) / radius;
  return [radius - (radius - deep) * Math.cos(turn), radius - (radius - deep) * Math.sin(turn)];
}

/**
 * The drop, from its lowest point (0) to where it has run out into the line (1). It is round at the bottom, and at its end
 * neither its height, nor its slope, nor its bend has any jump left. So there is no place where it begins.
 */
const drop = (away: number): number => (Math.abs(away) < 1 ? (1 - away * away) ** 3 : 0);

type Corner = readonly [x: number, y: number];

/** What share of each pixel lies inside the closed shape, row after row. It must keep inside the drawing. */
export function coverage(shape: readonly Corner[], width: number, height: number): Float32Array {
  // each side leaves in its row what it adds to everything right of it, and summing up along the row gives the shares
  const row = width + 2;
  const sums = new Float32Array(row * height);
  shape.forEach(([x1, y1], i) => {
    const [x0, y0] = shape[i === 0 ? shape.length - 1 : i - 1]!;
    const [high, low] = [Math.min(y0, y1), Math.max(y0, y1)];
    const xAt = (y: number): number => x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
    for (let y = Math.max(0, Math.floor(high)); y < Math.min(height, low); y++) {
      const [from, to] = [Math.max(y, high), Math.min(y + 1, low)];
      const [a, b] = [xAt(from), xAt(to)];
      const [left, right] = [Math.min(a, b), Math.max(a, b)];
      const tall = y1 > y0 ? from - to : to - from;
      for (let x = Math.floor(left); x <= right && x <= width; x++) {
        const [start, end] = [Math.max(x, left), Math.min(x + 1, right)];
        const part = right > left ? (tall * (end - start)) / (right - left) : tall;
        const beyond = (start + end) / 2 - x;
        sums[y * row + x]! += part * (1 - beyond);
        sums[y * row + x + 1]! += part * beyond;
      }
    }
  });
  const shares = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    let sum = 0;
    for (let x = 0; x < width; x++) shares[y * width + x] = Math.min(1, Math.abs((sum += sums[y * row + x]!)));
  }
  return shares;
}

/** Where the swelling begins and ends along the edge, and how thick it is at each place. Both sides of it are one curve, also where it reaches over marked text. */
export function thicknessOf(edge: Edge, { from, to, up }: Swelling, fine = 1): { readonly start: number; readonly end: number; readonly isLevel: (way: number) => boolean; at(way: number): number } {
  const all = lengthOf(edge);
  const least = edge.radius < ROUND * fine ? sideOf(edge) + cornerOf(edge) : 0;
  const middle = (from + to) / 2;
  const half = Math.max(0, (to - from - WIDE * fine) / 2);
  const side = half + (SIDE + (FLAT_SIDE - SIDE) * (1 - clamp(up, 0, 1))) * fine;
  /** How far it runs on towards a corner whose far end is `away`: right round it if that is near, and the further it is, the more as on a straight edge. */
  const towards = (away: number): number => side + (least ? 0 : clamp(Math.min(away - side, SWEEP * fine - (away - side - SWEEP * fine) / 2), 0, SWEEP * fine));
  const [before, after] = [middle, all - middle].map((way) => clamp(way - least, 1, towards(way - sideOf(edge)))) as [number, number];
  // spread over more room, the same amount of colour lies thinner
  const deep = DEEP * fine * up * clamp((WIDE * fine) / Math.max(WIDE * fine, to - from), 0.1, 1) ** 0.3;
  /** The wider its middle, the longer it stays level there, and it still has no corner. */
  const levelOf = (reach: number): number => Math.max(1, Math.log(0.03) / Math.log(Math.min(0.99, half / reach)) / 2);
  const levels = [levelOf(before), levelOf(after)] as const;
  return {
    start: middle - before,
    end: middle + after,
    isLevel: (way) => levels[way < middle ? 0 : 1] > 5 && Math.abs(way - middle) < (way < middle ? before : after) / 2,
    at: (way) => deep * drop((Math.abs(way - middle) / (way < middle ? before : after)) ** levels[way < middle ? 0 : 1]),
  };
}

/**
 * What is missing between the edge and the thicker one, for the upper half of a field, in a picture that is `ring` larger on
 * all sides. `share` is how much of it may lie inside the edge, the rest lies outside.
 */
export function swellingPatch(edge: Edge, swelling: Swelling, rim: Rim, share: number, { fine = 1, ring = RING } = {}): Patch | undefined {
  if (swelling.up <= 0.01) return undefined;
  const { start, end, isLevel, at } = thicknessOf(edge, swelling, fine);
  const corner = sideOf(edge) + cornerOf(edge);
  const ways: number[] = [];
  const last = lengthOf(edge) - corner;
  for (let way = start; way < end; way += isLevel(way) && way > corner && way < last ? Math.max(1, Math.min(last, (start + end) / 2) - way) : 1) ways.push(way);
  ways.push(end);

  const line = (depth: (way: number) => number): Corner[] => ways.map((way) => pointAt(edge, way, depth(way)));
  const [outer, inner] = [line(() => -rim.outside), line(() => rim.inside)];
  const thickOuter = share < 1 ? line((way) => -Math.min(ring, rim.outside + at(way) * (1 - share))) : outer;
  const thickInner = line((way) => rim.inside + at(way) * share);

  const all = [...thickOuter, ...thickInner];
  const bound = (pick: 0 | 1, least: number, most: number): readonly [number, number] => {
    let [low, high] = [Infinity, -Infinity];
    for (const point of all) [low, high] = [Math.min(low, point[pick]), Math.max(high, point[pick])];
    return [Math.max(least, Math.floor(low + ring)), Math.min(most, Math.ceil(high + ring))];
  };
  const [left, right] = bound(0, 0, edge.width + 2 * ring);
  const [, height] = bound(1, 0, Math.ceil(edge.height / 2) + ring);
  const width = right - left;
  if (width <= 0 || height <= 0) return undefined;
  const filled = (shape: readonly Corner[]): Float32Array => coverage(shape.map(([x, y]) => [x + ring - left, y + ring]), width, height);
  const [thin, thick] = [filled([...outer, ...inner.reverse()]), filled([...thickOuter, ...thickInner.reverse()])];
  // laid over what the edge has already given a pixel, this makes it what the thicker edge would have: nothing at all on its outer side
  const shares = thick.map((want, i) => (thin[i]! > 0.998 ? 0 : clamp((want - thin[i]!) / (1 - thin[i]!), 0, 1)));
  // where the edge is whole, it may be laid over it unseen. So no gap opens between the two where the edge fades sooner, or the screen blurs both
  for (let i = shares.length - width - 1; i >= 0; i--) if (thin[i]! > 0.998) shares[i] = shares[i + width]!;
  return { left, width, height, shares };
}
