/**
 * The swelling of a field's edge at the caret (src/behaviours/caret.ts). It is the edge itself, so it has the edge's colour at
 * every moment and takes just as long to change it: coming at once, and going on the spring on which the swelling goes down. The edge and it follow the same three states of the field in front of it.
 */
export const caretCss = `.xpui-caret {
  position: absolute;
  pointer-events: none;
  color: var(--xpui-edge);
  transition: color var(--xpui-spring-glide-duration) var(--xpui-spring-glide, var(--xpui-ease-out));
}
@media (hover: hover) {
  :where(:hover:enabled) ~ .xpui-caret { color: var(--xpui-bone-2); }
}
:where([aria-invalid="true"]) ~ .xpui-caret { color: var(--xpui-trouble); }
:where(:focus-visible) ~ .xpui-caret { color: var(--xpui-accent); transition: color var(--xpui-time-tint) linear; } /* also with a mistake: that shows on the edge once the field is left */
@media (forced-colors: active) {
  .xpui-caret { display: none; } /* the ring is enough there */
}
`;
