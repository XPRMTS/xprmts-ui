# Copy button

Our quiet button that does what its sign shows: a second sheet slides out from behind it, and lies down on top once the text is in
the clipboard, "Copied". It stays for a moment (`holdMs`). With "Show the text" the text stands in front of it on one surface, and
that is what gets copied; otherwise the button carries it in `data-xpui-copies`.

- If the browser refuses, or the page is not on https, the two sheets stay apart in the color of trouble, "Failed", for 4 seconds. A text on show is selected then. A press tries again at once.
- Both sheets stay inside the button's own place, so it is as wide and as high before, during and after. Pressed several times quickly, it copies once.
- It says "Copied" to a screen reader when that is true, and why not when it is not. The button keeps its name.
- A long text stays on one line and scrolls.
- `copyInside({ text, only: true, label: "Copy the code" })` is the icon alone, small, for the corner of a block of code.
- The movement is `createCopies` in `src/behaviours/copies.ts`, for any of our buttons that has the class `xpui-copies`. The popover uses the same one.
- `copy()` on the handle does the same without a press. Browsers allow it only right after one.
- Less movement: the words and the color change at once. Without JavaScript the text can still be selected.
- Follows corners, spacing, speed and accent.
