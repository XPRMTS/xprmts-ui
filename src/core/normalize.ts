import { colorTokens, curveNames } from "../tokens/index.ts";
import type { ColorValue, NumberParam, Param, ParamValue, ValuesOf } from "./params.ts";
import type { Piece } from "./piece.ts";
import { springLimits, type Spring } from "./spring.ts";

/** Values keyed by parameter id, for code that handles any piece. */
export type Values = Readonly<Record<string, ParamValue>>;

/** Anything in, a valid value out: the nearest one for a number, the default for what makes no sense. */
export function normalizeValue(param: Param, input: unknown): ParamValue {
  switch (param.kind) {
    case "number":
      return isNumber(input) ? snap(param, input) : param.default;
    case "bool":
      return typeof input === "boolean" ? input : param.default;
    case "enum":
      return param.options.some(({ value }) => value === input) ? (input as string) : param.default;
    case "easing":
      return curveNames.some((name) => name === input) ? (input as string) : param.default;
    case "color":
      return toColor(input) ?? param.default;
    case "spring":
      return toSpring(input) ?? param.default;
  }
}

/** A full, valid set of values. Ids the piece does not have are dropped. */
export function normalizeValues<Params extends readonly Param[]>(
  piece: Piece<Params>,
  input: Readonly<Record<string, unknown>>,
): ValuesOf<Params> {
  const entries = piece.params.map((param) => [param.id, normalizeValue(param, Object.hasOwn(input, param.id) ? input[param.id] : undefined)]);
  return Object.fromEntries(entries) as ValuesOf<Params>;
}

export function sameValue(a: ParamValue, b: ParamValue): boolean {
  if (typeof a === "object" && typeof b === "object") return a.stiffness === b.stiffness && a.zeta === b.zeta;
  return a === b;
}

const isNumber = (input: unknown): input is number => typeof input === "number" && Number.isFinite(input);

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** To the nearest step, without the 0.30000000000000004 that plain arithmetic leaves behind. */
function snap({ min, max, step }: Pick<NumberParam, "min" | "max" | "step">, value: number): number {
  const steps = Math.round((clamp(value, min, max) - min) / step);
  const decimals = Math.max(decimalsOf(step), decimalsOf(min));
  return clamp(Number((min + steps * step).toFixed(decimals)), min, max);
}

const decimalsOf = (value: number): number => String(value).split(".")[1]?.length ?? 0;

function toColor(input: unknown): ColorValue | undefined {
  if (typeof input !== "string") return undefined;
  const token = colorTokens.find((name) => name === input);
  if (token) return token;
  return /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(input) ? (input.toLowerCase() as ColorValue) : undefined;
}

function toSpring(input: unknown): Spring | undefined {
  if (typeof input !== "object" || input === null) return undefined;
  const { stiffness, zeta } = input as Partial<Record<keyof Spring, unknown>>;
  if (!isNumber(stiffness) || !isNumber(zeta)) return undefined;
  return { stiffness: snap(springLimits.stiffness, stiffness), zeta: snap(springLimits.zeta, zeta) };
}
