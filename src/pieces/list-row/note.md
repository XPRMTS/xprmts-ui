# List row

A `ul` on one surface with rows that touch: a title, one more line, and room at the end for a text, a button or a badge.

- A row with `href` is a link, with `press` a button, else only text. Links and buttons take the press anywhere in the row and light it up. A button at the end keeps its own press.
- Pointed at, an arrow runs in from the end, and what stands there makes room for it. A row with a button has none.
- The point says "not read yet", to a screen reader in words. `read: "Mark as read"` adds a button that takes it away, and the list sends `xpui-list-row-read` with `detail.row`. `read(1)` on the handle does the same.
- `listRows(rows)` writes the rows. Long words go on in the next line, and nothing is cut.
- **Several to choose:** `choose: { name, value }` puts our checkbox in front, and a press anywhere in the row ticks it. Hold Shift, and a bracket in the margin shows every row the next press would take, from the last one to this one, with their number in the box under the pointer. They get what the last one has. Shift and Space do it from the keyboard. Each box sends its own `change`, and a form sends them as always. Rows may come later.
- **Someone's state:** `state: "busy"` puts the library's status light in front of the title, and `state(1, "away")` on the handle changes the second row. Say it in `line` too where it matters.
- The light and the box bring scripts of their own, so a list without them doesn't carry their weight: add the status light's, or the checkbox's, to the page. Without it the light stands still, and the tick is there at once.
- There is no swiping. A button at the end does the same for everyone.
- Less movement: all of it is there at once. Without JavaScript the button that marks a row does nothing, and rows are chosen one at a time.
- Follows corners, spacing, accent (the point and the focus ring) and speed.

**Size:** the script, with the button's inside, is 2.7 KB alone and 7.1 KB with the 4.3 KB that it shares with other pieces, minified and gzipped. The styles are 1.9 KB.
