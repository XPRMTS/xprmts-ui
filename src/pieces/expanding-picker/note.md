# Expanding picker

One of a few things is open, and the others stand at its edge as thin slices. Pull one across, or tap it, and it opens.
Nothing is chosen until the button is pressed.

It is for two to five things that each have a look: rooms, finishes, moods, places, colors. Six fit, and get thin. It shows
one at a time, so it is wrong for things that people compare line by line or look up, such as plans, sizes and addresses: use
a list for those.

## Your own things

`choiceMarkup({ label, field, things, used })` and `chooseMarkup({ … })` from `markup.ts` write the row and the foot. In the
copied page it is the same three things for each:

| | Where |
| --- | --- |
| What the form sends | `value` of the radio button |
| Its name, and one line about it | `__name` and `__detail`. The detail may be left out |
| Its color | `style="--xpui-expanding-picker-colour: #5c8a6a"` on the `label`. One is enough: the deep tone behind the words, the light under a finger and all the button shows of a color are made from it, and the words on it stay white |

A thing that is one of the library's accents has `data-xpui-accent` in place of the color, as in the second example. Without
either all slices look the same, and say nothing.

**The button is about the one that is open, and wears its color:** its thin slice, the light of a press, "Yours", and the way back. The
page's accent is never seen on it, except in the ring of the keyboard. If someone opens another one while it still says "Yours", it
keeps the first color until its slice is back. "Try again" has the color of trouble.

**What is in use** is the radio button with the `checked` attribute. Choosing moves the attribute, so it survives a reset of the
form and a new mount. **Nothing chosen yet:** leave `checked` out, and give the radio buttons `required`. The first one is open,
the button says "Choose", and the first can be chosen too.

Give the `aria-label` of the row other words than the title, or they are heard twice.

## The second example

The colors are the same piece with `holds: "colours"`, and the preset `colours`. Every other setting works with both.

## How it is built

Radio buttons, one to a slice, in a `role="radiogroup"` (WAI-ARIA radio group), in a `form` that is the root.
So the arrow keys, what a screen reader says, and a page without JavaScript need nothing from us: the checked one is open, and
the button sends the form. Home and End go to the ends. It is a form of its own, so it cannot stand inside another one.
It is not a `fieldset`, because one that is stretched or has only a least height gives its slices no height in Chromium, and then
they take no press.

The button is the library's own (`uses: ["button"]`). **Its stylesheet, `xpui-button.css`, has to be on the page, before this
one.** Its script is inside this one.

**Size:** the script, with the button's inside, is 4.5 KB alone and 8.9 KB with the 4.4 KB that it shares with other pieces, minified
and gzipped. The styles are 2.1 KB, and the button's 2.6 KB. So a page loads 13.6 KB, before the shared tokens, and 9.2 KB of it is
not shared.

## What it tells the page

| Event | When | `detail` |
| --- | --- | --- |
| `xpui-expanding-picker-open` | Another one is open. Nothing has changed outside the picker | `value`, `name`, `accent` |
| `xpui-expanding-picker-choose` | The button was pressed, and nothing is decided. The page can say no, or ask for time | the same, and `waitUntil(promise)` |
| `xpui-expanding-picker-chosen` | It is in use, and its color has crossed the button (210ms later) | `value`, `name`, `accent` |

All three bubble. Whoever chooses a second one within those 210ms gets one `-chosen`, for the last. A page that imports the module finds the names there as `OPEN`, `CHOOSE` and `CHOSEN`. `accent` is the name of the library's accent that the thing stands for, and `undefined` for a thing with a
color of its own.

**When the page has work to do,** give the promise to `waitUntil`, before the first `await`. The button says "Saving", and then
"Yours" or "Try again", and where "2 of 3" stood, "Not saved". Until the promise is kept the old one stays in use. If someone has
opened another one meanwhile and it fails, the row goes back to the one that "Try again" is about.

```js
picker.root.addEventListener("xpui-expanding-picker-choose", (event) => {
  event.detail.waitUntil(save(event.detail.value));
});
```

Without a promise it is chosen at once. `event.preventDefault()` calls it off, and everything stays as it was. A form with an
`action` is sent by the browser, as without a script, unless the page has used one of the two.

**When the page takes the color:** the picker recolors nothing but its button, so that is up to you. The button has its color already, and
keeps it while the page changes.

```js
import { spreadAccent } from "./xpui-expanding-picker.js";
document.addEventListener("xpui-expanding-picker-chosen", (event) => {
  spreadAccent(document.documentElement, event.detail.accent, event.target, document.querySelectorAll("[data-xpui]"));
});
```

`spreadAccent` changes each piece at once, half a millisecond later for every pixel of distance, and the last after 340ms.
There is never a mix of two colors. A piece that has an accent of its own keeps it. Without an accent it does nothing.

| Call | What |
| --- | --- |
| `open("corner")` | Opens one, as a tap on its slice does |
| `use("corner")` | Says which one is in use, when the page knows it from somewhere else. `use()`: none. Two pickers for the same thing don't know of each other, so tell the second one |
| `peek("corner", 0.4)` | Shows one as a pull would, a share of the way or all of it, and tells the page nothing. `peek()` goes back |
| `values`, `opened`, `used` | All values in the order of the row, the open one, and the one in use (`undefined` as long as none is). To read only |

## For everyone

- A slice is 21px wide, and 24 from one to the next. Each one reaches over the gap beside it. A pull anywhere on the row does
  the same as a tap, and a tap that slips by a few pixels still opens its slice.
- Up and down on the row still scrolls the page. A finger counts after 70ms, so a scroll does not light it up.
- Names show only while they have 12px to the cut. While you pull, the line below says the name, always on one line: nothing
  changes its height while someone only looks. A long name is hyphenated by the page's language.
- In a row of equally tall panels the buttons stand at the bottom, on one line.
- A screen reader hears the name and the detail of each, which one is in use, and how the choosing went, in a `role="status"`.
- All words come from the markup, also "1 of 3": `data-xpui-words="{at} of {all}"` and `data-xpui-failed` on the count, `data-xpui-chosen` and
  `data-xpui-failed` on the status, and `__in-use`.
- Less movement: slices open at once, and the whole page takes a new color together.
- Right to left: the slices stand on the left, and a pull goes the other way.
- Forced colors: the slices keep their colors, because the color is what is chosen.
