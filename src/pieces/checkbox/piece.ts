import { definePiece } from "../../core/index.ts";
import { defaults } from "./checkbox.ts";
import { checkboxTag, type CheckboxList } from "./markup.ts";

const documents: CheckboxList = {
  title: "What goes in the export",
  boxes: [
    { words: "Invoices", name: "include", value: "invoices", checked: true },
    { words: "Contracts", name: "include", value: "contracts", checked: true },
    { words: "Bank statements", name: "include", value: "statements" },
  ],
};

const lists: Readonly<Record<string, CheckboxList>> = {
  all: { ...documents, all: "All documents" },
  list: documents,
  one: { boxes: [{ words: "Send me a copy", name: "copy", checked: true }] },
  needed: { boxes: [{ words: "I may share these documents", name: "may-share", required: true, trouble: "Needed before you can export", refused: true }] },
};

export const piece = definePiece({
  name: "checkbox",
  title: "Checkbox",
  version: "2.0.0",
  linkVersion: 1,
  files: { css: "checkbox.css", module: "checkbox.ts" },
  params: [
    {
      kind: "enum",
      id: "boxes",
      label: "Boxes",
      group: "Boxes",
      description: "A list with one box that stands for all of it, a plain list, or a single box. The needed one has been left out, and says so.",
      drives: { attr: "data-xpui-boxes" },
      default: "all",
      options: [
        { value: "all", label: "List with one for all" },
        { value: "list", label: "Plain list" },
        { value: "one", label: "One" },
        { value: "needed", label: "One that is needed" },
      ],
    },
    {
      kind: "bool",
      id: "disabled",
      label: "Off",
      group: "Boxes",
      description: "Shows what is ticked, and lets nobody change it.",
      drives: { attr: "data-xpui-disabled" },
      default: false,
    },
    {
      kind: "number",
      id: "stepMs",
      label: "Step",
      group: "Movement",
      description: "How long after one box the next one starts when the box for all sets them off. However long the list, the last starts within a quarter of a second.",
      drives: { option: "stepMs" },
      default: defaults.stepMs,
      min: 0,
      max: 80,
      step: 4,
      unit: "ms",
    },
  ],
  presets: [
    { id: "all", title: "One for all", values: {} },
    { id: "list", title: "List", values: { boxes: "list" } },
    { id: "one", title: "One", values: { boxes: "one" } },
    { id: "needed", title: "Needed", values: { boxes: "needed" } },
  ],
  markup: (root, { boxes, disabled }) => checkboxTag(root, { ...lists[boxes]!, disabled }),
});
