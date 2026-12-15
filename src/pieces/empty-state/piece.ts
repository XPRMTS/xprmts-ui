import { definePiece, html } from "../../core/index.ts";
import { emptyInside } from "./markup.ts";

export const piece = definePiece({
  name: "empty-state",
  title: "Empty state",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "empty-state.css", module: "empty-state.ts" },
  uses: ["button", "badge", "checkbox", "status-light", "list-row"],
  params: [
    {
      kind: "bool",
      id: "restart",
      label: "Start over",
      group: "Example",
      description: "The example's own button under the list, which brings the empty state back. A page does that itself.",
      drives: { attr: "data-xpui-restart" },
      default: true,
    },
  ],
  presets: [{ id: "bare", title: "Without Start over", values: { restart: false } }],
  markup: (root, { restart }) =>
    html`<section ${root}>${emptyInside({
      title: "No notes yet",
      sentence: "What you write down stands here, the newest first.",
      button: "Write a note",
      entry: { title: "Untitled note", line: "Written just now", time: "Now"},
      added: "Note added. There is 1 note.",
      ...(restart && { restart: "Start over" }),
    })}</section>`,
});
