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
    light: { accent: "#2b45e8", hover: "#3b5ded", block: "#0c1138" },
    dark: { accent: "#5b74ff", hover: "#6984ff", lit: "#8fa2ff", onAccent: "#0a0e2c" },
  }),
  teal: pair({
    light: { accent: "#0b6b78", hover: "#317985", block: "#06242a" },
    dark: { accent: "#35b4c4", hover: "#53bcca", lit: "#6fc5d1", onAccent: "#04191d" },
  }),
  berry: pair({
    light: { accent: "#ce2327", hover: "#bc1d24", block: "#360a0c" },
    dark: { accent: "#ff6661", hover: "#ff8078", lit: "#ff968e", onAccent: "#280604" },
  }),
  graphite: pair({
    light: { accent: "#5a5f70", hover: "#696e7d", block: "#15161b" },
    dark: { accent: "#9499aa", hover: "#9ea3b2", lit: "#abafbc", onAccent: "#0f1014" },
  }),
} as const satisfies Record<string, Accent>;

export type AccentName = keyof typeof accents;
