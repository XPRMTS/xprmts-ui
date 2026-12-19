import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./hold-to-burn.ts";

const TITLE = "Draft contract";

export const piece = definePiece({
  name: "hold-to-burn",
  title: "Hold to burn",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "hold-to-burn.css", module: "hold-to-burn.ts" },
  params: [
    {
      kind: "number",
      id: "holdMs",
      label: "Hold for",
      group: "Holding",
      description: "How long until it is gone. The page's speed never changes it: it is there for safety.",
      drives: { option: "holdMs" },
      default: defaults.holdMs,
      min: 600,
      max: 5000,
      step: 100,
      unit: "ms",
    },
    {
      kind: "bool",
      id: "undo",
      label: "Can be put back",
      group: "Holding",
      description: "Offers the way back once it is gone. Switch it off where there is none.",
      drives: { attr: "data-xpui-undo" },
      default: true,
    },
    {
      kind: "bool",
      id: "vibration",
      label: "Vibration",
      group: "Holding",
      description: "A short buzz when it is gone, on phones that can.",
      drives: { option: "vibration" },
      default: defaults.vibration,
    },
    {
      kind: "number",
      id: "roughness",
      label: "Roughness",
      group: "Look",
      description: "How uneven the burned edge is, from a smooth arc to torn.",
      drives: { option: "roughness" },
      default: defaults.roughness,
      min: 0,
      max: 1.8,
      step: 0.1,
    },
  ],
  presets: [
    { id: "house", title: "House", values: {} },
    { id: "final", title: "No way back", values: { holdMs: 2500, undo: false } },
  ],
  markup: (root, { undo }) => html`<div ${root} role="group" aria-label="${TITLE}">
  <div class="xpui-hold-to-burn__stage">
    <div class="xpui-hold-to-burn__under" aria-hidden="true"><span><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7">
      <path d="M12 7h15l9 9v14l-5-2-4 5-4-2-5 5-6-3zM27 7v9h9M18 19h4m-4 5h12"></path>
      <path d="M15 40h1m7-3h1m5 4h1m3-6h1"></path>
    </svg>Deleted</span></div>
    <div class="xpui-hold-to-burn__front"></div>
    <div class="xpui-hold-to-burn__char"></div>
    <div class="xpui-hold-to-burn__paper">
      <p class="xpui-hold-to-burn__title">${TITLE}</p>
      <p class="xpui-hold-to-burn__meta">3 pages, edited today</p>
      <p class="xpui-hold-to-burn__text">This agreement begins on March 1 and runs for twelve months. Either side may end it in writing, two months ahead.</p>
    </div>
    ${undo ? html`<button class="xpui-hold-to-burn__back" type="button"><svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3 3 8l5 5M3 8h9a4.5 4.5 0 0 1 0 9H9"></path></svg>Put it back</button>` : ""}
    <button class="xpui-hold-to-burn__hold" type="button">
      <span class="xpui-hold-to-burn__word" data-xpui-when="rest armed"><svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M10 2c1 4-3 5-3 8L5 8c-4 6 1 10 5 10 7 0 9-8 0-16Z"></path><path d="M10 18q-4-2 .5-6 4 5-.5 6Z"></path></svg>Hold to delete</span>
      <span class="xpui-hold-to-burn__word" data-xpui-when="held">Keep holding</span>
      <span class="xpui-hold-to-burn__word" data-xpui-when="tap">Hold longer to delete</span>
      <span class="xpui-hold-to-burn__word" data-xpui-when="stopped">Stopped, nothing deleted</span>
      <span class="xpui-hold-to-burn__word" data-xpui-when="run">Deleting</span>
    </button>
  </div>
  <button class="xpui-hold-to-burn__skip" type="button">
    <span class="xpui-hold-to-burn__word" data-xpui-when="rest tap stopped">Delete without holding</span>
    <span class="xpui-hold-to-burn__word" data-xpui-when="armed">Press again to delete</span>
    <span class="xpui-hold-to-burn__word" data-xpui-when="run">Press again to stop</span>
  </button>
  <span class="xpui-hold-to-burn__said" role="status"></span>
</div>`,
});
