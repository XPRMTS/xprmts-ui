# Reorderable list

A real list (`ul`) whose rows can be put in another order. The whole row is taken, with no handle and no dots. In a form it sends the order.

- Lift a row and it follows the hand from the first pixel and tips nothing. The rows it passes part by exactly its height, so the opening is the place it will land in, and it travels there when let go (the speed of the hand carries on). Rows may differ in height.
- The rows themselves change places only once it has landed, so a form sends the order the list shows: each row holds a hidden input with its value (`reorderableRows(name, rows)`). A form that is reset puts the first order back.
- A press on a button, link or field inside a row stays that press; a mouse or pen that goes on to drag from a button or link takes the row, and no press follows. In a field the drag is the field's. A finger holds for about a quarter of a second, then moves: until then the page scrolls. Held near the top or bottom edge, the page (or the box around the list) scrolls.
- Keyboard: Tab goes to the list once, arrows move between rows. Space lifts, arrows move (Home and End go to the ends), Space or Enter lets go, Escape puts it back. Each step is spoken. Leaving the row lets it go where it is.
- On the list: `xpui-reorderable-list-change` with `detail.from`, `detail.to` and `detail.order` (the values, as they stand now). A `reset()` or a reset form, which moves no single row, sends it with `from` and `to` at -1: whatever shows the order is always told. On the handle: `order()`, `move(from, to)` (the same movement, nothing said to a screen reader) and `reset()`.
- "To top" stands in every row but the first. Its room is kept in every row, also while it isn't seen, so no line ever breaks anew. Pressed by keyboard, the focus stays with the row.
- Rows are not added or taken away after the script has mounted.
- Less movement: the row and the others are at their places at once. Without JavaScript it is a plain list, and a form still sends it in the order it was written.
- Follows corners, spacing and speed. Accent only in the focus ring.
