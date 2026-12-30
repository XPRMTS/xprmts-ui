# Section title

Each section has a heading, a short rule and an optional description. In [sectionTitleInside](markup.ts), set `level` to `2` (default), `3` or `4` to match the document outline. Give the heading a unique `id`. An optional section number links to that ID. The accessible name starts with the visible number for voice control.

## Scroll behavior

On the first scroll into view, the rule draws across the heading and the words rise into place. Only the inner span moves, so the link target stays fixed. The effect runs once per mount. Remounting below the viewport can replay it.

Titles already in view appear immediately. Following a link, searching the page, moving focus or restoring a scroll position normally skips the effect. A jump to a lone title at the very bottom can still trigger it. See the [arrival logic](../../behaviours/arrival.ts).

Reduced motion, printing and pages without JavaScript all show the complete heading immediately. The component uses the page’s spacing, accent, speed and headline settings.

The mounted component emits no custom events. Call `state()` to read `rest`, `waiting` or `lifting`.
