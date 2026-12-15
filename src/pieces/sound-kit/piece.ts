import { definePiece } from "../../core/index.ts";
import { soundKitMarkup } from "./markup.ts";

export const piece = definePiece({
  name: "sound-kit",
  title: "Sound kit",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "sound-kit.css", module: "sound-kit.ts" },
  params: [],
  markup: (root) => soundKitMarkup(root),
});
