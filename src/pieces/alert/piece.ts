import { definePiece } from "../../core/index.ts";
import { defaults } from "./alert.ts";
import { alertTag, type AlertMarkup } from "./markup.ts";

type Words = Pick<AlertMarkup, "title" | "text" | "act" | "acted" | "says" | "ready" | "of">;

const SAYS = {
  trouble: { title: "Not saved", text: "The connection is gone.", act: "Try again", acted: "Saved", says: [{ title: "Saving your changes", text: "They are sent to the server. You can go on working." }, { title: "Saved", text: "The connection is back." }, { title: "Still not saved", text: "There is no connection yet." }] },
  warning: { title: "Storage is almost full", text: "1 GB of 50 GB is left.", act: "Make room", acted: "Done", says: [{ title: "Making room", text: "One moment." }, { title: "There is room again", text: "18 GB of 50 GB are free." }, { title: "Storage is still full", text: "Nothing could be moved." }] },
  notice: { title: "Files are read-only", text: "Only the owner can change them.", act: "Ask for access", acted: "Sent", says: [{ title: "Asking for access", text: "One moment." }, { title: "Asked for access", text: "The owner has your message." }, { title: "Not sent", text: "Ask again in a moment." }] },
  done: { title: "Export finished", text: "All 14 pages are ready.", act: "Open folder" },
} as const;
/** Work that is counted, and stopped on the way. */
const COUNTED = { title: "Export stopped", text: "9 of 14 pages are ready.", act: "Resume", acted: "Ready", says: [{ title: "Exporting", text: "14 pages in all." }, { title: "Export finished", text: "All 14 pages are ready." }, { title: "Export stopped", text: "The pages so far are kept." }], ready: 9, of: 14 } as const;

export const piece = definePiece({
  name: "alert",
  title: "Alert",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "alert.css", module: "alert.ts" },
  uses: ["button", "rolling-number"],
  params: [
    {
      kind: "enum",
      id: "tone",
      label: "Says",
      group: "Content",
      description: "That something went wrong, that something needs someone, something good to know, or that a thing is settled.",
      drives: { attr: "data-xpui-tone" },
      default: "warning",
      options: [
        { value: "trouble", label: "Went wrong" },
        { value: "warning", label: "Needs someone" },
        { value: "notice", label: "Good to know" },
        { value: "done", label: "Settled" },
      ],
    },
    {
      kind: "bool",
      id: "counts",
      label: "Counts its work",
      group: "Content",
      description: "The mark shows how much is ready: 9 of 14 pages. For an export, an upload, a move.",
      drives: { attr: "data-xpui-counts" },
      default: true,
    },
    {
      kind: "bool",
      id: "text",
      label: "With a sentence",
      group: "Content",
      description: "Says more under the title. Without it the title stands alone.",
      drives: { attr: "data-xpui-text" },
      default: true,
    },
    {
      kind: "bool",
      id: "answer",
      label: "With an answer",
      group: "Content",
      description: "One button for what can be done about it.",
      drives: { attr: "data-xpui-answer" },
      default: true,
    },
    {
      kind: "enum",
      id: "place",
      label: "Answer",
      group: "Shape",
      description: "Beside the words, or under them in the full width. In a narrow place it is always under them.",
      drives: { attr: "data-xpui-place" },
      default: "beside",
      options: [
        { value: "beside", label: "Beside" },
        { value: "below", label: "Below" },
      ],
    },
    {
      kind: "number",
      id: "closesMs",
      label: "Closes after",
      group: "Behaviour",
      description: "Once its work is done. Not while someone points at it or reads it with the keyboard. 0 leaves it there.",
      drives: { option: "closesMs" },
      default: defaults.closesMs,
      min: 0,
      max: 20000,
      step: 500,
      unit: "ms",
    },
  ],
  presets: [
    { id: "counted", title: "Work that stopped", values: {} },
    { id: "trouble", title: "Went wrong", values: { tone: "trouble", counts: false } },
    { id: "warning", title: "Needs someone", values: { tone: "warning", counts: false } },
    { id: "notice", title: "Good to know", values: { tone: "notice", counts: false } },
    { id: "done", title: "Settled", values: { tone: "done", counts: false } },
  ],
  markup: (root, { tone, counts, text, answer }) => {
    const { title, text: more, act, acted, says, ...work }: Words = counts && tone !== "done" ? COUNTED : SAYS[tone];
    const later = says?.map((one) => (text ? one : { title: one.title }));
    return alertTag(root, { tone, title, ...work, ...(text && { text: more }), ...(answer && { act, ...(acted && { acted }), ...(later && { says: later }) }) });
  },
});
