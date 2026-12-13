# Select

The browser's own `select` in our form field, with our chevron. Where the browser can style its list (`appearance: base-select`),
the list is one surface: 6px inside, rows of 40px that touch, and a highlight with its own corner. Elsewhere it opens the system's list.

- Typing a letter, arrow keys, Escape, the form value and `change` are the browser's own.
- The first line, "Choose one", can't be chosen again. The sentence for a missing choice is `data-xpui-missing`.
- For a long list use the searchable select, for two to four short choices the button group.
- Less movement: the list is there at once. Without JavaScript only our sentence is missing, the browser shows its own.
- Follows corners, spacing, accent and speed.
