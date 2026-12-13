import { definePiece, type Html } from "../../core/index.ts";
import { toastTag, type ToastMarkup } from "./markup.ts";
import { defaults } from "./toast.ts";

type Opener = NonNullable<ToastMarkup["opener"]>;

const HOLDS: Readonly<Record<string, Opener>> = {
  undo: { label: "Archive", words: "3 files archived", act: "Undo", value: "3 files" },
  plain: { label: "Save draft", words: "Draft saved" },
  trouble: { label: "Archive", words: "Invoice 0142.pdf is open", act: "Try again", value: "Invoice 0142.pdf", trouble: true },
};

export const piece = definePiece({
  name: "toast",
  title: "Toast",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "toast.css", module: "toast.ts" },
  uses: ["button", "rolling-number"],
  params: [
    {
      kind: "enum",
      id: "holds",
      label: "Says",
      group: "Content",
      description: "That something is done and can be undone, that it is done, or that it did not work.",
      drives: { attr: "data-xpui-holds" },
      default: "undo",
      options: [
        { value: "undo", label: "Done, with Undo" },
        { value: "plain", label: "Done" },
        { value: "trouble", label: "Did not work" },
      ],
    },
    {
      kind: "number",
      id: "seconds",
      label: "Stays for",
      group: "Time",
      description: "A third longer with an answer, twice as long when something did not work. If that asks for an answer, it stays. It waits while someone reads it.",
      drives: { option: "seconds" },
      default: defaults.seconds,
      min: 4,
      max: 20,
      step: 1,
      unit: "s",
    },
    {
      kind: "enum",
      id: "align",
      label: "Appears",
      group: "Place",
      description: "Which part of the lower edge of the window, or of its place. On a phone it has the whole width.",
      drives: { attr: "data-xpui-align" },
      default: "end",
      options: [
        { value: "start", label: "Start" },
        { value: "center", label: "Middle" },
        { value: "end", label: "End" },
      ],
    },
    {
      kind: "number",
      id: "width",
      label: "Width",
      group: "Place",
      description: "As wide as this, and never wider than its place.",
      drives: { css: "--xpui-toast-width" },
      default: 384,
      min: 260,
      max: 480,
      step: 4,
      unit: "px",
    },
    {
      kind: "bool",
      id: "stands",
      label: "In its place",
      group: "Place",
      description: "It is part of the page, and there from the start.",
      drives: { attr: "data-xpui-stands" },
      default: false,
    },
  ],
  presets: [
    { id: "undo", title: "Done, with Undo", values: {} },
    { id: "plain", title: "Done", values: { holds: "plain" } },
    { id: "trouble", title: "Did not work", values: { holds: "trouble" } },
    { id: "open", title: "Standing in its place", values: { stands: true, align: "center", width: 340 } },
  ],
  markup: (root: Html, { holds, stands }) => {
    const opener = HOLDS[holds]!;
    const { label: _, ...message } = opener;
    return toastTag(root, { opener, ...(stands && { stands: message }) });
  },
});
