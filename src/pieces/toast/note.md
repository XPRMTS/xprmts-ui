# Toast

What has just happened, in a few words, and what can still be done about it. The thing it is about becomes the message: three
archived rows push together, travel as one, turn over like a drum and say "3 files archived". Undo is the same way back, and the
rows open in their own places. The line at the edge is the time that is left. It gets shorter from both sides towards the answer.

Without such rows it comes up from below its edge, and whatever its time or its cross ends goes back in there: past the edge of the
window, or, as a part of the page, into its own lower edge like a sheet into a drawer.

There is one toast at a time, with the newest message. Where only a number is new, and at most the word after it, the same message
stays: the next row goes in under it, and then the number turns. So say it for all of them, "2 files archived", and give all of
them in `takes`: one Undo brings back all. When the word gets longer, "file" to "files", only its new letters come in, cut in behind one straight edge while what follows moves over: nothing is faded, and there are never two words on each other. Any other message takes the place of the old one in the same surface. The old words go
first, the next ones come after that, and buttons that are the same stay where they are. A message that says what went wrong is not
pushed away, and neither is one that has the focus: a newer one waits until it has gone.

The button that shows it is the library's own, in its quiet kind, and only there so that the piece can be tried: most pages
call `show`.

## Calls

`mount(root)`, or `XPUI.toast.mount(root)` with the classic script, gives:

| Call | What it does |
| --- | --- |
| `show(words, { act, takes, value, trouble, seconds, from })` | Shows a message, and gives back a function that takes it away. Two lines at most |
| `reset()` | Takes it away at once, and what waits |

| Option | What it is |
| --- | --- |
| `act` | The word of its button |
| `takes` | The elements it is about. **Call `show` first, and then take them out of the page.** Those that can be seen in it become the message, up to eight; the others are only counted by your words. After its answer, those that stand in the page again come back out of it |
| `value` | Comes back with the events |
| `trouble` | Gives it the sign for "needs attention" |
| `seconds` | Its own time, or `Infinity` |
| `from` | Where the focus goes after it, if what had it before is gone by then, as with a row that was deleted |

The root sends, with `detail.words` and `detail.value`:

| Event | When |
| --- | --- |
| `xpui-toast-act` | Its button was pressed, and the focus is back. Put the rows into the page in this event: they are measured right after it |
| `xpui-toast-close` | It goes. `detail.reason` is `"time"`, `"act"`, `"close"`, `"swipe"`, `"newer"` or `"call"`. With `"newer"` the rows of the old message are still in your hands |

The module exports both names as `events`.

A row on its way is a picture of the row, in the color of what it lies on, and the row itself is hidden until its picture has landed.
What a stylesheet draws before or after an element is in the picture only where its classes are enough for that.

## Its time

6 seconds, 8 with an answer, 12 when something did not work. When that has an answer it has no clock and no line: it stays, with
the answer in the accent, until somebody presses or closes it. `seconds` changes it for all or for one, and `Infinity` keeps one
until somebody closes it. Nothing has to be read from the line. The time begins when the words can be read, and stands still, with
the line in gray, only while a pointer is on the toast or the focus is in it, while the page is hidden, and behind a modal dialog
that the toast is not in. The button that brought it may keep the focus: the time runs. Whoever lets go of it at the last moment has
a second and a half more. What people must not miss does not belong in a toast: it goes.

## By keyboard

A named region (WAI-ARIA landmark `region`), not a dialog. It never takes the focus by itself.

| Key | What it does |
| --- | --- |
| F8 | From anywhere to the message: to its answer, else to its cross |
| Tab | Through the cross and the answer. Where the browser can, also straight from the button that brought it |
| Enter, Space | The answer, or the cross |
| Escape | Closes it while the focus is in it |

After each of them the focus goes back to what had it before. The words are read out once, through the page's one live region.

## By finger

Pushed towards the edge it stands at, it goes: past 90px, or with a flick. A shorter push, or one the browser takes for
scrolling, brings it back. The page still scrolls under it.

## Where it stands

At the lower edge of the window, over everything (`popover="manual"`), at its end, its start or in the middle. Rows that travel there
pass over the rest of the page. With `stands` it is a part of the page and keeps the room of two lines: with a message, which is there
from the start with all its time, or with `true` for an empty place, as under a list. There the rows that stay can pass in front of
those that leave, if the page wants it: give them a ground of their own and a `z-index` of 2.

`toastMarkup({ name, close, opener, stands, align, className })` from `markup.ts` writes one for another piece, which mounts
it with `mountToast(root, signal)` from `inside.ts`. `name` and `close` are the words for a screen reader.

## For everyone

- Less movement: it is there at once and gone at once, and nothing travels. The line still gets shorter.
- More contrast: the cross is as strong as the words. Forced colors: the system's colors, and a line around it.
- Right to left: it stands at the left, and everything in it is mirrored.
- Without JavaScript the button does nothing and no message comes. Messages in the markup can be read.

Sizes: 52px high, 66 with two lines; with an answer that doesn't fit beside the words any more, it stands below them at the end,
36px high as always. 384px wide at most, 16px from the window's edge on a phone and 24 elsewhere. It follows corners, spacing,
accent and speed. The answer is 36px high with any spacing, because a finger has to hit it.
