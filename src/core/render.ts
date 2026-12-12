import { normalizeValues, type Values } from "./normalize.ts";
import type { Piece } from "./piece.ts";
import { cssTarget } from "./targets/css.ts";
import { htmlTarget } from "./targets/html.ts";

export interface RenderOptions {
  /** Where the built files are served from, ending in a slash. */
  readonly base: string;
}

/** One thing a tuned piece can be turned into. */
export interface Target {
  readonly id: string;
  readonly title: string;
  /** What the text is, for a file extension or a code view. */
  readonly language: string;
  /** Pure. `values` are already valid. */
  render(piece: Piece, values: Values, options: RenderOptions): string;
}

const registry = new Map<string, Target>();

export function addTarget(target: Target): void {
  if (registry.has(target.id)) throw new Error(`target "${target.id}" already exists`);
  registry.set(target.id, target);
}

/** In the order they were added, which is the order of the tabs. */
export const listTargets = (): readonly Target[] => [...registry.values()];

/** The same piece, values and target always give the same text, in a browser and in node. */
export function render(
  piece: Piece,
  values: Readonly<Record<string, unknown>>,
  target: string,
  options: Partial<RenderOptions> = {},
): string {
  const found = registry.get(target);
  if (!found) throw new Error(`no target "${target}". There is: ${[...registry.keys()].join(", ")}`);
  return found.render(piece, normalizeValues(piece, values), { base: "xpui/", ...options });
}

addTarget(htmlTarget);
addTarget(cssTarget);
