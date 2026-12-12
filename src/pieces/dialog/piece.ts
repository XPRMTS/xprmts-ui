import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./dialog.ts";
import { dialogTag, type DialogWords } from "./markup.ts";

const HOLDS: Readonly<Record<string, DialogWords>> = {
  question: {
    opener: "Delete project",
    title: "Delete this project?",
    text: "Its 12 files and all their links go too.\nYou can’t undo this.",
    no: "Keep it",
    yes: "Delete project",
    working: "Deleting",
    done: "Deleted",
    failed: "Try again",
  },
  field: {
    opener: "Rename",
    title: "Rename project",
    field: { label: "Name", name: "name", value: "Website relaunch", missing: "A project needs a name" },
    no: "Cancel",
    yes: "Rename",
    working: "Saving",
    done: "Renamed",
    failed: "Try again",
  },
  long: {
    opener: "Hand over project",
    title: "Before you hand it over",
    body: html`<p class="xpui-dialog__text"><b>Files.</b> All of them go along, with every earlier version. Nothing is copied, so there is one project before and one after.</p>
<p class="xpui-dialog__text"><b>Links.</b> The ones you have shared go on working. From then on the new owner decides who can open them, and can switch them off.</p>
<p class="xpui-dialog__text"><b>People.</b> Everyone who can open the project today still can tomorrow. You stay in it as someone who can edit, until the new owner changes that.</p>
<p class="xpui-dialog__text"><b>Exports.</b> What is being exported at that moment is finished first. Exports planned for later are dropped, and the new owner sets them up again.</p>
<p class="xpui-dialog__text"><b>The way back.</b> There is none from your side. Only the new owner can hand the project back to you.</p>`,
    no: "Not now",
    yes: "Hand over",
    working: "Handing over",
    done: "Handed over",
    failed: "Try again",
  },
};

export const piece = definePiece({
  name: "dialog",
  title: "Dialog",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "dialog.css", module: "dialog.ts" },
  uses: ["button"],
  params: [
    {
      kind: "enum",
      id: "holds",
      label: "Holds",
      group: "Content",
      description: "A question, one field to fill in, or something long to read first. What you put in is up to you.",
      drives: { attr: "data-xpui-holds" },
      default: "question",
      options: [
        { value: "question", label: "A question" },
        { value: "field", label: "A field" },
        { value: "long", label: "A long text" },
      ],
    },
    {
      kind: "bool",
      id: "loses",
      label: "Something is lost",
      group: "Content",
      description: "For good. Pointed at, the answer that does it takes the colour of trouble, and the keyboard starts on the answer that does no harm.",
      drives: { attr: "data-xpui-loses" },
      default: true,
    },
    {
      kind: "bool",
      id: "outside",
      label: "A press beside it closes",
      group: "Closing",
      description: "It counts as the harmless answer. Switched off, the dialog only nods: it has to be answered.",
      drives: { option: "outside" },
      default: defaults.outside,
    },
    {
      kind: "enum",
      id: "answers",
      label: "Answers",
      group: "Shape",
      description: "Where two don’t fit side by side they go one above the other by themselves.",
      drives: { attr: "data-xpui-answers" },
      default: "row",
      options: [
        { value: "row", label: "Side by side" },
        { value: "stack", label: "One above the other" },
      ],
    },
    {
      kind: "number",
      id: "width",
      label: "Width",
      group: "Shape",
      description: "In a narrow window it is as wide as there is room.",
      drives: { css: "--xpui-dialog-width" },
      default: 384,
      min: 300,
      max: 560,
      step: 4,
      unit: "px",
    },
    {
      kind: "bool",
      id: "stands",
      label: "Stands open",
      group: "Shape",
      description: "It is open from the start, in a place of its own on the page. Once closed, it opens over the page.",
      drives: { attr: "data-xpui-stands" },
      default: false,
    },
  ],
  presets: [
    { id: "question", title: "A question", values: {} },
    { id: "field", title: "One field", values: { holds: "field", loses: false } },
    { id: "long", title: "A long text", values: { holds: "long", loses: false, outside: true } },
    { id: "open", title: "Standing open", values: { stands: true } },
  ],
  markup: (root, { holds, loses, outside, stands }) => dialogTag(root, { ...HOLDS[holds]!, loses, outside, stands }),
});
