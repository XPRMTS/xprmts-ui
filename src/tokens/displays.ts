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
  /** What the weight gains where the headline is small: all of it up to 40px, nothing from 56px, evenly in between. */
  readonly "display-weight-gain": string;
  readonly "display-width": string;
  readonly "display-case": string;
  readonly "display-figures": string;
  readonly "title-size": string;
  readonly "title-leading": string;
  readonly "title-tracking": string;
  readonly "title-weight": string;
  readonly "index-font": string;
  readonly "index-size": string;
  readonly "index-tracking": string;
  readonly "index-case": string;
  readonly "index-color": string;
  /** A `writing-mode`. */
  readonly "index-mode": string;
  /** The mark in front of the line, as a `background`, and the room it needs, as a `padding`. */
  readonly "index-mark": string;
  readonly "index-room": string;
  /** Where the line sits, as a `grid-template` with the areas "index" and "display". */
  readonly "index-place": string;
}

export const sans = `"xpui Inter", "xpui Inter Fallback", system-ui, sans-serif`;
export const mono = `"xpui JetBrains Mono", "xpui JetBrains Mono Fallback", ui-monospace, monospace`;
const above = `"index" "display" / minmax(0, 1fr)`;

/**
 * Sizes step by themselves with the nearest container, or with the screen where there is none, and leave room for a word
 * of about 12 letters on a 320px screen. `credits` and `print` are all capitals, so their lines can sit closer than lowercase
 * would let them. Their two faces have no figures of one width: a number that runs is set in `font-sans` or `font-mono`.
 */
export const displays = {
  /** The library's own: the sans of everything else, lighter and closer as it grows. It says what is here and steps back. */
  plain: {
    "font-display": sans,
    "display-size": "clamp(30px, 22px + 3cqi, 68px)",
    "display-leading": "1.08",
    // as close as two t's allow: Inter sets them 0.041em apart, and half a pixel of that stays. -0.029em at 40px, -0.034em at 68px
    "display-tracking": "calc(0.5px - 0.041em)",
    "display-weight": "460",
    "display-weight-gain": "40",
    "display-width": "100%",
    "display-case": "none",
    "display-figures": "normal",
    "title-size": "clamp(22px, 18px + 1.2cqi, 36px)",
    "title-leading": "1.16",
    "title-tracking": "-0.02em",
    "title-weight": "540",
    "index-font": sans,
    "index-size": "14px",
    "index-tracking": "-0.01em",
    "index-case": "none",
    "index-color": "var(--xpui-bone-2)",
    "index-mode": "horizontal-tb",
    "index-mark": "none",
    "index-room": "0 0 0.4em",
    "index-place": above,
  },
  /** A stencilled crate, with the frame number running up the edge of the film beside it. */
  print: {
    "font-display": `"xpui Big Shoulders Stencil", "xpui Big Shoulders Stencil Fallback", sans-serif`,
    "display-size": "clamp(36px, 13cqi - 4px, 236px)",
    "display-leading": "0.9",
    "display-tracking": "0.015em",
    "display-weight": "800",
    "display-weight-gain": "0",
    "display-width": "100%",
    "display-case": "uppercase",
    "display-figures": "normal",
    "title-size": "clamp(36px, 18px + 4.8cqi, 116px)",
    "title-leading": "0.92",
    "title-tracking": "0.02em",
    "title-weight": "800",
    "index-font": mono,
    "index-size": "clamp(10px, 8px + 0.35cqi, 14px)",
    "index-tracking": "0.16em",
    "index-case": "uppercase",
    "index-color": "currentColor",
    "index-mode": "vertical-rl",
    // a registration mark: a ring and two hairlines
    "index-mark":
      "radial-gradient(circle, transparent 0.42em, currentColor 0.46em 0.54em, transparent 0.58em) 50% 0 / 1.8em 1.8em no-repeat, linear-gradient(currentColor 0 0) 50% 0 / 1px 1.8em no-repeat, linear-gradient(currentColor 0 0) 50% 0.9em / 1.8em 1px no-repeat",
    "index-room": "2.4em 0 0",
    "index-place": `"index display" / auto minmax(0, 1fr)`,
  },
  /** The title card and billing block of a film poster: capitals as tall as they go, the names in small print under them. */
  credits: {
    "font-display": `"xpui League Gothic", "xpui League Gothic Fallback", sans-serif`,
    "display-size": "clamp(84px, 36px + 16cqi, 340px)",
    "display-leading": "0.84",
    "display-tracking": "0.005em",
    "display-weight": "400",
    "display-weight-gain": "0",
    "display-width": "75%",
    "display-case": "uppercase",
    "display-figures": "normal",
    "title-size": "clamp(56px, 30px + 7cqi, 176px)",
    "title-leading": "0.86",
    "title-tracking": "0.01em",
    "title-weight": "400",
    "index-font": `"xpui League Gothic", "xpui League Gothic Fallback", sans-serif`,
    "index-size": "clamp(19px, 14px + 1.4cqi, 40px)",
    "index-tracking": "0.09em",
    "index-case": "uppercase",
    "index-color": "currentColor",
    "index-mode": "horizontal-tb",
    "index-mark": "none",
    "index-room": "0.5em 0 0",
    "index-place": `"display" "index" / minmax(0, 1fr)`,
  },
} as const satisfies Record<string, Display>;

