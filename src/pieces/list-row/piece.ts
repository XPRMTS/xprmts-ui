import { definePiece, html, type Html } from "../../core/index.ts";
import { badgeMarkup, badgeStates } from "../badge/markup.ts";
import { listRows } from "./markup.ts";

const rows = [
  { title: "Draft contract", line: "3 pages, edited today", time: "11:20", state: "working" },
  { title: "Meeting notes", line: "Monday, from 9:30 to 10:15", time: "9:30", state: "waiting", unread: true },
  { title: "Floor plan, level 2", line: "Version 4", time: "Friday", state: "done", unread: true },
  { title: "Opening hours", line: "Shared with you", time: "3 May", state: "done" },
] as const;

/** Invented names, of nobody who is known by one. */
const people = [
  { title: "Ada Lunmoor", line: "In a call until 11:00", time: "10:42", state: "busy" },
  { title: "Suna Kelbry", line: "Answers within the hour", time: "10:38", state: "online" },
  { title: "Mira Tolvane", line: "Back at noon", time: "9:15", state: "away" },
  { title: "Jori Oakfen", line: "Until Monday", time: "Friday", state: "offline" },
] as const;

const words = { working: "Draft", waiting: "In review", done: "Final" } as const;

const badgeOf = (state: keyof typeof words): Html => html`<span class="xpui-badge">${badgeMarkup("is", { is: { ...badgeStates[state], word: words[state] } })}</span>`;

export const piece = definePiece({
  name: "list-row",
  title: "List row",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "list-row.css", module: "list-row.ts" },
  uses: ["button", "badge", "checkbox", "status-light"],
  params: [
    {
      kind: "enum",
      id: "end",
      label: "At the end",
      group: "Row",
      description: "What stands at the end of each row. The button marks an unread one as read.",
      drives: { attr: "data-xpui-end" },
      default: "text",
      options: [
        { value: "text", label: "Text" },
        { value: "button", label: "Button" },
        { value: "badge", label: "Badge" },
        { value: "none", label: "Nothing" },
      ],
    },
    {
      kind: "bool",
      id: "press",
      label: "Leads somewhere",
      group: "Row",
      description: "Each row is a link, and lights up when it is pointed at.",
      drives: { attr: "data-xpui-press" },
      default: true,
    },
    {
      kind: "bool",
      id: "light",
      label: "Status light",
      group: "Row",
      description: "The rows are people, each with a light for their state. The light brings a script of its own.",
      drives: { attr: "data-xpui-light" },
      default: false,
    },
    {
      kind: "bool",
      id: "choose",
      label: "Can be chosen",
      group: "Row",
      description: "A press ticks a row. With Shift held it takes all rows from the last one, and a bracket shows which. The box brings a script of its own.",
      drives: { attr: "data-xpui-choose" },
      default: false,
    },
  ],
  presets: [
    { id: "button", title: "With a button", values: { end: "button" } },
    { id: "badge", title: "With a badge", values: { end: "badge" } },
    { id: "people", title: "People, with their state", values: { light: true } },
    { id: "choose", title: "Several to choose", values: { choose: true } },
  ],
  markup: (root, { end, press, light, choose }) => {
    const leads = (i: number) => (choose ? { choose: { name: "row", value: String(i + 1) } } : press ? { href: `#row-${i + 1}` } : {});
    if (light) return html`<ul ${root}>${listRows(people.map(({ time, ...one }, i) => ({ ...one, end: end === "none" ? "" : time, ...leads(i) })))}</ul>`;
    return html`<ul ${root}>${listRows(
      rows.map((row, i) => ({ title: row.title, line: row.line, end: end === "none" ? "" : end === "badge" ? badgeOf(row.state) : row.time, ...("unread" in row && { unread: "not read yet", ...(end === "button" && { read: "Mark as read" }) }), ...leads(i) })),
    )}</ul>`;
  },
});
