import { KNOWS_GROUNDS } from "./color.ts";

/** Closed, and nothing cut off, until the piece says otherwise. */
const slice = "var(--xpui-cut-slice, 0px)";
const gap = "var(--xpui-cut-gap, 0px)";
const corner = `min(var(--xpui-radius-cut), ${gap})`;
/** While it is closed, the block goes on for 2px under the slice: two edges that only touch let the ground show between them. */
const blockEnd = `max(0px, calc(${slice} + ${gap} - max(0px, 2px - 2 * ${gap})))`;
const sliceStart = `max(0px, calc(100% - ${slice}))`;

const mix = (share: number, other: string): string => `color-mix(in oklab, var(--xpui-accent) ${share}%, ${other})`;

/**
 * What every piece of the Slice look draws the same way.
 *
 * The cut: two layers of the same size, one on top of the other, `xpui-cut__block` and `xpui-cut__slice`. The piece says
 * on them, or on anything around them, how wide the slice is (`--xpui-cut-slice`, a length or a share in %) and how far the
 * gap stands open (`--xpui-cut-gap`). Nothing is laid out again when they change, and a right-to-left page gets it mirrored.
 *
 * The light under a finger: src/behaviours/light.ts puts it there and takes it away.
 */
export const sliceCss = `.xpui-cut__block {
  clip-path: inset(0 ${blockEnd} 0 0 round 0 ${corner} ${corner} 0);
}
.xpui-cut__slice {
  clip-path: inset(0 0 0 ${sliceStart} round ${corner} 0 0 ${corner});
}
.xpui-cut__block:dir(rtl) {
  clip-path: inset(0 0 0 ${blockEnd} round ${corner} 0 0 ${corner});
}
.xpui-cut__slice:dir(rtl) {
  clip-path: inset(0 ${sliceStart} 0 0 round 0 ${corner} ${corner} 0);
}

.xpui-light {
  position: absolute;
  left: var(--xpui-light-x);
  top: var(--xpui-light-y);
  width: 170px;
  height: 170px;
  margin: -85px;
  border-radius: 50%;
  background: radial-gradient(closest-side, ${mix(46, "transparent")}, transparent);
  opacity: 0;
  scale: 0.2;
  pointer-events: none;
}
.xpui-light[data-xpui-on="block"] {
  width: 260px;
  height: 260px;
  margin: -130px;
}
${KNOWS_GROUNDS} {
  .xpui-light[data-xpui-on="block"] {
    background: radial-gradient(closest-side, light-dark(${mix(88, "white")}, ${mix(78, "white")}), light-dark(${mix(80, "transparent")}, ${mix(42, "transparent")}) 40%, transparent);
  }
}
.xpui-light[data-xpui-on="accent"] {
  width: 260px;
  height: 260px;
  margin: -130px;
  background: radial-gradient(closest-side, ${mix(62, "white")}, transparent 70%);
}
.xpui-light[data-xpui-lit="held"] {
  opacity: 1;
  scale: 1;
  transition: opacity calc(var(--xpui-time-press) * 0.8) linear, scale var(--xpui-time-spread) var(--xpui-ease-out);
}
.xpui-light[data-xpui-lit="gone"] {
  translate: var(--xpui-light-run, 0px);
  scale: 0.6;
  transition:
    opacity var(--xpui-time-light) var(--xpui-ease-morph),
    translate var(--xpui-time-leave) var(--xpui-ease-out),
    scale var(--xpui-time-leave) var(--xpui-ease-out);
}
/* less movement: it comes up where it is, and goes */
@media (prefers-reduced-motion: reduce) {
  .xpui-light { scale: 1 !important; translate: none !important; }
}
html.still .xpui-light, [data-xpui-motion="reduced"] .xpui-light { scale: 1 !important; translate: none !important; }
@media (forced-colors: active) {
  .xpui-light { display: none; }
}
`;
