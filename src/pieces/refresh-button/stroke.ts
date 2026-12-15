/**
 * The arrow and the tick are one stroke. The arrow is an open circle with a head at its end; at 1 the circle has
 * straightened into the tick, point by point along its length, and the two arms of the head have run back into its tip.
 */
const MIDDLE = 8;
const RADIUS = 5.25;
const POINTS = 40;
/** The circle starts at three o'clock and runs clockwise to near the top, leaving the gap for the head. */
const SPAN = 290;
const ARM = 3.3;
/** The tick, short arm first, in the same 16 by 16 box. */
const TICK = [[4.4, 8.3], [7, 10.9], [11.7, 5.2]] as const;

const lengthOf = ([[ax, ay], [bx, by], [cx, cy]]: typeof TICK): readonly [number, number] => [Math.hypot(bx - ax, by - ay), Math.hypot(cx - bx, cy - by)];

function tickAt(share: number): readonly [number, number] {
  const [first, second] = lengthOf(TICK);
  const along = share * (first + second);
  const [a, b, c] = TICK;
  const [from, to, part] = along <= first ? [a, b, along / first] : [b, c, (along - first) / second];
  return [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];
}

const round = (n: number): number => Math.round(n * 100) / 100;

/** The path at `value`: 0 is the arrow, 1 is the tick. */
export function strokeAt(value: number): string {
  const k = Math.min(1, Math.max(0, value));
  const points = Array.from({ length: POINTS + 1 }, (_, i) => {
    const angle = (SPAN * i / POINTS) * Math.PI / 180;
    const [x, y] = [MIDDLE + RADIUS * Math.cos(angle), MIDDLE + RADIUS * Math.sin(angle)];
    const [tx, ty] = tickAt(i / POINTS);
    return [x + (tx - x) * k, y + (ty - y) * k] as const;
  });
  const end = (SPAN * Math.PI) / 180;
  // The head: two arms laid back from the tip, 45 degrees either side of the way the circle was going.
  const [dx, dy] = [-Math.sin(end), Math.cos(end)];
  const arm = (turn: number): string => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const [x, y] = points[POINTS]!;
    return `${round(x - ARM * (1 - k) * (dx * c - dy * s))} ${round(y - ARM * (1 - k) * (dx * s + dy * c))}`;
  };
  const [tipX, tipY] = points[POINTS]!;
  return `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}M${arm(Math.PI / 4)}L${round(tipX)} ${round(tipY)}L${arm(-Math.PI / 4)}`;
}
