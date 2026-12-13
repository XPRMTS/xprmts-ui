const apart = "var(--xpui-copies-apart, 0)";
/** How far each of the two sheets steps aside. Both are smaller by as much, so together they are as large as the button was. */
const step = `calc(${apart} * clamp(3px, calc(var(--xpui-space-2) * 0.45), 4.5px))`;
const mine = ".xpui-button.xpui-copies";

/**
 * The button that copies (src/behaviours/copies.ts): `xpui-copies` on any button of ours. At rest there is nothing to see of
 * it. Only its two sheets move, by `--xpui-copies-apart`, and the colour that then runs over the button is its own slice.
 */
export const copiesCss = `${mine} {
  isolation: isolate;
  --xpui-copies-x: calc(${step} * -1);
}
${mine}:dir(rtl) {
  --xpui-copies-x: ${step};
}
.xpui-copies__sheet {
  position: absolute;
  inset: ${step};
  z-index: -1;
  border-radius: inherit;
  background: var(--xpui-accent);
  translate: calc(var(--xpui-copies-x) * -1) calc(${step} * -1);
  visibility: hidden;
}
.xpui-copies[style*="--xpui-copies-apart"] > .xpui-copies__sheet {
  visibility: visible;
}
/* at once: from the accent to the colour of trouble it would pass through mud */
.xpui-copies[data-xpui-refused] > .xpui-copies__sheet {
  background: var(--xpui-trouble);
}
/* two flat colours, and no light under the finger between them */
${mine} .xpui-light {
  display: none;
}
${mine} > .xpui-button__body {
  translate: var(--xpui-copies-x) ${step};
}
.xpui-copies[style*="--xpui-copies-apart"] > .xpui-button__body {
  clip-path: inset(${step} round var(--xpui-copies-corner, var(--xpui-radius)));
}
@media (forced-colors: active) {
  .xpui-copies__sheet {
    forced-color-adjust: none;
    background: Highlight;
  }
}
`;
