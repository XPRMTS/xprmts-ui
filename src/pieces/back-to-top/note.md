# Back to top

After one viewport of scrolling, a button appears with the percentage of the page already scrolled. Activate it to scroll to the top and move keyboard focus to the configured target. A wheel, touch, keypress or scrollbar movement interrupts the scroll and leaves focus in place.

- Set `after` in viewport heights. To avoid flicker, the button hides when you scroll back below 80% of that threshold.
- Set `data-xpui-scroller="#reader"` for a scrollable container. Leave it empty to use the page. Position the control with CSS.
- The counter rounds to a whole percentage and updates at most once every 120ms. Screen readers hear the stable name “Back to top”.
- With reduced motion, the page jumps immediately. Without JavaScript, a fallback link navigates to `#top` by default. Give the destination a matching `id`.

The button follows the page’s corners, spacing and speed. Its script budget is 6 KB excluding shared code.
