import { cssOf, type Color } from "../../behaviours/sky.ts";
import { boundary, bytes, channels, clamp, type Ink } from "./colour.ts";

/** Degrees the opened strip takes out of the half circle. All hues share what is left. */
const OPEN = 56;
const CLOSED = 180 - OPEN;
/** Paper strips, shades on a strip, and strengths across the opened one. Every one of them is cut with a hard edge. */
const STRIPS = 24, SHADES = 9, COLUMNS = 7;
/** The opened strip is a fold: grey is this column, and from there it runs to full strength on both sides. So both its edges have the colour of the strip next to them, and a hand that goes past one is already there. */
const CREASE = 2;
/** Pixels: how far the opened strip is pulled out, the room beside it, the width of the cut, and the radius of the sample. */
const PULL = 8, GAP = 4, CUT = 2.5, SAMPLE = 11;
/** The canvas is this much larger on every side, so that the sample is whole at the very edge too. */
const ROOM = 16;
/** The hole in the middle, as a share of the radius. */
const HUB = 0.29;
/** A strip is drawn this many degrees under the next, or the page would show through where two soft edges meet. */
const LAP = 0.4;
/** The shares of nine neighbours along the cut. */
const SOFT = [1, 4, 8, 12, 14, 12, 8, 4, 1].map((n) => n / 64);

const BLACK = cssOf([0, 0, 0]), WHITE = cssOf([255, 255, 255]);

/** A place in the fan. `h`: the hue where it is open. `p`: across the fold, from its left edge at -1 over grey at 0 to its right edge at 1. `l`: from black to white. */
export interface Place { readonly h: number; readonly p: number; readonly l: number }
export const inkOf = ({ h, p, l }: Place): Ink => ({ h, s: 100 * Math.abs(p), l });

export interface Look extends Place {
  /** The sample grows while it is held, 0 to 1. */
  readonly held: number;
  /** The strip under the pointer, and how far it is out, 0 to 1. */
  readonly near: number;
  readonly peek: number;
}
export interface Paints { readonly ground: Color; readonly ring: string; readonly focus: "none" | "hue" | "shade" }

/** Degrees from the fold's edge to where the sample stands at full strength, and to the middle of the crease. */
const INSET = 1.5, GREY = ((CREASE + 0.5) / COLUMNS) * OPEN;
const across = (p: number): number => GREY + p * (p < 0 ? GREY - INSET : OPEN - INSET - GREY);
const along = (a: number): number => Math.max(-1, Math.min(1, (a - GREY) / (a < GREY ? GREY - INSET : OPEN - INSET - GREY)));
/** How strong a field of the fold is: full in the first one and the last. */
const strengthOf = (i: number): number => (100 * Math.abs(i - CREASE)) / (i < CREASE ? CREASE : COLUMNS - 1 - CREASE);
const angle = (h: number): number => (h / 360) * CLOSED;
const hueAt = (a: number): number => clamp((a / CLOSED) * 360, 360);
export const stripOf = (h: number): number => Math.min(STRIPS - 1, Math.floor((h / 360) * STRIPS));

