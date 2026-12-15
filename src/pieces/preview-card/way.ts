/** A place on a page, both as shares of it: 0 0 is its top left, 1 1 its bottom right. */
export type Point = readonly [x: number, y: number];

/** "0 .9, .5 .2, 1 .7" */
export const pointsOf = (text: string): Point[] =>
  text.split(",").map((pair) => pair.trim().split(/\s+/).map(Number) as unknown as Point).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));

export const between = (from: number, to: number, at: number): number => from + (to - from) * at;
const share = (value: number): number => Math.min(1, Math.max(0, value));

/** A page that lies over the ones before it. It has come in from that side, this far. */
export interface Layer {
  readonly page: number;
  readonly from: "left" | "right";
  readonly cover: number;
}
/** What is seen of a page, in shares of the window's width. */
export interface Seen {
  readonly page: number;
  readonly start: number;
  readonly end: number;
}

/** The pages from left to right, each up to the edge where the next one begins. Every edge is one straight cut. */
export function seenOf(layers: readonly Layer[]): Seen[] {
  let start = 0;
  let end = 1;
  const left: Seen[] = [];
  const right: Seen[] = [];
  for (const [i, { page, from, cover }] of [...layers.entries()].reverse()) {
    const edge = i === 0 ? start : from === "right" ? Math.max(start, 1 - share(cover)) : Math.min(end, share(cover));
    if (i === 0 || from === "right") {
      if (edge < end) right.unshift({ page, start: edge, end });
      end = Math.min(end, edge);
    } else {
      if (edge > start) left.push({ page, start, end: edge });
      start = Math.max(start, edge);
    }
    if (start >= end) break;
  }
  return [...left, ...right];
}

/** The one line through all that is seen. At a cut it runs along the edge, up or down to where the next page has it. */
export function lineOf(lines: readonly (readonly Point[])[], seen: readonly Seen[]): Point[] {
  return seen.flatMap(({ page, start, end }) => {
    const line = lines[page]!;
    return [[start, heightAt(line, start, "after")], ...line.filter(([x]) => x > start && x < end), [end, heightAt(line, end, "before")]] as Point[];
  });
}
function heightAt(line: readonly Point[], x: number, side: "before" | "after"): number {
  const next = side === "before" ? line.findIndex((point) => point[0] >= x) : line.findLastIndex((point) => point[0] <= x) + 1;
  if (next <= 0) return line.at(next === 0 ? 0 : -1)![1];
  const [from, to] = [line[next - 1]!, line[next] ?? line.at(-1)!];
  return to[0] === from[0] ? to[1] : between(from[1], to[1], share((x - from[0]) / (to[0] - from[0])));
}

/** Everything in pixels, across from the piece's left edge and down from its top. */
export interface Room {
  /** Where the line lies while all is closed, and how thick it is. */
  readonly line: number;
  readonly thick: number;
  /** Where the page joins what stands at the link, and whether it goes up from there. */
  readonly joint: number;
  readonly up: boolean;
  readonly width: number;
  readonly height: number;
  readonly corner: number;
  /** On whole pixels of the screen. */
  readonly snap: (value: number) => number;
}
export interface Now {
  /** 0 is the line under the word, 1 the whole page. */
  readonly open: number;
  /** The word. */
  readonly x: number;
  readonly word: number;
  /** The page's left edge. */
  readonly left: number;
}

/** How far the foot goes past the word on each side, and past the line. */
const PAST = 9;
const BELOW = 6;
/** How far the foot goes on under the page. */
const UNDER = 2;
/** The round corner between the foot and the page. */
const NECK = 6;

export interface Outline {
  /** The whole shape, and its edge without the mouth where the two parts meet. */
  readonly shape: string;
  readonly edge: string;
}
export interface Picture {
  /** What stands at the link, in the piece's pixels. */
  readonly foot: Outline;
  /** The page, in its own pixels. */
  readonly sheet: Outline;
  /** The outer edge, in the piece's pixels. */
  readonly far: number;
  /** Where the line's points lie now: across and down, in the piece's pixels. */
  place(point: Point): Point;
}

