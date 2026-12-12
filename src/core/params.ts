import type { ColorToken, CurveName } from "../tokens/index.ts";
import type { Spring } from "./spring.ts";

/** A colour is a token, which follows the look the piece sits in, or a fixed hex. */
export type ColorValue = ColorToken | `#${string}`;

export type ParamValue = number | string | boolean | Spring;

/**
 * Where a value lands on the piece's root element.
 * - `css`: a custom property. A spring writes two: the curve, and its time in `<property>-duration`.
 * - `attr`: a data attribute that the piece's CSS selects on.
 * - `option`: an option of the piece's module, carried to it as `data-xpui-<option>`.
 */
export type Drives =
  | { readonly css: `--xpui-${string}` }
  | { readonly attr: `data-xpui-${string}` }
  | { readonly option: string };

interface ParamBase<Kind extends string, Value extends ParamValue> {
  readonly kind: Kind;
  /** camelCase. It is the name in share links, so it never changes once a link can exist. */
  readonly id: string;
  readonly label: string;
  /** The heading it sits under in the panel. */
  readonly group: string;
  readonly description: string;
  readonly drives: Drives;
  readonly default: Value;
}

export interface NumberParam extends ParamBase<"number", number> {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** Added when the value is written to CSS, and shown in the panel. Leave it out for a plain number. */
  readonly unit?: "px" | "ms" | "s" | "deg" | "%" | "em";
}

export interface Option {
  /** Letters, digits, `.`, `_` and `-`: it stands in links and attributes as it is. */
  readonly value: string;
  readonly label: string;
}

export interface EnumParam extends ParamBase<"enum", string> {
  readonly options: readonly Option[];
}

export type ColorParam = ParamBase<"color", ColorValue>;
export type BoolParam = ParamBase<"bool", boolean>;
/** One of the five curves. There is no custom curve: the five are the library's hand. */
export type EasingParam = ParamBase<"easing", CurveName>;
export type SpringParam = ParamBase<"spring", Spring>;

export type Param = NumberParam | ColorParam | EnumParam | BoolParam | EasingParam | SpringParam;

type ValueOf<P extends Param> = P extends NumberParam
  ? number
  : P extends BoolParam
    ? boolean
    : P extends EnumParam
      ? P["options"][number]["value"]
      : P extends ColorParam
        ? ColorValue
        : P extends EasingParam
          ? CurveName
          : Spring;

/** The values of a parameter list, by id: `{ holdMs: number; direction: "up" | "out" }`. */
export type ValuesOf<Params extends readonly Param[]> = {
  readonly [P in Params[number] as P["id"]]: ValueOf<P>;
};
