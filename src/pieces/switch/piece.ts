import { definePiece } from "../../core/index.ts";
import { switchTag } from "./markup.ts";
import { defaults } from "./switch.ts";

const words = {
  off: "Off",
  on: "On, every night at 2:00",
  turningOn: "Setting it up",
  turningOff: "Turning it off",
  failed: "No answer. Press to try again",
};

export const piece = definePiece({
  name: "switch",
  title: "Switch",
  version: "2.0.0",
  linkVersion: 1,
  files: { css: "switch.css", module: "switch.ts" },
  params: [
    {
      kind: "bool",
      id: "on",
      label: "On",
      group: "State",
      description: "How it stands when the page opens.",
      drives: { attr: "data-xpui-on" },
      default: false,
    },
    {
      kind: "enum",
      id: "state",
      label: "State",
      group: "State",
      description: "Ready, or as a server can send it: still at work, failed, or off limits.",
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
      id: "giveUpMs",
      label: "Gives up after",
      group: "State",
      description: "How long it waits for an answer. Then it goes back and says that it did not work. At 0 it waits for as long as it takes.",
      drives: { option: "giveUpMs" },
      default: defaults.giveUpMs,
      min: 0,
      max: 120_000,
      step: 1000,
      unit: "ms",
    },
  ],
  presets: [
    { id: "off", title: "Off", values: {} },
    { id: "on", title: "On", values: { on: true } },
    { id: "failed", title: "Failed", values: { state: "failed" } },
    { id: "disabled", title: "Disabled", values: { state: "disabled" } },
  ],
  markup: (root, { on, state }) =>
    switchTag(root, {
      name: "Nightly backup",
      words: state === "disabled" ? "Only an owner can change this" : words,
      field: "backup",
      on,
      disabled: state === "disabled",
      ...((state === "working" || state === "failed") && { state }),
    }),
});
