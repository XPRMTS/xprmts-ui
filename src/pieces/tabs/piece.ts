import { definePiece, html } from "../../core/index.ts";
import { rowsMarkup, tabsTag, type TabsMarkup } from "./markup.ts";
import { defaults } from "./tabs.ts";

const words = (text: string) => html`<p class="xpui-tabs__text">${text}</p>`;

const HOLDS: Readonly<Record<string, Pick<TabsMarkup, "label" | "tabs">>> = {
  project: {
    label: "Project",
    tabs: [
      { name: "Overview", body: rowsMarkup([["Address", "relaunch.example"], ["Language", "English"], ["Time zone", "New York"]]) },
      { name: "Files", body: rowsMarkup([["Brand guide.pdf", "2.4 MB"], ["Cover.png", "860 KB"], ["Contracts", "7 files"]]) },
      { name: "Access", body: rowsMarkup([["You", "Owner"], ["Design team", "Can edit"], ["Anyone with the link", "No access"]]) },
      { name: "Activity", body: rowsMarkup([["Cover.png added", "Today"], ["Name changed", "Yesterday"], ["Project created", "Monday"]]) },
    ],
  },
  settings: {
    label: "Settings",
    tabs: [
      { name: "General", body: rowsMarkup([["Language", "English"], ["Time zone", "New York"], ["Week starts on", "Monday"]]) },
      { name: "Members", body: rowsMarkup([["Design team", "Can edit"], ["Everyone else", "Can read"], ["New members", "Ask first"]]) },
      { name: "Shared links", body: rowsMarkup([["Open for", "30 days"], ["Password", "Required"], ["Downloads", "Allowed"]]) },
      { name: "Exports", body: rowsMarkup([["Format", "PDF"], ["Pages", "All"], ["Color", "Full color"]]) },
      { name: "Storage", body: rowsMarkup([["Earlier versions", "Kept for a year"], ["Trash", "Emptied monthly"], ["Large files", "Ask first"]]) },
      { name: "Notifications", body: rowsMarkup([["Comments", "At once"], ["Finished exports", "At once"], ["Everything else", "Once a day"]]) },
      { name: "History", body: rowsMarkup([["Password changed", "Today"], ["Design team added", "Yesterday"], ["Project created", "Monday"]]) },
    ],
  },
  text: {
    label: "Handing over a project",
    tabs: [
      { name: "Files", body: words("All of them go along, with every earlier version. Nothing is copied, so there is one project before and one after.") },
      { name: "Links", body: words("The ones you have shared go on working. From then on the new owner decides who can open them, and can switch them off.") },
      { name: "People", body: words("Everyone who can open the project today still can tomorrow. You stay in it as someone who can edit, until the new owner changes that.") },
    ],
  },
};

export const piece = definePiece({
  name: "tabs",
  title: "Tabs",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "tabs.css", module: "tabs.ts" },
  params: [
    {
      kind: "enum",
      id: "holds",
      label: "Holds",
      group: "Content",
      description: "Four short tabs, more than there is room for, or a few with text in them. What you put in is up to you.",
      drives: { attr: "data-xpui-holds" },
      default: "project",
      options: [
        { value: "project", label: "A project" },
        { value: "settings", label: "Many settings" },
        { value: "text", label: "Text" },
      ],
    },
    {
      kind: "enum",
      id: "opens",
      label: "Arrow keys",
      group: "Use",
      description: "They open the next tab at once, or only go there. The second is for contents that take a while to load.",
      drives: { option: "opens" },
      default: defaults.opens,
      options: [
        { value: "arrows", label: "Open it at once" },
        { value: "enter", label: "Enter opens it" },
      ],
    },
    {
      kind: "bool",
      id: "share",
      label: "Share the width",
      group: "Shape",
      description: "In a narrow place they always do. Switched on, they do in a wide one too.",
      drives: { attr: "data-xpui-share" },
      default: false,
    },
    {
      kind: "number",
      id: "tall",
      label: "Least height",
      group: "Shape",
      description: "Of the panel. It is always as tall as its tallest contents, so what stands below never moves.",
      drives: { css: "--xpui-tabs-tall" },
      default: 0,
      min: 0,
      max: 480,
      step: 8,
      unit: "px",
    },
  ],
  presets: [
    { id: "project", title: "A project", values: {} },
    { id: "settings", title: "More than fit", values: { holds: "settings" } },
    { id: "text", title: "Text, opened with Enter", values: { holds: "text", opens: "enter", share: true } },
  ],
  markup: (root, { holds }) => tabsTag(root, HOLDS[holds]!),
});
