# Filter toolbar

Select a status, then narrow the results by type or date. The number beside Artworks shows how many items match. If no items match, the toolbar suggests which filter to clear to recover the most results.

```html
<div class="xpui-filter-toolbar" data-xpui="filter-toolbar">…</div>
```

- Each item of the list is `.xpui-filter-toolbar__item` and says what it is in `data-xpui-<name of a select>`, such as `data-xpui-status="Review"`. An item stays while it matches every filter that is on. A filter is on while its select shows anything but its first line ("Any status"). Rows that do not fit fold shut and fade, and come back the same way.
- `set(name, line)` turns one filter on, `clear()` turns all off; both take `{ say: false }` for a change nobody asked for. An unknown name or line changes nothing. The example's rows are our own sample work.
- `xpui-filter-toolbar-change` comes on the root after each change, with `detail.count` and `detail.filters` (the names and lines that are on).
- A screen reader hears the count ("3 results", "No results") once for each change, politely. The demo and the page's own calls with `say: false` say nothing. After "Clear all" the focus goes to the first filter, since the button is off again.
- Drag across the status labels to preview a choice. Release to filter or press Escape to cancel. Arrow keys, Home and End also select a status.
- Reduced motion turns off the highlight and row transitions. In forced colors, the system highlight marks the current status.
- Without JavaScript the selects are the browser's own, every row stands and "Clear all" is off.
- Follows corners, spacing, accent and speed. Sizes: see the report of the build.
