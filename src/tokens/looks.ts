import { accents, glow, type Accent } from "./accents.ts";
import { alpha, onGround, type Hex } from "./color.ts";
import { displays, mono, sans, siteHeadline, type Display } from "./displays.ts";

export interface Neutrals {
  readonly ground: string;
  readonly surface: string;
  readonly "surface-2": string;
  /** Text, then quieter text. All three pass 4.5:1 on the ground and both surfaces. */
  readonly bone: string;
  readonly "bone-2": string;
  readonly "bone-3": string;
  /** Hairlines that only divide. */
  readonly line: string;
  readonly "line-2": string;
  /** The hairline of a control: the only neutral line that passes 3:1. */
  readonly edge: string;
  /** A slice that is waiting: one of many thin ones, a wide one, or one that carries a name. */
  readonly blade: string;
  readonly "blade-wide": string;
  readonly "blade-named": string;
  /** A quiet thing that has something open, such as the button of a menu: one step further than `surface-2`. Full ink on it. */
  readonly "blade-open": string;
  /** Where a thing stands: it is done, it needs you, it has not begun. */
  readonly done: string;
  readonly trouble: string;
  readonly unbegun: string;
}

export interface Type {
  readonly "font-sans": string;
  readonly "font-mono": string;
  readonly "body-size": string;
  readonly "body-leading": string;
  readonly "label-size": string;
  readonly "label-weight": string;
  /** The words on a control. */
  readonly "control-size": string;
  readonly "control-weight": string;
  readonly "control-tracking": string;
}

export interface Shape {
  readonly radius: string;
  /** The corner at a cut. It stays when someone changes the corner. */
  readonly "radius-cut": string;
  /** A card, whose corner follows the shared one: 20px at 12, and square at 0. */
  readonly "radius-card": string;
  /** A panel that opens, and a list in it: 14px at 12, square at 0, and never rounder than 22px. */
  readonly "radius-panel": string;
  /** What lies inside such a panel, `--xpui-panel-inset` from its edge: the row that is pointed at. */
  readonly "radius-row": string;
  /** Only for a box set flush inside a box that already has the corner. */
  readonly "radius-nested": string;
  /** The one shadow there is, under a thing that floats over the page while it is open. Nothing that lies on the page has one. */
  readonly "shadow-float": string;
  readonly "focus-width": string;
  /** How strong the film grain piece is on this look, 0.02 to 0.08: it never goes above, so text stays above 4.5:1. */
  readonly "grain-opacity": string;
  /** `none` holds the film grain piece still, as in the studio. Any other value lets it move at 12 frames a second: the piece does not read it further. */
  readonly "grain-motion": string;
}

export type LookTokens = Neutrals & Accent & Display & Type & Shape;
export type LookToken = keyof LookTokens;

export interface Look {
  readonly title: string;
  readonly tokens: LookTokens;
  /** What changes under 768px, from 1800px, and for someone who asks for more contrast. */
  readonly phone?: Partial<LookTokens>;
  readonly wide?: Partial<LookTokens>;
  readonly contrast?: Partial<LookTokens>;
}

interface Strengths {
  readonly bone2: number;
  readonly bone3: number;
  readonly line2: number;
}

/** What the three sites never had, in their own colours: all three have a dark ground. */
const slices = (ground: Hex, bone: Hex) => ({
  block: bone,
  "on-block": ground,
  blade: alpha(bone, 0.36),
  "blade-wide": alpha(bone, 0.36),
  "blade-named": "#222226",
  "blade-open": "#2c2c31",
  done: "#4fd39a",
  trouble: "#f5a742",
  unbegun: alpha(bone, 0.5),
});

function neutrals(ground: Hex, surface: Hex, surface2: Hex, bone: Hex, at: Strengths): Omit<Neutrals, "blade" | "blade-wide" | "blade-named" | "blade-open" | "done" | "trouble" | "unbegun"> {
  return {
    ground,
    surface,
    "surface-2": surface2,
    bone,
    "bone-2": alpha(bone, at.bone2),
    "bone-3": alpha(bone, at.bone3),
    line: alpha(bone, 0.1),
    "line-2": alpha(bone, at.line2),
    edge: alpha(bone, 0.4),
  };
}

/** Kept word for word, because test/fixtures/site-looks.json pins the sites' tokens. The film grain piece reads one thing from it: whether it says `none`. */
const GRAIN = "xpui-grain 1.2s steps(6) infinite";

const FLOATING = "0 16px 40px";
const NIGHT = alpha("#000000", 0.5);

const light = "#111113";
const dark = "#f4f4f5";

