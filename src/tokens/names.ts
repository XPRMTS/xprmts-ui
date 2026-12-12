import { accents, type Accent, type AccentName } from "./accents.ts";
import { displays, type DisplayName } from "./displays.ts";
import { looks, type LookName, type Neutrals } from "./looks.ts";
import { curves, type CurveName } from "./motion.ts";

/** Every token that holds a colour, so a parameter can point at one and follow the look it sits in. */
export type ColorToken = Exclude<keyof Neutrals | keyof Accent, "accent-glow">;

const keys = <K extends string>(record: Readonly<Record<K, unknown>>): readonly K[] => Object.keys(record) as K[];

export const lookNames: readonly LookName[] = keys(looks);
export const accentNames: readonly AccentName[] = keys(accents);
export const displayNames: readonly DisplayName[] = keys(displays);
export const curveNames: readonly CurveName[] = keys(curves);

const isColor = (value: string): boolean => /^(#|rgb\(|light-dark\()/.test(value);

export const colorTokens: readonly ColorToken[] = keys(looks.library.tokens).filter((name): name is ColorToken =>
  isColor(looks.library.tokens[name]),
);
