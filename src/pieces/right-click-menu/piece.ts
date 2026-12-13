import { definePiece } from "../../core/index.ts";
import { rightClickMarkup } from "./markup.ts";
import { defaults } from "./right-click-menu.ts";

export const piece = definePiece({
  name: "right-click-menu",
  title: "Right-click menu",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "right-click-menu.css", module: "right-click-menu.ts" },
  uses: ["button", "menu"],
  params: [
    {
      kind: "number",
      id: "holdMs",
      label: "Press and hold",
      group: "Touch",
      description: "How long a finger rests on a file before the menu comes. A finger that moves sooner scrolls instead.",
      drives: { option: "holdMs" },
      default: defaults.holdMs,
      min: 300,
      max: 1000,
      step: 50,
      unit: "ms",
    },
    {
      kind: "number",
      id: "dim",
      label: "Rest fades",
      group: "Look",
      description: "How far the files that were not pressed give way to the page's ground while the menu is open.",
      drives: { css: "--xpui-right-click-menu-dim" },
      default: 64,
      min: 0,
      max: 90,
      step: 2,
      unit: "%",
    },
  ],
  presets: [
    { id: "quick", title: "Quick hold", values: { holdMs: 350 } },
    { id: "deep", title: "Fades more", values: { dim: 84 } },
  ],
  markup: (root) => rightClickMarkup(root),
});
