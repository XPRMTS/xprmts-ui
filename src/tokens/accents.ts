import { alpha, onGround, type Hex } from "./color.ts";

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
  /** The fill of the one main thing in a view, which carries the accent as its slice, and the words on it. */
  readonly block: string;
  readonly "on-block": string;
  readonly lit: string;
  readonly focus: string;
  readonly "flame-core": string;
  readonly "flame-mid": string;
  readonly "flame-glow": string;
  readonly "spark-hot": string;
  readonly "spark-cold": string;
}

/** The light around a thing that is burning. Nothing glows at rest. */
export const glow = (hex: Hex): string => `0 0 40px -8px ${alpha(hex, 0.65)}`;

const white = "#ffffff";
const paleBlock = "#f4f5fa";
const warmCore = "#fff1df";

/** What differs from one accent to the next. The block is the deep tone that goes with it: the main button, the open page. */
interface Pair {
  readonly light: { readonly accent: Hex; readonly hover: Hex; readonly block: Hex };
  readonly dark: { readonly accent: Hex; readonly hover: Hex; readonly lit: Hex; readonly onAccent: Hex };
}

/** On a light ground the block is deep and its words are white. On a dark one it is near white and its words take the deep tone. */
const pair = ({ light, dark }: Pair) =>
  ({
    accent: onGround(light.accent, dark.accent),
    "accent-hover": onGround(light.hover, dark.hover),
    "on-accent": onGround(white, dark.onAccent),
    "on-accent-hover": onGround(white, dark.onAccent),
    "accent-edge": onGround(light.accent, dark.accent),
    "accent-glow": `0 0 40px -8px ${onGround(alpha(light.accent, 0.65), alpha(dark.accent, 0.65))}`,
    block: onGround(light.block, paleBlock),
    "on-block": onGround(white, light.block),
    lit: onGround(light.accent, dark.lit),
    focus: onGround(light.accent, dark.accent),
    "flame-core": warmCore,
    "flame-mid": alpha(dark.accent, 0.72),
    "flame-glow": alpha(light.accent, 0.42),
    "spark-hot": warmCore,
    "spark-cold": light.accent,
  }) satisfies Accent;

/** Each stands on its own and knows both grounds, so it can be laid over any look. */
export const accents = {
  "black-blue": pair({
    light: { accent: "#6241c7", hover: "#5434b3", block: "#190e3b" },
    dark: { accent: "#9982ff", hover: "#b09eff", lit: "#b5a6ff", onAccent: "#140927" },
  }),
  teal: pair({
    light: { accent: "#536d07", hover: "#475e06", block: "#192506" },
    dark: { accent: "#c1df54", hover: "#cce86b", lit: "#c8e66b", onAccent: "#151e02" },
  }),
  berry: pair({
    light: { accent: "#b13d13", hover: "#9d3412", block: "#350e04" },
    dark: { accent: "#ff875f", hover: "#ff9976", lit: "#ffa383", onAccent: "#300e04" },
  }),
  graphite: pair({
    light: { accent: "#5a5f70", hover: "#696e7d", block: "#15161b" },
    dark: { accent: "#9499aa", hover: "#9ea3b2", lit: "#abafbc", onAccent: "#0f1014" },
  }),
} as const satisfies Record<string, Accent>;

export type AccentName = keyof typeof accents;
