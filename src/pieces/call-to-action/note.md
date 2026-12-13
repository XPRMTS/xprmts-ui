# Call to action

A band with one sentence and our main button, for the one step a page leads to. It reads at once. As you scroll to it, two
near-black bars close in from its top and bottom edges and stop short of the words, and the strip left between them comes up
from gray to the look's light (white in the library). Then the band is dark except for the sentence and the button. Nothing
that moves ever crosses a letter, so the scroll can stop anywhere.

The light is the stylesheet's alone: a scroll-driven animation (`animation-timeline: view()`) on one number from 0 to 1, which
moves the bars and the strip's tone together. It runs from the moment the band's top edge comes into the window until the whole
band is in it, and goes back when you scroll back. The script only mounts the button.

| In the markup | For |
| --- | --- |
| `data-xpui-light="lit"` | Lit from the start, with no movement |

## Words

`callToActionInside({ sentence, label, level })` from `markup.ts` writes what stands inside the root, which carries
`data-xpui-ground="light"`. Leave the sentence out and the button stands alone; leave `label` out and the band holds only the
sentence. `level: 2` (or 3, 4) makes the sentence a heading, where the band begins a part of the page. Write what the button does
in its own words: "Start a draft", never "Submit". Its states and calls are the button's own: see the button's note.

From 560px of its own width the button stands beside the sentence, below that under it. Long words break where they must.

## Its ground

The band brings its own light ground, and the bars are the dark ground's color. On a light page it is a quiet gray band; on a
dark page it is the one light place, and once lit the bars are the color of the page. In the three site looks, which have only a
dark ground, the strip comes up from the look's own gray with part of its own bone laid over it, so lit it is lighter than the
bars by more than 3:1 and the words on it keep more than 4.5:1. Where a browser has no relative colors (before Chromium 119), the strip
stays the plain gray: calm and readable, only without the lift.
The focus ring of what is focusable inside the band (its button, another button, a link, anything put in it) is the band's
own ink, the color of the sentence, so it shows on the lit strip in any look (3:1 or more in all four); outside the band it keeps the
look's accent. A form field takes the band's ink through its own variable: the edge turns full ink, which holds 3:1 against the strip
and against the field's face, and the halo stays the field's own 30% of it, about 2:1 or less on the strip, a quiet addition
that carries no contrast of its own. A panel, a dialog or a popover in the band, and all that lies in them (a field too), are off the
strip and keep their own rings: a menu's items their ring in the fill, the delete item its trouble ring. A band that itself stands in a
dialog keeps its ink, unless that dialog itself lies in another band. A ring that a piece draws on a part round the focused thing (a slider's field, a radio group's rows) keeps its own
color. Some do take the band's ink instead of their own, for example a link or a button in a chosen radio row and the time picker's clear
button.

## For everyone

- One size from first paint to the end: only the bars and the strip move, on whole pixels, under the words.
- The bars and the strip are `aria-hidden` and take no pointer: a screen reader hears the sentence and the button, and a press
  anywhere on the button is the button's.
- Pointing at the band with a mouse, or reaching its button with the keyboard, lights it all within half a second, so nobody presses in a
  band that is half dark. It goes back to where the scroll has it once the pointer and the focus have left.
- A parent that scrolls (`overflow: auto` or `hidden`, such as `main { overflow-x: hidden }`) becomes the scroll the light follows,
  so the band inside it stays lit.
- Lit from the start: with less movement (also `html.still` and `data-xpui-motion="reduced"`), without a mouse or pen (a thumb's
  scroll changes no light), in a browser that cannot tie an animation to the scroll, and in print.
- Forced colors: no bars, a line round the band, the system's colors for the words. The button keeps its own rules for them.
- Without JavaScript it is all there and lights the same way. The button is a plain button with its slice.
- Right to left: nothing in it runs sideways.

**Size:** the script, with the button's inside, is 6.2 KB with the 2.1 KB that it shares with other pieces, so 4.1 KB alone,
almost all of it the button's (the band adds about 80 bytes). The styles are 1.0 KB. Minified and gzipped.
