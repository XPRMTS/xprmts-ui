import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./button.ts";
import { icon } from "./icons.ts";
import { buttonTag } from "./markup.ts";

export const piece = definePiece({
  name: "button",
  title: "Button",
  version: "2.2.0",
  linkVersion: 1,
  files: { css: "button.css", module: "button.ts" },
  params: [
    {
      kind: "enum",
      id: "kind",
      label: "Kind",
      group: "Shape",
      description: "Main is the one thing to do here, and has the slice. Quiet is a plain block, bare has only its words.",
      drives: { attr: "data-xpui-kind" },
      default: "main",
      options: [
        { value: "main", label: "Main" },
        { value: "quiet", label: "Quiet" },
        { value: "bare", label: "Bare" },
      ],
    },
    {
      kind: "enum",
      id: "size",
      label: "Size",
      group: "Shape",
      description: "Small looks smaller and still takes a whole finger.",
      drives: { attr: "data-xpui-size" },
      default: "medium",
      options: [
        { value: "small", label: "Small" },
        { value: "medium", label: "Medium" },
        { value: "large", label: "Large" },
      ],
    },
    {
      kind: "enum",
      id: "slice",
      label: "Slice",
      group: "Shape",
      description: "Without one it fits in a pair, beside a quiet button on the same surface. It comes in while the button works, and goes again.",
      drives: { attr: "data-xpui-slice" },
      default: "end",
      options: [
        { value: "end", label: "At the end" },
        { value: "none", label: "Only while it works" },
      ],
    },
    {
      kind: "enum",
      id: "tone",
      label: "Tone",
      group: "Shape",
      description: "Trouble is for what can't be taken back: the whole button takes that colour when you point at it or press it.",
      drives: { attr: "data-xpui-tone" },
      default: "plain",
      options: [
        { value: "plain", label: "Plain" },
        { value: "trouble", label: "Trouble" },
      ],
    },
    {
      kind: "enum",
      id: "icon",
      label: "Icon",
      group: "Shape",
      description: "Before or after the words, or alone in a square. Alone, a screen reader gets its name.",
      drives: { attr: "data-xpui-icon" },
      default: "none",
      options: [
        { value: "none", label: "None" },
        { value: "before", label: "Before the words" },
        { value: "after", label: "After the words" },
        { value: "only", label: "Only the icon" },
      ],
    },
    {
      kind: "bool",
      id: "wide",
      label: "Full width",
      group: "Shape",
      description: "Takes the width of what it stands in.",
      drives: { attr: "data-xpui-wide" },
      default: false,
    },
    {
      kind: "enum",
      id: "state",
      label: "State",
      group: "State",
      description: "How it stands when the page opens. After that a script tells it how the work is going.",
      drives: { attr: "data-xpui-state" },
      default: "ready",
      options: [
        { value: "ready", label: "Ready" },
        { value: "working", label: "Working" },
        { value: "failed", label: "Failed" },
        { value: "disabled", label: "Disabled" },
      ],
    },
    {
      kind: "number",
      id: "holdMs",
      label: "Saved stays",
      group: "State",
      description: "How long it says that the work is done before it closes. It takes no press in that time.",
      drives: { option: "holdMs" },
      default: defaults.holdMs,
      min: 600,
      max: 3000,
      step: 50,
      unit: "ms",
    },
  ],
  presets: [
    { id: "main", title: "Main", values: {} },
    { id: "quiet", title: "Quiet", values: { kind: "quiet" } },
    { id: "bare", title: "Bare", values: { kind: "bare" } },
    { id: "pair", title: "In a pair", values: { slice: "none" } },
    { id: "delete", title: "Delete", values: { slice: "none", tone: "trouble" } },
    { id: "icon", title: "With an icon", values: { icon: "before" } },
    { id: "icon-after", title: "Icon after", values: { icon: "after" } },
    { id: "icon-only", title: "Only an icon", values: { icon: "only", kind: "quiet" } },
    { id: "large", title: "Large", values: { size: "large" } },
  ],
  markup: (root, { state, tone, icon: place }) => {
    if (place === "only") return buttonTag(root, { label: icon("plus") }, state, { "aria-label": "New project" });
    if (place === "before") return buttonTag(root, { label: html`${icon("plus")}New project` }, state);
    if (place === "after") return buttonTag(root, { label: html`Next step${icon("arrow")}` }, state);
    return buttonTag(root, tone === "trouble" ? { label: "Delete", working: "Deleting", done: "Deleted", failed: "Try again" } : { label: "Save", working: "Saving", done: "Saved", failed: "Try again" }, state);
  },
});
