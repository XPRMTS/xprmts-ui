import { definePiece, html } from "../../core/index.ts";
import { readoutInside } from "./markup.ts";

const CHANGES = { live: "+12 in the last minute", stopped: "Stopped at 11:20", trouble: "Last number at 11:20" } as const;

export const piece = definePiece({
  name: "live-readout",
  title: "Live readout",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "live-readout.css", module: "live-readout.ts" },
  uses: ["rolling-number", "status-light"],
  params: [
    {
      kind: "number",
      id: "room",
      label: "Room for digits",
      group: "Shape",
      description: "How many digits its longest number has. The words on the left never move for it.",
      drives: { css: "--xpui-live-readout-room" },
      default: 4,
      min: 1,
      max: 7,
      step: 1,
    },
    {
      kind: "enum",
      id: "state",
      label: "Light",
      group: "Content",
      description: "Whether numbers come in.",
      drives: { attr: "data-xpui-state" },
      default: "live",
      options: [
        { value: "live", label: "Live" },
        { value: "stopped", label: "Stopped" },
        { value: "trouble", label: "Trouble" },
      ],
    },
  ],
  presets: [{ id: "stopped", title: "Stopped", values: { state: "stopped" } }],
  markup: (root, { state }) => html`<div ${root}>${readoutInside({ label: "Power", number: "842", unit: "W", state, change: CHANGES[state] })}</div>`,
});
