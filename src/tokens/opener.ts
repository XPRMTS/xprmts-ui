/** What opens something, and the block it stands in, where that is larger. */
const open = `.xpui-opener:is([aria-expanded="true"], :has([aria-expanded="true"])) .xpui-opener__chevron`;

/**
 * What a panel belongs to looks the same in every piece that opens: `xpui-opener` is that block, which is a child of the
 * piece's root, and `xpui-opener__chevron` the arrow in it. It stays the quiet button or the field that it is, with all its
 * corners, and the panel stands a little off from it (src/behaviours/opener.ts). That it is open shows in the chevron, and in
 * its fill: the piece itself makes the block a step darker, with `--xpui-blade-open`, because a button takes that another way
 * than a field.
 *
 * Two lines are important: the button's own stylesheet comes after this one.
 */
export const openerCss = `.xpui-opener__chevron {
  width: 11px;
  margin-inline: 2px calc(var(--xpui-space-1) * -0.5);
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.72;
  transition: rotate var(--xpui-spring-touch-duration) var(--xpui-spring-touch, var(--xpui-ease-out));
}
/* it points to where the panel comes, and back while it is there */
.xpui-opener:is([data-xpui-side="above"] > *) .xpui-opener__chevron { scale: 1 -1; }
${open} { rotate: 180deg; }

/* it is what the panel stands at: it does not sink under the press that opens it */
.xpui-opener:is([data-xpui-at] > *, [aria-expanded="true"]) {
  scale: none !important;
  transition: none !important;
}
`;
