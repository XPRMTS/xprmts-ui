import { SHEET } from "./ink.ts";
import { letterOf } from "./letters.ts";
import { emptyStroke, pen, type Stroke } from "./pen.ts";

/** One stroke of a written name. `ends` says how much of it is there once so many of the name's letters are. */
export interface Written { key: string; s: Stroke; ends: number[] }

/** The line, and how large a letter is: a tenth of a small one's height. */
export const LINE = SHEET.height * 0.7, SIZE = 2.35;
const SPACE = 7.5, LEANS = 0.2;

/** For these the pen is lifted, and begins at the top. */
const LIFTS = /[acdgoqø]/;

type Spot = { x: number; y: number; sign: number };

/** The hand goes round these places as one does: slower where it bends. It is the same pen that the visitor has. */
function go(spots: Spot[], count: number, weight: number): { s: Stroke; ends: number[] } {
  const s = emptyStroke(), nib = pen(s, true), reached: [sign: number, time: number][] = [];
  const at = (i: number): Spot => spots[Math.max(0, Math.min(spots.length - 1, i))]!;
  let time = 0, next = 0, x = spots[0]!.x, y = spots[0]!.y, way = NaN, speed = 0.3;
  nib.move(x, y, 0);
  for (let i = 0; i < spots.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], steps = Math.max(2, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / 1.2));
    const on = (k: "x" | "y", u: number): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3);
    for (let k = 1; k <= steps; k++) {
      const nx = on("x", k / steps), ny = on("y", k / steps), l = Math.hypot(nx - x, ny - y), to = Math.atan2(ny - y, nx - x);
      const turn = Number.isNaN(way) ? 0 : Math.abs(Math.atan2(Math.sin(to - way), Math.cos(to - way))) / Math.max(0.5, l);
      speed += (0.95 / (1 + Math.sqrt(turn * 16)) - speed) * 0.3;
      time += l / Math.max(0.12, speed); x = nx; y = ny; way = to;
      if (time >= next) { nib.move(x, y, time); next = time + 8; }
    }
    reached.push([c.sign, time]);
  }
  nib.move(x, y, time + 1);
  nib.show();
  s.r.forEach((r, i) => { s.r[i] = r * weight; }); // smaller letters, and a thinner line with them
  const ends = Array.from({ length: count + 1 }, (_, signs) => {
    const last = reached.findLast(([sign]) => sign < signs)?.[1];
    if (spots[0]!.sign >= signs) return 0;
    if (last === undefined || reached.at(-1)![0] < signs) return s.x.length;
    return s.t.findIndex((t) => t >= last) + 1 || s.x.length;
  });
  return { s, ends };
}

/**
 * A name as the pen writes it, in pixels of `unit` units each, from `start` on and never past `end`. `at` is, in units, where each letter begins,
 * and where the next one would. Nothing where the hand doesn't know a letter: then the field shows the name itself.
 */
export function writeName(name: string, unit: number, start: number, end: number): { strokes: Written[]; at: number[]; size: number } | undefined {
  const signs = [...name].map((sign) => sign === " " ? undefined : letterOf(sign));
  if ([...name].length !== name.length || signs.some((letter, i) => !letter && name[i] !== " ")) return undefined;
  const all = signs.reduce((sum, letter) => sum + (letter?.wide ?? SPACE), 0), size = Math.min(SIZE, (end - start - 8) / Math.max(1, all + 2));
  const strokes: { key: string; spots: Spot[] }[] = [], at: number[] = [];
  let x = 2, word: Spot[] | undefined, high = false, late: typeof strokes = [];
  const rest = (): void => { strokes.push(...late); late = []; word = undefined; };
  signs.forEach((letter, sign) => {
    if (high && name[sign] === "e") x += 1.6;
    high = !!letter?.joins && letter.ways.at(-1)!.at(-1)![1] > 7;
    at.push(start + x * size);
    if (!letter) { rest(); x += SPACE; return; }
    // no hand writes a letter twice the same
    const odd = Math.sin((sign + 1) * 78.233 + name.charCodeAt(sign)) * 0.5, big = 1 + odd * 0.05;
    const base = name[sign]!.normalize("NFD")[0]!, isSmall = /\p{Ll}/u.test(base) && !LIFTS.test(base);
    const place = ([a, b]: [number, number]): Spot => ({ x: (start + (x + a * big + LEANS * b * big) * size) / unit, y: (LINE - 1.5 - (b * big + odd * 0.5) * size) / unit, sign });
    letter.ways.forEach((way, i) => {
      const spots = way.map(place);
      if (word && !i && isSmall) word.push(...spots);
      else {
        if (!i && isSmall) spots.unshift(place([-0.5, 1.5]));
        strokes.push({ key: `${sign}.${i}`, spots });
        word = spots;
      }
    });
    if (!letter.joins) word = undefined;
    letter.late.forEach((way, i) => late.push({ key: `${sign}*${i}`, spots: way.map(place) }));
    x += letter.wide * big;
  });
  rest();
  at.push(Math.min(end, start + x * size + 4));
  return { strokes: strokes.map(({ key, spots }) => ({ key, ...go(spots, name.length, size / SIZE / unit) })), at, size };
}
