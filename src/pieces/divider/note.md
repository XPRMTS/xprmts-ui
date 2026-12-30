# Divider

Use an `hr` between sections. Adding a label switches the markup to a `div` and places the label at the start or center of the line.

- `<hr class="xpui-divider">` is all of it. The word stands in a `span` with `xpui-divider__word`.
- A screen reader hears the `hr` as a separator, and reads the word like any other text. If it names a part of the page, put a heading in its place.
- A long word goes on in the next line, and the line keeps at least 24px on each side.
- It doesn't move, and nothing in it can be pressed. It needs no script.
- Follows spacing: the room above, below and beside the word.
