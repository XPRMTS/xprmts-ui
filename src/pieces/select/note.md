# Select

A native `select` uses the system menu by default. Browsers with `appearance: base-select` render a custom list with 6px of padding, 40px rows and a selection highlight.

- Typing a letter, arrow keys, Escape, the form value and `change` are the browser's own.
- The first line, "Choose one", can't be chosen again. The sentence for a missing choice is `data-xpui-missing`.
- `data-xpui-size="small"`: 36px high, like the small segmented switch, and 44px with 16px letters where a thumb has to hit it. The list may be wider than the field, and what is too long for the field is cut off before the chevron.
- `data-xpui-label="hidden"` where the page has its own name beside it: a screen reader still hears the label, and the line below takes room only once it says something. Use words for the label that mean the same.
- For a long list use the searchable select, for two to four short choices the button group.
- Less movement: the list is there at once. Without JavaScript only our sentence is missing, the browser shows its own.
- Follows corners, spacing, accent and speed.
