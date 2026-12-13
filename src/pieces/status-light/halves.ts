/** The drawing, with nothing of a page in it: two halves of one disc, 12 wide, and how they stand in each state. */

export const states = ["online", "busy", "away", "offline"] as const;
export type Status = (typeof states)[number];

/** `turn` of the two together, `apart` from the seam, `slip` along it, the `radius`, and how far each has turned `over`, 0 to half a turn. */
export interface Stand {
  readonly turn: number;
  readonly apart: number;
  readonly slip: number;
  readonly radius: number;
  readonly over: number;
}

const MET: Stand = { turn: 0, apart: 0, slip: 0, radius: 6, over: 0 };

/** How many of the screen's pixels a small light leaves open between its halves. */
const barOf = (across: number): number => Math.max(2, Math.round(across / 5));

/**
 * How many of the screen's pixels a small light of that size has across. One more where its bar could not lie in its middle
 * otherwise: an even bar needs an even disc, and an odd one an odd disc.
 */
export function acrossOf(size: number): number {
  const across = Math.max(6, Math.round(size));
  return across + ((across - barOf(across)) & 1);
}

/**
 * A small light fills a whole disc, 12 wide here and `across` pixels on the screen: its halves go past the edge, which cuts them,
 * and what they leave open is a whole number of pixels, or it would be blurred. A large one shows the halves as they are.
 */
export function standOf(state: Status, isLarge: boolean, across = 12): Stand {
  if (isLarge) {
    return { online: MET, busy: { ...MET, turn: Math.PI / 2, apart: 0.5, radius: 5.5 }, away: { ...MET, slip: 2, radius: 4 }, offline: { ...MET, radius: 5, over: Math.PI } }[state];
  }
  const apart = (barOf(across) * 6) / across;
  const past = { ...MET, radius: 6.75 };
  return { online: past, busy: { ...past, turn: Math.PI / 2, apart }, away: { ...MET, radius: 8, slip: (Math.round(across * 0.58) * 12) / across }, offline: { ...MET, radius: 8, apart, over: Math.PI } }[state];
}

const round = (value: number): number => Number(value.toFixed(3));

/** How far the straight side of a half is from the seam. Each turns over about its own middle, so neither crosses it. */
export const flatOf = ({ apart, radius, over }: Stand): number => apart + (radius / 2) * (1 - Math.cos(over));

/** How far a half bulges away from the seam and towards it. While it turns over it is narrow, and on edge it is as thick as card, or as `thick` says. */
export function bulgesOf({ radius, over }: Stand, thick = 0.05): readonly [out: number, back: number] {
  const faces = Math.cos(over);
  const edge = thick * radius * (1 - faces ** 2);
  return [Math.max(0, faces) * radius + edge, Math.max(0, -faces) * radius + edge];
}

/** The outline of the front half, or of the one behind it, for a `d` attribute. */
export function outlineOf(stand: Stand, half: "front" | "back"): string {
  const way = half === "front" ? -1 : 1;
  const { turn, slip, radius } = stand;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const flat = flatOf(stand);
  const x = 6 + way * (flat * cos - slip * sin);
  const y = 6 + way * (flat * sin + slip * cos);
  const from = `${round(x + way * radius * sin)} ${round(y - way * radius * cos)}`;
  const to = `${round(x - way * radius * sin)} ${round(y + way * radius * cos)}`;
  const side = (bulge: number, end: string): string => (bulge < 0.002 ? `L${end}` : `A${round(bulge)} ${round(radius)} ${round((turn * 180) / Math.PI)} 0 1 ${end}`);
  const [out, back] = bulgesOf(stand);
  return `M${from}${side(out, to)}${side(back, from)}Z`;
}
