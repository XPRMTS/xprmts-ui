/** One stroke as it lies on the sheet: its middle line, about a pixel between two places, with half its width, when it was written and how far along it is. */
export interface Stroke { x: number[]; y: number[]; r: number[]; t: number[]; l: number[] }
/** What an outline is drawn into: a Path2D, or the words of an SVG path. */
export interface Outline {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, from: number, to: number): void;
  closePath(): void;
}

/** Places on either side that a place is levelled with: its own, and its width, which has to change more slowly. */
const LEVEL = 13, CALM = 20, EVEN = 22;
/** Half the width, slow and quick. No hand makes it wider or thinner than that, so it can't pool where the hand rests. */
const WIDE = 1.7, THIN = 0.62;
/** A stroke towards the hand is this much wider, one away from it as much thinner, as with a nib. */
const NIB = 0.3;
/** This far from the pen nothing changes any more. */
const OPEN = 72;

const bell = (reach: number, middle: number): number[] => Array.from({ length: reach + 1 }, (_, i) => Math.exp(-((i / middle) ** 2) / 2));
const evens = bell(EVEN, EVEN / 2.5);
/** Twice a mean less the mean of that: it takes the mouse's steps out and leaves a small loop as large as it was. */
const calms = bell(CALM, CALM / 2.5);
const levels = bell(LEVEL, LEVEL / 3.5).map((w, i) => 2 * w - Math.SQRT1_2 * Math.exp(-((i * 3.5 / LEVEL) ** 2) / 4));
/** A value at a place, also past the ends: there the line goes on as it came, turned about its last point, so the ends stay where they are. */
const at = (of: number[], i: number): number => {
  const n = of.length - 1;
  return i < 0 ? 2 * of[0]! - of[Math.min(n, -i)]! : i > n ? 2 * of[n]! - of[Math.max(0, 2 * n - i)]! : of[i]!;
};
/** The mean of what is around a place. */
function level(of: number[], i: number, weights: number[]): number {
  let sum = weights[0]! * of[i]!, all = weights[0]!;
  for (let k = 1; k < weights.length; k++) { const w = weights[k]!; sum += w * (at(of, i - k) + at(of, i + k)); all += 2 * w; }
  return sum / all;
}

export const emptyStroke = (): Stroke => ({ x: [], y: [], r: [], t: [], l: [] });

/**
 * The pen. It takes the places of the hand and keeps `stroke` in step with them: a curve through them, levelled, as wide as
 * the hand was slow. A steady hand, our own, needs no levelling. Only what lies near the pen is worked out again, so a long stroke costs no more than a short one.
 */
