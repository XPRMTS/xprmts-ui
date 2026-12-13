/**
 * A small square thing, such as a face or a button with only an icon, is plainly a rounded square or a true circle. A corner between a
 * third and a half of its side leaves a short straight piece on each side, which looks like a circle that was cut off. So such a piece
 * stops at a third, and goes over into the circle where a button of the usual height becomes a pill:
 *
 *   border-radius: calc(min(var(--xpui-radius), SIDE / 3) + min(var(--xpui-radius-round), SIDE / 6));
 *
 * `--xpui-radius-round` is nothing below that corner and 12px from there on, the sixth of a side of 72px, the largest this is for. Each
 * piece works it out for itself, so that it follows a corner that is set on the piece. It is a length of its own, so the two shapes turn
 * into each other. Each piece turns it by itself, and the page doesn't: it would style every element again for each frame, and what
 * lies deeper would set out later. A piece with a `transition` on its root names it there too, for `[data-xpui]` alone.
 */
export const roundCss = `@property --xpui-radius-round {
  syntax: "<length>";
  inherits: true;
  initial-value: 0px;
}
:where(:root, [data-xpui]) {
  --xpui-radius-round: clamp(0px, (var(--xpui-radius) - var(--xpui-hit) / 2 + 0.5px) * 1000, 12px);
}
:where([data-xpui]) {
  transition: --xpui-radius-round var(--xpui-spring-touch-duration) var(--xpui-spring-touch, linear);
}
`;
