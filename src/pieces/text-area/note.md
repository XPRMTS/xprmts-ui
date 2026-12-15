# Text area

The browser's own `textarea` in our form field. It grows with what is written up to its tallest height, and then scrolls. The edge is thicker above and below the caret and goes with it, also in wrapped and scrolled text and while the field grows.

- **The counter** is not there until the limit is near: an eighth of the limit, and not fewer than ten, from the end. Then it rises out of the field's lower edge on the right, "35 left". Over the limit it turns the color of trouble and says "6 over". Characters count as signs, so a letter made of two parts counts once, and a line break counts as one.
- **It never cuts** what was written. Past the limit the browser's own check holds the form back, and the field says what to do when it is left or sent: "Take out 6 characters." Typing takes the sentence back, and leaving the field says it again if it is still too long. The limit is the `max` option (`data-xpui-max`, or `mount(root, { max: 500 })`).
- **A screen reader** hears the count when it comes near, at 10, 5, 1 and none left, and when it goes over. Not every letter.
- **Height.** The field is at least as high as four lines (the form field's own minimum) and at most `--xpui-text-area-tallest`. It follows the text on a spring and settles on the whole pixel. Less movement: it is as high as its text at once. A new width or another typeface measures again. Without JavaScript it is a plain text area with the browser's own handle.
- `update()` on the handle after a script has set the value, `check()`, `setWrong("...")`, `measure()`, `max`, and `hush(true)` while it plays by itself.
- **Form.** `name`, `value`, `reset` (the counter and the height follow), `required` unless it is optional. A browser that has filled it in shows it in our colors.
- Follows corners, spacing, accent and speed.