/** Half a fan of paper strips, all drawn from the colour itself: it parts at the hue, and there lies the strip that is open. */
export function createFan(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext("2d")!;
  let width = 0, scale = 1, radius = 0, hub = 0;
  let cutOf: Color | undefined, cut: number[] = [];

  const far = (l: number): number => hub + (l / 100) * (radius - hub);
  const at = (r: number, a: number): [number, number] => {
    const t = Math.PI * (1 - a / 180);
    return [width / 2 + r * Math.cos(t), width / 2 - r * Math.sin(t)];
  };
  const turn = (a: number): number => Math.PI * (1 + a / 180);
  function piece(r1: number, r2: number, a1: number, a2: number, colour: string): void {
    pen.beginPath();
    pen.arc(width / 2, width / 2, r2, turn(a1), turn(a2));
    pen.arc(width / 2, width / 2, r1, turn(a2), turn(a1), true);
    pen.fillStyle = colour;
    pen.fill();
  }
  /** From the rim inwards, each shade over the last one, so that no seam is left between them. */
  function strip(h: number, s: number, a1: number, a2: number, out: number): void {
    for (let i = SHADES - 1; i >= 0; i--) {
      piece(hub + out, far((100 * (i + 1)) / SHADES) + out, a1, a2, cssOf(channels({ h, s, l: (100 * (i + 0.5)) / SHADES })));
    }
  }
  /** Takes paper away: what lies behind the whole picker is seen there. */
  function take(draw: () => void): void {
    pen.globalCompositeOperation = "destination-out";
    draw();
    pen.globalCompositeOperation = "source-over";
  }
  function line(points: [number, number][]): void {
    pen.beginPath();
    points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.lineWidth = CUT;
    pen.lineJoin = "round";
    pen.lineCap = "butt";
    pen.stroke();
  }

  function draw({ h, p, l, held, near, peek }: Look, { ground, ring, focus }: Paints): void {
    if (!width) return;
    pen.setTransform(scale, 0, 0, scale, ROOM * scale, ROOM * scale);
    pen.clearRect(-ROOM, -ROOM, width + 2 * ROOM, width);
    const from = angle(h);
    for (let i = 0; i < STRIPS; i++) {
      const [a, b] = [(360 * i) / STRIPS, (360 * (i + 1)) / STRIPS], hue = (a + b) / 2, out = i === near ? peek * PULL * 0.6 : 0;
      if (a < h) strip(hue, 100, angle(a), angle(Math.min(b, h)) + (b < h ? LAP : 0), out);
      if (b > h) strip(hue, 100, angle(Math.max(a, h)) + OPEN, Math.min(180, angle(b) + OPEN + (i < STRIPS - 1 ? LAP : 0)), out);
    }
    // one cut across all of them, worked out anew only for another ground. The closed strips are always at full strength: they are the way back from grey
    if (ground !== cutOf) {
      cutOf = ground;
      const exact = Array.from({ length: 120 }, (_, i) => boundary(i * 3, 100, ground));
      // round where one hue takes over from the next, as scissors would go
      cut = Array.from({ length: 121 }, (_, i) => SOFT.reduce((sum, share, k) => sum + share * exact[(i + k - 4 + 120) % 120]!, 0));
    }
    const of = (hue: number): number => { const i = Math.min(119, Math.floor(hue / 3)); return cut[i]! + (cut[i + 1]! - cut[i]!) * (hue / 3 - i); };
    const rim = (one: number, two: number, off: number): [number, number][] => {
      const hues = [one, ...Array.from({ length: 121 }, (_, i) => i * 3).filter((x) => x > one && x < two), two];
      return hues.map((x) => at(far(of(x)), angle(x) + off));
    };
    take(() => {
      if (h > 0.5) line(rim(0, h, 0));
      if (h < 359.5) line(rim(h, 360, OPEN));
      // room for the opened strip, the same width along its whole sides
      piece(0, radius + PULL * 2, from, from + OPEN, BLACK);
      for (const a of [from, from + OPEN]) { pen.beginPath(); pen.moveTo(...at(0, a)); pen.lineTo(...at(radius + PULL * 2, a)); pen.lineWidth = GAP * 2; pen.stroke(); }
    });
    for (let i = 0; i < COLUMNS; i++) {
      const a = from + (OPEN * i) / COLUMNS;
      strip(h, strengthOf(i), a, a + OPEN / COLUMNS + (i < COLUMNS - 1 ? LAP : 0), PULL);
    }
    const open = Array.from({ length: 65 }, (_, i) => boundary(h, 100 * Math.abs(along((OPEN * i) / 64)), ground));
    const soft = open.map((_, i) => SOFT.reduce((sum, share, k) => sum + share * open[clamp(i + k - 4, 64)]!, 0));
    take(() => line(soft.map((l, i) => at(far(l) + PULL, from + (OPEN * i) / 64))));

    if (focus === "hue") {
      pen.beginPath();
      pen.arc(width / 2, width / 2, radius + PULL - 1.5, turn(from), turn(from + OPEN));
      pen.arc(width / 2, width / 2, hub + PULL + 1.5, turn(from + OPEN), turn(from), true);
      pen.closePath();
      pen.lineWidth = 3;
      pen.strokeStyle = ring;
      pen.stroke();
    }

    const [x, y] = at(far(l) + PULL, from + across(p)), size = SAMPLE + 3 * held;
    const disc = (r: number, colour: string): void => { pen.beginPath(); pen.arc(x, y, r, 0, 2 * Math.PI); pen.fillStyle = colour; pen.fill(); };
    if (focus === "shade") { disc(size + 7, ring); disc(size + 4, cssOf(ground)); }
    disc(size + 3, BLACK);
    disc(size + 2, WHITE);
    disc(size, cssOf(bytes(inkOf({ h, p, l }))));
  }

  return {
    draw,
    /** True where the size is another one, and all has to be drawn again. */
    measure(ratio: number): boolean {
      const wide = canvas.clientWidth - 2 * ROOM;
      if (wide <= 0 || (wide === width && ratio === scale)) return false;
      [width, scale] = [wide, ratio];
      radius = width / 2 - PULL;
      hub = radius * HUB;
      canvas.width = Math.round((width + 2 * ROOM) * scale);
      canvas.height = Math.round((width / 2 + 2 * ROOM) * scale);
      return true;
    },
    /** A point in the fan's own pixels, as the degrees from its left end and the distance from its middle. */
    point(x: number, y: number): { a: number; r: number } {
      const [dx, dy] = [x - width / 2, width / 2 - y];
      return { a: 180 - (Math.atan2(Math.max(0, dy), dx) * 180) / Math.PI, r: Math.hypot(dx, dy) };
    },
    /** The hole in the middle is not to be pressed. */
    hits: (r: number): boolean => r >= hub - 6,
    lightness: (r: number): number => clamp(((r - PULL - hub) / (radius - hub)) * 100),
    /** Degrees past the left edge of the fold (less than 0) or its right one (more than 0). Inside it, 0. */
    past: (a: number, h: number): number => Math.min(0, a - angle(h)) + Math.max(0, a - angle(h) - OPEN),
    within: (a: number, h: number): number => along(a - angle(h)),
    hues: (degrees: number): number => (degrees / CLOSED) * 360,
    /** The hue where the fold has this edge at `a`: -1 the left one, 1 the right one. */
    opens: (a: number, edge: number): number => hueAt(edge < 0 ? a : a - OPEN),
    /** Pixels for one step of the lightness. */
    get step() { return (radius - hub) / 100; },
  };
}
