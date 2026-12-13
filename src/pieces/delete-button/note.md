# Delete button

Our button for what can't be taken back. The first press asks in the same place, "Delete for good?", and only the second
one reaches the page as a `click`. Moving the mouse away, leaving with the keyboard, Escape or 4 seconds (`askMs`) put it back.

- Listen for `click` on the root, then tell the handle how it goes: `setWorking(true)`, `done()`, `fail()`, as with the button.
- It is as wide as the question from the start, so nothing jumps. A double click or a key held down never deletes.
- A screen reader hears the question and "Press again to do it."
- Less movement: the words change at once. Without JavaScript the first press is the only one, so ask on the server.
- Follows corners, spacing and speed. The accent only in its focus ring.
