import type { Html } from "./html.ts";
import { lookParams } from "./look-params.ts";
import { optionAttribute } from "./names.ts";
import { normalizeValue, sameValue, type Values } from "./normalize.ts";
import type { Param, ParamValue, ValuesOf } from "./params.ts";

/** A named setting of the piece: the values that differ from its defaults. */
export interface Preset<Params extends readonly Param[]> {
  readonly id: string;
  readonly title: string;
  readonly values: Partial<ValuesOf<Params>>;
}

/** A link's `name=value` pairs, before any of them is trusted. */
export type RawValues = Readonly<Record<string, string>>;

interface PieceFields<Params extends readonly Param[], Shown extends readonly Param[]> {
  /** kebab-case, and the name of its folder. The root's class is `xpui-<name>`. */
  readonly name: string;
  readonly title: string;
  readonly version: string;
  readonly params: Params;
  readonly presets?: readonly Preset<Shown>[];
  /** File names inside the piece's folder. */
  readonly files: { readonly css: string; readonly module: string };
  /** The pieces inside this one, by name, each after the pieces inside it: their stylesheets go on the page first. */
  readonly uses?: readonly string[];
  /**
   * One short line of script for the first place in a page's `<head>`, before any stylesheet: for what has to be true before
   * the first frame, such as a visitor's stored choice. The HTML target writes it as `<script>…</script>` and nothing else of
   * it is markup, so it may hold no `<` and no line break, and at most 320 bytes. A piece that contains another one carries
   * the inner piece's line itself: the HTML target reads no piece but this one.
   */
  readonly head?: string;
  /** Goes up by one when an old link would otherwise decode to something else: a new default, or a changed id. */
  readonly linkVersion: number;
  /** `migrate[1]` turns the pairs of a version 1 link into those of version 2. */
  readonly migrate?: Readonly<Record<number, (raw: RawValues) => RawValues>>;
  /**
   * The piece's HTML. `root` holds every attribute the root element needs: put it in the opening tag as it is.
   * (A method, not a property, so that a piece with exact values still fits where any piece is accepted.)
   */
  markup(root: Html, values: ValuesOf<Shown>): Html;
}

type WithLook<Params extends readonly Param[]> = readonly [...typeof lookParams, ...Params];

export type PieceDefinition<Params extends readonly Param[]> = PieceFields<Params, WithLook<Params>>;

/** A checked piece. Its `params` start with `look`, `accent` and `display`. */
export type Piece<Params extends readonly Param[] = readonly Param[]> = PieceFields<Params, Params>;

export type PieceValues<P> = P extends Piece<infer Params> ? ValuesOf<Params> : never;

/** Checks a definition once, when its module loads, so a mistake in it can never reach a panel or an export. */
export function definePiece<const Params extends readonly Param[]>(definition: PieceDefinition<Params>): Piece<WithLook<Params>> {
  const piece: Piece<WithLook<Params>> = { ...definition, params: [...lookParams, ...definition.params] };
  const problems = findProblems(piece as Piece);
  if (problems.length > 0) throw new TypeError(`piece "${definition.name}":\n  ${problems.join("\n  ")}`);
  return piece;
}

/** The most a head line may weigh: it is in front of the first paint of every page that takes the piece. */
export const HEAD_BYTES = 320;

/** What is wrong with a head line. The HTML target asks again before it writes one: it is written as it is, not escaped. */
export function headProblems(head: string): string[] {
  const problems: string[] = [];
  if (head.trim() === "") problems.push("head: it is empty");
  if (/[<\r\n\u2028\u2029]/.test(head)) problems.push('head: one line, with no "<": it ends up inside a script element and nothing may close it');
  if (new TextEncoder().encode(head).length > HEAD_BYTES) problems.push(`head: more than ${HEAD_BYTES} bytes`);
  return problems;
}

/** Names the core already uses on a root or in a link. */
const RESERVED = { ids: ["v"], attributes: ["data-xpui-motion"] };

function findProblems(piece: Piece): string[] {
  const problems: string[] = [];
  const check = (ok: boolean, message: string): void => void (ok || problems.push(message));

  check(/^[a-z]+(-[a-z0-9]+)*$/.test(piece.name), "name must be kebab-case");
  check(/^\d+\.\d+\.\d+$/.test(piece.version), "version must look like 1.0.0");
  check(Number.isInteger(piece.linkVersion) && piece.linkVersion >= 1, "linkVersion must be a whole number from 1");
  for (let from = 1; from < piece.linkVersion; from++) {
    check(piece.migrate?.[from] !== undefined, `migrate[${from}] is missing, so version ${from} links would break`);
  }

  if (piece.head !== undefined) problems.push(...headProblems(piece.head));

  const uses = piece.uses ?? [];
  check(!uses.includes(piece.name), "uses: a piece cannot contain itself");
  check(new Set(uses).size === uses.length, "uses: a name stands there twice");

  const taken = new Set([...RESERVED.ids, ...RESERVED.attributes]);
  const claim = (name: string, id: string): void => {
    check(!taken.has(name), `${id}: "${name}" is already used`);
    taken.add(name);
  };
  for (const param of piece.params) {
    const { id, drives } = param;
    check(/^[a-z][a-zA-Z0-9]*$/.test(id), `${id}: id must be camelCase`);
    claim(id, id);
    claim(target(param), id);
    if ("css" in drives) check(drives.css.startsWith(`--xpui-${piece.name}-`), `${id}: ${drives.css} must start with --xpui-${piece.name}-`);
    if (param.kind === "enum") {
      for (const { value } of param.options) check(/^[\w.-]+$/.test(value), `${id}: the option "${value}" may hold only letters, digits, ".", "_" and "-"`);
    }
    check(sameValue(normalizeValue(param, param.default), param.default), `${id}: its own rules refuse its default`);
  }

  for (const preset of piece.presets ?? []) {
    for (const [id, value] of Object.entries<ParamValue>(preset.values as Values)) {
      const param = piece.params.find((candidate) => candidate.id === id);
      check(param !== undefined && sameValue(normalizeValue(param, value), value), `preset "${preset.id}": ${id} cannot be that`);
    }
  }
  return problems;
}

function target({ drives }: Param): string {
  if ("css" in drives) return drives.css;
  return "attr" in drives ? drives.attr : optionAttribute(drives.option);
}
