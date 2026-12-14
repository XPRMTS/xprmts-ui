import { springCurve, springDuration } from "../core/spring.ts";
import { accents } from "./accents.ts";
import { caretCss } from "./caret.ts";
import { KNOWS_GROUNDS, onGround, onLight } from "./color.ts";
import { cornerCss } from "./corner.ts";
import { choicesCss } from "./choices.ts";
import { copiesCss } from "./copies.ts";
import { displayCss, displays } from "./displays.ts";
import { looks, type Look, type LookToken } from "./looks.ts";
import { curves, springs, times } from "./motion.ts";
import { openerCss } from "./opener.ts";
import { roundCss } from "./round.ts";
import { scrollPlaceCss } from "./scroll-place.ts";
import { sliceCss } from "./slice.ts";

type Tokens = Readonly<Record<string, string>>;

/** Tokens every look shares. */
const shared: Tokens = {
  "space-1": "4px",
  "space-2": "8px",
  "space-3": "16px",
  "space-4": "24px",
  "space-5": "40px",
  "space-6": "72px",
  "space-7": "120px",
  hit: "44px", // the smallest touch target
  hairline: "1px",
  "panel-edge": "1.34px", // round what opens over the page. Two pixels of a screen at 150%, where a hairline is one and breaks up in the corners
  "focus-offset": "3px",
  "gap-cut": "3px", // an open cut. It does not follow the spacing
  "label-leading": "1.4",
  "label-tracking": "0.18em",
  travel: "22px", // how far content moves as it comes into view
};

/** A panel with rows in it. Both follow the spacing, and stand with the looks so that they follow it wherever it is set. */
const inPanels: Tokens = {
  "panel-inset": "clamp(4px, calc(var(--xpui-space-2) * 3 / 4), 8px)", // between its edge and the rows, the same on all four sides: 6px
  row: "max(32px, calc(24px + var(--xpui-space-3)))", // 40px
};
/** Where there is no mouse, a row is never lower than a finger needs. */
const FINGER = "not ((hover: hover) and (pointer: fine))";
const byFinger: Tokens = { row: "max(var(--xpui-hit), calc(24px + var(--xpui-space-3)))" };

/** Near zero, not zero: `transitionend` and `animationend` still fire, so code that waits for them still runs. */
const STILL = "0.01ms";

function motionTokens(still: boolean): Tokens {
  // a piece multiplies a distance or a duration by this to drop it under reduced motion
  const tokens: Record<string, string> = { motion: still ? "0" : "1" };
  for (const [name, ms] of Object.entries(times)) tokens[`time-${name}`] = still ? STILL : `${ms}ms`;
  for (const [name, spring] of Object.entries(springs)) {
    tokens[`spring-${name}-duration`] = still ? STILL : `${Math.round(springDuration(spring) * 1000)}ms`;
    if (!still) tokens[`spring-${name}`] = springCurve(spring);
  }
  if (!still) for (const [name, points] of Object.entries(curves)) tokens[`ease-${name}`] = `cubic-bezier(${points.join(", ")})`;
  return tokens;
}

/** One rule, and a second for the tokens that differ by ground. */
function block(selector: string, tokens: Tokens, indent = ""): string {
  const write = (lines: [string, string][], indent: string): string =>
    lines.length === 0 ? "" : `${indent}${selector} {\n${lines.map(([name, value]) => `${indent}  --xpui-${name}: ${value};\n`).join("")}${indent}}\n`;
  const byGround = ([, value]: [string, string]): boolean => value.includes("light-dark(");
  const all = Object.entries(tokens);
  const grounds = write(all.filter(byGround), `${indent}  `);
  return write(all.filter((token) => !byGround(token)), indent) + (grounds && `${indent}${KNOWS_GROUNDS} {\n${grounds}${indent}}\n`);
}

const media = (query: string, body: string): string => (body === "" ? "" : `@media ${query} {\n${body}}\n`);

/** The entries of `tokens` that are not already what `base` says. */
const differences = (tokens: Tokens, base: Tokens): Tokens =>
  Object.fromEntries(Object.entries(tokens).filter(([name, value]) => base[name] !== value));

/**
 * The library's look is written for :root and for every element that names a look. The second half is what lets looks
 * nest: an element that says "studio" inside one that says "tetraxp" starts again from the library, so the only lines
 * a look needs are its own differences.
 */
const EVERY_LOOK = ":root, [data-xpui-look]";

