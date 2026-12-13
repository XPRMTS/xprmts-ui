/** A day of the calendar, with no hour and no time zone: the month is 1 to 12. */
export interface Ymd {
  readonly y: number;
  readonly m: number;
  readonly d: number;
}

const DAY_MS = 86400000;
const pad = (n: number, to = 2): string => String(n).padStart(to, "0");
const utc = ({ y, m, d }: Ymd): number => Date.UTC(y, m - 1, d);

export const toIso = ({ y, m, d }: Ymd): string => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
/** A whole number for each day, so that days can be counted and compared. */
export const dayNumber = (day: Ymd): number => Math.round(utc(day) / DAY_MS);
export function fromDayNumber(n: number): Ymd {
  const date = new Date(n * DAY_MS);
  return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() };
}
export const compare = (a: Ymd, b: Ymd): number => dayNumber(a) - dayNumber(b);
export const isSame = (a: Ymd | undefined, b: Ymd | undefined): boolean => a !== undefined && b !== undefined && compare(a, b) === 0;
export const addDays = (day: Ymd, n: number): Ymd => fromDayNumber(dayNumber(day) + n);
/** The 0 to 6 of the week, from Sunday. */
export const weekdayOf = (day: Ymd): number => new Date(utc(day)).getUTCDay();
export const daysIn = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Only a day that is there: not the 31st of June, and a year of four figures. */
export function fromParts(y: number, m: number, d: number): Ymd | undefined {
  if (![y, m, d].every(Number.isInteger) || y < 1000 || y > 9999 || m < 1 || m > 12 || d < 1 || d > daysIn(y, m)) return undefined;
  return { y, m, d };
}

export function fromIso(text: string): Ymd | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  return match ? fromParts(Number(match[1]), Number(match[2]), Number(match[3])) : undefined;
}

/** The same day of another month, or the last one where that month is shorter. */
export function addMonths(day: Ymd, n: number): Ymd {
  const index = day.y * 12 + (day.m - 1) + n;
  const [y, m] = [Math.floor(index / 12), (((index % 12) + 12) % 12) + 1];
  return { y, m, d: Math.min(day.d, daysIn(y, m)) };
}

/** Six weeks from the first day of the week before the 1st: a month always has the same height. `first` is 0 for Sunday. */
export function sheetOf(y: number, m: number, first: number): Ymd[] {
  const one: Ymd = { y, m, d: 1 };
  const lead = (weekdayOf(one) - first + 7) % 7;
  return Array.from({ length: 42 }, (_, i) => fromDayNumber(dayNumber(one) - lead + i));
}

// ---- the language

/** A language the browser does not know is English. */
export function knownLocale(locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale).resolvedOptions().locale;
  } catch {
    return "en";
  }
}

export interface Layout {
  /** The order in which a language writes day, month and year. */
  readonly order: readonly ("d" | "m" | "y")[];
  /** How it is shown in a field: `DD.MM.YYYY`. */
  readonly shape: string;
}

/** The days are ours, in the calendar of ours, whatever the language: the year a field shows is the year the form sends. */
const noon = new Date(Date.UTC(2026, 11, 24, 12));

export function layoutOf(locale: string): Layout {
  const parts = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", calendar: "gregory", timeZone: "UTC" }).formatToParts(noon);
  const sign: Readonly<Record<string, string>> = { day: "DD", month: "MM", year: "YYYY" };
  return {
    order: parts.flatMap(({ type }) => (type === "day" ? ["d" as const] : type === "month" ? ["m" as const] : type === "year" ? ["y" as const] : [])),
    shape: parts.map(({ type, value }) => sign[type] ?? value).join(""),
  };
}

const formats = new Map<string, Intl.DateTimeFormat>();
const formatter = (locale: string, shape: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => {
  const key = `${locale} ${JSON.stringify(shape)}`;
  const known = formats.get(key);
  if (known) return known;
  const made = new Intl.DateTimeFormat(locale, { ...shape, calendar: "gregory", timeZone: "UTC" });
  formats.set(key, made);
  return made;
};

/** As it stands in a field, with two figures for day and month: `24.12.2026`, `12/24/2026`. */
export const formatDay = (day: Ymd, locale: string): string => formatter(locale, { day: "2-digit", month: "2-digit", year: "numeric" }).format(utc(day));
/** In words, as the shape says: `{ weekday: "long", day: "numeric", month: "long" }`. */
export const wordsOf = (day: Ymd, locale: string, shape: Intl.DateTimeFormatOptions): string => formatter(locale, shape).format(utc(day));
const figures = new Map<string, Intl.NumberFormat>();
export function numberIn(n: number, locale: string): string {
  const known = figures.get(locale) ?? new Intl.NumberFormat(locale, { useGrouping: false });
  figures.set(locale, known);
  return known.format(n);
}

/** Which day the week begins on, 0 for Sunday, as the language has it. */
export function weekStartOf(locale: string): number {
  try {
    const place = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
    const info = place.getWeekInfo?.() ?? place.weekInfo;
    if (info) return info.firstDay % 7;
    return /^(?:US|CA|MX|BR|JP|KR|TW|IL|IN|PH)$/.test(place.maximize().region ?? "") ? 0 : 1;
  } catch {
    return 1;
  }
}

/** The figure of any script as 0 to 9. A contiguous run of figures in Unicode is always a whole number of tens. */
export function asciiDigits(text: string): string {
  return text.replace(/\p{Nd}/gu, (sign) => {
    const at = sign.codePointAt(0)!;
    let start = at;
    while (/^\p{Nd}$/u.test(String.fromCodePoint(start - 1))) start--;
    return String((at - start) % 10);
  });
}

/**
 * What someone types: the language's own order with any separator, `2026-12-24` in any language, and eight figures in a row.
 * While they are still typing (`done` false) the year has to have its four figures.
 */
export function parseTyped(text: string, { order }: Layout, done = true): Ymd | undefined {
  const plain = asciiDigits(text).trim();
  const iso = fromIso(plain.replace(/\s+/g, ""));
  if (iso) return iso;
  const compact = /^\d{8}$/.test(plain) ? (order[0] === "y" ? [plain.slice(0, 4), plain.slice(4, 6), plain.slice(6)] : order[2] === "y" ? [plain.slice(0, 2), plain.slice(2, 4), plain.slice(4)] : undefined) : undefined;
  const given = compact ?? plain.split(/\D+/).filter(Boolean);
  if (given.length !== 3) return undefined;
  const part = Object.fromEntries(order.map((key, i) => [key, given[i]!])) as Record<"d" | "m" | "y", string>;
  if (part.y.length === 3 || part.y.length > 4 || (!done && part.y.length !== 4)) return undefined;
  const year = Number(part.y);
  return fromParts(part.y.length <= 2 ? 2000 + year : year, Number(part.m), Number(part.d));
}
