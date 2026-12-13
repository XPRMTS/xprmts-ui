# Key cap

The name of a key, or of several that are pressed together, in a line of text: `kbd`, with one more `kbd` for each key.

- `keyCaps(["Ctrl", "K"])` writes the keys. A combination never breaks over two lines.
- It takes its size from the text around it, and leaves the height of the line alone from a line height of 1.4 on.
- Write the key's name, not a sign: the bundled typeface has no ⌘ or ⇧, and a screen reader says "Shift" as it is.
- It only names a key. Listening for it is your page's work.
- It doesn't move and needs no script.
- Follows corners. Its room is measured in the text, so the spacing leaves it alone.
