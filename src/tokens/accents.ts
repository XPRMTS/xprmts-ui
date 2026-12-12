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

const bone = "#f6f3ee";
const ink = "#0a0a0b";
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

const blackBlue = pair({
  light: { accent: "#2b45e8", hover: "#3b5ded", block: "#0c1138" },
  dark: { accent: "#5b74ff", hover: "#6984ff", lit: "#8fa2ff", onAccent: "#0a0e2c" },
});

/** The first three accents were drawn for a dark ground only. There they stay as they were; on a light one they are the black blue. */
const onDarkOnly = (dark: Record<"accent" | "accent-hover" | "on-accent" | "accent-edge" | "lit", Hex> & Pick<Accent, "flame-mid" | "flame-glow" | "spark-cold">, glowing: Hex): Accent => ({
  accent: onGround("#2b45e8", dark.accent),
  "accent-hover": onGround("#3b5ded", dark["accent-hover"]),
  "on-accent": onGround(white, dark["on-accent"]),
  "on-accent-hover": onGround(white, dark["on-accent"]),
  "accent-edge": onGround("#2b45e8", dark["accent-edge"]),
  "accent-glow": glow(glowing),
  block: blackBlue.block,
  "on-block": blackBlue["on-block"],
  lit: onGround("#2b45e8", dark.lit),
  focus: onGround("#2b45e8", dark.lit),
  "flame-core": warmCore,
  "flame-mid": dark["flame-mid"],
  "flame-glow": dark["flame-glow"],
  "spark-hot": warmCore,
  "spark-cold": dark["spark-cold"],
});

/** Each stands on its own and knows both grounds, so it can be laid over any look. The first four are the ones on offer. */
export const accents = {
  "black-blue": blackBlue,
  teal: pair({
    light: { accent: "#0b6b78", hover: "#317985", block: "#06242a" },
    dark: { accent: "#35b4c4", hover: "#53bcca", lit: "#6fc5d1", onAccent: "#04191d" },
  }),
  berry: pair({
    light: { accent: "#b0234f", hover: "#bb405f", block: "#330a19" },
    dark: { accent: "#f76d92", hover: "#fa7d9c", lit: "#fd90a9", onAccent: "#24050f" },
  }),
  graphite: pair({
    light: { accent: "#5a5f70", hover: "#696e7d", block: "#15161b" },
    dark: { accent: "#9499aa", hover: "#9ea3b2", lit: "#abafbc", onAccent: "#0f1014" },
  }),
  midnight: onDarkOnly(
    {
      accent: "#16204a",
      "accent-hover": "#1f2d66",
      "on-accent": bone,
      "accent-edge": "#5f74c8",
      lit: "#a9bcff",
      "flame-mid": alpha("#8ea2ff", 0.72),
      "flame-glow": alpha("#3350e6", 0.42),
      "spark-cold": "#4460f0",
    },
    "#4460f0",
  ),
  ultramarine: onDarkOnly(
    {
      accent: "#3350e6",
      "accent-hover": "#2a44cc",
      "on-accent": bone,
      "accent-edge": "#5c75f5",
      lit: "#8ea2ff",
      "flame-mid": alpha("#6b82ff", 0.78),
      "flame-glow": alpha("#3350e6", 0.5),
      "spark-cold": "#3350e6",
    },
    "#3350e6",
  ),
  moonlight: onDarkOnly(
    {
      accent: "#a9bcff",
      "accent-hover": "#c3d0ff",
      "on-accent": ink,
      "accent-edge": "#a9bcff",
      lit: "#a9bcff",
      "flame-mid": alpha("#c3d0ff", 0.75),
      "flame-glow": alpha("#8ea2ff", 0.36),
      "spark-cold": "#8ea2ff",
    },
    "#a9bcff",
  ),
} as const satisfies Record<string, Accent>;

export type AccentName = keyof typeof accents;
