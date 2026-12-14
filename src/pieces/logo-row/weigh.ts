/**
 * How heavy a mark looks, measured from its outline, and the size that makes every mark in a row look as heavy as the
 * others. Used where the markup is written, so the sizes stand in it from the first paint: nothing of this ships to a visitor.
 */

/** A mark in one color: its name, its own color for a light and a dark ground, and its outline. */
export interface Mark {
  /** The firm's name: the words of its link, or what a screen reader says for its picture. */
  readonly name: string;
  /** Its own color on a light ground, and on a dark one. Each at least 3 to 1 on the surface of its place. */
  readonly light: string;
  readonly dark: string;
  /**
   * Its outline: SVG path data in absolute commands only (M, L, H, V, Q, C, Z), every shape closed. Filled nonzero, as SVG fills by default: a hole is drawn the other way round from what is around it. Words
   * converted to outlines, no strokes, no text. Where it stands in its own drawing does not matter: the ink is measured.
   */
  readonly d: string;
  /** Where it leads. Without one it is a picture, with no stop for the keyboard. */
  readonly href?: string;
}

export interface Weight {
  /** The box that holds the ink, in the units of the outline. */
  readonly box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  /** The area of the ink in square units: what is filled, holes left out. */
  readonly ink: number;
}

type Spot = readonly [number, number];

/** Pieces of a curve per command: enough that the measure is good to a thousandth. */
const STEPS = 24;

/** The outline as closed rings of points. */
export function ringsOf(d: string): Spot[][] {
  const rings: Spot[][] = [];
  let ring: Spot[] = [];
  let at: Spot = [0, 0];
  let start: Spot = [0, 0];
  const close = (): void => {
    if (ring.length > 2) rings.push(ring);
    ring = [];
  };
  for (const [, command, list] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const n = (list!.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) ?? []).map(Number);
    switch (command) {
      case "M":
        close();
        at = start = [n[0]!, n[1]!];
        ring.push(at);
        for (let i = 2; i + 1 < n.length; i += 2) ring.push((at = [n[i]!, n[i + 1]!]));
        break;
      case "L":
        for (let i = 0; i + 1 < n.length; i += 2) ring.push((at = [n[i]!, n[i + 1]!]));
        break;
      case "H":
        for (const x of n) ring.push((at = [x, at[1]]));
        break;
      case "V":
        for (const y of n) ring.push((at = [at[0], y]));
        break;
      case "Q":
        for (let i = 0; i + 3 < n.length; i += 4) {
          const c: Spot = [n[i]!, n[i + 1]!], e: Spot = [n[i + 2]!, n[i + 3]!];
          const from = at;
          for (let s = 1; s <= STEPS; s++) {
            const t = s / STEPS, u = 1 - t;
            ring.push([u * u * from[0] + 2 * u * t * c[0] + t * t * e[0], u * u * from[1] + 2 * u * t * c[1] + t * t * e[1]]);
          }
          at = e;
        }
        break;
      case "C":
        for (let i = 0; i + 5 < n.length; i += 6) {
          const c1: Spot = [n[i]!, n[i + 1]!], c2: Spot = [n[i + 2]!, n[i + 3]!], e: Spot = [n[i + 4]!, n[i + 5]!];
          const from = at;
          for (let s = 1; s <= STEPS; s++) {
            const t = s / STEPS, u = 1 - t;
            const along = (k: 0 | 1): number => u * u * u * from[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * e[k];
            ring.push([along(0), along(1)]);
          }
          at = e;
        }
        break;
      case "Z":
      case "z":
        close();
        at = start;
        break;
      default:
        throw new Error(`logo-row: a mark's outline uses "${command}". Write it in absolute M, L, H, V, Q, C and Z only`);
    }
  }
  close();
  return rings;
}

/** Rows a unit is cut into to count the ink: enough that the measure is good to a thousandth. */
const ROWS_PER_UNIT = 40;

/**
 * The ink of an outline filled nonzero, as a browser fills it: the shapes of one letter may overlap, and a ring drawn the
 * other way round is a hole. Counted row by row, along each row from crossing to crossing.
 */
const weighed = new Map<string, Weight>();

export function weigh(d: string): Weight {
  const known = weighed.get(d);
  if (known) return known;
  const rings = ringsOf(d);
  if (rings.length === 0) throw new Error("logo-row: a mark's outline draws nothing");
  const xs = rings.flat().map(([x]) => x), ys = rings.flat().map(([, y]) => y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [width, height] = [Math.max(...xs) - x, Math.max(...ys) - y];
  const edges = rings.flatMap((ring) => ring.map((from, i) => [from, ring[(i + 1) % ring.length]!] as const)).filter(([a, b]) => a[1] !== b[1]);
  const rows = Math.ceil(height * ROWS_PER_UNIT);
  let ink = 0;
  for (let r = 0; r < rows; r++) {
    const at = y + ((r + 0.5) / rows) * height;
    const crossings: [number, number][] = [];
    for (const [[x1, y1], [x2, y2]] of edges) {
      if (y1 <= at !== y2 <= at) crossings.push([x1 + ((at - y1) / (y2 - y1)) * (x2 - x1), y2 > y1 ? 1 : -1]);
    }
    crossings.sort((a, b) => a[0] - b[0]);
    let winding = 0;
    for (let i = 0; i < crossings.length; i++) {
      if (winding !== 0) ink += crossings[i]![0] - crossings[i - 1]![0];
      winding += crossings[i]![1];
    }
  }
  const weight = { box: { x, y, width, height }, ink: (ink * height) / rows };
  // a line, or rings that cancel out, fills nothing: its heft is 0, and sizing the row from it would draw every mark empty
  if (!(weight.ink > 0) || !(width > 0) || !(height > 0)) throw new Error("logo-row: a mark's outline has no area to fill; draw it as a closed shape with width and height");
  weighed.set(d, weight);
  return weight;
}

/**
 * How heavy a mark looks, at the size of its outline. Ink area alone makes a light, open mark the largest in a row and a
 * solid sign small; the area of its box alone makes thin words look faint beside heavy ones. Judged by eye at 1x on light
 * and dark with our sample marks, for shares of 0.5 to 0.8: at 0.7 a light word and a heavy one look alike.
 */
export const INK_SHARE = 0.7;
export const heftOf = ({ ink, box }: Weight): number => ink ** INK_SHARE * (box.width * box.height) ** (1 - INK_SHARE);

/** The most a mark may be, in px: its place less a margin that keeps it clear of the cuts. */
export const MOST = { width: 116, height: 34 } as const;

export interface Sized extends Weight {
  /** Pixels per unit of the outline. */
  readonly scale: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Every mark as heavy as the others, and as large as the one that first meets the edge of `most` allows. Heft grows with the
 * square of the scale, so one heft for all is one scale each.
 */
export function sizeRow(weights: readonly Weight[], most: { readonly width: number; readonly height: number } = MOST): Sized[] {
  const target = Math.min(...weights.map((w) => Math.min(most.width / w.box.width, most.height / w.box.height) ** 2 * heftOf(w)));
  return weights.map((w) => {
    const scale = Math.sqrt(target / heftOf(w));
    return { ...w, scale, width: w.box.width * scale, height: w.box.height * scale };
  });
}