/**
 * One value opens everything. The shape's outer edge leaves the line, first through the height of the word and then as a page
 * that gets wider on its way. The line goes along inside it and bends into what the page draws with it.
 */
export function pictureOf({ open, x, word, left }: Now, { line, thick, joint, up, width, height, corner, snap }: Room): Picture {
  const loose = share(open * 6);
  const away = up ? -1 : 1;
  const begin = up ? line : line + thick;
  const far = joint + away * height;
  const edge = snap(between(begin, far, open));
  const out = Math.max(0, (edge - joint) * away);
  const wide = 1 - (1 - share(out / height)) ** 2;
  const footStart = snap(x - PAST * loose);
  const footEnd = snap(x + word + PAST * loose);
  const start = snap(between(footStart, left, wide));
  const end = snap(between(footEnd, left + width, wide));
  const round = Math.min(corner, out / 2);

  // the foot: from the joint to past the line. Until the page has begun, only from the edge
  const top = out > 0 ? joint : edge;
  const foot = up ? snap(line + thick + BELOW * loose) : line;
  const neck = (room: number): number => (out > 0 ? Math.min(NECK, corner, Math.max(0, room) / 2, Math.abs(joint - foot) / 2) : 0);
  const [before, after] = [neck(footStart - start), neck(end - footEnd)];
  const small = up ? Math.min(corner, NECK, Math.abs(foot - top) / 2) : 0;
  const toFoot = up ? 1 : -1;
  const footEdge = [
    `M${footStart - before} ${top}Q${footStart} ${top} ${footStart} ${top + toFoot * before}`,
    `V${foot - toFoot * small}Q${footStart} ${foot} ${footStart + small} ${foot}H${footEnd - small}Q${footEnd} ${foot} ${footEnd} ${foot - toFoot * small}`,
    `V${top + toFoot * after}Q${footEnd} ${top} ${footEnd + after} ${top}`,
  ].join("");

  // it goes on a little under the page: two edges that only touch let the ground show between them
  const under = out > 0 ? `M${footStart} ${top}V${top - toFoot * UNDER}H${footEnd}V${top}Z` : "";

  // the page: from the mouth round the outside and back to the mouth
  const X = (value: number): number => value - left;
  const Y = (value: number): number => (up ? height - value : value); // from the joint outwards
  const corners = [Math.max(0, Math.min(round, footStart - before - start)), Math.max(0, Math.min(round, end - footEnd - after))] as const;
  const [left0, right0] = [X(footStart - before), X(footEnd + after)];
  const around = [
    `H${X(end) - corners[1]}Q${X(end)} ${Y(0)} ${X(end)} ${Y(corners[1])}`,
    `V${Y(out - round)}Q${X(end)} ${Y(out)} ${X(end) - round} ${Y(out)}H${X(start) + round}Q${X(start)} ${Y(out)} ${X(start)} ${Y(out - round)}`,
    `V${Y(corners[0])}Q${X(start)} ${Y(0)} ${X(start) + corners[0]} ${Y(0)}H${left0}`,
  ].join("");
  const sheet: Outline = out === 0 ? { shape: "M0 0Z", edge: "" } : {
    shape: `M${right0} ${Y(0)}${around}Z`,
    // the round corners of the neck are drawn on both parts: half of that edge is on the page
    edge: `M${X(footEnd)} ${Y(-after)}Q${X(footEnd)} ${Y(0)} ${right0} ${Y(0)}${around}Q${X(footStart)} ${Y(0)} ${X(footStart)} ${Y(-before)}`,
  };

  const pageTop = up ? joint - height : joint;
  return {
    foot: { shape: `${footEdge}Z${under}`, edge: out > 0 ? footEdge : `${footEdge}Z` },
    sheet,
    far: edge,
    place: ([across, down]) => [
      snap(between(x + word * across, left + width * across, wide)),
      snap(between(line, pageTop + height * down, open)) + thick / 2,
    ],
  };
}
