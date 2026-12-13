/** What runs inside a piece, in the visitor's browser. Every byte here ships with every piece. */
export { animateSpring, type SpringRun } from "./animate.ts";
export { everyFrame } from "./frames.ts";
export { isByKey, watchPage } from "./hand.ts";
export type { Motion } from "./motion.ts";
export { autoMount, createMount, type Mount, type Mounted, type MountOptions, type PieceContext } from "./mount.ts";
