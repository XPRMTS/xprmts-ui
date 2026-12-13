# Copy button

Our quiet button that copies a text and says "Copied" for a moment (`holdMs`), also to a screen reader. With "Show the text"
the text stands in front of it on one surface, and that is what gets copied; otherwise the button carries it in `data-xpui-copies`.

- If the browser refuses, or the page is not on https, it says "Failed" for 4 seconds, and a screen reader hears why. A text on show is selected then.
- A long text stays on one line and scrolls.
- `copy()` on the handle does the same without a press. Browsers allow it only right after one.
- Less movement: the words change at once. Without JavaScript the text can still be selected.
- Follows corners, spacing and speed. The accent only in its focus ring.
