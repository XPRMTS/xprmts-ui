import { definePiece, html } from "../../../../src/core/index.ts";
import { defaults } from "./lamp.ts";

/**
 * A stand-in for a real piece. It is small, but it has one parameter of every kind and drives all three places a value
 * can land, so the build, the exports and the studio page can be proved on it.
 */
export const piece = definePiece({
  name: "lamp",
  title: "Lamp",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "lamp.css", module: "lamp.ts" },
  params: [
    {
      kind: "number",
      id: "size",
      label: "Size",
      group: "Shape",
      description: "The width of the light.",
      drives: { css: "--xpui-lamp-size" },
      default: 240,
      min: 120,
      max: 480,
      step: 4,
      unit: "px",
    },
    {
      kind: "enum",
      id: "side",
      label: "Light from",
      group: "Shape",
      description: "Where the light falls from.",
      drives: { attr: "data-xpui-side" },
      default: "below",
      options: [
        { value: "below", label: "Below" },
        { value: "above", label: "Above" },
      ],
    },
    {
      kind: "bool",
      id: "marks",
      label: "Corner marks",
      group: "Shape",
      description: "Frames the light like a viewfinder.",
      drives: { attr: "data-xpui-marks" },
      default: false,
    },
    {
      kind: "color",
      id: "glow",
      label: "Glow",
      group: "Light",
      description: "The colour of the light. A token follows the look.",
      drives: { css: "--xpui-lamp-glow" },
      default: "flame-glow",
    },
    {
      kind: "number",
      id: "brightness",
      label: "Brightness",
      group: "Light",
      description: "How far it lights up, from nothing to full.",
      drives: { option: "brightness" },
      default: defaults.brightness,
      min: 0.1,
      max: 1,
      step: 0.05,
    },
    {
      kind: "spring",
      id: "spring",
      label: "Rise",
      group: "Motion",
      description: "How the light rises and falls.",
      drives: { option: "spring" },
      default: defaults.spring,
    },
    {
      kind: "easing",
      id: "press",
      label: "Press",
      group: "Motion",
      description: "The curve of the button's answer to the pointer.",
      drives: { css: "--xpui-lamp-press" },
      default: "out",
    },
  ],
  presets: [
    { id: "house", title: "House", values: {} },
    { id: "ember", title: "Ember", values: { look: "tetraxp", side: "above", brightness: 1 } },
  ],
  markup: (root) => html`<section ${root}>
  <h2 class="xpui-lamp__title">Leave a light <em>on</em>.</h2>
  <button class="xpui-lamp__button" type="button" aria-pressed="false">Light it</button>
</section>`,
});
