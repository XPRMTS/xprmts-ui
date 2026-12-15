# Table

A real `table` on one surface. Press a heading to sort by it, and press it again to turn the order round. The rows come in as one quick wave, each from the side it was on, and the bars run out with them.

- Under 560px of its own width the name and two columns stay. A press on a row opens the other values below it, under the same columns.
- `["64 m²", 64]` says one thing and counts as another: it is sorted by the number, and has the thin bar while its column is the sorted one. Plain text is sorted as people do, "Room 2" in front of "Room 10". So give numbers with separators, decimals or a sign as `["1,284", 1284]`.
- `tableInside({ label, columns, rows, sorted })` writes it. On the handle, `sort(1, "descending")` sorts by the second column.
- The heading that sorts has `aria-sort`, and the name that opens a row is a button with `aria-expanded`.
- Less movement: the new order and an open row are there at once. Without JavaScript all columns are there and it scrolls sideways where it's narrow.
- Follows corners, spacing, accent (the bar and the focus ring) and speed.
