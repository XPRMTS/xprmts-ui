/** Where the blades of a row stand. Only numbers: everything is measured from the start of the row, whichever side that is on. */

/** A row holds this many blades at most. With more pages than that, a blade stands for several. */
export const MOST = 24;
/**
 * So few pages that every blade can show its number. The stylesheet says from which width, for each of these: up to 7 the one
 * you are on is wider, up to 9 the numbers have one figure and always fit, and more than 22 never do.
 */
export const fewOf = (pages: number): number | undefined => (pages <= 7 ? 7 : pages <= 9 ? 9 : pages <= 22 ? pages : undefined);

export interface Blade {
  readonly x: number;
  readonly width: number;
}

export interface Row {
  /** The whole width, with the gaps. */
  readonly space: number;
  readonly gap: number;
  /** The width of the blade you are on. */
  readonly open: number;
  /** What it needs at least for its number, while another one is open. */
  readonly needs: number;
  readonly current: number;
  readonly count: number;
}

export const clamp = (value: number, from: number, to: number): number => Math.max(from, Math.min(to, value));

/** The blade a page is on, from 0. */
export const bladeOf = (page: number, pages: number, count: number): number => Math.min(count - 1, Math.floor(((page - 1) * count) / pages));

/** The first page on a blade. */
export const firstOn = (blade: number, pages: number, count: number): number => Math.ceil((blade * pages) / count) + 1;

/** Side by side, from the start. */
export function line(widths: readonly number[], gap: number): Blade[] {
  let x = 0;
  return widths.map((width) => {
    const blade = { x, width };
    x += width + gap;
    return blade;
  });
}

/** With few pages in a wide row the others would be wider than the one you are on. So that one is always 1.6 of them, at least. */
export const openIn = (space: number, gap: number, count: number, least: number): number =>
  Math.max(least, (1.6 * (space - (count - 1) * gap)) / (count + 0.6));

const thin = ({ space, gap, open, count }: Row): number => Math.max(0.5, (space - (count - 1) * gap - open) / Math.max(1, count - 1));

/** The one you are on is open, the others share what is left. */
export const atRest = (row: Row): Blade[] =>
  line(Array.from({ length: row.count }, (_, i) => (i !== row.current ? thin(row) : row.count > 1 ? row.open : row.space)), row.gap);

/** What is under a point: the blade, and how far along it, from 0 to just under 1. A gap belongs half to each side. */
export function under(x: number, drawn: readonly Blade[], gap: number): { blade: number; along: number } {
  const found = drawn.findIndex((blade) => x < blade.x + blade.width + gap / 2);
  const blade = found < 0 ? drawn.length - 1 : found;
  const { x: from, width } = drawn[blade]!;
  return { blade, along: clamp((x - from) / width, 0, 0.999) };
}

/**
 * The blade under the finger opens there, its neighbours lean in, and everything further off gives way. `along` is where
 * the finger is on it, so the blade never opens away from the finger, and reading the finger from what is drawn then gives
 * the same place again. The one you are on opens without its neighbours.
 */
export function openedAt(row: Row, blade: number, finger: number, along: number, width: number): Blade[] {
  const { space, gap, open, needs, current, count } = row;
  const after = count - 1 - blade;
  const least = 3 + gap; // of every other blade this much is always left
  const start = clamp(finger - width * along, blade * least, space - width - after * least);
  const idle = thin(row);
  const lean = blade === current ? 0 : clamp((0.6 * width) / idle - 1, 0.2, 1.9);
  const weight = (i: number): number => (i === current ? (0.74 * open) / idle : 1 + lean * Math.exp(-(((i - blade) / 1.7) ** 2)));
  const share = (from: number, to: number, room: number): number[] => {
    const weights = Array.from({ length: to - from }, (_, i) => weight(from + i));
    const all = weights.reduce((sum, each) => sum + each, 0);
    const here = weights[current - from]; // not there when it is on the other side
    if (here === undefined || (here * room) / all >= needs) return weights.map((each) => (each * room) / all);
    return weights.map((each, i) => (i === current - from ? needs : (each * (room - needs)) / (all - here)));
  };
  return line([...share(0, blade, start - blade * gap), width, ...share(blade + 1, count, space - start - width - after * gap)], gap);
}

/**
 * Names that don't fit in `room`: how much air to add to each, until the edge cuts through the middle of a blade. A cut
 * between two blades would look like the end of the row.
 */
export function airFor(widths: readonly number[], gap: number, room: number): number {
  for (let air = 0; air <= 12; air++) {
    const last = line(widths.map((width) => width + air), gap).find(({ x, width }) => x + width + gap > room);
    const shown = last ? (room - last.x) / last.width : 0;
    if (shown > 0.2 && shown < 0.8) return air;
  }
  return 0;
}
