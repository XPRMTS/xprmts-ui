# Table of contents
A chapter list with the light on the part you are reading, and the minutes left, worked out from the words that are really there.

- Name the container: `data-xpui-from="#article"` (and `data-xpui-headings`, default `h2, h3`). The script writes the list from its headings, gives an id to any heading without one, and puts everything back on `destroy()`. Without `from` it takes the list in the markup, and says no minutes.
- For a paged reader without target headings, call `show(index)` after a page change. The first page has index 0.
- The current link has `aria-current="location"`. One rounded accent follows the link as you move between sections.
- "About N min left" is the words from the part being read to the end of the container, at 230 a minute (`data-xpui-words-per-minute`), counted from the text a reader can see: no script, style or noscript, and nothing with no box. No container, or no words left: it says nothing. Keep the list outside the container.
- One IntersectionObserver and `scrollend` tell it when a part crossed the line 35% down the window; then it reads where the parts are (about nine reads, a part with no box such as `display: none` skipped) and, if the count changed, writes. Nothing runs on a scroll or a frame.
- The last part, too short to reach the line, is marked when the page is at its end. Long headings wrap; a link is 44 px high under a finger.
- Less movement: the highlight lands at once. Without a script the links work and the minutes line stays hidden.
- The highlight follows the corner, spacing, speed and accent settings.