/** What an older browser still gets, in its light value: without the focus ring nobody could tell where the keyboard is, and without `lit` a link has no line. */
const KEPT = ["focus", "line", "edge", "lit"] as const;

const otherLooks = (): [string, Look][] => Object.entries<Look>(looks).filter(([name]) => name !== "library");

function lookBlocks(): string {
  const base = looks.library.tokens;
  return [
    block(EVERY_LOOK, Object.fromEntries(KEPT.map((name) => [name, onLight(base[name])]))),
    block(EVERY_LOOK, { ...base }),
    // the sites are dark whatever the page is, and an accent laid over one has to know
    ...otherLooks().map(([name, look]) =>
      block(`[data-xpui-look="${name}"]`, differences({ ...look.tokens }, { ...base })).replace("{\n", "{\n  color-scheme: dark;\n"),
    ),
  ].join("\n");
}

/** A screen's overrides. A look without one of its own has to restate its value, or the library's would reach it. */
function screenBlocks(screen: "phone" | "wide" | "contrast"): string {
  const library: Partial<Record<LookToken, string>> = (looks.library as Look)[screen] ?? {};
  const blocks = otherLooks().map(([name, look]) => {
    const own = look[screen] ?? {};
    const touched = [...new Set([...Object.keys(library), ...Object.keys(own)])] as LookToken[];
    const tokens = Object.fromEntries(touched.map((token) => [token, own[token] ?? look.tokens[token]]));
    return block(`[data-xpui-look="${name}"]`, differences(tokens, library), "  ");
  });
  return block(EVERY_LOOK, library, "  ") + blocks.join("");
}

/** Says which ground a thing stands on. Without it the page's own `color-scheme` counts, and without that the ground is light. */
const GROUNDS = `[data-xpui-ground="light"] {
  color-scheme: light;
}
[data-xpui-ground="dark"] {
  color-scheme: dark;
}
/* words inherit a colour that is already worked out, so a ground has to say it again. Anything that names its own wins */
:where([data-xpui-ground], [data-xpui-look]) {
  color: var(--xpui-bone);
}
`;

/**
 * A colour that a script works out, with one value for each ground: the script sets the two halves on an element that has
 * the attribute, and the stylesheet uses `--xpui-pair` there or anywhere inside it. Each element that has it makes its own.
 */
const PAIR = `${KNOWS_GROUNDS} {
  [data-xpui-pair] {
    --xpui-pair: ${onGround("var(--xpui-pair-light)", "var(--xpui-pair-dark)")};
  }
}
`;

/** `hidden` hides a piece whatever its own `display` is. "until-found" is left to the browser, which needs it to be there. */
const HIDDEN = `:is([class^="xpui-"], [class*=" xpui-"])[hidden]:not([hidden="until-found"]) {
  display: none;
}
`;

/** What got the focus by hand shows no ring: hand.ts says when. Every look inside sets its own width, so it is said there as well. */
const BY_HAND = block("[data-xpui-hand], [data-xpui-hand] [data-xpui-look]", { "focus-width": "0px" });

const choiceBlocks = (attribute: string, choices: Readonly<Record<string, object>>): string =>
  Object.entries(choices)
    .map(([name, tokens]) => block(`[data-xpui-${attribute}="${name}"]`, { ...tokens }))
    .join("\n");

/**
 * The token stylesheet. Every selector weighs the same, so order decides: the look first, with what it changes on
 * a screen, then the accent and the display treatment, which is why both can be laid over any look on the same element.
 */
export function tokensCss(): string {
  return [
    block(":root", { ...shared, ...motionTokens(false) }),
    block(EVERY_LOOK, inPanels),
    media(FINGER, block(EVERY_LOOK, byFinger, "  ")),
    lookBlocks(),
    media("(max-width: 767.98px)", screenBlocks("phone")),
    media("(min-width: 1800px)", screenBlocks("wide")),
    media("(prefers-contrast: more)", screenBlocks("contrast")),
    GROUNDS,
    PAIR,
    choiceBlocks("accent", accents),
    choiceBlocks("display", displays),
    media("(prefers-reduced-motion: reduce)", block(":root:where(:not(.moving))", motionTokens(true), "  ")),
    block(`html.still, [data-xpui-motion="reduced"]`, motionTokens(true)),
    displayCss,
    cornerCss,
    roundCss,
    scrollPlaceCss,
    sliceCss,
    openerCss,
    choicesCss,
    copiesCss,
    caretCss,
    BY_HAND,
    HIDDEN,
  ].join("\n");
}
