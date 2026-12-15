import { definePiece, html, type Html } from "../../core/index.ts";
import { segmentedSwitchMarkup, type Choice } from "../segmented-switch/markup.ts";
import { defaults } from "./drawer.ts";
import { drawerTag, rowMarkup, type DrawerWords } from "./markup.ts";

const pick = (label: string, choices: readonly (string | Choice)[], hint?: string): Html =>
  rowMarkup(label, segmentedSwitchMarkup({ label, name: label.toLowerCase().replaceAll(" ", "-"), choices, fills: true }), hint);
const words = (title: string, text: string): Html => html`<p class="xpui-drawer__text"><b>${title}.</b> ${text}</p>`;

const exports = [pick("Format", ["PDF", "PNG", "SVG"]), pick("Pages", ["All", "This page"])];

const HOLDS: Readonly<Record<string, (stands: boolean) => DrawerWords>> = {
  export: (stands) => ({
    opener: "Export",
    title: "Export",
    body: html`${exports}${stands ? "" : [pick("Made for", ["Screens", "Printing"], "For printing it has marks to cut along"), pick("Color", ["Full color", { name: "Grayscale", value: "black and white" }])]}`,
    main: { label: "Export", working: "Exporting", done: "Exported", failed: "Try again" },
  }),
  help: () => ({
    opener: "What happens then?",
    title: "Handing over a project",
    body: html`${[
      words("Files", "All of them go along, with every earlier version. Nothing is copied, so there is one project before and one after."),
      words("Links", "The ones you have shared go on working. From then on the new owner decides who can open them, and can switch them off."),
      words("People", "Everyone who can open the project today still can tomorrow. You stay in it as someone who can edit, until the new owner changes that."),
      words("Exports", "What is being exported at that moment is finished first. Exports planned for later are dropped, and the new owner sets them up again."),
      words("Comments", "They stay where they are, with the names of the people who wrote them. The new owner can close them, and nobody can change them."),
      words("The way back", "There is none from your side. Only the new owner can hand the project back to you."),
    ]}`,
  }),
};

export const piece = definePiece({
  name: "drawer",
  title: "Drawer",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "drawer.css", module: "drawer.ts" },
  uses: ["button", "segmented-switch"],
  params: [
    {
      kind: "enum",
      id: "holds",
      label: "Holds",
      group: "Content",
      description: "A few settings with a button below, or something longer to read. What you put in is up to you.",
      drives: { attr: "data-xpui-holds" },
      default: "export",
      options: [
        { value: "export", label: "Settings" },
        { value: "help", label: "A long text" },
      ],
    },
    {
      kind: "enum",
      id: "edge",
      label: "Comes from",
      group: "Shape",
      description: "Center the panel or choose an edge. On narrow screens, side panels open from below.",
      drives: { attr: "data-xpui-edge" },
      default: "center",
      options: [
        { value: "center", label: "Center" },
        { value: "end", label: "The end of a line" },
        { value: "start", label: "The start of a line" },
        { value: "bottom", label: "Below" },
      ],
    },
    {
      kind: "number",
      id: "width",
      label: "Width",
      group: "Shape",
      description: "56px of the page always stay free beside it. From below it takes the width of a narrow window.",
      drives: { css: "--xpui-drawer-width" },
      default: 404,
      min: 300,
      max: 640,
      step: 4,
      unit: "px",
    },
    {
      kind: "bool",
      id: "outside",
      label: "A press beside it closes",
      group: "Closing",
      description: "Switch it off where something typed would be lost. Escape, Close and pulling it out still close it.",
      drives: { option: "outside" },
      default: defaults.outside,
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
    { id: "export", title: "Settings", values: {} },
    { id: "below", title: "From below", values: { edge: "bottom", width: 480 } },
    { id: "help", title: "A long text", values: { holds: "help", edge: "start" } },
    { id: "open", title: "Standing open", values: { stands: true } },
  ],
  // rootAttributes omits defaults. The generic drawer still opens from the end without an edge.
  markup: (root, { holds, stands, edge }) => drawerTag(
    edge === "center" ? html`${root} data-xpui-edge="center"` : root,
    { ...HOLDS[holds]!(stands), stands },
  ),
});
