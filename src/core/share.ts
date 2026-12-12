import { normalizeValues, sameValue, type Values } from "./normalize.ts";
import type { Param, ValuesOf } from "./params.ts";
import type { Piece, RawValues } from "./piece.ts";
import { formatValue, parseValue } from "./text.ts";

/**
 * The part of a link that carries a piece's values: `v=1&holdMs=1400&glow=ff5a1f`. It names only what differs from the
 * defaults, in the order of the parameter list, so the same values always make the same link.
 */
export function encode<Params extends readonly Param[]>(piece: Piece<Params>, values: Readonly<Record<string, unknown>>): string {
  const clean: Values = normalizeValues(piece as Piece, values);
  const pairs = changedParams(piece as Piece, clean).map((param) => `${param.id}=${formatValue(clean[param.id]!).replace("#", "")}`);
  return [`v=${piece.linkVersion}`, ...pairs].join("&");
}

/**
 * Reads a link back, with or without its `?` or `#`. A link is untrusted: what the piece does not know is dropped, and
 * everything else is made valid. Other names may share the same string, which is how a page keeps its own state there.
 */
export function decode<Params extends readonly Param[]>(piece: Piece<Params>, code: string): ValuesOf<Params> {
  const raw = migrate(piece as Piece, Object.fromEntries(firstOfEach(new URLSearchParams(code.replace(/^[?#]/, "")))));
  const parsed: Record<string, unknown> = {};
  for (const param of piece.params) {
    const text = Object.hasOwn(raw, param.id) ? raw[param.id] : undefined;
    if (text !== undefined) parsed[param.id] = parseValue(param, text);
  }
  return normalizeValues(piece, parsed);
}

/** The parameters whose value is not the default. */
export const changedParams = (piece: Piece, values: Values): readonly Param[] =>
  piece.params.filter((param) => !sameValue(values[param.id]!, param.default));

/** Reversed, because Object.fromEntries keeps the last of a repeated name. */
const firstOfEach = (pairs: URLSearchParams): [string, string][] => [...pairs].reverse();

function migrate(piece: Piece, raw: RawValues): RawValues {
  const said = Number(raw["v"]);
  const from = Number.isInteger(said) && said >= 1 ? said : piece.linkVersion;
  let pairs = raw;
  for (let version = from; version < piece.linkVersion; version++) pairs = piece.migrate?.[version]?.(pairs) ?? pairs;
  return pairs;
}
