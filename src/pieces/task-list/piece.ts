import { attributes, definePiece, html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { checkboxTag } from "../checkbox/markup.ts";
import { defaults } from "./task-list.ts";

const tasks = [
  { value: "proof", title: "Check the proof in daylight" },
  { value: "number", title: "Sign and number each print" },
  { value: "pack", title: "Put a sheet of tissue between the prints" },
  { value: "paper", title: "Pick the paper", checked: true },
  { value: "trim", title: "Trim the edges", checked: true },
];

export const piece = definePiece({
  name: "task-list",
  title: "Task list",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "task-list.css", module: "task-list.ts" },
  uses: ["button", "checkbox"],
  params: [
    {
      kind: "number",
      id: "undoMs",
      label: "Time to undo",
      group: "State",
      description: "How long Undo stays after you change a task.",
      drives: { option: "undoMs" },
      default: defaults.undoMs,
      min: 3000,
      max: 12000,
      step: 1000,
      unit: "ms",
    },
  ],
  markup: (root) => html`<div ${root}>
  <div class="xpui-task-list__head">
    <span class="xpui-task-list__count">${tasks.filter((task) => task.checked).length} of ${tasks.length} done</span>
    ${buttonMarkup({ label: "Undo", kind: "quiet", size: "small", slice: "none", className: "xpui-task-list__undo", extra: { inert: "", "aria-keyshortcuts": "Control+z Meta+z" } })}
  </div>
  ${checkboxTag(attributes({ class: "xpui-checkbox xpui-task-list__items", "aria-label": "Tasks" }), {
    boxes: tasks.map(({ value, title, checked = false }, index) => ({
      name: "done", value, checked, extra: { "data-xpui-order": String(index) },
      words: html`<span class="xpui-task-list__title">${title}</span>`,
    })),
  })}
</div>`,
});
