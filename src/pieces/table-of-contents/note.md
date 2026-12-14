# Table of contents
A chapter list with the light on the part you are reading, and the minutes left, worked out from the words that are really there.

- Name the container: `data-xpui-from="#article"` (and `data-xpui-headings`, default `h2, h3`). The script writes the list from its headings, gives an id to any heading without one, and puts everything back on `destroy()`. Without `from` it takes the list in the markup, and says no minutes.
- For a paged reader without target headings, call `show(index)` after a page change. The first page has index 0.
- The part in view is `aria-current="location"`: its words go from second text to full ink on the color spring of the tokens, and one slice in the accent glides to it along the rule. Nothing glows.
- "About N min left" is the words from the part being read to the end of the container, at 230 a minute (`data-xpui-words-per-minute`), counted from the text a reader can see: no script, style or noscript, and nothing with no box. No container, or no words left: it says nothing. Keep the list outside the container.
- One IntersectionObserver and `scrollend` tell it when a part crossed the line 35% down the window; then it reads where the parts are (about nine reads, a part with no box such as `display: none` skipped) and, if the count changed, writes. Nothing runs on a scroll or a frame.
- The last part, too short to reach the line, is marked when the page is at its end. Long headings wrap; a link is 44 px high under a finger.
- Less movement: the slice lands at once. Without a script the links work and the minutes line stays hidden.
- Size, minified and gzipped: script 1.7 KB alone, 5.0 KB with the 3.3 KB shared part; styles 0.7 KB. Budget 6 KB.
- Follows spacing, speed and accent (the slice). It has no corners of its own.
