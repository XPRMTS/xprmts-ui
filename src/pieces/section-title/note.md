# Section title

Number, a short rule, the title and one sentence: the heading of a part of a page.

- The title is a real heading, `h2` unless `level` says `h3` or `h4`, with its own `id`. The number is a plain link to that address, named "02, link to this section: …" (what is seen comes first, for voice control), so a reader can copy it. Only the words in the heading's inner span move; the heading's own box, which a link aims at, never does. Give each title a unique id and the page's own number; a title without a number has the rule alone.
- The first time it comes into view by scrolling, the rule is drawn along the line the title stands on, lifts the title up out of that line, first line first, and parks short above it. It runs once, then never again, also on scrolling back. Nothing changes size while it runs. "Once" is per mount, as in the kit's scroll reveal: a title that is destroyed and mounted again below the screen may lift again.
- Reached by a link, find in page, focus, a restored scroll or the back button, or already in view when the page opens: whole at once. One known exception, shared with the scroll reveal: a lone title at the very foot of the page, reached by a restored scroll or a script jump with nothing else skipped, may still rise (the limit stated in the header of src/behaviours/arrival.ts).
- Less movement, no script, printing: whole at once (on paper the stylesheet shows it whole whatever the script did). Nothing in the markup hides it; the module hides it only while it waits below the screen.
- Follows spacing, accent and speed (its times are the page's time tokens). The number and title follow the headline setting.
- Events: none. The handle has `state()`: `rest`, `waiting` or `lifting`.
- Size (measured 2026-12-13 after the swap to the kit's `src/behaviours/arrival.ts`, shared with the scroll reveal): script 4,382 B with the shared part (classic build; minified, gzipped; was 4.4 KB with the stand-in), styles 1.0 KB (1,007 B gzipped).
