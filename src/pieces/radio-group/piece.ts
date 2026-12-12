import { definePiece } from "../../core/index.ts";
import { radioGroupTag, type RadioGroup } from "./markup.ts";

const groups: Readonly<Record<string, RadioGroup>> = {
  three: {
    title: "Who can open this report",
    name: "who",
    chosen: "team",
    choices: [
      { value: "me", words: "Only me", more: "Sent links stop working." },
      { value: "team", words: "My team", more: "They can all comment." },
      { value: "link", words: "Anyone with the link", more: "No account needed." },
    ],
  },
  who: {
    title: "Who can open this report",
    name: "who",
    chosen: "team",
    choices: [
      { value: "me", words: "Only me", note: "Nobody else, even with the link", more: "Links you sent before stop working." },
      { value: "team", words: "My team", note: "Everyone in this workspace", more: "They can read and comment. People who join later can too." },
      { value: "link", words: "Anyone with the link", note: "No account needed", more: "The link can be passed on, and you don’t see who opens it." },
      { value: "public", words: "Public on the web", note: "Turned off by the owner", disabled: true },
    ],
  },
  when: {
    title: "Send the report",
    name: "when",
    chosen: "monday",
    choices: [
      { value: "monday", words: "Every Monday", note: "At 8:00 in your time zone" },
      { value: "month", words: "On the first of the month", note: "With the month before" },
      { value: "asked", words: "Only when I ask", note: "From the menu of the report" },
    ],
  },
  needed: {
    title: "Where the export goes",
    name: "where",
    required: true,
    refused: true,
    trouble: "Choose one before you export",
    choices: [
      { value: "here", words: "To this computer", note: "It starts right away" },
      { value: "mail", words: "To my email", note: "A link that works for seven days" },
      { value: "archive", words: "To the archive", note: "Everyone in this workspace finds it there" },
    ],
  },
};

export const piece = definePiece({
  name: "radio-group",
  title: "Radio group",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "radio-group.css", module: "radio-group.ts" },
  params: [
    {
      kind: "enum",
      id: "question",
      label: "Question",
      group: "Question",
      description: "Words that tell more once they are chosen, rows that say what they mean before that, or both. In the needed one nothing has been chosen, and it says so.",
      drives: { attr: "data-xpui-question" },
      default: "three",
      options: [
        { value: "three", label: "Short" },
        { value: "when", label: "One line each" },
        { value: "who", label: "Tells all of it" },
        { value: "needed", label: "One that is needed" },
      ],
    },
    {
      kind: "enum",
      id: "rows",
      label: "Rows",
      group: "Question",
      description: "Cards for the one question that matters. Quiet cards or a plain list where there are several.",
      drives: { attr: "data-xpui-rows" },
      default: "cards",
      options: [
        { value: "cards", label: "Cards" },
        { value: "quiet", label: "Quiet cards" },
        { value: "list", label: "List" },
      ],
    },
    {
      kind: "bool",
      id: "disabled",
      label: "Off",
      group: "Question",
      description: "Shows what is chosen, and lets nobody change it.",
      drives: { attr: "data-xpui-disabled" },
      default: false,
    },
  ],
  presets: [
    { id: "cards", title: "Cards", values: {} },
    { id: "telling", title: "Telling cards", values: { question: "who" } },
    { id: "quiet", title: "Quiet cards", values: { question: "when", rows: "quiet" } },
    { id: "list", title: "List", values: { question: "when", rows: "list" } },
    { id: "needed", title: "Needed", values: { question: "needed" } },
  ],
  markup: (root, { question, disabled }) => radioGroupTag(root, { ...groups[question]!, disabled }),
});
