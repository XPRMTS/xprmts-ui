import { definePiece } from "../../core/index.ts";
import { defaults } from "./cursor-caption.ts";
import { cursorCaptionMarkup } from "./markup.ts";

export const piece = definePiece({
  name: "cursor-caption",
  title: "Cursor caption",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "cursor-caption.css", module: "cursor-caption.ts" },
  params: [
    {
      kind: "enum",
      id: "keep",
      label: "Stays inside",
      group: "Tag",
      description: "The whole screen, or only the box the piece is mounted on.",
      drives: { option: "keep" },
      default: defaults.keep,
      options: [
        { value: "screen", label: "The screen" },
        { value: "root", label: "Its box" },
      ],
    },
    {
      kind: "number",
      id: "cursorSize",
      label: "Cursor size",
      group: "Tag",
      description: "The box of the pointer on this system, where it has been made larger. The tag keeps clear of it.",
      drives: { option: "cursorSize" },
      default: defaults.cursorSize,
      min: 32,
      max: 128,
      step: 8,
      unit: "px",
    },
  ],
  presets: [
    { id: "screen", title: "On the screen", values: {} },
    { id: "box", title: "Inside its box", values: { keep: "root" } },
    { id: "large", title: "Large pointer", values: { cursorSize: 64 } },
  ],
  markup: (root) => cursorCaptionMarkup(root),
});
