# Feature grid

One surface cut into cells, one per feature. Each cell holds a small working piece of its feature, not an icon, written as its
last frame: that still is what every cell shows at rest, and what a page without a script shows. The cell someone looks at
turns into the main block behind a straight wall that comes in from its start edge, the accent slice opens at its end like the
main button's (the same `--xpui-cut-color: var(--xpui-accent)`), and its piece runs once in the block's ink, then stands. Look
away and the wall goes back over the still. Only that cell runs.

- **Pointer:** resting on a cell for 160 ms chooses it, so a pointer that only crosses the grid starts nothing. Leaving lets go,
  and where the keyboard's focus is in another cell, that one is lit again.
- **Keyboard:** each cell is one stop of Tab and is named by its title. A cell that has a link of its own is reached through
  the link. The focus chooses the cell.
- **Finger:** a tap chooses a cell at once. A tap on the chosen cell changes nothing, and scrolling never chooses one.
- **Screen reader:** the small pieces are hidden from it (`aria-hidden`). A focused cell is named by its title and described by
  its line (`aria-labelledby`, `aria-describedby`). Nothing is announced.
- **Less movement:** the chosen cell is the block at once, with its piece as the still. Nothing runs.
- **Without JavaScript:** every cell stands complete, with real text. Nothing is focusable that does nothing.

## Only what can be seen runs

A cell that is not chosen has no timer, no frame and no observer of its own; the grid listens for pointer, focus and click on
its root only. The chosen cell has one `IntersectionObserver` and one `visibilitychange` listener, both gone the moment it is
let go. It is let go at once, with no movement, when it leaves the view or the page is hidden. The run is a copy of the cell
laid over it, made when the cell is chosen and taken away when the wall is back. The markup itself is never changed by a run.
A frame that was already asked for when a cell leaves the view still comes once and does nothing.

## Writing the small pieces

`gridInside(cells)` from `markup.ts` writes the list, each cell `{ title, text, show }`. Write `show` as the last frame. Inside it:

| In the markup | What happens in a run |
| --- | --- |
| `data-xpui-at="0.4"` | The part comes in at 40 % of the run, behind a straight edge from its start side |
| `data-xpui-at="0.4" data-xpui-from="below"` | The same, from its foot, as a bar grows |
| `data-xpui-types="0.1 0.5"` on an element with plain text | Typed letter by letter between 10 and 50 %, with a caret that takes no room: the rest of its words stand there unseen, so no letter ever moves to another line. Inside a `__field` the house caret marker (the edge's swelling, drawn by `marker.ts` with the same `createSwelling` as `attachCaret`) goes with the caret and flows back into the edge when the typing is done |

The classes of the example's pieces (`__line`, `__note`, `__field`, `__rows`, `__link`, `__readers`, `__bars`, `__days`,
`__time`) come with the stylesheet. The room of a piece is `--xpui-feature-grid-show` (64px).

| Option | Default | |
| --- | --- | --- |
| `runMs` | 2400 | How long one run takes |
| `data-xpui-columns="2"` | three | The most columns, and where two begin. The grid answers to the room it has, never to the window: one column under 400px, two from 400px, three from 560px. With `"2"` two begin at 300px (a card of a start page) and there are never three |

`choose(index)` shows a cell running as if someone looked at it, `choose(null)` lets go, `chosen` is the cell's index or -1.

Follows corners, spacing, speed and accent.

Size: the script 2.5 KB alone, 8.3 KB with the shared part (springs, mount, frames, and the caret marker's picture), minified and gzipped as an ES module; the styles 1.9 KB.
