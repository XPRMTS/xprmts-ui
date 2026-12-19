import { SUNSET, cssOf, lightAt, mixed, skyAt, type Color } from "../../src/behaviours/sky.ts";

/** The first and the last minute of the slider. */
export const FIRST = 6.5 * 60;
export const LAST = 22.5 * 60;
/**
 * Here it gets dark. No colour ever rests between the two looks, where neither black nor white words could be read: the page
 * goes over in one short movement of its own, whichever way the hand goes, and the words change in the middle of it.
 */
export const NIGHTFALL = 19.25 * 60;

/** What one look is made of at an hour. `ink` and `quiet` can be read on all the others, 4.5:1 and more. */
export interface Tones {
  readonly ground: Color;
  readonly surface: Color;
  /** The surface at the edge that is nearest to the light. */
  readonly bright: Color;
  readonly second: Color;
  /** A step further than `second`: a button that has something open. */
  readonly open: Color;
  readonly ink: Color;
  readonly quiet: Color;
}
type Grey = readonly [ground: number, surface: number, second: number, quiet: number];

const grey = (value: number): Color => [value, value, value];
const clamp = (value: number, most = 1): number => Math.min(most, Math.max(0, value));
export const smooth = (share: number): number => share * share * (3 - 2 * share);

/** Full day, and the last of it. */
const DAY: Grey = [248, 255, 233, 91];
const LATE: Grey = [222, 244, 206, 64];
/** The first of the night, and full night. */
const EARLY: Grey = [46, 64, 82, 208];
const NIGHT: Grey = [13, 26, 40, 163];

/** The last thing that black words can be read on, and the first for white ones. The ground goes from one to the other in a frame. */
const BEFORE: Tones = { ground: grey(140), surface: grey(150), bright: grey(154), second: grey(128), open: grey(128), ink: grey(0), quiet: grey(0) };
const AFTER: Tones = { ground: grey(88), surface: grey(99), bright: grey(103), second: grey(112), open: grey(112), ink: grey(255), quiet: grey(255) };

const blendTones = (from: Tones, to: Tones, share: number): Tones =>
  Object.fromEntries(Object.entries(from).map(([name, color]) => [name, mixed(color as Color, to[name as keyof Tones], share)])) as unknown as Tones;

function look(from: Grey, to: Grey, share: number, ink: Color, sun: Color, warm: number): Tones {
  const [ground, surface, second, quiet] = from.map((value, i) => Math.round(value + (to[i]! - value) * share)) as [number, number, number, number];
  return {
    ground: grey(ground), // always plain: light is only ever on things
    surface: mixed(grey(surface), sun, warm * 0.5),
    bright: mixed(grey(surface), sun, warm),
    second: mixed(grey(second), sun, warm * 0.5),
    open: mixed(mixed(grey(second), sun, warm * 0.5), ink, 0.09),
    ink,
    quiet: grey(quiet),
  };
}

const lowness = (minute: number): number => 1 - lightAt(minute).height;

/** The day's look. Its ends are a little deeper than its middle, and the evening most of all. */
export function dayAt(minute: number): Tones {
  const at = Math.min(minute, NIGHTFALL);
  const low = lowness(at);
  const late = at < 780 ? 0.42 * smooth(clamp((540 - at) / 150)) : smooth(clamp((at - 1040) / (NIGHTFALL - 1040)));
  return look(DAY, LATE, late, [17, 17, 19], skyAt(at, 0.2), 0.24 * low ** 1.3);
}

/** The night's look, which starts pale and gets deep within an hour and a half. */
export function nightAt(minute: number): Tones {
  const at = Math.max(minute, NIGHTFALL);
  const deep = smooth(clamp((at - NIGHTFALL) / 95));
  return look(EARLY, NIGHT, deep, [244, 244, 245], skyAt(at, 1), 0.13 - 0.07 * deep);
}

/** `dark` is how far night has fallen: 0 and 1 at rest. */
export function tonesAt(minute: number, dark: number): Tones {
  if (dark <= 0) return dayAt(minute);
  if (dark >= 1) return nightAt(minute);
  return dark < 0.5 ? blendTones(dayAt(minute), BEFORE, dark * 2) : blendTones(AFTER, nightAt(minute), dark * 2 - 1);
}

/** Where the light comes from: the sun's own place, and for the moon the one it has on the slider, right of the middle. */
function shineAt(minute: number): { readonly x: number; readonly height: number; readonly strength: number } {
  const light = lightAt(minute);
  return light.body === "sun" ? light : { x: 0.55, height: 0.55 + light.height * 0.3, strength: light.strength * 0.8 };
}

const px = (value: number): string => `${Math.round(value * 10) / 10}px`;

/** How high a thing lies over the ground, how soft its shadow ends and how deep it is, and of how many it is made. */
interface Lift {
  readonly lift: number;
  readonly soft: number;
  readonly deep: number;
  readonly steps: number;
}
/** Three clear steps: a button lies on its card, a card lies on the page, and an open menu floats over both. */
export const LIFTS = {
  button: { lift: 3, soft: 1.15, deep: 1, steps: 2 },
  card: { lift: 13, soft: 1.8, deep: 0.7, steps: 4 },
  menu: { lift: 28, soft: 1.5, deep: 1.2, steps: 5 },
} as const satisfies Readonly<Record<string, Lift>>;

/** One soft shadow, away from the light: long when that is low, and close under the thing at noon. */
export function shadowAt(minute: number, dark: number, { lift, soft, deep: depth, steps }: Lift): string {
  const { x, height, strength } = shineAt(minute);
  const long = (1 - height) ** 1.3 * 3.2 * lift;
  const down = (0.35 + 0.65 * height) * lift;
  const deep = (0.24 - 0.11 * height) * (0.25 + 0.75 * strength) * (1 + 0.9 * dark) * depth;
  return Array.from({ length: steps }, (_, i) => {
    const share = ((i + 1) / steps) ** 1.7;
    const color: Color = dark > 0.5 ? [0, 0, 0] : [34, 24, 38];
    return `${px(-x * long * share)} ${px(down * share)} ${px(1 + lift * soft * share)} ${px(-lift * 0.16 * share)} ${cssOf(color, (deep * 1.5) / steps)}`;
  }).join(", ");
}

/** How far the lamps have come on. Each takes its own part of it. */
export const lampAt = (minute: number): number => clamp((minute - (NIGHTFALL + 1)) / 60);

/** How much of the disc is moon: it changes while it stands on the horizon. */
export const moonAt = (minute: number): number => smooth(clamp((minute - SUNSET + 8) / 30));

export function nameOf(minute: number): string {
  const names: readonly (readonly [until: number, name: string])[] = [[690, "Morning"], [810, "Noon"], [1020, "Afternoon"], [1140, "Evening"], [1230, "Dusk"]];
  return names.find(([until]) => minute < until)?.[1] ?? "Night";
}
export const clockOf = (minute: number): string => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(Math.floor(minute) % 60).padStart(2, "0")}`;
