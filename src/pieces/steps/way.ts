/** The bar as it was measured, in pixels. The one after the last step stands for "done": it has no width of its own. */
export interface Lane {
  readonly steps: number;
  readonly width: number;
  /** How wide Next is. */
  readonly slice: number;
  /** How far a cut stands open. */
  readonly cut: number;
  /** How wide a step is that only shows its number. Left out where every name has room. */
  readonly thin?: number | undefined;
  /** How much wider such a step gets when somebody wants to read its name. */
  readonly more: readonly number[];
  /** How many of the screen's own pixels make one, and where the bar begins on the page: edges stand on whole ones. */
  readonly ratio: number;
  readonly left: number;
}

/** From where to where inside a part, and nothing where the two are the same. */
export type Stretch = readonly [from: number, to: number];

export interface Part {
  readonly from: number;
  readonly width: number;
  /** What each colour covers of it. One goes on under the one that lies over it, so no line shows between two. */
  readonly behind: Stretch;
  readonly here: Stretch;
  readonly ahead: Stretch;
  /** Where what is written on two of the colours begins in the bar. It stands on its colour and goes where that goes, so no letter
   * of one step ever lies on one of another: the name of the step you are on, and the word of Next. */
  readonly name: number;
  readonly word: number;
}

export interface Way {
  /** Where the ground of what has not been reached begins. */
  readonly ground: number;
  readonly parts: readonly Part[];
}

const share = (value: number): number => Math.min(1, Math.max(0, value));
const between = (from: number, to: number, at: number): number => from + (to - from) * at;

/** How far a colour goes on under the next one, in pixels. */
const UNDER = 8;
/** On which stretch of the way Next shuts where something is missing. */
export const SHUTS = { from: 0.72, to: 0.96 };

/**
 * The whole picture from a few numbers. Three straight edges run along the bar: the end of what is behind you, of the step you
 * are on, and of Next. Each covers the colour in front of it, and nothing ever mixes. `at` is 1 on the first step, 1.5 half way to
 * the second, and one more than there are steps when all is done. `open` and `look` say for each part how far it stands open,
 * as the step you are on and for its name only. `leans` is how much wider Next is under a pointer, and
 * with `missing` at 1 there is no Next. All edges are worked out here,
 * on the screen's own pixels.
 */
export function wayAt(at: number, open: readonly number[], look: readonly number[], lane: Lane, leans = 0, missing = 0): Way {
  const { steps, width, slice, cut, thin, more, ratio, left } = lane;
  const whole = (px: number): number => width - px < 1 ? width : Math.min(width, Math.max(0, Math.round((left + px) * ratio) / ratio - left));
  const step = Math.min(steps, Math.floor(at));
  // Next comes along whole and only shuts near the end, when the name of the step is there. So its word never goes into that name
  const waits = share((missing - SHUTS.from) / (SHUTS.to - SHUTS.from));
  // the end of it is as quick as the rest: no thin line of a colour is left standing beside a cut while the spring runs out
  const spare = thin === undefined ? 0.04 : 0.1;
  const run = share((at - step - spare) / (1 - 2 * spare));

  let edges: number[];
  if (thin === undefined) edges = Array.from({ length: steps + 1 }, (_, i) => ((width - slice) / steps) * i);
  else {
    const closed = Array.from({ length: steps + 1 }, (_, i) => {
      const next = share(1 - Math.abs(at - i)) * (1 - waits);
      return i < steps ? between(thin + look[i]! * more[i]!, slice + leans, next) : (slice + leans) * next;
    });
    const opened = open.map(share), sum = opened.reduce((all, one) => all + one, 0) || 1;
    const widths = closed.map((one, i) => one * (1 - opened[i]!));
    const free = width - widths.reduce((all, one) => all + one, 0);
    edges = [0];
    for (const [i, one] of widths.entries()) edges.push(edges[i]! + one + (free * opened[i]!) / sum);
  }
  edges = edges.slice(0, steps + 1).map((edge, i) => i === 0 ? 0 : whole(edge));
  edges.push(width, width);

  const end = (from: number): number => whole(between(edges[from]!, edges[from + 1]!, run));
  const behind = end(step - 1), here = end(step);
  // never narrower than its word needs, also between two steps that only show their number
  const most = here + slice + leans, reach = between(edges[step + 1]!, edges[step + 2]!, share(run * 3));
  const ahead = whole(between(here, thin === undefined ? most : Math.max(end(step + 1), Math.min(most, reach)), 1 - waits));

  const bands = { behind: [0, behind], here: [behind, here], ahead: [here, ahead] } as const;
  const lies = (edge: number): number => {
    const cutAt = edges.findLast((one) => one <= edge) ?? 0;
    return edges.some((one) => one < width && edge > one - cut && edge < one) ? edge : Math.max(cutAt, edge - UNDER);
  };
  // Next goes along in front of the step you are on, and where something is missing it goes back under that. What stands after the last step has a word of its own
  const gone = waits * (slice + leans);
  return {
    ground: lies(ahead),
    parts: Array.from({ length: steps + 1 }, (_, i) => {
      const from = edges[i]!, to = edges[i + 1]!, last = to >= width ? to : to - cut;
      const within = ([start, stop]: readonly [number, number]): Stretch => {
        const inner = Math.min(last, stop) - from;
        return stop <= start || inner <= 0 || start >= last ? [0, 0] : [Math.max(0, start - UNDER - from), inner];
      };
      const name = thin === undefined ? from : Math.max(from, Math.min(to, behind));
      return {
        from, width: to - from, behind: within(bands.behind), here: within(bands.here), ahead: within(bands.ahead),
        name, word: whole((i < steps ? here : Math.max(from, here)) - gone),
      };
    }),
  };
}
