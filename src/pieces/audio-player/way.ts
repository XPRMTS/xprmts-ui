/** Where each second of the sound lies on the plate. `width` in whatever pixels the caller draws in. */
export interface Way {
  x(time: number): number;
  time(x: number): number;
  /** The stretch under the hand, where the seconds lie wide apart. */
  readonly from: number;
  readonly to: number;
}

/** How much of the plate opens under the hand. */
const OPENS = 0.62;
/** A second gets this much more room there, and in a long sound at least this many pixels. */
const WIDER = 3;
const SECOND = 16;

/** Between the points of one list and the points of another: the share of the way in one is the share of the way in the other. */
function across(value: number, from: readonly number[], to: readonly number[]): number {
  let i = 1;
  while (i < from.length - 1 && value > from[i]!) i++;
  const [a, b] = [from[i - 1]!, from[i]!];
  const share = b > a ? Math.min(1, Math.max(0, (value - a) / (b - a))) : 0;
  return to[i - 1]! + share * (to[i]! - to[i - 1]!);
}

/**
 * Closed, every second is equally wide. Open, the stretch round `hand` is drawn apart and what is left and right of it closes
 * up, so that the whole sound stays on the plate. The place under the hand has the same time at every moment of that, and
 * `px` is how many of the caller's pixels one pixel of the page is.
 */
export function wayOf(width: number, seconds: number, hand = 0, open = 0, px = 1): Way {
  const opened = OPENS * width;
  const perSecond = Math.max(WIDER * (width / seconds), SECOND * px);
  const start = hand * (width - opened); // left of it there is as much to the side as the hand is along the plate
  const time = hand * seconds;
  const times = [0, time - (hand * opened) / perSecond, time + ((1 - hand) * opened) / perSecond, seconds];
  const places = [0, start, start + opened, width].map((x, i) => (1 - open) * (times[i]! / seconds) * width + open * x);
  return { x: (at) => across(at, times, places), time: (x) => across(x, places, times), from: places[1]!, to: places[2]! };
}

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
/** The seconds a time may stand on. Halves come in only where the opening shows under HALVES seconds. */
const WHOLE = STEPS.filter((step) => step >= 1);
const HALVES = 3;

export interface Marks {
  /** Every tick in the opening. */
  readonly ticks: number[];
  /** The ticks that carry a time: whole seconds, or halves while under 3 seconds show. Always some of `ticks`. */
  readonly labels: number[];
}

/**
 * The ticks that stand in the opening, and which of them have their time written. A tick has `room(false)` to both sides, up to
 * the next one and up to the ends. A time has its own room, more for one with tenths, and the ones that would touch are left
 * out: it is written on every second, every other, every fifth and so on, never on a fraction of one except for halves, and only
 * in an opening that shows under 3 seconds.
 */
export function marksIn(way: Way, room: (tenths: boolean) => number): Marks {
  const span = way.time(way.to) - way.time(way.from);
  const perSecond = (way.to - way.from) / span;
  const [whole, half] = [room(false), room(true)];
  const tick = STEPS.find((one) => one * perSecond >= whole) ?? 600;
  const label = span < HALVES && 0.5 * perSecond >= half ? 0.5 : (WHOLE.find((one) => one * perSecond >= whole) ?? 600);
  // the grid holds both: where a time stands on a half, the ticks are tenths
  const step = Math.abs(label / tick - Math.round(label / tick)) < 1e-6 ? tick : Math.min(tick, 0.1);
  const ticks: number[] = [];
  const labels: number[] = [];
  for (let i = Math.ceil(way.time(way.from + whole) / step - 1e-6); ; i++) {
    const at = Math.round(i * step * 10) / 10;
    if (way.x(at) + whole > way.to || i * step > way.time(way.to)) return { ticks, labels };
    ticks.push(at);
    const owing = Math.abs(at / label - Math.round(at / label)) < 1e-6;
    const own = room(label < 1 && at % 1 !== 0);
    if (owing && way.x(at) - own >= way.from && way.x(at) + own <= way.to) labels.push(at);
  }
}

/** How wide a time is, in shares of the size of its letters: figures of one width, and a narrow colon or point. */
export const wide = (text: string): number => [...text].reduce((sum, sign) => sum + (/\d/.test(sign) ? 0.63 : 0.29), 0);

/** 7 is 0:07, 3725 is 1:02:05. With tenths, 7.5 is 0:07.5. */
export function clock(seconds: number, tenths = false): string {
  const whole = Math.floor(seconds + 1e-6);
  const [h, m, s] = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, `${whole % 60}`.padStart(2, "0")];
  return `${h ? `${h}:${`${m}`.padStart(2, "0")}` : m}:${s}${tenths ? `.${Math.floor((seconds - whole) * 10 + 1e-6)}` : ""}`;
}

/** Written as code points (esbuild folds fromCharCode back into the sign), so that what ships is plain ASCII and reads right on a page that names no charset. */
const MINUS = String.fromCodePoint(0x2212);
const DASH = String.fromCodePoint(0x2013);
/** A time nobody knows yet. */
export const UNKNOWN = `${DASH}:${DASH}${DASH}`;

/** A place sent this close to the end is the end: the sound is sent a little before it, so that a press there still plays. */
export const NEAR_END = 0.05;

/** An arrow goes a twentieth of the sound, and no less than a second, no more than five. */
export const arrowStep = (seconds: number): number => Math.min(5, Math.max(1, seconds / 20));
/** An arrow with Shift goes a quarter of the sound, and no more than ten seconds, and never less than an arrow without it. */
export const bigStep = (seconds: number): number => Math.max(arrowStep(seconds), Math.min(10, seconds / 4));

/** Played and left, which always make the whole: both are cut to the same second, or tenth. */
export function bothTimes(at: number, seconds: number, tenths = false): readonly [played: string, left: string] {
  const parts = tenths ? 10 : 1;
  const whole = Math.round(seconds * parts);
  // a browser that was sent to second 8 may say 7.9999
  const played = at >= seconds - NEAR_END ? whole : Math.min(whole, Math.floor(at * parts + 0.02));
  return [clock(played / parts, tenths), `${MINUS}${clock((whole - played) / parts, tenths)}`];
}
