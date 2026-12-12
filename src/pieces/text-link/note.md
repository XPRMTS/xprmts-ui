# Text link

A link whose underline is the arrow too. Point at it, focus it or press it, and the line is drawn again from the left:
under the words, over a line break if there is one, and out into the arrow. It is one stroke, and it never holds up a click.

| `leads` | Arrow | A screen reader adds |
| --- | --- | --- |
| `here` | Straight on | "on this site" |
| `away` | Up and out | "leaves this site" |

It is a native `a` (WAI-ARIA link pattern). `textLinkMarkup(root, { words, href, leads })` from `markup.ts` writes it.

`place="alone"` is 44px tall for a finger. `place="sentence"` takes the type around it and lies in the line; links in running
text are as tall as their line.

- Reduced motion: the whole line changes colour at once.
- Without JavaScript it all works. The module only lets an iPhone show the press.
