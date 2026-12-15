/** How the burnt place grows: a bite out of the sheet around the finger. It touches no page. */

const FLAT = 0.84; // a little wider than high
const DROP = 2.6; // below the finger it runs ahead, or a crumb of the card stayed in its lower corner
const FAN = 360; // directions, all the way round
const STEPS = 64; // places of the front that are worked out, from nothing to all
const DOT = 8;
const LINES = 8; // how far outside the card the edge has to be, so that the front and the char are gone too
const EVEN = 0.5; // half counts what is gone, and half how far the edge came: so it starts and leaves at a pace an eye can follow
const CLEAR = 0.975; // by then all is gone. The last moment has nothing left that could be cut off

type Field = (x: number, y: number) => number;

/** Smooth noise between -1 and 1, the same each time for the same seed. */
function noise(seed: number): Field {
  const at = (column: number, row: number): number => {
    let mix = Math.imul(column * 374761393 + row * 668265263 + seed * 1274126177, 1103515245);
    mix = Math.imul(mix ^ (mix >>> 13), 1274126177);
    return ((mix ^ (mix >>> 16)) >>> 0) / 2 ** 31 - 1;
  };
  const soft = (share: number): number => share * share * (3 - 2 * share);
  return (x, y) => {
    const [column, row] = [Math.floor(x), Math.floor(y)];
    const [across, down] = [soft(x - column), soft(y - row)];
    const top = at(column, row) * (1 - across) + at(column + 1, row) * across;
    const low = at(column, row + 1) * (1 - across) + at(column + 1, row + 1) * across;
    return top * (1 - down) + low * down;
  };
}
const paper = noise(11);
const ember = noise(29);

export interface Sheet {
  readonly width: number;
  /** From its upper edge to the button. What is burnt is counted there. */
  readonly height: number;
  /** And from there to its lower edge. */
  readonly below: number;
  /** Where along the button the finger is. */
  readonly at: number;
  /** 1 is how paper burns, 0 is a smooth arc. */
  readonly roughness: number;
}

export interface Bite {
  /** The lines of a moment: where the sheet is gone, where the front ends, and where the char does. `lit` is how thick those two are, 0 to 1. */
  lines(share: number, least: number, lit: number): { readonly gone: string; readonly front: string; readonly char: string };
  /** Whether a place on the sheet is gone by then. For the tests. */
  isGone(share: number, x: number, y: number): boolean;
}

/** Worked out once for a press. With a share of 0 the sheet is whole, with 1 there is nothing left of it, nor of the edge. */
export function createBite({ width, height, below, at, roughness }: Sheet): Bite {
  const far = Math.hypot(Math.max(at, width - at), height / FLAT) + LINES / FLAT + 24 * Math.max(1, roughness);
  /** How far the edge is in a direction. The unevenness is the paper's own at that place, so there are bays in it and overhangs. */
  function edge(angle: number, reach: number): number {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const arc = reach / Math.hypot(cos, sin / (sin < 0 ? DROP : FLAT));
    const [x, y] = [at + cos * arc, height - sin * arc];
    const rough = paper(x / 44, y / 44) * 16 + paper(x / 18 + 40, y / 18) * 6 + paper(x / 7 + 90, y / 7) * 1.6;
    return Math.max(0, arc + Math.min(1, reach / 34) * rough * roughness);
  }

  // it never goes back: without that, burnt paper grew again for a moment
  let last = new Float32Array(FAN + 1);
  const fans = Array.from({ length: STEPS + 1 }, (_, step) => (last = last.map((was, i) => Math.max(was, step ? edge((2 * Math.PI * i) / FAN, (far * step) / STEPS) : 0))));

  /** Which direction a place is in, and how far. */
  const seenFrom = (x: number, y: number): readonly [direction: number, distance: number] => {
    const turn = Math.atan2(height - y, x - at) / (2 * Math.PI);
    return [Math.round((turn < 0 ? turn + 1 : turn) * FAN), Math.hypot(height - y, x - at)];
  };
  const dots: (readonly [number, number])[] = [];
  for (let y = DOT / 2; y < height; y += DOT) for (let x = DOT / 2; x < width; x += DOT) dots.push(seenFrom(x, y));
  /** Where each direction leaves the sheet. */
  const ends = Array.from({ length: FAN + 1 }, (_, i) => {
    const [cos, sin] = [Math.cos((2 * Math.PI * i) / FAN), Math.sin((2 * Math.PI * i) / FAN)];
    return Math.min((cos > 0 ? width - at : at) / Math.abs(cos), (sin > 0 ? height : below) / Math.abs(sin)) + LINES;
  });
  const first = fans.findIndex((fan) => fan.every((distance, i) => !(distance < ends[i]!)));
  const end = first < 1 ? STEPS : first;
  const shares = fans.map((fan, step) => {
    if (step >= end) return CLEAR;
    const gone = dots.filter(([direction, distance]) => distance < fan[direction]!).length / Math.max(1, dots.length);
    return CLEAR * (EVEN * gone + (1 - EVEN) * (step / end));
  });

  /** How far the front has to have come, in steps, for that share to be gone. */
  function stepFor(share: number): number {
    const next = share >= CLEAR ? end : shares.findIndex((its) => its >= share);
    if (next < 1) return 0;
    const [before, after] = [shares[next - 1]!, shares[next]!];
    return next - 1 + (after > before ? Math.min(1, (share - before) / (after - before)) : 1);
  }
  function reachOf(step: number, direction: number): number {
    const from = Math.min(STEPS - 1, Math.floor(step));
    const start = fans[from]![direction]!;
    return start + (fans[from + 1]![direction]! - start) * (step - from);
  }

  return {
    lines(share, least, lit) {
      const step = Math.min(STEPS, stepFor(share) + (least / far) * STEPS);
      const rings: [string[], string[], string[]] = [[], [], []];
      for (let i = 0; i <= FAN; i++) {
        const angle = (2 * Math.PI * i) / FAN;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const gone = reachOf(step, i);
        const [x, y] = [at + cos * gone, height - sin * gone];
        const thick = lit * Math.min(1, gone / 10);
        const front = gone + thick * (3 + 1.2 * ember(x / 13, y / 13));
        const char = front + thick * (2.3 + 0.9 * ember(x / 20 + 7, y / 20) + 0.5 * ember(x / 6 + 60, y / 6));
        for (const [ring, distance] of [gone, front, char].entries()) rings[ring]!.push(`${(at + cos * distance).toFixed(1)} ${(height - sin * distance).toFixed(1)}`);
      }
      const [gone, front, char] = rings.map((ring) => `M${ring.join("L")}z`) as [string, string, string];
      return { gone, front, char };
    },
    isGone(share, x, y) {
      const [direction, distance] = seenFrom(x, y);
      return distance < reachOf(stepFor(share), direction);
    },
  };
}