type Unheaded = Omit<LookTokens, keyof Display>;

/** The library's own look, Slice, on both grounds, without its headline. */
const unheaded: Unheaded = {
  ground: onGround("#f8f8f8", "#0d0d0e"),
  surface: onGround("#ffffff", "#1a1a1c"),
  "surface-2": onGround("#e9e9ec", "#28282b"),
  bone: onGround(light, dark),
  "bone-2": onGround("#5b5b63", "#a3a3ab"),
  "bone-3": onGround("#5b5b63", "#a3a3ab"),
  line: onGround(alpha(light, 0.12), alpha("#ffffff", 0.11)),
  "line-2": onGround(alpha(light, 0.2), alpha("#ffffff", 0.2)),
  edge: onGround(alpha(light, 0.52), alpha("#ffffff", 0.45)),
  blade: onGround("#b4b4bc", "#52525a"),
  "blade-wide": onGround("#bfbfc7", "#52525a"),
  "blade-named": onGround("#e7e7eb", "#242427"),
  "blade-open": onGround("#d6d6dc", "#3a3a40"),
  done: onGround("#0a7a4b", "#4fd39a"),
  trouble: onGround("#b35900", "#f5a742"),
  unbegun: onGround("#8b90a0", "#7d818e"),
  ...accents["black-blue"],
  "font-sans": sans,
  "font-mono": mono,
  "body-size": "16px",
  "body-leading": "1.6",
  "label-size": "11px",
  "label-weight": "500",
  "control-size": "14px",
  "control-weight": "540",
  "control-tracking": "-0.01em",
  radius: "12px",
  "radius-nested": "max(0px, calc(var(--xpui-radius) - var(--xpui-hairline)))",
  "radius-cut": "2px",
  "radius-card": "calc(var(--xpui-radius) * 5 / 3)",
  "radius-panel": "min(calc(var(--xpui-radius) * 7 / 6), 22px)",
  "radius-row": "max(0px, calc(var(--xpui-radius-panel) - var(--xpui-panel-inset)))",
  "shadow-float": `${FLOATING} ${onGround(alpha("#0c1138", 0.12), NIGHT)}`,
  "focus-width": "2px",
  "grain-opacity": "0.05",
  "grain-motion": GRAIN,
};

/** Every other look is a set of differences from this one. */
const library: LookTokens = { ...unheaded, ...displays.plain };

/**
 * The sites share the library's plain values and none of its look: their corner and their controls are their own. Each has
 * to say all of its own headline: none of it comes from here.
 */
const site = {
  ...unheaded,
  "control-size": "15px",
  "control-weight": "500",
  "control-tracking": "0em",
  radius: "3px",
  "shadow-float": `${FLOATING} ${NIGHT}`,
} satisfies Unheaded;

/** The fire of the two XPRMTS sites: the burn as the studio draws it today. */
const signalFlame = {
  "flame-core": "#fff1df",
  "flame-mid": alpha("#ffa06e", 0.7),
  "flame-glow": alpha("#e63946", 0.32),
  "spark-hot": "#fff06e",
  "spark-cold": "#ff9600",
} as const;

/**
 * The two XPRMTS sites set the same Inter and JetBrains Mono that the library ships. The page's own copy comes first. Ours
 * is fetched where a page has none, and also for a sign that the page's copy lacks, such as № or →, even though ours is a
 * Latin subset and lacks most of them too.
 */
const inter = `"Inter", "xpui Inter", "xpui Inter Fallback"`;
const jetbrainsMono = `"JetBrains Mono", "xpui JetBrains Mono", "xpui JetBrains Mono Fallback"`;

const xprmts: LookTokens = {
  ...site,
  ...neutrals("#0a0a0b", "#111113", "#18181b", "#f6f3ee", { bone2: 0.72, bone3: 0.48, line2: 0.22 }),
  ...slices("#0a0a0b", "#f6f3ee"),
  ...siteHeadline,
  "font-display": `"Instrument Serif", "Instrument Serif Fallback", Canela, Georgia, serif`,
  ...signalFlame,
  accent: "#e63946",
  "accent-hover": "#ee4855",
  "on-accent": "#0a0a0b",
  "on-accent-hover": "#0a0a0b",
  "accent-edge": "#e63946",
  "accent-glow": glow("#e63946"),
  lit: "#e63946",
  focus: "#e63946",
  "font-sans": `${inter}, -apple-system, BlinkMacSystemFont, "Helvetica Neue", "Segoe UI", Arial, sans-serif`,
  "font-mono": `${jetbrainsMono}, "Söhne Mono", Menlo, monospace`,
  "index-font": `${jetbrainsMono}, "Söhne Mono", Menlo, monospace`,
  "display-size": "clamp(56px, 9vw, 144px)",
  "display-leading": "0.93",
  "display-tracking": "-0.028em",
  "title-size": "clamp(40px, 5vw, 72px)",
  "title-leading": "1.05",
  "title-tracking": "-0.015em",
  "body-size": "15px",
  "body-leading": "1.55",
  "grain-opacity": "0.06",
};

