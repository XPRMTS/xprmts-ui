# Filter toolbar

Our selects over a list, with a button that clears them. A filter that is on slides a gel in front of its label, like a colored sheet in front of a lamp: its own color runs across from the start edge with a soft light of that color behind it, and the label takes the color. "Clear all" pulls every gel back at once. At rest nothing has color.

```html
<div class="xpui-filter-toolbar" data-xpui="filter-toolbar">…</div>
```

- Each item of the list is `.xpui-filter-toolbar__item` and says what it is in `data-xpui-<name of a select>`, such as `data-xpui-status="Review"`. An item stays while it matches every filter that is on. A filter is on while its select shows anything but its first line ("Any status"). Rows that do not fit fold shut and fade, and come back the same way.
- `set(name, line)` turns one filter on, `clear()` turns all off; both take `{ say: false }` for a change nobody asked for. An unknown name or line changes nothing. The example's rows are our own sample work.
- `xpui-filter-toolbar-change` comes on the root after each change, with `detail.count` and `detail.filters` (the names and lines that are on).
- A screen reader hears the count ("3 results", "No results") once for each change, politely. The demo and the page's own calls with `say: false` say nothing. After "Clear all" the focus goes to the first filter, since the button is off again.
- Less movement: the gels and the rows are there at once, with the same colors and words. Forced colors: the gel is the system's highlight.
- Without JavaScript the selects are the browser's own, every row stands and "Clear all" is off.
- Follows corners, spacing, accent and speed. Sizes: see the report of the build.
