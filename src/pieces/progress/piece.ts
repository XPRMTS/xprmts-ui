import { definePiece, html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { progressInside } from "./markup.ts";

// Four equal files. The developing edge follows the visible front of the bar.
function contactSheet(share: number) {
  const frames = [
    [27, 30, 15, "M0 59L16 48 25 51 61 28 76 39 84 35 100 45", "M0 52Q32 54 100 86"],
    [61, 40, 26, "M0 41L27 51 50 47 76 66 100 55", "M0 91Q42 56 100 63"],
    [48, 25, 10, "M0 74L15 45 25 49 39 38 65 57 78 50 100 60", "M0 49Q67 65 100 94"],
    [72, 35, 19, "M0 42L23 35 40 45 48 43 80 66 100 53", "M0 84Q40 72 100 49"],
  ] as const;
  return html`<div class="xpui-progress__contact" aria-hidden="true" style="--xpui-progress-reveal: ${share}">${frames.map(([x, y, radius, ridge, hill], i) =>
    html`<span class="xpui-progress__print" style="--xpui-progress-index: ${i}"><svg viewBox="0 0 100 100">
    <circle cx="${x}" cy="${y}" r="${radius}"/>
    <path class="xpui-progress__ridge" d="${ridge}V100H0Z"/>
    <path class="xpui-progress__hill" d="${hill}V100H0Z"/>
    <g fill="none" stroke="currentColor" stroke-width=".7">${Array.from({ length: 13 }, (_, j) =>
      html`<path transform="translate(0 ${j * 3})" d="${hill}"/>`)}</g>
    </svg></span>`)}</div>`;
}

export const piece = definePiece({
  name: "progress",
  title: "Progress",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "progress.css", module: "progress.ts" },
  uses: ["button"],
  params: [
    {
      kind: "number",
      id: "share",
      label: "Done so far",
      group: "Progress",
      description: "How much of the work is done when the page opens. At 100 the fill closes and the words say Done.",
      drives: { attr: "data-xpui-share" },
      default: 45,
      min: 0,
      max: 100,
      step: 1,
      unit: "%",
    },
    {
      kind: "bool",
      id: "unknown",
      label: "Length not known",
      group: "Progress",
      description: "A blade travels from side to side, because nobody can say how far it is.",
      drives: { attr: "data-xpui-unknown" },
      default: false,
    },
    {
      kind: "bool",
      id: "button",
      label: "Photo example",
      group: "Example",
      description: "Show four sample photos and the playback control. The demo runs on this device.",
      drives: { attr: "data-xpui-button" },
      default: true,
    },
  ],
  presets: [
    { id: "unknown", title: "Not known", values: { unknown: true, button: false } },
    { id: "done", title: "Done", values: { share: 100, button: false } },
    { id: "begun", title: "Just begun", values: { share: 1 } },
  ],
  markup: (root, { share, unknown, button }) => {
    const value = unknown ? null : Number(share) / 100;
    const bar = progressInside({ label: button ? "Photo upload" : "Uploading photos", share: value, working: button ? "Preparing" : "Working" });
    if (!button) return html`<div ${root}>${bar}</div>`;
    const label = value === 1 ? "Replay" : value ? "Resume" : "Start";
    return html`<div ${root}>
      ${contactSheet(value ?? 0)}
      ${bar}
      <div class="xpui-progress__start">
        <span class="xpui-progress__count">${unknown ? 0 : Math.floor(Number(share) / 25)} of 4 complete</span>
        ${buttonMarkup({ label, className: "xpui-progress__button" })}
      </div>
    </div>`;
  },
});
