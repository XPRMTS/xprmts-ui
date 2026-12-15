# Number field

A field for a number with a unit and limits. Drag sideways on the number and it winds, the digits rolling with the hand; at a limit they give a little and come back. Or just type. Two quiet buttons and the keys step it.

- Limits and step are the root's `data-xpui-min`, `data-xpui-max` and `data-xpui-step`; the unit is the `xpui-number-field__unit` text. `numberFieldInside()` writes it all.
- A press that does not move puts the caret in, where it was pressed. A drag of more than 4px winds: 7px a step, ten times faster with Shift. A finger winds the same way, and a vertical swipe still scrolls the page.
- Arrow up and down: one step. Page up and down: ten. Shift with an arrow: ten.
- The page's language writes it ("12,5" on a German page, "12.5" on an English one) and takes both when typed. The form sends the plain number ("12.5") from a hidden field that carries the `name`; the visible one has none. A form that is reset puts the first number back.
- What is typed is judged when Enter is pressed (before a form is sent) or the field is left: not a number, or outside the limits, says so in a sentence; a number between two steps goes to the nearest.
- `set(n)` and `reset()` on the handle, `value()` reads. `xpui-number-field-change` with `detail.value` (plain, or `null` when emptied) tells the page.
- Digits are Latin whatever the language, because those are the ones that roll. Without JavaScript it is a plain text field that sends what it shows.
- Less movement: the digits are at the new number at once. Follows corners, spacing, speed and accent (the ring and the caret).
