# Pricing card

One to three cards side by side, each with a name, an amount, what is in it and one button. The one that is recommended has the ground of our main button. Under 560px they stand in one column.

- The switch for month and year stands above the amounts. One plate marks the chosen one and glides over, so one of the two is always marked; its edge turns the words' colour as it passes. Switching rolls every amount at once (our rolling number), and the line under the amount is cut along one straight edge that keeps the plate's pace, in the place it always had: "Billed each month" by the month, the saving by the year. Nothing moves down.
- Names, amounts, savings, lists and buttons line up across the cards, however many lines a list has.
- "Recommended" is said in words and by ground, never by a ribbon. Its words stay above 4.5:1 on it.
- A button says what it does ("Choose Medium"), and once pressed what was chosen ("Medium chosen"): the same button in shape and size, with a quiet fill one step from the card, in the light card and the dark one. The page hears `xpui-pricing-card-choose` with `detail.plan` and `detail.billing`. `set("year")`, `billing()`, `chosen()` and `clear()` are on the handle.
- You write the amounts, the saving and "Billed each month" for both, so your page has its own currency and rounding. The example shows sample prices for an invented storage plan.
- A screen reader hears the new amounts once, after a switch.
- Less movement: the amounts are the new ones at once. Without JavaScript the monthly amounts stand there and the switch is left out.
- The controls use the corner, spacing and speed settings. The plan marker uses the accent colour.

## The table (`data-xpui-layout="table"`)

The table uses the same plans, billing switch and API as the cards.

- Select a plan name to preview it. Use the arrow keys to move between names. Only the accent line moves between plans.
- Below 640px of available width, the table shows one plan. It reserves space for the tallest plan. Only the visible plan has a button in the tab order.
- At 640px or more, the table displays all plans. The selected heading and its column change together. The highlight uses an inert copy with `aria-hidden`. Each plan has one button.
- Put the same feature in the same row for each plan. The table marks a missing feature with `words.notIn` and the plan name.
- The plan button selects the plan and shows it. A preview alone leaves the choice unchanged. The screen reader announces the plan and price.
- Use `plan()` to read the preview. Use `show("Large")` to change it without an event. Use `chosen()` to read the choice.
- Before the script loads, give each table a different `group` in `pricingInside`. The script assigns each radio group a unique name on mount. It preserves the checked plan. If no plan is checked, the table shows the first plan.
- Without JavaScript, the radio buttons still change the preview. The billing switch stays hidden.
- With reduced motion, the marker changes position immediately. In forced colours, the selected heading uses Highlight and HighlightText.
- `destroy()` restores the original radio names, billing, status text and rolling numbers.
