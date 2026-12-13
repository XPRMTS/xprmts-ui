import { definePiece, html, type Html } from "../../core/index.ts";
import { commandMenuTag, type CommandWords } from "./markup.ts";

const icon = (lines: Html): Html => html`<svg class="xpui-command-menu__icon" viewBox="0 0 16 16" aria-hidden="true">${lines}</svg>`;
const plus = icon(html`<path d="M8 3.2v9.6M3.2 8h9.6"/>`);
const eye = icon(html`<path d="M1.8 8s2.2-4.2 6.2-4.2S14.2 8 14.2 8s-2.2 4.2-6.2 4.2S1.8 8 1.8 8z"/><circle cx="8" cy="8" r="1.8"/>`);
const tick = icon(html`<path d="M3.4 8.4l3 3 6.2-6.6"/>`);
const sun = icon(html`<circle cx="8" cy="8" r="2.8"/><path d="M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M3.6 12.4l1.1-1.1M11.3 4.7l1.1-1.1"/>`);
const rows = icon(html`<path d="M2.8 4h10.4M2.8 8h10.4M2.8 12h10.4"/>`);
const back = icon(html`<path d="M6 3.2 2.8 6.4 6 9.6M3.2 6.4h6.1a3.7 3.7 0 0 1 0 7.4H7"/>`);

/** What the example page does with each value is in the page's own script; the piece only tells it. */
export const WORDS: CommandWords = {
  name: "Commands",
  ask: "Type a command",
  opener: "Search commands",
  recent: ["new-task", "theme"],
  groups: [
    {
      name: "Tasks",
      commands: [
        { label: "New task", value: "new-task", keys: "Mod+Shift+A", icon: plus, words: "add create" },
        { label: "Hide finished tasks", value: "hide-finished", icon: eye, words: "done complete" },
        { label: "Mark all as done", value: "finish-all", icon: tick, words: "complete" },
      ],
    },
    {
      name: "Look",
      commands: [
        {
          label: "Theme",
          value: "theme",
          icon: sun,
          words: "dark light color colour",
          then: { ask: "Choose a theme", choices: [{ label: "Light", value: "theme-light", keys: "Mod+Shift+L" }, { label: "Dark", value: "theme-dark", keys: "Mod+Shift+D" }] },
        },
        {
          label: "Spacing",
          value: "spacing",
          icon: rows,
          words: "density compact roomy",
          then: { ask: "Choose a spacing", choices: [{ label: "Compact", value: "spacing-compact" }, { label: "Roomy", value: "spacing-roomy" }] },
        },
      ],
    },
    { name: "Page", commands: [{ label: "Start over", value: "reset", icon: back, words: "reset undo" }] },
  ],
};

export const piece = definePiece({
  name: "command-menu",
  title: "Command menu",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "command-menu.css", module: "command-menu.ts" },
  uses: ["button", "key-cap"],
  params: [
    {
      kind: "number",
      id: "width",
      label: "Width",
      group: "Shape",
      description: "In a narrow window it is as wide as there is room.",
      drives: { css: "--xpui-command-menu-width" },
      default: 560,
      min: 360,
      max: 720,
      step: 4,
      unit: "px",
    },
    {
      kind: "bool",
      id: "stands",
      label: "Stands open",
      group: "Shape",
      description: "It is open from the start, in a place of its own on the page. Ctrl K brings it over the page, and back. Once closed, it opens over the page.",
      drives: { attr: "data-xpui-stands" },
      default: false,
    },
  ],
  presets: [{ id: "open", title: "Standing open", values: { stands: true } }],
  markup: (root, { stands }) => commandMenuTag(root, { ...WORDS, stands }),
});
