/**
 * A display treatment is a whole setting, not a face: two of them never differ by family alone. It also says how the small
 * line that belongs to a headline (a frame number, a take, a credit) is set, and on which side of it.
 */
export interface Display {
  readonly "font-display": string;
  readonly "display-size": string;
  readonly "display-leading": string;
  readonly "display-tracking": string;
  readonly "display-weight": string;
  readonly "display-width": string;
  readonly "display-case": string;
  readonly "display-figures": string;
  /** What is ruled behind the letters: a `background-image`. */
  readonly "display-cells": string;
  readonly "title-size": string;
  readonly "title-leading": string;
  readonly "title-tracking": string;
  readonly "index-font": string;
  readonly "index-size": string;
  readonly "index-tracking": string;
  /** A `writing-mode`. */
  readonly "index-mode": string;
  /** The mark in front of the line, as a `background`, and the room it needs, as a `padding`. */
  readonly "index-mark": string;
  readonly "index-room": string;
  /** Where the line sits, as a `grid-template` with the areas "index" and "display". */
  readonly "index-place": string;
}

const mono = `"xpui JetBrains Mono", "xpui JetBrains Mono Fallback", ui-monospace, monospace`;
const above = `"index" "display" / minmax(0, 1fr)`;
const faint = "color-mix(in srgb, currentColor 22%, transparent)";

/**
 * Sizes step by themselves with the nearest container, or with the screen where there is none, and leave room for a word
 * of about 12 letters on a 320px screen. They are all capitals, so the lines can sit closer than lowercase would let them.
 */
export const displays = {
  /** A stencilled crate, with the frame number running up the edge of the film beside it. */
  print: {
    "font-display": `"xpui Big Shoulders Stencil", "xpui Big Shoulders Stencil Fallback", sans-serif`,
    "display-size": "clamp(40px, 3px + 12.4cqi, 236px)",
    "display-leading": "0.9",
    "display-tracking": "0.015em",
    "display-weight": "800",
    "display-width": "100%",
    "display-case": "uppercase",
    "display-figures": "tabular-nums",
    "display-cells": "none",
    "title-size": "clamp(36px, 18px + 4.8cqi, 116px)",
    "title-leading": "0.92",
    "title-tracking": "0.02em",
    "index-font": mono,
    "index-size": "clamp(10px, 8px + 0.35cqi, 14px)",
    "index-tracking": "0.16em",
    "index-mode": "vertical-rl",
    // a registration mark: a ring and two hairlines
    "index-mark":
      "radial-gradient(circle, transparent 0.42em, currentColor 0.46em 0.54em, transparent 0.58em) 50% 0 / 1.8em 1.8em no-repeat, linear-gradient(currentColor 0 0) 50% 0 / 1px 1.8em no-repeat, linear-gradient(currentColor 0 0) 50% 0.9em / 1.8em 1px no-repeat",
    "index-room": "2.4em 0 0",
    "index-place": `"index display" / auto minmax(0, 1fr)`,
  },
  /** A film slate: one letter to a cell, under the sticks of the clapper. */
  slate: {
    "font-display": `"xpui Slate", "xpui JetBrains Mono Fallback", ui-monospace, monospace`,
    "display-size": "clamp(34px, 12px + 7.6cqi, 144px)",
    "display-leading": "1.16",
    "display-tracking": "0em",
    "display-weight": "800",
    "display-width": "100%",
    "display-case": "uppercase",
    "display-figures": "tabular-nums slashed-zero",
    "display-cells": `repeating-linear-gradient(90deg, ${faint} 0 1px, transparent 1px 1ch), repeating-linear-gradient(${faint} 0 1px, transparent 1px 1lh)`,
    "title-size": "clamp(26px, 14px + 3.2cqi, 72px)",
    "title-leading": "1.16",
    "title-tracking": "0em",
    "index-font": mono,
    "index-size": "clamp(11px, 9px + 0.4cqi, 15px)",
    "index-tracking": "0.12em",
    "index-mode": "horizontal-tb",
    "index-mark": "repeating-linear-gradient(-58deg, currentColor 0 1.1em, transparent calc(1.1em + 0.5px) 2.2em) 0 0 / 100% 1em no-repeat",
    "index-room": "1.7em 0 0.7em",
    "index-place": above,
  },
  /** The title card and billing block of a film poster: capitals as tall as they go, the names in small print under them. */
  credits: {
    "font-display": `"xpui League Gothic", "xpui League Gothic Fallback", sans-serif`,
    "display-size": "clamp(84px, 36px + 16cqi, 340px)",
    "display-leading": "0.84",
    "display-tracking": "0.005em",
    "display-weight": "400",
    "display-width": "75%",
    "display-case": "uppercase",
    "display-figures": "lining-nums",
    "display-cells": "none",
    "title-size": "clamp(56px, 30px + 7cqi, 176px)",
    "title-leading": "0.86",
    "title-tracking": "0.01em",
    "index-font": `"xpui League Gothic", "xpui League Gothic Fallback", sans-serif`,
    "index-size": "clamp(19px, 14px + 1.4cqi, 40px)",
    "index-tracking": "0.09em",
    "index-mode": "horizontal-tb",
    "index-mark": "none",
    "index-room": "0.5em 0 0",
    "index-place": `"display" "index" / minmax(0, 1fr)`,
  },
} as const satisfies Record<string, Display>;

export type DisplayName = keyof typeof displays;

/** How a site sets its own face: nothing added to it. Its sizes are the look's. */
export const plain = {
  "display-weight": "400",
  "display-width": "100%",
  "display-case": "none",
  "display-figures": "normal",
  "display-cells": "none",
  "index-size": "11px",
  "index-tracking": "0.18em",
  "index-mode": "horizontal-tb",
  "index-mark": "none",
  "index-room": "0",
  "index-place": above,
} as const satisfies Partial<Display>;

/**
 * A headline and its small line, in any order in the markup: `.xpui-display-set` around `.xpui-display` and
 * `.xpui-display-index`. `.xpui-display-title` beside `.xpui-display` gives the second size.
 */
export const displayCss = `.xpui-display-set {
  display: grid;
  grid-template: var(--xpui-index-place);
  align-items: start;
  column-gap: var(--xpui-space-3);
}
.xpui-display {
  grid-area: display;
  margin: 0;
  background: var(--xpui-display-cells);
  font-family: var(--xpui-font-display);
  font-size: var(--xpui-display-size);
  font-weight: var(--xpui-display-weight);
  font-stretch: var(--xpui-display-width);
  font-variant-numeric: var(--xpui-display-figures);
  font-synthesis: none;
  line-height: var(--xpui-display-leading);
  letter-spacing: var(--xpui-display-tracking);
  text-transform: var(--xpui-display-case);
  overflow-wrap: anywhere;
}
.xpui-display-title {
  font-size: var(--xpui-title-size);
  line-height: var(--xpui-title-leading);
  letter-spacing: var(--xpui-title-tracking);
}
.xpui-display-index {
  grid-area: index;
  margin: 0;
  padding: var(--xpui-index-room);
  background: var(--xpui-index-mark);
  font-family: var(--xpui-index-font);
  font-size: var(--xpui-index-size);
  font-stretch: var(--xpui-display-width);
  font-variant-numeric: tabular-nums;
  line-height: 1.8;
  letter-spacing: var(--xpui-index-tracking);
  text-transform: uppercase;
  writing-mode: var(--xpui-index-mode);
}
`;
