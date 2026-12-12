/** How a value is written: beside the name, on the handle, and for a screen reader. */

export interface Wording {
  /** Behind the number, with its space if it has one: "%", " days". */
  readonly unit: string;
  /** The same for exactly one: " day". */
  readonly one: string;
  /** In front of it: "$". */
  readonly before: string;
}

export interface Say {
  /** In full: "30 days". */
  full(value: number): string;
  /** On the handle there is room for a sign, not for a word: "45%", but "30". */
  short(value: number): string;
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
function formatter({ step, min }: Steps, language: string | undefined): Intl.NumberFormat {
  const decimals = Number(step || 1) > 0 ? Math.max(decimalsOf(Number(step || 1)), decimalsOf(Number(min || 0))) : undefined; // "any"
  const digits = decimals === undefined ? { maximumFractionDigits: 2 } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
  try {
    return new Intl.NumberFormat(language || undefined, digits);
  } catch {
    return new Intl.NumberFormat(undefined, digits); // a page may say lang="en_US", which is no language
  }
}

export function sayIn({ unit, one, before }: Wording, steps: Steps, language?: string): Say {
  const { format } = formatter(steps, language);
  const isSign = unit.trim().length < 2;
  /** The minus stands in front of the "$". */
  const withBefore = (value: number): string => {
    const text = format(value);
    const at = before ? Math.max(0, text.search(/\p{Nd}/u)) : 0;
    return `${text.slice(0, at)}${before}${text.slice(at)}`;
  };
  return {
    full: (value) => `${withBefore(value)}${value === 1 && one ? one : unit}`,
    short: (value) => `${withBefore(value)}${isSign ? unit : ""}`,
  };
}

/** Of the two ends, the one that takes more room. A number in between is never longer. */
export const longest = (write: (value: number) => string, min: number, max: number): string => {
  const [first, last] = [write(min), write(max)];
  return first.length > last.length ? first : last;
};
