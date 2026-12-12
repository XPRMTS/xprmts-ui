/** A time is the minutes since midnight, 0 to 1439. */
const DAY = 1440;
const NOON = 720;
const LAST_MINUTE = DAY - 1;

export type Half = "am" | "pm";

export const halfOf = (time: number): Half => (time < NOON ? "am" : "pm");
export const inHalf = (time: number, half: Half): number => (time % NOON) + (half === "pm" ? NOON : 0);

const two = (number: number): string => String(number).padStart(2, "0");

/** "18:30", as a form sends it, with or without seconds. Anything else is no time. */
export function timeOf(value: string): number | undefined {
  const [, hour, minute] = /^([01]\d|2[0-3]):([0-5]\d)(?::|$)/.exec(value) ?? [];
  return hour === undefined ? undefined : Number(hour) * 60 + Number(minute);
}
export const valueOf = (time: number | undefined): string => (time === undefined ? "" : `${two(Math.floor(time / 60))}:${two(time % 60)}`);

/** How times are written: "6:30 pm" or "18:30". */
export interface Clock {
  readonly isTwelve: boolean;
  readonly am: string;
  readonly pm: string;
}

/** "12" and "24" are settled. Otherwise the reader's own language says it. */
export const isTwelveHour = (asked: string, language?: string): boolean =>
  asked === "12" || (asked !== "24" && new Intl.DateTimeFormat(language, { hour: "numeric" }).resolvedOptions().hour12 === true);

export const figureOf = (time: number, { isTwelve }: Clock): string => (isTwelve ? `${Math.floor(time / 60) % 12 || 12}:${two(time % 60)}` : valueOf(time));
/** A whole hour, short enough to stand under or over its blade: "2 pm" or "14:00". */
export const hourName = (hour: number, clock: Clock): string => (clock.isTwelve ? `${hour % 12 || 12} ${clock[halfOf(hour * 60)]}` : valueOf(hour * 60));
export const wordsOf = (time: number, clock: Clock): string => (clock.isTwelve ? `${figureOf(time, clock)} ${clock[halfOf(time)]}` : figureOf(time, clock));

export interface Limits {
  readonly from: number;
  readonly until: number;
  /** The last one that sliding and the keys reach: 23:55 in steps of five, though 23:59 can be typed. */
  readonly last: number;
  readonly step: number;
}

const STEP = 5;

/** A day that would end before it begins has no limits. Steps count from midnight, and a limit is always one of them. */
export function limitsOf({ min, max, step: asked = STEP }: { readonly min?: number | undefined; readonly max?: number | undefined; readonly step?: number | undefined }): Limits {
  const step = Number.isFinite(asked) && asked >= 1 && asked <= NOON ? Math.round(asked) : STEP;
  const isSound = (min ?? 0) <= (max ?? LAST_MINUTE);
  const until = isSound ? max : undefined;
  return { from: (isSound ? min : undefined) ?? 0, until: until ?? LAST_MINUTE, last: until ?? Math.floor(LAST_MINUTE / step) * step, step };
}

export const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

export const nearest = (time: number, { from, until }: Limits): number => clamp(Math.round(time), from, until);
export const onStep = (time: number, { from, last, step }: Limits): number => clamp(Math.round(time / step) * step, from, last);

/** The next quarter or the next step, or a whole hour on. From outside, as 23:59 is, it comes in and never jumps back. */
export function stepped(time: number, way: 1 | -1, by: "step" | "hour", { from, last, step }: Limits): number {
  const unit = 15 % step ? step : 15;
  const to = by === "hour" ? time + way * 60 : way > 0 ? (Math.floor(time / unit) + 1) * unit : (Math.ceil(time / unit) - 1) * unit;
  return way > 0 ? Math.max(time, clamp(to, from, last)) : Math.min(time, clamp(to, from, last));
}

export interface Read {
  readonly time: number;
  /** Nothing has to follow: 113 may be on its way to 11:30, and 1:13 may not. */
  readonly isWhole: boolean;
  /** am or pm was not said. It could be meant half a day later or earlier. */
  readonly isOpen: boolean;
}

/** An hour, perhaps a mark and two figures, perhaps letters. Three figures without a mark are an hour of one and its minutes. */
const TYPED = /^(\d{1,2})(?:(\s*[:.h]\s*|\s+)?(\d{2}))?\s*h?\s*(\D*)$/;
const HALF = /^([ap])\.?\s*m?\.?$/;

/**
 * 7, 745, 7:45, 7.45, 19h45, 2:45pm, 11:55 p.m., 3p. Without am or pm, a time on a 12-hour clock stays in `half`, so 12 is
 * midnight in the morning half. What can't be a time is undefined.
 */
export function read(typed: string, { isTwelve, ...words }: Clock, half: Half): Read | undefined {
  // a Japanese keyboard writes 9:30 in wide figures
  const text = typed.normalize("NFKC").trim().toLowerCase();
  const [, first, mark, second, letters] = TYPED.exec(text) ?? [];
  if (first === undefined) return undefined;
  const [hour, minute] = [Number(first), Number(second ?? 0)];
  const said = letters === "" ? undefined : halfIn(letters!, words);
  if (hour > 23 || minute > 59 || (letters !== "" && !said) || (said === "am" && hour > 12)) return undefined;

  const time = hour * 60 + minute;
  // 0:30 and 19:45 say themselves which half they are in
  const isOpen = isTwelve && !said && hour > 0 && hour <= 12;
  const its = isOpen ? half : hour > 12 ? undefined : said;
  return { time: its ? inHalf(time, its) : time, isOpen, isWhole: said !== undefined || (second !== undefined && (mark !== undefined || first.length === 2)) };
}

function halfIn(letters: string, words: Pick<Clock, Half>): Half | undefined {
  const [, letter] = HALF.exec(letters) ?? [];
  if (letter) return letter === "a" ? "am" : "pm";
  return (["am", "pm"] as const).find((half) => words[half].normalize("NFKC").toLowerCase() === letters);
}
