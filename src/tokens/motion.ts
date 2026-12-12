import { defineSpring, type Spring } from "../core/spring.ts";

/**
 * The five curves. Four arrive: a fast start and a long, soft end. `leave` is the only one that speeds up, because
 * leaving should be quicker than arriving.
 */
export const curves = {
  cine: [0.2, 0.7, 0.1, 1],
  out: [0.2, 0.8, 0.2, 1],
  expo: [0.16, 1, 0.3, 1],
  leave: [0.55, 0, 0.75, 0.2],
  morph: [0.65, 0, 0.35, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

/** Milliseconds. */
export const times = {
  micro: 200, // a press, a hover
  press: 90, // going down under a finger, and a word on its way out
  tint: 160, // one colour giving way to another
  light: 420, // the light of a press going out
  spread: 500, // and spreading, while it is held
  quick: 320, // a small state change, a burn healing
  leave: 340, // a sheet going away
  base: 520, // a cut
  enter: 640, // a sheet arriving
  reveal: 900, // content coming into view
  ambient: 1800, // light changing in the room
} as const;

export const springs = {
  touch: defineSpring(1024, 1), // what parts and closes under a finger
  track: defineSpring(1296, 1), // what follows one
  turn: defineSpring(676, 1), // one thing giving way to another
  share: defineSpring(81, 1), // a slice growing with the work
  breathe: defineSpring(49, 1), // waiting, with no known length
  settle: defineSpring(360, 0.96), // a thing let go
  follow: defineSpring(380, 1), // a thing that tracks the pointer
  sheet: defineSpring(300, 1), // a panel
  glide: defineSpring(178, 1), // a long, slow travel
} as const satisfies Record<string, Spring>;

export type CurveName = keyof typeof curves;
