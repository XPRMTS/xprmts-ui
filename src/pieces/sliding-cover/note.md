# Sliding cover

Drag the sleeve sideways or press the button to reveal the print. Press again to bring the sleeve back.

- Set `position` to `closed`, `peek` or `open`. The default is `closed`. With `peek`, the sleeve returns to its partly open position each time you close it.
- Set `side` to `end` (the default) or `start`. On right-to-left pages the direction reverses.
- The button uses `aria-expanded` and `aria-controls`. The covered content stays inert until the sleeve opens. You can use Enter or Space on the button.
- With reduced motion, the sleeve fades. Without JavaScript, the content stays visible.

Call `mount(root)` to get `{ isOpen, open(), close(), root, destroy }`. The `xpui-sliding-cover-toggle` event bubbles from the root when the state changes. Read `detail.open` for the new state.
