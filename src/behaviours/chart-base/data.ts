export interface Series {
  readonly name: string;
  /** One for each name. `null` is missing: never a zero. */
  readonly values: readonly (number | null)[];
}

export interface ChartData {
  /** What each group of values is, in full: "Monday". A screen reader says it. */
  readonly names: readonly string[];
  /** The same for under the axis, where there is little room: "Mon". */
  readonly short?: readonly string[] | undefined;
  readonly series: readonly Series[];
}

export interface Writing {
  /** Behind the number, with its space if it has one: "%", " kg". */
  readonly unit: string;
  /** In front of it: "$". */
  readonly before: string;
  /** A plus in front of what is above zero, for changes. */
  readonly signed: boolean;
}

export interface Words {
  /** The whole number, as it is read. `decimals` keeps the digits steady while a number runs. */
  full(value: number, decimals?: number): string;
  /** For the scale: from 10,000 on it is short, 12K. */
  scale(value: number): string;
}

/** How many decimals a number has, without the noise of float sums: 0.1 + 0.2 has one, 2e-7 has seven. */
function fractionOf(value: number): number {
  if (value === 0 || !Number.isFinite(value)) return 0;
  const [mantissa = "", exponent = "0"] = value.toExponential(9).split("e");
  const digits = mantissa.replace("-", "").replace(".", "").replace(/0+$/, "").length || 1;
  return Math.max(0, Math.min(20, digits - 1 - Number(exponent)));
}

/** A number format is costly to make and it is asked for on every frame of a movement, so each is made once. */
const formats = new Map<string, Intl.NumberFormat>();
function formatFor(language: string | undefined, how: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${language ?? ""}|${how.notation ?? ""}|${how.minimumFractionDigits ?? ""}|${how.maximumFractionDigits ?? ""}`;
  let made = formats.get(key);
  if (!made) formats.set(key, (made = new Intl.NumberFormat(language, how)));
  return made;
}

export function wordsIn(language: string | undefined, { unit, before, signed }: Writing): Words {
  const say = (value: number, how: Intl.NumberFormatOptions): string => {
    // a number that is written as zero has no sign: a stack of 0.3, -0.1 and -0.2 is 0, not minus 0.0000000000000000278
    const isZero = how.notation !== "compact" && Math.round(Math.abs(value) * 10 ** (how.maximumFractionDigits ?? 0)) === 0;
    const sign = isZero ? "" : value < 0 ? "−" : signed && value > 0 ? "+" : "";
    return `${sign}${before}${formatFor(language, how).format(Math.abs(value))}${unit}`;
  };
  return {
    // as it is said: all of its decimals. With `decimals`, as many as the digits of a running number keep steady
    full: (value, decimals) => say(value, decimals === undefined ? { maximumFractionDigits: digitsOf(value) } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
    scale: (value) => say(value, Math.abs(value) >= 10_000 ? { notation: "compact", maximumFractionDigits: 1 } : { maximumFractionDigits: fractionOf(value) }),
  };
}

/** About three digits that mean something, and at least two decimals for any value that has them. */
const MEANING = 2;

/** The decimals a value is written with: all of its own, but no more than show three digits of it, and never fewer than two. */
const digitsOf = (value: number): number => (value === 0 || !Number.isFinite(value) ? 0 : Math.min(fractionOf(value), Math.max(2, MEANING - Math.floor(Math.log10(Math.abs(value))))));

/**
 * How many decimals the values of a chart are written with while a number runs: as many as the value with the most has. The smallest
 * value decides, so that none is ever written as zero. What is said is each value written the same way, by itself.
 */
export const decimalsOf = ({ series }: ChartData): number => Math.max(0, ...series.flatMap(({ values }) => values.map((value) => (value === null ? 0 : digitsOf(value)))));

/** The same data where a value that is not a number counts as missing, so that nothing downstream has to ask. */
export const cleaned = ({ series, ...rest }: ChartData): ChartData => ({ ...rest, series: series.map(({ name, values }) => ({ name, values: values.map((value) => (value === null || !Number.isFinite(value) ? null : value)) })) });

/** Reads a cell: its `data-xpui-value`, or the number it says. Empty is missing. */
function valueOf(cell: HTMLElement | undefined): number | null {
  const said = (cell?.getAttribute("data-xpui-value") ?? cell?.textContent ?? "").trim().replace("−", "-");
  return said === "" || !Number.isFinite(Number(said)) ? null : Number(said);
}

/** The data of a chart is an ordinary table: a name in each row, a series in each column. */
export function readTable(table: HTMLTableElement): ChartData {
  const rows = [...(table.tBodies[0]?.rows ?? [])].map((row) => [...row.cells]);
  const heads = [...(table.tHead?.rows[0]?.cells ?? [])].slice(1);
  const said = (cell: HTMLElement | undefined): string => (cell?.textContent ?? "").trim();
  return {
    names: rows.map(([name]) => said(name)),
    short: rows.map(([name]) => name?.getAttribute("data-xpui-short") ?? said(name)),
    series: heads.map((head, k) => ({ name: said(head), values: rows.map((cells) => valueOf(cells[k + 1])) })),
  };
}

/** Puts new data into the table, where a screen reader finds it and the next script reads it. */
export function writeTable(table: HTMLTableElement, { names, short, series }: ChartData, words: Words): void {
  const own = table.ownerDocument;
  const cell = (tag: "th" | "td", text: string, name: string, value: string): HTMLElement => {
    const made = own.createElement(tag);
    made.textContent = text;
    made.setAttribute(name, value);
    return made;
  };
  const head = own.createElement("tr");
  head.append(table.tHead?.rows[0]?.cells[0] ?? own.createElement("td"), ...series.map((one) => cell("th", one.name, "scope", "col")));
  table.tHead?.replaceChildren(head);
  table.tBodies[0]?.replaceChildren(
    ...names.map((name, i) => {
      const row = own.createElement("tr");
      const first = cell("th", name, "scope", "row");
      first.setAttribute("data-xpui-short", short?.[i] ?? name);
      row.append(
        first,
        ...series.map(({ values }) => {
          const value = values[i] ?? null;
          return cell("td", value === null ? "" : words.full(value), "data-xpui-value", value === null ? "" : String(value));
        }),
      );
      return row;
    }),
  );
}
