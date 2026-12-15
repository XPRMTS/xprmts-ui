# Search field

The browser's own `input type="search"` in a form, in our form field: the glass at its start, Clear at its end, one line below.

- **A real search form.** `role="search"`, `method="get"`, `name="q"`, the search key on a phone's keyboard, `required` so that an empty search is not sent and says what to do. The results are the page's own and stand below it.
- **Clear** empties the field, tells the page with an `input` event as typing would, and the caret stays in the field: a press on it takes no focus. It is out of reach, and not seen, while there is nothing to clear. **Escape** does the same. The first Escape is the field's, and a dialog around it hears the second.
- **Waiting.** `setWaiting(true)` while results are on their way: the glass takes the accent and breathes slowly. Nothing is read out and no word moves. Less movement: it only takes the accent.
- **Results.** `setResults(12)` settles the glass, and the line below says "12 results", "1 result" or "No results". It is a live line, so a screen reader hears it, once for each time the words are others. Emptying the field takes it back to the help.
- `clear()`, `setWaiting(on)`, `setResults(count)`, `check()`, `setWrong(sentence)`, `measure()` and `hush(true)` (while it plays by itself) are on the handle.
- Without JavaScript the browser's own field works and sends the form. Clear never comes, and Chromium and Safari still empty it with Escape.
- Follows corners, spacing, accent and speed.
