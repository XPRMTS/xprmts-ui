# Form field

Label, "Optional", help, and one sentence when something is wrong, round any control: `input`, `textarea` or `select`.
`fieldMarkup({ id, label, help, missing, wrong, control })` ties them together, and `mountFields(root, signal)` mounts them in another piece.

- `size: "small"` and `hidesLabel: true` in `fieldMarkup` (`data-xpui-size="small"`, `data-xpui-label="hidden"` on the root, the same on a select and a text input): 36px high for a row of small controls, and no label to see where the page has its own name beside the field. Under a thumb it is 44px high with letters of 16px.
- The browser checks (`required`, `type`, `pattern`). The sentences are yours: `data-xpui-missing` and `data-xpui-wrong`.
- It complains when someone leaves what they typed or sends the form, and takes it back as soon as it is right. The first wrong field gets the focus.
- `setWrong("Email or password is not right.")` on the handle says what only the page knows. The next change takes it back.
- The edge is thicker above and below the caret. It comes out of the edge where someone clicks, goes along with the caret, spreads over what is marked, and flows back when the field is left. Nothing lies over the letters, and the letters of a password are never set a second time in the page to find their place.
- One outline at a time: in use it has the accent, also with a mistake. The edge turns orange once the field is left.
- An email address is `<input ${tie} ${attributes({ ...emailInput, name, autocomplete })}>`: `type="text"` with the email keyboard, autofill and the same check. With `type="email"` or `type="number"` it works too, but only the ring shows, because no browser says where the caret is there.
- `measure()` on the handle, after you changed something that the browser doesn't tell: the typeface, the field's place in its box, its size while a panel around it still grows, or the text itself when a script sets `value` or empties it. Safari's engine says nothing about that.
- `live: true` where the help changes while someone is in the field, such as "12 results" or "Caps lock is on": it has `role="status"`, so a screen reader hears each change. Write the words into `#<id>-help`, only when they are others. It may be empty, and its line is there from the start, so nothing below moves. While the field says what is wrong, the help is hidden and not read.
- What the browser fills in has our colours, as if it had been typed.
- Every id has to be there once on a page. A screen reader hears the sentence, and it is tied to the control.
- Less movement: it changes at once, and the edge is thicker at the caret without gliding there. Without JavaScript the browser shows its own messages.
- Follows corners, spacing, accent and speed.
