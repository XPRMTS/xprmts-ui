import type { Target } from "../render.ts";
import { cssBlock } from "../root.ts";
import { encode } from "../share.ts";

/** The custom property block: every CSS value of the piece, to paste after its stylesheet. */
export const cssTarget: Target = {
  id: "css",
  title: "CSS variables",
  language: "css",
  render: (piece, values) => `/* ${piece.name} ${piece.version} | ${encode(piece, values)} */\n${cssBlock(piece, values)}`,
};
