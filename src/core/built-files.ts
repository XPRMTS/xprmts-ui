/*
 * Where the build puts each file, relative to its output folder. File names are unique on their own, because a Shopify
 * theme keeps all its assets in one flat folder.
 */

export const sharedFiles = { fonts: "fonts/xpui-fonts.css", tokens: "tokens/xpui-tokens.css" } as const;

export interface PieceFiles {
  readonly css: string;
  /** An ES module. */
  readonly module: string;
  /** A plain `defer` script that adds the piece to the global `XPUI` and mounts every copy on the page. */
  readonly classic: string;
}

export function pieceFiles(name: string): PieceFiles {
  const path = `${name}/xpui-${name}`;
  return { css: `${path}.css`, module: `${path}.js`, classic: `${path}-classic.js` };
}
