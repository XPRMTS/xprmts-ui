# Form field

Label, "Optional", help, and one sentence when something is wrong, round any control: `input`, `textarea` or `select`.
`fieldMarkup({ id, label, help, missing, wrong, control })` ties them together, and `mountFields(root, signal)` mounts them in another piece.

- The browser checks (`required`, `type`, `pattern`). The sentences are yours: `data-xpui-missing` and `data-xpui-wrong`.
- It complains when someone leaves what they typed or sends the form, and takes it back as soon as it is right. The first wrong field gets the focus.
- `setWrong("Email or password is not right.")` on the handle says what only the page knows. The next change takes it back.
- Every id has to be there once on a page. A screen reader hears the sentence, and it is tied to the control.
- Less movement: it changes at once. Without JavaScript the browser shows its own messages.
- Follows corners, spacing, accent and speed.
