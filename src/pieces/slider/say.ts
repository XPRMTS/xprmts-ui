/** How a value is written: beside the name, in the hand, and for a screen reader. */

export interface Wording {
  /** Suffix including any leading space, e.g. "%" or " days". */
  readonly unit: string;
  /** Singular suffix for a value of one, e.g. " day". */
  readonly one: string;
  /** In front of it: "$". */
  readonly before: string;
}

export interface Say {
  /** In full: "30 days". */
  full(value: number): string;
  /** In the hand there is room for a sign, not for a word: "45%", but "30". */
  short(value: number): string;
  /** How far it has gone, always with a plus or a minus: "+5 days". */
  change(by: number): string;
}

/** The steps count from the least value. Both as the input has them, where nothing stands for 1 and 0. */
interface Steps {
  readonly step: string;
  readonly min: string;
}

export function decimalsOf(size: number): number {
  for (let decimals = 0; decimals < 6; decimals++) if (Math.abs(size - Number(size.toFixed(decimals))) < 1e-9) return decimals;
  return 6;
}

/** As many decimals as a value can have, so that the number keeps its length while it runs. */
function formatter({ step, min }: Steps, language: string | undefined, more: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  const decimals = Number(step || 1) > 0 ? Math.max(decimalsOf(Number(step || 1)), decimalsOf(Number(min || 0))) : undefined; // "any"
  const digits = { ...more, ...(decimals === undefined ? { maximumFractionDigits: 2 } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) };
  try {
    return new Intl.NumberFormat(language || undefined, digits);
  } catch {
    return new Intl.NumberFormat(undefined, digits); // a page may say lang="en_US", which is no language
  }
}

export function sayIn({ unit, one, before }: Wording, steps: Steps, language?: string): Say {
  const { format } = formatter(steps, language);
  const { format: withSign } = formatter(steps, language, { signDisplay: "exceptZero" });
  const isSign = unit.trim().length < 2;
  /** The minus stands in front of the "$". */
  const withBefore = (text: string): string => {
    const at = before ? Math.max(0, text.search(/\p{Nd}/u)) : 0;
    return `${text.slice(0, at)}${before}${text.slice(at)}`;
  };
  const behind = (value: number): string => (value === 1 && one ? one : unit);
  return {
    full: (value) => `${withBefore(format(value))}${behind(value)}`,
    short: (value) => `${withBefore(format(value))}${isSign ? unit : ""}`,
    change: (by) => `${withBefore(withSign(by))}${behind(Math.abs(by))}`,
  };
}

/** Of the two ends, the one that takes more room. A number in between is never longer. */
export const longest = (write: (value: number) => string, min: number, max: number): string => {
  const [first, last] = [write(min), write(max)];
  return first.length > last.length ? first : last;
};

/** What stands beside the name has the room of its longest from the start: a value, or how far it can go. */
export const widestOf = ({ full, change }: Say, min: number, max: number): string => {
  const [value, way] = [longest(full, min, max), change(max - min)];
  return way.length > value.length ? way : value;
};
