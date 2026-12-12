import { accents, glow, type Accent } from "./accents.ts";
import { alpha, type Hex } from "./color.ts";
import { displays, plain, type Display } from "./displays.ts";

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
}

export interface Type {
  readonly "font-sans": string;
  readonly "font-mono": string;
  readonly "body-size": string;
  readonly "body-leading": string;
  readonly "label-size": string;
  readonly "label-weight": string;
}

export interface Shape {
  readonly radius: string;
  /** Only for a box set flush inside a box that already has the corner. */
  readonly "radius-nested": string;
  readonly "focus-width": string;
  readonly "grain-opacity": string;
  readonly "grain-motion": string;
}

export type LookTokens = Neutrals & Accent & Display & Type & Shape;
export type LookToken = keyof LookTokens;

export interface Look {
  readonly title: string;
  readonly tokens: LookTokens;
  /** What changes under 768px and from 1800px. */
  readonly phone?: Partial<LookTokens>;
  readonly wide?: Partial<LookTokens>;
}

interface Strengths {
  readonly bone2: number;
  readonly bone3: number;
  readonly line2: number;
}

function neutrals(ground: Hex, surface: Hex, surface2: Hex, bone: Hex, at: Strengths): Neutrals {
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

const GRAIN = "xpui-grain 1.2s steps(6) infinite"; // 25 frames a second, the rate of film

/** The library's own look. Every other look is a set of differences from this one. */
const library: LookTokens = {
  ...neutrals("#0a0a0b", "#111113", "#18181b", "#f6f3ee", { bone2: 0.7, bone3: 0.56, line2: 0.2 }),
  ...accents.midnight,
  ...displays.print,
  "font-sans": `"xpui Inter", "xpui Inter Fallback", system-ui, sans-serif`,
  "font-mono": `"xpui JetBrains Mono", "xpui JetBrains Mono Fallback", ui-monospace, monospace`,
  "body-size": "16px",
  "body-leading": "1.6",
  "label-size": "11px",
  "label-weight": "500",
  radius: "3px",
  "radius-nested": "2px",
  "focus-width": "2px",
  "grain-opacity": "0.05",
  "grain-motion": GRAIN,
};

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
  ...library,
  ...neutrals("#0a0a0b", "#111113", "#18181b", "#f6f3ee", { bone2: 0.72, bone3: 0.48, line2: 0.22 }),
  ...plain,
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
  ...library,
  ...neutrals("#0a0a0b", "#111113", "#18181b", "#f6f3ee", { bone2: 0.7, bone3: 0.58, line2: 0.2 }),
  ...plain,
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
  ...library,
  ...neutrals("#08080a", "#0f0f12", "#18181b", "#ece6da", { bone2: 0.64, bone3: 0.52, line2: 0.2 }),
  // the page's own font variable where there is one, the plain family name everywhere else
  ...plain,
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
  "radius-nested": "0px",
  "focus-width": "1px",
  "grain-opacity": "0.06",
};

export const looks = {
  library: { title: "XPRMTS UI", tokens: library, wide: { "label-size": "12px" } },
  xprmts: { title: "XPRMTS", tokens: xprmts },
  studio: { title: "XPRMTS Studio", tokens: studio },
  tetraxp: {
    title: "TETRAXP",
    tokens: tetraxp,
    // on a small, dense screen Bodoni's hairlines all but vanish: a heavier cut with a hair more air
    phone: { "label-size": "11px", "display-weight": "540", "display-tracking": "-0.01em", "title-tracking": "-0.01em" },
    wide: { "label-size": "12px" },
  },
} as const satisfies Record<string, Look>;

export type LookName = keyof typeof looks;
