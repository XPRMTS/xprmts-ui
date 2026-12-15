import { definePiece, html, type Html } from "../../core/index.ts";
import { choiceMarkup, chooseMarkup, type Thing } from "./markup.ts";

interface Sample {
  readonly title: string;
  readonly text: string;
  readonly choice: Html;
  readonly foot: Html;
}

const rooms: readonly Thing[] = [
  { value: "garden", name: "Garden room", detail: "Ground floor, door to the courtyard", colour: "#5c8a6a" },
  { value: "corner", name: "Corner room", detail: "Second floor, light from two sides", colour: "#c27a4e" },
  { value: "attic", name: "Attic", detail: "Third floor, under the roof", colour: "#7a80b8" },
];

const colours: readonly Thing[] = [
  { value: "black-blue", name: "Black blue", accent: "black-blue" },
  { value: "teal", name: "Teal", accent: "teal" },
  { value: "berry", name: "Berry", accent: "berry" },
  { value: "graphite", name: "Graphite", accent: "graphite" },
];

const samples: Readonly<Record<"rooms" | "colours", Sample>> = {
  rooms: {
    title: "Your stay",
    text: "Three nights, 12 to 15 March.",
    choice: choiceMarkup({ label: "Rooms", field: "room", things: rooms, used: "garden" }),
    foot: chooseMarkup({
      choose: "Take this one", working: "Saving", chosen: "Yours", failed: "Try again", notDone: "Not saved", inUse: "Your room",
      count: "{at} of {all}", heard: "{name} is your room.", heardFailed: "That did not work. You still have the room you had.",
    }),
  },
  colours: {
    title: "Accent color",
    text: "Pull a color across, then choose it.",
    choice: choiceMarkup({ label: "Colors", field: "colour", things: colours, used: "black-blue" }),
    foot: chooseMarkup({ choose: "Choose", chosen: "Chosen", inUse: "In use", count: "{at} of {all}", heard: "{name} is in use." }),
  },
};

export const piece = definePiece({
  name: "expanding-picker",
  title: "Expanding picker",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "expanding-picker.css", module: "expanding-picker.ts" },
  uses: ["button"],
  params: [
    {
      kind: "enum",
      id: "holds",
      label: "Holds",
      group: "Content",
      description: "Three rooms, or the four accent colors.",
      drives: { attr: "data-xpui-holds" },
      default: "rooms",
      options: [
        { value: "rooms", label: "Rooms" },
        { value: "colours", label: "Colors" },
      ],
    },
    {
      kind: "enum",
      id: "layout",
      label: "Text",
      group: "Shape",
      description: "Below the slices or beside them. Where there is no room beside, it goes below.",
      drives: { attr: "data-xpui-layout" },
      default: "below",
      options: [
        { value: "below", label: "Below" },
        { value: "beside", label: "Beside" },
      ],
    },
    {
      kind: "bool",
      id: "box",
      label: "Panel",
      group: "Shape",
      description: "A line and a background around all of it.",
      drives: { attr: "data-xpui-box" },
      default: true,
    },
    {
      kind: "number",
      id: "width",
      label: "Width",
      group: "Shape",
      description: "The widest it gets. Twice this when the text is beside.",
      drives: { css: "--xpui-expanding-picker-width" },
      default: 340,
      min: 260,
      max: 560,
      step: 10,
      unit: "px",
    },
    {
      kind: "number",
      id: "height",
      label: "Height of the slices",
      group: "Shape",
      description: "How tall the row is.",
      drives: { css: "--xpui-expanding-picker-height" },
      default: 188,
      min: 120,
      max: 280,
      step: 4,
      unit: "px",
    },
  ],
  presets: [
    { id: "rooms", title: "Rooms", values: {} },
    { id: "colours", title: "Colors", values: { holds: "colours" } },
    { id: "beside", title: "Beside", values: { layout: "beside", width: 300, height: 168 } },
  ],
  markup(root, { holds }) {
    const { title, text, choice, foot } = samples[holds];
    return html`<form ${root}>
  ${choice}
  <div class="xpui-expanding-picker__panel">
    <h3 class="xpui-expanding-picker__title">${title}</h3>
    <p class="xpui-expanding-picker__text">${text}</p>
    <div class="xpui-expanding-picker__foot">${foot}</div>
  </div>
</form>`;
  },
});
