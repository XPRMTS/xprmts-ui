import { definePiece, html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { progressInside } from "./markup.ts";

export const piece = definePiece({
  name: "progress",
  title: "Progress",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "progress.css", module: "progress.ts" },
  uses: ["button"],
  params: [
    {
      kind: "number",
      id: "share",
      label: "Done so far",
      group: "Progress",
      description: "How much of the work is done when the page opens. At 100 the fill closes and the words say Done.",
      drives: { attr: "data-xpui-share" },
      default: 45,
      min: 0,
      max: 100,
      step: 1,
      unit: "%",
    },
    {
      kind: "bool",
      id: "unknown",
      label: "Length not known",
      group: "Progress",
      description: "A blade travels from side to side, because nobody can say how far it is.",
      drives: { attr: "data-xpui-unknown" },
      default: false,
    },
    {
      kind: "bool",
      id: "button",
      label: "Example button",
      group: "Example",
      description: "The button that runs the example: it says Stop while it runs, Go on when stopped, Start again at the end. Not part of the piece.",
      drives: { attr: "data-xpui-button" },
      default: true,
    },
  ],
  presets: [
    { id: "unknown", title: "Not known", values: { unknown: true, button: false } },
    { id: "done", title: "Done", values: { share: 100, button: false } },
    { id: "begun", title: "Just begun", values: { share: 1 } },
  ],
  markup: (root, { share, unknown, button }) =>
    html`<div ${root}>${progressInside({ label: "Uploading photos", share: unknown ? null : Number(share) / 100 })}${button ? html`<div class="xpui-progress__start">${buttonMarkup({ label: "Start", kind: "quiet", size: "small", slice: "none", className: "xpui-progress__button" })}</div>` : ""}</div>`,
});
