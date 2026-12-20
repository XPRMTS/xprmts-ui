import { definePiece, html } from "../../core/index.ts";
import { beforeAfterInside } from "./markup.ts";

export const piece = definePiece({
  name: "before-after",
  title: "Before and after",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "before-after.css", module: "before-after.ts" },
  uses: ["button", "switch"],
  params: [{
    kind: "enum",
    id: "scene",
    label: "Compare",
    group: "Content",
    description: "Drag across the lake or compare an interactive card in two themes.",
    drives: { attr: "data-xpui-scene" },
    default: "lake",
    options: [{ value: "lake", label: "Landscape" }, { value: "card", label: "Interface" }],
  }],
  presets: [{ id: "interface", title: "A working interface", values: { scene: "card" } }],
  markup: (root, { scene }) => html`<div ${root}>${beforeAfterInside(scene === "card")}</div>`,
});
