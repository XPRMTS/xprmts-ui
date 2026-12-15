# Loading placeholder

What is known stands there at once. Only a value that is missing is a quiet shape, as wide as what usually comes, so when the value arrives it comes in at the same place and nothing around it moves.

- **Shapes.** A value in a row (`value`), a whole line (`line`) or a picture (`picture`, with its proportions kept in `--xpui-loading-placeholder-ratio`). `holeMarkup({ width, shape, index })` makes one; `placeholderInside()` is the three rows of the example.
- **`put(at, text)`** brings the value in at the place of the `at`th shape: the shape fades out as the value fades in, in one place. `fill([...])` does all of them in their order, `wipe()` takes them out again.
- **Screen readers** hear "Loading" once, from one line that stands outside the shapes, and nothing for each shape: they are hidden, and `aria-busy` is on the piece until the last value is in. Wiping says it again.
- **Breathing.** While values are missing and the piece is on the screen, the shapes breathe a little, one after another. Out of sight, with the last value in, or with less movement, they stand still.
- Without JavaScript the shapes stand still, and "Loading" is read. The page's own values replace the piece.
- Follows corners, spacing, accent and speed. The accent is not used: waiting is quiet.

- **A value does not replace its shape: the shape becomes its ground.** When a value comes in, the bar closes in from its start on exactly the width of the letters (measured when the value is put in, plus one small space), the letters appear on it, and the bar lets go as the ground they were written on. One movement of about half a second, no shimmer, and the row keeps its height. Drawn and compared with a seam that sweeps across the bar; this one reads more plainly and works the same in right-to-left text, because it moves the bar's inline start.