export type DisplayName = keyof typeof displays;

/** How a site sets its own face: nothing added to it. Its sizes are the look's. */
export const siteHeadline = {
  "display-weight": "400",
  "display-weight-gain": "0",
  "title-weight": "400",
  "display-width": "100%",
  "display-case": "none",
  "display-figures": "normal",
  "index-size": "11px",
  "index-tracking": "0.18em",
  "index-case": "uppercase",
  "index-color": "currentColor",
  "index-mode": "horizontal-tb",
  "index-mark": "none",
  "index-room": "0",
  "index-place": above,
} as const satisfies Partial<Display>;

/**
 * A headline and its small line, in any order in the markup: `.xpui-display-set` around `.xpui-display` and one
 * `.xpui-display-index`, which may hold several lines. `.xpui-display-title` beside `.xpui-display` gives the second size.
 */
export const displayCss = `.xpui-display-set {
  display: grid;
  grid-template: var(--xpui-index-place);
  align-items: start;
}
.xpui-display-set:has(> .xpui-display-index) {
  column-gap: var(--xpui-space-3);
}
.xpui-display-set > .xpui-display {
  grid-area: display;
}
.xpui-display-set > .xpui-display-index {
  grid-area: index;
}
.xpui-display {
  margin: 0;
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
  text-wrap: balance;
}
/* tan(atan2()) is a length as a number. A browser that cannot do it here sets every size in the lighter weight */
@supports (font-weight: calc(400 + tan(atan2(1cqi, 1px)))) {
  .xpui-display {
    font-weight: calc(var(--xpui-display-weight) + var(--xpui-display-weight-gain) * clamp(0, (56 - tan(atan2(var(--xpui-display-size), 1px))) / 16, 1));
  }
}
.xpui-display-title {
  font-size: var(--xpui-title-size);
  line-height: var(--xpui-title-leading);
  font-weight: var(--xpui-title-weight);
  letter-spacing: var(--xpui-title-tracking);
}
.xpui-display-index {
  margin: 0;
  padding: var(--xpui-index-room);
  background: var(--xpui-index-mark);
  color: var(--xpui-index-color);
  font-family: var(--xpui-index-font);
  font-size: var(--xpui-index-size);
  font-weight: 400;
  font-stretch: var(--xpui-display-width);
  font-variant-numeric: var(--xpui-display-figures);
  font-synthesis: none;
  line-height: 1.8;
  letter-spacing: var(--xpui-index-tracking);
  text-transform: var(--xpui-index-case);
  writing-mode: var(--xpui-index-mode);
}
`;
