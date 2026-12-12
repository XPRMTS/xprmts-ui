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
  quick: 320, // a small state change, a burn healing
  leave: 340, // a sheet going away
  base: 520, // a cut
  enter: 640, // a sheet arriving
  reveal: 900, // content coming into view
  ambient: 1800, // light changing in the room
} as const;

export const springs = {
  settle: defineSpring(360, 0.96), // a thing let go
  follow: defineSpring(380, 1), // a thing that tracks the pointer
  sheet: defineSpring(300, 1), // a panel
  glide: defineSpring(178, 1), // a long, slow travel
} as const satisfies Record<string, Spring>;

export type CurveName = keyof typeof curves;
