/**
 * The rule for corners, written once: what stands near a corner takes its corner from the one around it, less the distance
 * between the two edges. Square stays square, and inside a round panel nothing gets a corner smaller than a cut has.
 *
 * Put `xpui-corner` on the panel and say both numbers there: `--xpui-corner`, its own corner, and `--xpui-corner-away`, the
 * distance from its edge to what stands inside, the hairline included. Everything in it then writes
 * `border-radius: var(--xpui-radius-inside)`. A panel inside a panel says both again.
 *
 * A browser never draws a corner larger than half the height, so for a panel that can be taller than one row the piece says how
 * far it goes: `min(var(--xpui-radius-card), <half of what stands in its corner> + <the distance>)`. Then full round is round
 * for both.
 */
export const cornerCss = `.xpui-corner {
  --xpui-radius-inside: min(var(--xpui-corner), max(var(--xpui-radius-cut), calc(var(--xpui-corner) - var(--xpui-corner-away))));
  border-radius: var(--xpui-corner);
}
`;
