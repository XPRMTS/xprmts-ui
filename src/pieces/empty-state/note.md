# Empty state

What stands where a list will be, while it is empty: three plain rows drawn small, a title, one sentence and one button. Centred, close together, with no box around them.

- Pointing at the button, or the keyboard being on it, opens room in the middle of the three rows, and a fourth row stands there in the accent. Leaving closes it. `hint(true)` does the same from a script.
- First the room opens, then the whole row eases into it as one piece: it is never cut at an edge, and it has gone before the room closes round it.
- Pressing the button sends `xpui-empty-state-add`. Unless your page cancels it, the row is added for real: the empty state gives way to a list with one entry (our list row). Cancel it and show your own list instead.
- The two views change along one straight edge that goes up from the button: the old one above it, the new one right below it, nothing faded and nothing moved. Back again it comes down.
- `fill()` and `reset()` on the handle do the same without a press. The example's "Start over" is only there to show it: a page brings the empty state back itself, when its list is empty again.
- Room for the fourth row is kept from the start, so nothing around it moves.
- A screen reader hears the words of `added` once the row is in. Focus goes to "Start over", or comes back to the button.
- Less movement: the room is open or shut at once. Without JavaScript the three rows, the words and the button stand there and the button does nothing.
- Follows corners, spacing and speed. The accent is the fourth row.
