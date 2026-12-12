import type { Piece } from "../../src/core/index.ts";

/**
 * Checks what the pieces say they contain. A piece names everything that ends up inside it, so a page can be written from
 * the piece alone: the pieces it contains, and before each of them the pieces that one contains.
 */
export function checkUses(pieces: readonly Piece[]): void {
  const byName = new Map(pieces.map((piece) => [piece.name, piece]));

  const follow = (piece: Piece, path: readonly string[]): void => {
    if (path.includes(piece.name)) throw new Error(`${[...path.slice(path.indexOf(piece.name)), piece.name].join(" uses ")}: a piece cannot end up inside itself`);
    for (const name of piece.uses ?? []) {
      const used = byName.get(name);
      if (!used) throw new Error(`"${piece.name}" uses "${name}", and there is no piece with that name`);
      follow(used, [...path, piece.name]);
    }
  };
  for (const piece of pieces) follow(piece, []);

  for (const { name, uses = [] } of pieces) {
    for (const [at, used] of uses.entries()) {
      const missing = byName.get(used)!.uses?.find((inner) => !uses.slice(0, at).includes(inner));
      if (missing) throw new Error(`"${name}" uses "${used}", and that uses "${missing}": name "${missing}" in front of "${used}"`);
    }
  }
}
