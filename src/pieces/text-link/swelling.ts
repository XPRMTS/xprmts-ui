import { drop, type Corner } from "./drop.ts";

/** The line under one line of words, in the link's own pixels. */
export interface Line {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  /** How far it may grow downwards before it comes near what stands below. */
  readonly room: number;
}

/** The same line as the screen shows it, in pixels of the screen. Its width is a whole number of them. */
export interface SeenLine {
  readonly width: number;
  readonly thick: number;
  readonly room: number;
  /** How many pixels of the screen one of the link's own is. */
  readonly fine: number;
}

/** What has gathered in a line, and where, in the link's own pixels from its left end. */
export interface Swelling {
  /** Where it is thickest. */
  readonly at: number;
  /** Where it was a moment ago. It reaches back to there: that is its weight. */
  readonly tail: number;
  /** 0 is nothing but the line, 1 is all of it. */
  readonly up: number;
  /** How much of what it gives the line has given: 0 is a whole line, 1 is half of one. */
  readonly given: number;
}

/** What it is at 16px type: how far it hangs below the line, and how long each of its two sides is. The hand that points hides what is right under it, so it is wider than that. */
const DEEP = 5.5;
const SIDE = 46;
/** How long a side is while it comes out of the line or goes back. */
const FLAT_SIDE = 76;
/** Drawn out over this much more of the line, it begins to lie thinner. */
const WIDE = 12;

const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/** It grows with the type, but not as fast: the hand over it stays the same size. */
const scaleOf = (type: number): number => (type / 16) ** 0.6;
/** Not under `least`, and without a jolt where that begins. */
const softLeast = (value: number, least: number, knee: number): number => (value >= least + knee ? value : value <= least - knee ? least : least + (value - least + knee) ** 2 / (4 * knee));

/** The deepest it gets, below the upper edge of the line. In larger type the line may end within a pixel. The swelling doesn't count that part. */
export const deepest = ({ thick, room, fine }: SeenLine, type: number): number => Math.floor(thick) + Math.min(room, DEEP * scaleOf(type) * fine);

/**
 * Line and swelling as one closed shape, from the line's own top left corner. Its upper edge is the line's, on one row of
 * pixels from end to end, whatever hangs below it. It always runs out inside the line.
 */
export function lineShape(line: SeenLine, type: number, { at, tail, up, given }: Swelling): Corner[] {
  const { width, thick, fine } = line;
  const scale = scaleOf(type) * fine;
  // on a short link it is narrower, or it would be the whole line
  const across = scale * clamp((0.8 * width) / (2 * SIDE * scale), 0.5, 1);
  const side = across * (SIDE + (FLAT_SIDE - SIDE) * (1 - clamp(up, 0, 1)));
  // at an end it gathers a little before that, so that it still has both its sides
  const least = Math.min(0.5 * SIDE * across, width / 2);
  const knee = Math.min(least, width / 2 - least);
  const inside = (x: number): number => width - softLeast(width - softLeast(x * fine, least, knee), least, knee);
  const [middle, back] = [inside(at), inside(tail)];
  const before = Math.min(middle, side + Math.max(0, middle - back));
  const after = Math.min(width - middle, side + Math.max(0, back - middle));
  // drawn out, the same amount of colour lies thinner, and so it does where there is hardly any line
  const away = Math.abs(middle - back) / across;
  const share = clamp(up, 0, 1) * clamp((WIDE / (WIDE + away)) ** 0.3, 0.7, 1) * Math.min(1, Math.sqrt((before + after) / (SIDE * scale)));
  // what is left of the line is a whole number of pixels
  const rest = thick + (Math.max(1, Math.round(thick / 2)) - thick) * clamp(given, 0, 1);
  const deep = Math.max(0, deepest(line, type) - rest) * share;
  const below = (x: number): number => rest + deep * drop((x - middle) / (x < middle ? before : after));
  const lower = Array.from({ length: width + 1 }, (_, i): Corner => [width - i, below(width - i)]);
  return [[0, 0], [width, 0], ...lower];
}