const studio: LookTokens = {
  ...site,
  ...neutrals("#0a0a0b", "#111113", "#18181b", "#f6f3ee", { bone2: 0.7, bone3: 0.58, line2: 0.2 }),
  ...slices("#0a0a0b", "#f6f3ee"),
  ...siteHeadline,
  "font-display": `"Instrument Serif", "Instrument Serif Fallback", Georgia, serif`,
  ...signalFlame,
  accent: "#c8202f",
  "accent-hover": "#a91a27",
  "on-accent": "#ffffff",
  "on-accent-hover": "#ffffff",
  "accent-edge": "#c8202f",
  "accent-glow": glow("#e63946"),
  lit: "#e63946",
  focus: "#e63946",
  "font-sans": `${inter}, -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif`,
  "font-mono": `${jetbrainsMono}, Menlo, monospace`,
  "index-font": `${jetbrainsMono}, Menlo, monospace`,
  "display-size": "clamp(54px, 8.2vw, 148px)",
  "display-leading": "0.92",
  "display-tracking": "-0.02em",
  "title-size": "clamp(40px, 5.2vw, 88px)",
  "title-leading": "0.98",
  "title-tracking": "-0.015em",
  "grain-opacity": "0.045",
  "grain-motion": "none",
};

const ember = "#ff5a1f";

const tetraxp: LookTokens = {
  ...site,
  ...neutrals("#08080a", "#0f0f12", "#18181b", "#ece6da", { bone2: 0.64, bone3: 0.52, line2: 0.2 }),
  ...slices("#08080a", "#ece6da"),
  // the page's own font variable where there is one, the plain family name everywhere else
  ...siteHeadline,
  "font-display": `var(--font-bodoni, "Bodoni Moda"), "Bodoni Fallback L", "Bodoni Fallback N", "Didot", "Bodoni 72", serif`,
  accent: ember,
  "accent-hover": "#ece6da",
  "on-accent": "#08080a",
  "on-accent-hover": "#08080a",
  "accent-edge": ember,
  "accent-glow": glow(ember),
  lit: ember,
  focus: ember,
  // the white-hot seam of the site's own title-card burn: vec3(1, 0.82, 0.55) in its shader
  "flame-core": "#ffd18c",
  "flame-mid": alpha(ember, 0.7),
  "flame-glow": alpha(ember, 0.32),
  "spark-hot": "#ff9650", // the glow of the same card's spark
  "spark-cold": ember,
  "font-sans": `var(--font-geist, "Geist"), ui-sans-serif, system-ui, sans-serif`,
  "font-mono": `var(--font-geist-mono, "Geist Mono"), ui-monospace, "SFMono-Regular", monospace`,
  "index-font": `var(--font-geist-mono, "Geist Mono"), ui-monospace, "SFMono-Regular", monospace`,
  "display-size": "clamp(3rem, 8vw, 7.5rem)",
  "display-leading": "0.95",
  "display-tracking": "-0.02em",
  "title-size": "clamp(2.4rem, 5.5vw, 5rem)",
  "title-leading": "0.95",
  "title-tracking": "-0.02em",
  "label-size": "10.5px",
  "label-weight": "400",
  radius: "0px",
  "radius-cut": "0px",
  "focus-width": "1px",
  "grain-opacity": "0.06",
};

const idleInContrast = onGround("#85858d", "#6b6b74");

export const looks = {
  library: { title: "XPRMTS UI", tokens: library, wide: { "label-size": "12px" }, contrast: { blade: idleInContrast, "blade-wide": idleInContrast } },
  xprmts: { title: "XPRMTS", tokens: xprmts },
  studio: { title: "XPRMTS Studio", tokens: studio },
  tetraxp: {
    title: "TETRAXP",
    tokens: tetraxp,
    // on a small, dense screen Bodoni's hairlines all but vanish: a heavier cut with a hair more air
    phone: { "label-size": "11px", "display-weight": "540", "title-weight": "540", "display-tracking": "-0.01em", "title-tracking": "-0.01em" },
    wide: { "label-size": "12px" },
  },
} as const satisfies Record<string, Look>;

export type LookName = keyof typeof looks;
