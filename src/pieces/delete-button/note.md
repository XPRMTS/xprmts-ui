# Delete button

Our button for what can't be taken back. The first press asks in the same place, "Delete for good?", and only the second
one reaches the page as a `click`. Moving the mouse away, leaving with the keyboard, Escape or 4 seconds (`askMs`) put it back.

Then the thing itself goes. Its words fade, the color of the button spreads until it has all of it, and that one color closes to a
line that lights up as it goes. What is around moves up with it, in a card, a list and a grid of cards. Mark the thing once:

```html
<li data-xpui-thing>Cover.png <span class="xpui-delete-button">…</span></li>
```

- Listen for `click` on the root, then tell the handle how it goes: `setWorking(true)`, then `done()` when it is deleted, or `fail()`, and it stays where it is. The button goes from the question straight to "Deleting" and stays there until your server has answered. Nothing goes before you have said `done()`. With nothing to wait for, say it at once.
- `xpui-delete-button-gone` comes once the thing is off the page, with `event.detail.thing`. It is only hidden: remove it there. `reset()` puts it back, also in the middle.
- It asks before, so it offers no way back after: "for good" and "Undo" would contradict each other, and an undo would have to promise something only your server can keep.
- The focus goes on to the next thing, else the one before, else the list, and never to another "Delete". So Enter pressed once too often does nothing.
- A double click or a key held down never deletes. Two that go in one list go one after the other.
- A grid: what moves along its row glides. What changes its row goes out there and comes up in its new place, so no card flies over another.
- It is as wide as the question from the start. A screen reader hears the question and "Press again to do it."
- Less movement: the thing says "Deleted" in its place for 0.9 s, and is gone. Without JavaScript the first press is the only one, so ask on the server.
- A row of a `<table>` can't be marked: no browser lets go of its height. Without a marked thing the button says "Deleted" and nothing else changes.
- Follows corners, spacing and speed. The accent only in its focus ring.
