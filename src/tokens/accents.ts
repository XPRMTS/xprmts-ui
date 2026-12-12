import { alpha, type Hex } from "./color.ts";

/**
 * Everything the one lit thing in a view needs. `accent` is a fill, `lit` is text on the ground, `accent-edge` is the
 * hairline that keeps a dark fill visible against a dark ground. The flame runs from `flame-core` (the hottest line)
 * out to `flame-glow`; a spark is born `spark-hot` and dies `spark-cold`.
 */
export interface Accent {
  readonly accent: string;
  readonly "accent-hover": string;
  readonly "on-accent": string;
  readonly "on-accent-hover": string;
  readonly "accent-edge": string;
  readonly "accent-glow": string;
  readonly lit: string;
  readonly focus: string;
  readonly "flame-core": string;
  readonly "flame-mid": string;
  readonly "flame-glow": string;
  readonly "spark-hot": string;
  readonly "spark-cold": string;
}

/** The light around a thing that is lit or burning. Nothing else in the library glows. */
export const glow = (hex: Hex): string => `0 0 40px -8px ${alpha(hex, 0.65)}`;

const bone = "#f6f3ee";
const ink = "#0a0a0b";
const warmCore = "#fff1df";

/** The three black-blue treatments. Each stands on its own, so it can be laid over any look. */
export const accents = {
  midnight: {
    accent: "#16204a",
    "accent-hover": "#1f2d66",
    "on-accent": bone,
    "on-accent-hover": bone,
    "accent-edge": "#5f74c8",
    "accent-glow": glow("#4460f0"),
    lit: "#a9bcff",
    focus: "#a9bcff",
    "flame-core": warmCore,
    "flame-mid": alpha("#8ea2ff", 0.72),
    "flame-glow": alpha("#3350e6", 0.42),
    "spark-hot": warmCore,
    "spark-cold": "#4460f0",
  },
  ultramarine: {
    accent: "#3350e6",
    "accent-hover": "#2a44cc",
    "on-accent": bone,
    "on-accent-hover": bone,
    "accent-edge": "#5c75f5",
    "accent-glow": glow("#3350e6"),
    lit: "#8ea2ff",
    focus: "#8ea2ff",
    "flame-core": warmCore,
    "flame-mid": alpha("#6b82ff", 0.78),
    "flame-glow": alpha("#3350e6", 0.5),
    "spark-hot": warmCore,
    "spark-cold": "#3350e6",
  },
  moonlight: {
    accent: "#a9bcff",
    "accent-hover": "#c3d0ff",
    "on-accent": ink,
    "on-accent-hover": ink,
    "accent-edge": "#a9bcff",
    "accent-glow": glow("#a9bcff"),
    lit: "#a9bcff",
    focus: "#a9bcff",
    "flame-core": warmCore,
    "flame-mid": alpha("#c3d0ff", 0.75),
    "flame-glow": alpha("#8ea2ff", 0.36),
    "spark-hot": warmCore,
    "spark-cold": "#8ea2ff",
  },
} as const satisfies Record<string, Accent>;

export type AccentName = keyof typeof accents;
