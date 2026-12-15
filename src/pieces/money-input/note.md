# Money input

An amount with its sign in front. Dollars by default; euros, pounds and yen are the other examples. The sign is printed on the line, and the amount reads from left to right, also on a right-to-left page.

With nothing typed the field shows the sign and the marker, right beside it, and nothing else. The first digit appears exactly where the marker stood. Type `1234` and the digits grow to the right with their groups; the dim `.00` comes behind them once there is an amount. Press a point or comma to cross over, then type `5`. Backspace takes out the 5, then steps back across the point.

- The browser keeps one text input, its selection and the decimal keyboard. The printed line has the same letters in the same places, so the browser's own marker, the selection and the shared edge stand exactly at the letters. Our text input supplies the sign's place. The form field supplies the label, marker and error line.
- The field takes up to nine whole digits and two decimal places. This keeps the whole amount in view at 240px.
- Yen has no cents: no point, no zeros, and a point or comma is not taken. Pasting `12,345` gives `12345`.
- Only the setting's own sign starts cents: the point, or with Decimal comma on, the comma. With Decimal comma on, `Intl.NumberFormat` puts a narrow space between groups of three. The other sign is grouping, typed or pasted, and changes nothing: `9,999` is nine thousand nine hundred ninety-nine, and so is `9 999`. Nothing is guessed at when leaving the field.
- Paste into an empty field or select the amount first. `$1,234.56`, `1,234.56` and `1.234,56` all give `1234.56`; with both signs there is only one meaning. A currency sign at the start is just a sign. There is no conversion. For a partial edit, paste digits only.
- What has two meanings, such as `12,50` where the comma only groups, is not guessed: the field stays exactly as it was and the line below says so. Three digits behind the decimal sign are too many decimals, and no whole digit ever moves.
- The form sends `amount` as text, with a point and two decimal places (whole units for yen). The named input is hidden. The visible one handles validation. Without JavaScript, enter a plain number with a point and the browser sends exactly what you type.
- `value()` gives the form text or an empty string. Use `set("1234.50")` to fill it and `reset()` to restore the initial value. Enter or leaving the field sends `xpui-money-input-change` once per change, with the amount in `detail.value` or `null` when cleared.
- Follows corners, spacing, speed and accent. With less movement the marker lands at once.
