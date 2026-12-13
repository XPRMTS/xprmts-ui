# Card

One surface with a picture, a title, a text and what can be done. The picture is one line with stops: a route, a day, a curve.
In use that line is pulled straight from where one is, and its stops become a list that can be read. So the picture is the plan,
folded up.

It was designed for this library, as its own idea of a card, and is not taken from one of the three sites.

| Kind | What it has | What it does |
| --- | --- | --- |
| With actions | One main action, and if you like a quiet one | Once the work is done the button's color takes the whole card, and on it the line is the plan, with what matters now. "Undo" lets both run back, the color into the button's blue end |
| A link | One link over all of it, no button | Pointed at, or reached with the keyboard, it shows the first of what stands on the page it leads to |
| To read | Nothing to press | Its line is straight from the start, and it keeps still |

What is kept stays kept, until someone takes it back.

## Calls

`mount(root)`, or `XPUI.card.mount(root)` with the classic script:

| Call | What it does |
| --- | --- |
| `start()` | The work has begun. Gives you the run |
| `run.step(0.4)` | How much of it is done, if you know |
| `run.done({ kept, text })` | It worked. Leave the words out and the ones in the markup stand there |
| `run.fail("The ride is full.")` | It did not. The sentence stands in place of the text, and the button says "Try again" |
| `keep(words)` | It is kept, without work before it: also where your server would not take it back |
| `undo()` | It is no longer kept |
| `point(0.3)`, `point(false)` | A link card, as under a pointer this far along it, and no longer |
| `reset()` | As it was mounted |

A run has no say once something else has begun: another `start`, `keep`, `undo` or `reset`. `run.signal` is aborted then, so give
it to your own work. The root sends `xpui-card-act` when the main action is pressed, and `xpui-card-undo` when it is taken back:
by then the card is already on its way, and `keep()` brings it back. A press on the second action is that button's own `click`.

## The line

`points: "0,74* 9,52 20,50 31,66* 100,22*"` gives its points in hundredths of the width and the height, with a star at each stop.
`hasCorners` draws it from point to point, as for free and taken hours. Each stop has a `name`, a `note`, and `then`: what the note
says once the card is kept, "9:30" in place of "0 km". Three to five stops fit. The last point should be one of them.

At rest the first and the last stop have their names, so use short ones. What lies behind the line says what it is: `behind: "area"`
fills what is under it, for a curve or for hours, and `behind: { band: "M-20 72C…" }` draws a broad band of your own, as a river
beside a way. Both are gone as soon as the line moves.

A drawing of your own goes in as `picture` as well. Use `currentColor` in it, so that it can be read on the color too. It stands
on both sides and does not move.

## In a row

Put cards side by side in a grid: they are equally high, and their feet stand in line. The picture takes what a taller neighbor
leaves, so there is no hole above a button. A card without a picture has nothing to give: let it stand among others without one.
From 560px of its own width the picture stands beside the words. From 260px up it works, and two buttons that don't fit beside
each other stand one below the other. Nothing on it changes its size when it is used: the sentence for trouble, and everything
on the side for afterwards, have their room from the start.

## For everyone

- An `article` with a heading: `level` in `cardMarkup`, 3 unless you change it.
- The link is in the heading and covers the card. The text lies above it, so it can be marked; a press on it follows the link, also
  with Ctrl or Shift. A press with the middle button opens the link anywhere but on the text.
- The stops are a list that is read out at any time, also while only the line is seen. A finger can't point, so on a phone a
  link card shows its stops only while it is pressed.
- If the focus was on the button, it goes to "Undo" and back again. What was kept, or why not, is read out once. A key that is held
  down presses nothing.
- Less movement: everything is there at once. Forced colors: what is kept takes the system's highlight.
- Without JavaScript the link works, and a server can send a card that is kept (`isKept`). For its actions give the buttons a form:
  `extra: { type: "submit", form: "ride" }`.

## Inside another piece

`cardMarkup({ title, text, picture, act, then, other, link, isKept, level, className })` from `markup.ts` writes one, and
`mountCards(root, signal)` from `inside.ts` mounts them. `link` and `act` together are a type error. It follows corners, spacing,
accent and speed.
