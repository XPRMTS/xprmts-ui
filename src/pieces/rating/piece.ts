import { definePiece } from "../../core/index.ts";
import { ratingTag } from "./markup.ts";

export const piece = definePiece({
  name: "rating",
  title: "Rating",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "rating.css", module: "rating.ts" },
  params: [
    {
      kind: "enum",
      id: "mode",
      label: "Score",
      group: "Rating",
      description: "Choose in half or whole steps, or show an average that stays put.",
      drives: { attr: "data-xpui-mode" },
      default: "half",
      options: [
        { value: "half", label: "Half steps" },
        { value: "whole", label: "Whole steps" },
        { value: "average", label: "Average" },
      ],
    },
  ],
  presets: [
    { id: "whole", title: "Whole steps", values: { mode: "whole" } },
    { id: "average", title: "Average", values: { mode: "average" } },
  ],
  markup: (root, { mode }) => ratingTag(root, mode === "average"
    ? { average: 4.2 }
    : { name: "rating", label: "Your rating", value: 3.5, step: mode === "whole" ? 1 : 0.5 }),
});