export function pen(stroke: Stroke, isSteady = false) {
  type Place = { x: number; y: number; t: number; p: number };
  const hand: Place[] = []; // at least two pixels apart: what is closer is the mouse's grid, not the hand
  const X: number[] = [], Y: number[] = [], T: number[] = [], W: number[] = [], V: number[] = []; // the curve through them
  const ends: number[] = [0]; // how long the curve is at each place of the hand
  let last: Place | undefined, start = 0, fixed = 0, done = 0;

  const pace = (i: number): number => {
    const a = Math.max(0, i - 3), b = Math.min(hand.length - 1, i + 3);
    let way = 0;
    for (let k = a; k < b; k++) way += Math.hypot(hand[k + 1]!.x - hand[k]!.x, hand[k + 1]!.y - hand[k]!.y);
    return way / Math.max(4, hand[b]!.t - hand[a]!.t);
  };
  const width = (i: number): number => (THIN + (WIDE - THIN) / (1 + (pace(i) / 0.5) ** 1.2)) * (0.5 + hand[i]!.p);

  /** The stretch from one place of the hand to the next. */
  function stretch(i: number): void {
    const b = hand[i]!, c = hand[i + 1]!, a = hand[i - 1] ?? b, d = hand[i + 2] ?? c;
    const ab = Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y)) || 1, bc = Math.sqrt(Math.hypot(c.x - b.x, c.y - b.y)) || 1, cd = Math.sqrt(Math.hypot(d.x - c.x, d.y - c.y)) || 1;
    // A curve through four places, with the roots of their distances between them: it makes no loop of its own
    const side = (a: number, b: number, c: number, d: number): [number, number] => [
      bc * ((b - a) / ab - (c - a) / (ab + bc) + (c - b) / bc), bc * ((c - b) / bc - (d - b) / (bc + cd) + (d - c) / cd)];
    const [ax, bx] = side(a.x, b.x, c.x, d.x), [ay, by] = side(a.y, b.y, c.y, d.y);
    const steps = Math.ceil(Math.hypot(c.x - b.x, c.y - b.y)), from = width(i), to = width(i + 1);
    for (let k = i ? 1 : 0; k <= steps; k++) {
      const u = k / steps, v = 1 - u, h0 = (1 + 2 * u) * v * v, h1 = u * v * v, h2 = u * u * (3 - 2 * u), h3 = -u * u * v;
      X.push(h0 * b.x + h1 * ax + h2 * c.x + h3 * bx); Y.push(h0 * b.y + h1 * ay + h2 * c.y + h3 * by);
      T.push(b.t + (c.t - b.t) * u); W.push(from + (to - from) * u);
    }
  }

  function follow(): void {
    const open = !hand.length || Math.hypot(last!.x - hand.at(-1)!.x, last!.y - hand.at(-1)!.y) > 0.01;
    if (open) hand.push(last!);
    X.length = Y.length = T.length = W.length = ends[fixed] ?? 0;
    for (let i = fixed; i < hand.length - 1; i++) { stretch(i); ends[i + 1] = X.length; }
    fixed = Math.max(fixed, hand.length - 6); // a place's width knows the three after it
    if (hand.length === 1) { X.push(last!.x); Y.push(last!.y); T.push(last!.t); W.push(width(0)); }
    const { x, y, r, t, l } = stroke;
    x.length = y.length = r.length = t.length = l.length = done;
    for (let i = done; i < X.length; i++) {
      // A hand that shakes is off by less than a pixel, and that goes. What is off by more is a bend, and stays
      const bx = isSteady ? X[i]! : level(X, i, levels), by = isSteady ? Y[i]! : level(Y, i, levels), dx = isSteady ? 0 : level(X, i, calms) - bx, dy = isSteady ? 0 : level(Y, i, calms) - by, share = 1 / (1 + (dx * dx + dy * dy) ** 2);
      x.push(bx + dx * share); y.push(by + dy * share); t.push(T[i]!); l.push(i ? l[i - 1]! + Math.hypot(x[i]! - x[i - 1]!, y[i]! - y[i - 1]!) : 0);
    }
    V.length = done;
    for (let i = done; i < X.length; i++) V.push(W[i]! * (1 + NIB * (i ? (y[i]! - y[i - 1]!) / Math.max(0.01, l[i]! - l[i - 1]!) : 0)));
    const all = l.at(-1)!, quick = Math.min(1, pace(hand.length - 1) / 1.2), begins = 5 + 7 * Math.min(1, pace(Math.min(2, hand.length - 1)));
    for (let i = done; i < X.length; i++) {
      r.push(Math.max(0.5, level(V, i, evens)) * point(l[i]! / begins) * point((all - l[i]!) / (7 + 15 * quick)));
    }
    if (all < 3) r.fill(Math.min(WIDE, 1.35 + all / 6) * (0.5 + last!.p)); // a dot
    done = Math.max(done, Math.min(ends[fixed] ?? 0, X.length) - OPEN);
    if (open) hand.pop();
  }

  return {
    /** Another place of the hand. `show` has to follow before the stroke is drawn. */
    move(x: number, y: number, time: number, pressure = 0.5): void {
      if (!last) start = time;
      last = { x, y, t: time - start, p: pressure };
      const before = hand.at(-1);
      if (!before || Math.hypot(x - before.x, y - before.y) >= 2) hand.push(last);
    },
    show: follow,
  };
}

/** Pointed, and at its full width from 1 on. */
export const point = (share: number): number => share >= 1 ? 1 : 0.1 + 0.9 * Math.sin(Math.max(0, share) * Math.PI / 2) ** 0.85;

/**
 * The outline of a stroke between two of its places, as one filled shape. `wide` gives half the width at a place. Where the line
 * turns more tightly than it is wide, round pieces take over, so that it has no notch, and nothing is cut out where it crosses itself.
 */
export function outline(to: Outline, s: Stroke, from = 0, until = s.x.length - 1, wide = (i: number): number => s.r[i]!): void {
  const n = s.x.length;
  if (until < from || !n) return;
  const round = (i: number): void => { const r = wide(i); to.moveTo(s.x[i]! + r, s.y[i]!); to.arc(s.x[i]!, s.y[i]!, r, 0, Math.PI * 2); to.closePath(); };
  if (s.l[n - 1]! < 3 || until - from < 2) { for (let i = from; i <= until; i++) round(i); return; }
  let left: number[] = [], right: number[] = [];
  const close = (): void => {
    if (left.length > 2) {
      to.moveTo(left[0]!, left[1]!);
      for (let i = 2; i < left.length; i += 2) to.lineTo(left[i]!, left[i + 1]!);
      for (let i = right.length - 2; i >= 0; i -= 2) to.lineTo(right[i]!, right[i + 1]!);
      to.closePath();
    }
    left = []; right = [];
  };
  let tx = 0, ty = 0;
  for (let i = from; i <= until; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = s.x[b]! - s.x[a]!, dy = s.y[b]! - s.y[a]!, d = Math.hypot(dx, dy), r = wide(i);
    if (d > 1e-6) { tx = dx / d; ty = dy / d; }
    const lx = s.x[i]! + ty * r, ly = s.y[i]! - tx * r, rx = s.x[i]! - ty * r, ry = s.y[i]! + tx * r, k = left.length;
    const back = k && ((lx - left[k - 2]!) * tx + (ly - left[k - 1]!) * ty < 0 || (rx - right[k - 2]!) * tx + (ry - right[k - 1]!) * ty < 0);
    if (back) { close(); round(i - 1); round(i); }
    left.push(lx, ly); right.push(rx, ry);
  }
  close();
}
