import { definePiece } from "../../core/index.ts";
import { viewfinderMarkup } from "./markup.ts";
import { defaults } from "./viewfinder-frame.ts";

export const piece = definePiece({
  name: "viewfinder-frame",
  title: "Viewfinder frame",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "viewfinder-frame.css", module: "viewfinder-frame.ts" },
  params: [
    {
      kind: "number",
      id: "room",
      label: "Room",
      group: "Shape",
      description: "The padding of the region, so the marks always fit inside it. More room shows more of the way they close in at the edges.",
      drives: { css: "--xpui-viewfinder-frame-room" },
      default: 12,
      min: 10,
      max: 32,
      step: 1,
      unit: "px",
    },
    {
      kind: "enum",
      id: "fit",
      label: "Where they stand",
      group: "Shape",
      description: "Auto puts them round the words of a bare link and 10px outside anything with a fill or an edge.",
      drives: { option: "fit" },
      default: defaults.fit,
      options: [
        { value: "auto", label: "Auto" },
        { value: "words", label: "Round the words" },
        { value: "edge", label: "Outside the edge" },
      ],
    },
  ],
  presets: [
    { id: "words", title: "Frame the words", values: { fit: "words" } },
    { id: "edge", title: "Follow the print edge", values: { fit: "edge", room: 20 } },
    { id: "roomy", title: "Adjust the margin", values: { fit: "edge", room: 28 } },
  ],
  markup: (root) => viewfinderMarkup(root, "Library"),
});
