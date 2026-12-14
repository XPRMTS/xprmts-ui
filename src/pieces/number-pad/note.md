# Quantity keypad

Enter a quantity of up to six digits. Each key sinks 2px and lights from below. With less motion only the light changes.

- Paste the HTML export into a blank page with the built `dist/` served at `xpui/`. The classic script mounts the pad. Try 4, 2, Backspace, 5, Enter. The line reads “Entered 45”.
- To show the total separately, add `<p id="total" role="status"></p>` and put the `connect` lines from `demo.ts` in a module script. The total now reads “Total 45”.
- With focus in the pad, digits, Backspace and Enter click the matching keys. Space presses the focused button. Delete removes the selection or the digit before the caret.
- `xpui-number-pad-enter` bubbles with the digits in `detail.value` after validation. Call `preventDefault()` to handle confirmation yourself. Editing fires `input`. A form sends `amount`.
- `XPUI.numberPad.mount(root).destroy()` leaves the native field and its value, as without JavaScript. Give each copy its own field ID with `numberPadInside(id)`.
- Fits 256 to 320px and follows corners, spacing, speed and accent.
