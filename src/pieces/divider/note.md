# Divider

One calm line between two things. Alone it is an `hr`; with a word it is a `div`, with the word in the middle or at the start.

- `<hr class="xpui-divider">` is all of it. The word stands in a `span` with `xpui-divider__word`.
- A screen reader hears the `hr` as a separator, and reads the word like any other text. If it names a part of the page, put a heading in its place.
- A long word goes on in the next line, and the line keeps at least 24px on each side.
- It doesn't move, and nothing in it can be pressed. It needs no script.
- Follows spacing: the room above, below and beside the word.
