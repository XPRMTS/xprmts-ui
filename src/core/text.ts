import type { Param, ParamValue } from "./params.ts";

/**
 * A value as one plain word, the form used in links and data attributes: `1400`, `true`, `lit`, `#16204a`, `360/0.96`.
 * Every form is safe in a URL's query except the `#`, which a link leaves out.
 */
export function formatValue(value: ParamValue): string {
  return typeof value === "object" ? `${value.stiffness}/${value.zeta}` : String(value);
}

/** Reads the word back. What it returns is not trusted yet: `normalizeValue` decides. */
export function parseValue(param: Param, text: string): unknown {
  switch (param.kind) {
    case "number":
      return parseNumber(text);
    case "bool":
      return text === "true" ? true : text === "false" ? false : undefined;
    case "spring": {
      const [stiffness, zeta, ...rest] = text.split("/");
      return rest.length === 0 ? { stiffness: parseNumber(stiffness), zeta: parseNumber(zeta) } : undefined;
    }
    case "color":
      return /^[0-9a-f]+$/i.test(text) ? `#${text}` : text;
    default:
      return text;
  }
}

/** Stricter than Number(), which also takes "", "0x10" and "1e999". */
const parseNumber = (text = ""): number => (/^-?\d{1,12}(\.\d{1,12})?$/.test(text) ? Number(text) : NaN);
