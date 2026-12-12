# Card

A plain panel with a title and some words, and one of three things in it: a button, a link as large as the card, or a
choice. Only the choice moves, because nothing else in a card asks to be touched.

**The card with a choice.** The open colour fills the card, and the others stand at its edge as thin slices. Pull one
across, or tap it, and it opens. Nothing is chosen until the button is pressed. It suits a few things that have a colour of
their own, four or five at most. For plans, sizes or addresses it would be decoration: use a list.

## How the choice is built

Radio buttons in a `fieldset` (WAI-ARIA radio group, by the browser itself), one to a slice, in a `form` that is the root.
So the arrow keys, what a screen reader says, and a page without JavaScript need nothing from us: the checked field is the
open one, and the button sends the form. Home and End go to the ends.

- `choiceMarkup({ legend, field, colours, used })` from `markup.ts` writes the row. A colour takes its two tones from an
  `accent`. Without one, set `--xpui-card-deep`, `--xpui-card-tone` and `--xpui-card-ink` on the field in your stylesheet.
- The colour in use is the radio button with the `checked` attribute. Choosing moves the attribute, so it survives a
  reset of the form and a new mount.
- It is a form of its own, so it cannot stand inside another one.

## What it tells the page

| Event | When | `detail` |
| --- | --- | --- |
| `xpui-card-open` | Another colour is open. Nothing has changed outside the card | `{ value }` |
| `xpui-card-choose` | The button was pressed, and the new colour has crossed it (210ms) | `{ value, accent }` |

Both bubble. After `xpui-card-choose` the card puts the accent on itself. A page that takes it as a whole calls
`preventDefault()` and does it by itself, at once or outward from the card:

```js
import { spreadAccent } from "./xpui-card.js";
document.addEventListener("xpui-card-choose", (event) => {
  event.preventDefault();
  spreadAccent(document.documentElement, event.detail.accent, event.target, document.querySelectorAll("[data-xpui]"));
});
```

`spreadAccent` changes each piece at once, half a millisecond later for every pixel of distance, and the last after 340ms.
There is never a mix of two colours.

| Call | What |
| --- | --- |
| `open("teal")` | Opens a colour, as a tap on its slice does |
| `use("teal")` | Says which one is in use, when the page took it from somewhere else |
| `peek("teal", 0.4)` | Shows a colour as a pull would, a share of the way or all of it, and tells the page nothing. `peek()` goes back |

## The others

- **Words:** a panel, a title, words and perhaps a button. The card mounts the buttons inside it.
- **A link:** the title holds the link and the link covers the card, so a screen reader hears one short link. The line
  under the title answers: its last piece parts. Another link or a button in the card lies above it.
- **A picture of your own** goes in `<div class="xpui-card__picture"><img …></div>` in front of the words. It is shown whole,
  at its own shape, and nothing is done to it.

## For everyone

- On a screen for fingers a slice is 22px wide, 25 with its gap, and 14 elsewhere. A pull anywhere on the row does the same.
- Up and down on the row still scrolls the page.
- A name shows only while it has 12px to the cut. While you pull, the line below says it too. A long name is hyphenated by the
  page's language.
- All words come from the markup, also "1 of 4": `data-xpui-words="{at} of {all}"` on the count.
- Less movement: colours open at once, and the whole page takes a new one together.
- Right to left: the slices stand on the left, and a pull goes the other way.
